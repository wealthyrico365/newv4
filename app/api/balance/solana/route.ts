import { NextResponse } from 'next/server';

const SOLANA_RPC = 'https://mainnet.helius-rpc.com/?api-key=f49d6e0d-51a2-46b4-b07c-5cf75c4b8c98';

interface TokenAccountInfo {
  mint: string;
  amount: number;
  decimals: number;
  uiAmount: number;
}

// Precios y metadatos hardcoded para stablecoins y tokens principales de Solana.
// Garantizan que SIEMPRE tengan precio aunque Jupiter y DexScreener fallen.
const KNOWN_SOLANA_TOKENS: Record<string, { symbol: string; name: string; price: number }> = {
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB': { symbol: 'USDT', name: 'Tether USD', price: 1.0 },
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v': { symbol: 'USDC', name: 'USD Coin', price: 1.0 },
  'EjmyN6qEC1Tf1JxiG1ae7UTJhUxSwk1TCWNWqxWV4J6o': { symbol: 'DAI',  name: 'Dai Stablecoin', price: 1.0 },
  'USDH1SM1ojwWUga67PGrgFWUHibbjqMvuMaDkRJTgkX':  { symbol: 'USDH', name: 'USDH', price: 1.0 },
};

export async function POST(req: Request) {
  try {
    const { address } = await req.json();
    if (!address) {
      return NextResponse.json({ error: 'Address is required' }, { status: 400 });
    }

    // 1. Obtener balance de SOL nativo
    const solBalanceRes = await fetch(SOLANA_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getBalance',
        params: [address],
      }),
    });

    const solData = await solBalanceRes.json();
    const lamports = solData?.result?.value ?? 0;
    const solBalance = lamports / 1_000_000_000;

    // 2. Obtener cuentas de tokens SPL
    const tokenAccountsRes = await fetch(SOLANA_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'getTokenAccountsByOwner',
        params: [
          address,
          { programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' },
          { encoding: 'jsonParsed' },
        ],
      }),
    });

    const tokenAccountsData = await tokenAccountsRes.json();
    const splTokens: TokenAccountInfo[] = [];

    if (tokenAccountsData?.result?.value) {
      for (const item of tokenAccountsData.result.value) {
        const parsedInfo = item.account?.data?.parsed?.info;
        if (parsedInfo) {
          const uiAmount = parsedInfo.tokenAmount?.uiAmount ?? 0;
          const decimals = parsedInfo.tokenAmount?.decimals ?? 0;
          const mint = parsedInfo.mint;
          if (uiAmount > 0) {
            splTokens.push({
              mint,
              amount: Number(parsedInfo.tokenAmount?.amount || 0),
              decimals,
              uiAmount,
            });
          }
        }
      }
    }

    // 3. Construir mapa de precios
    // Empezamos con los precios hardcoded (siempre disponibles)
    const prices: Record<string, number> = {};
    const symbols: Record<string, string> = {};
    const names: Record<string, string> = {};

    for (const [mint, info] of Object.entries(KNOWN_SOLANA_TOKENS)) {
      prices[mint] = info.price;
      symbols[mint] = info.symbol;
      names[mint] = info.name;
    }

    const SOL_MINT = 'So11111111111111111111111111111111111111112';
    const mintList = [SOL_MINT, ...splTokens.map((t) => t.mint)];

    // 3a. Jupiter Price API v2 (fuente primaria)
    try {
      const jupRes = await fetch(
        `https://api.jup.ag/price/v2?ids=${mintList.slice(0, 50).join(',')}`,
        { cache: 'no-store' } // evitar caché stale de Next.js
      );
      if (jupRes.ok) {
        const jupData = await jupRes.json();
        if (jupData?.data) {
          for (const [id, val] of Object.entries<any>(jupData.data)) {
            // val.price puede ser string o number; null si el token ES la quote currency
            const p = val?.price != null ? Number(val.price) : null;
            if (p && p > 0) {
              prices[id] = p;
            }
          }
        }
      }
    } catch {
      // Jupiter falló; seguimos con hardcoded + DexScreener
    }

    // 3b. DexScreener como fallback para mints que aún no tienen precio
    const missingMints = mintList.filter((m) => !prices[m] && m !== SOL_MINT);
    if (missingMints.length > 0) {
      try {
        // DexScreener acepta hasta 30 addresses separadas por coma
        const dexRes = await fetch(
          `https://api.dexscreener.com/tokens/v1/solana/${missingMints.slice(0, 30).join(',')}`,
          { cache: 'no-store' }
        );
        if (dexRes.ok) {
          const dexData = await dexRes.json();
          // La respuesta es un array de pares; tomamos el precio del par con mayor liquidez
          if (Array.isArray(dexData)) {
            const bestByMint: Record<string, number> = {};
            for (const pair of dexData) {
              const mint = pair?.baseToken?.address;
              const price = Number(pair?.priceUsd ?? 0);
              const liq = Number(pair?.liquidity?.usd ?? 0);
              if (mint && price > 0) {
                if (!bestByMint[mint] || liq > (bestByMint[`${mint}_liq`] ?? 0)) {
                  bestByMint[mint] = price;
                  bestByMint[`${mint}_liq`] = liq;
                  if (pair?.baseToken?.symbol) symbols[mint] = pair.baseToken.symbol;
                  if (pair?.baseToken?.name)   names[mint]   = pair.baseToken.name;
                }
              }
            }
            for (const [mint, price] of Object.entries(bestByMint)) {
              if (!mint.endsWith('_liq')) prices[mint] = price;
            }
          }
        }
      } catch {
        // DexScreener también falló; los tokens sin precio serán ignorados
      }
    }

    // 3c. Precio de SOL: CoinGecko si no lo tenemos de Jupiter
    if (!prices[SOL_MINT]) {
      try {
        const cgRes = await fetch(
          'https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd'
        );
        if (cgRes.ok) {
          const cgData = await cgRes.json();
          prices[SOL_MINT] = cgData?.solana?.usd ?? 150;
        } else {
          prices[SOL_MINT] = 150;
        }
      } catch {
        prices[SOL_MINT] = 150;
      }
    }

    // 4. Determinar el top token por valor en USD
    const solPrice = prices[SOL_MINT] || 150;
    let maxUsd = solBalance * solPrice;
    let topToken: any = solBalance > 0 ? {
      tokenAddress: null, // null = SOL nativo
      symbol: 'SOL',
      name: 'Solana',
      decimals: 9,
      balance: solBalance,
      usdValue: maxUsd,
      chain: 'solana-mainnet',
    } : null;

    for (const token of splTokens) {
      const price = prices[token.mint] ?? 0;
      if (price === 0) continue; // token sin precio conocido: ignorar
      const usdValue = token.uiAmount * price;

      if (usdValue > maxUsd || !topToken) {
        maxUsd = usdValue;
        topToken = {
          tokenAddress: token.mint,
          symbol: symbols[token.mint] ?? token.mint.slice(0, 6) + '...',
          name: names[token.mint] ?? 'SPL Token',
          decimals: token.decimals,
          balance: token.uiAmount,
          usdValue,
          chain: 'solana-mainnet',
        };
      }
    }

    return NextResponse.json({ topToken, solBalance, splTokensCount: splTokens.length });
  } catch (error: any) {
    console.error('Solana balance error:', error);
    return NextResponse.json({ error: error.message || 'Error fetching Solana balance' }, { status: 500 });
  }
}
