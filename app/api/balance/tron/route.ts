import { NextResponse } from 'next/server';

const TRONGRID_API = 'https://api.trongrid.io';

// Tokens TRC20 con precios hardcoded (siempre disponibles aunque fallen las APIs)
const KNOWN_TRC20: Record<string, { symbol: string; name: string; decimals: number; price: number }> = {
  'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t': { symbol: 'USDT', name: 'Tether USD',         decimals: 6,  price: 1.0 },
  'TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8': { symbol: 'USDC', name: 'USD Coin',           decimals: 6,  price: 1.0 },
  'TPYmHEhy5n8TCEfYGqW2rPxsghSfzghPDn': { symbol: 'USDD', name: 'Decentralized USD',  decimals: 18, price: 1.0 },
  'TUpMhErZL2fhh4sVNULAbNKLokS4GjC1F4': { symbol: 'TUSD', name: 'TrueUSD',           decimals: 18, price: 1.0 },
  'TCFLLCrqnAnHGtQNtd37CWCThcvmg5njQT': { symbol: 'BTT',  name: 'BitTorrent (Old)',     decimals: 18, price: 0.000001 },
  'TAFjULxiVgT4qWk6UZAMCnhPXvgEk3btqu': { symbol: 'BTT',  name: 'BitTorrent',          decimals: 18, price: 0.000001 },
  'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7': { symbol: 'WIN',  name: 'WINKLink',           decimals: 6,  price: 0.0001 },
  'TSSMHYeV2uE9qYH95DqyoCuNCzEL1NvU3S': { symbol: 'SUN',  name: 'SUN Token',          decimals: 18, price: 0.02 },
  'TN3W4H6rK2ce4vX9YnFQHwKENnHjoxb3m9': { symbol: 'BTC',  name: 'Bitcoin (TRON)',     decimals: 8,  price: 65000 },
  'TXWkP3jLBqRGojUUh1nvNtTxtMgWcXPrj1': { symbol: 'ETH',  name: 'Ethereum (TRON)',    decimals: 18, price: 2500 },
};

export async function POST(req: Request) {
  try {
    const { address } = await req.json();
    if (!address) {
      return NextResponse.json({ error: 'Address is required' }, { status: 400 });
    }

    // 1. Consultar cuenta en TronGrid
    const res = await fetch(`${TRONGRID_API}/v1/accounts/${address}`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });

    let trxBalance = 0;
    let trc20Balances: Record<string, string>[] = [];

    if (res.ok) {
      const data = await res.json();
      const account = data?.data?.[0];
      if (account) {
        trxBalance = (account.balance ?? 0) / 1_000_000;
        trc20Balances = account.trc20 ?? [];
      }
    }

    // 2. Obtener precio de TRX
    // Fuente 1: CoinGecko
    let trxPrice = 0.15;
    try {
      const cgRes = await fetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=tron&vs_currencies=usd',
        { cache: 'no-store' }
      );
      if (cgRes.ok) {
        const cgData = await cgRes.json();
        trxPrice = cgData?.tron?.usd ?? 0.15;
      }
    } catch {
      // Fallback al precio hardcoded
    }

    // 3. Parsear balances TRC20 y enriquecer con precios de APIs externas si hace falta
    interface Trc20Entry { contractAddr: string; balance: number; decimals: number; price: number; symbol: string; name: string; }
    const trc20Entries: Trc20Entry[] = [];

    for (const trc20Item of trc20Balances) {
      for (const [contractAddr, rawBalStr] of Object.entries(trc20Item)) {
        let rawBal: bigint;
        try {
          rawBal = BigInt(Math.floor(Number(rawBalStr || '0')));
        } catch {
          continue;
        }
        if (rawBal <= BigInt(0)) continue;

        const cleanAddr = contractAddr.trim();
        const matchedKey = Object.keys(KNOWN_TRC20).find(k => k.toLowerCase() === cleanAddr.toLowerCase());
        const known = matchedKey ? KNOWN_TRC20[matchedKey] : undefined;
        const decimals = known?.decimals ?? 6;
        const balance = Number(rawBal) / 10 ** decimals;

        trc20Entries.push({
          contractAddr: matchedKey || cleanAddr,
          balance,
          decimals,
          price: known?.price ?? 0,
          symbol: known?.symbol ?? 'TRC20',
          name: known?.name ?? 'TRC20 Token',
        });
      }
    }

    // 3b. Intentar obtener precios de tokens no reconocidos via DexScreener
    const unknownContracts = trc20Entries
      .filter((e) => e.price === 0)
      .map((e) => e.contractAddr);

    if (unknownContracts.length > 0) {
      try {
        const dexRes = await fetch(
          `https://api.dexscreener.com/tokens/v1/tron/${unknownContracts.slice(0, 30).join(',')}`,
          { cache: 'no-store' }
        );
        if (dexRes.ok) {
          const dexData = await dexRes.json();
          if (Array.isArray(dexData)) {
            const bestPriceByContract: Record<string, { price: number; liq: number; symbol: string; name: string }> = {};
            for (const pair of dexData) {
              const addr = pair?.baseToken?.address as string | undefined;
              const price = Number(pair?.priceUsd ?? 0);
              const liq = Number(pair?.liquidity?.usd ?? 0);
              if (addr && price > 0) {
                if (!bestPriceByContract[addr] || liq > bestPriceByContract[addr].liq) {
                  bestPriceByContract[addr] = {
                    price,
                    liq,
                    symbol: pair?.baseToken?.symbol ?? 'TRC20',
                    name: pair?.baseToken?.name ?? 'TRC20 Token',
                  };
                }
              }
            }
            for (const entry of trc20Entries) {
              const found = bestPriceByContract[entry.contractAddr];
              if (found) {
                entry.price = found.price;
                entry.symbol = found.symbol;
                entry.name = found.name;
              }
            }
          }
        }
      } catch {
        // DexScreener falló; los tokens desconocidos se ignorarán
      }
    }

    // 4. Determinar top token por valor USD
    let maxUsd = trxBalance * trxPrice;
    let topToken: any = trxBalance > 0 ? {
      tokenAddress: null, // null = TRX nativo
      symbol: 'TRX',
      name: 'TRON',
      decimals: 6,
      balance: trxBalance,
      usdValue: maxUsd,
      chain: 'tron-mainnet',
    } : null;

    for (const entry of trc20Entries) {
      if (entry.price === 0) continue; // sin precio conocido: ignorar
      const usdValue = entry.balance * entry.price;

      if (usdValue > maxUsd || !topToken) {
        maxUsd = usdValue;
        topToken = {
          tokenAddress: entry.contractAddr,
          symbol: entry.symbol,
          name: entry.name,
          decimals: entry.decimals,
          balance: entry.balance,
          usdValue,
          chain: 'tron-mainnet',
        };
      }
    }

    return NextResponse.json({ topToken, trxBalance });
  } catch (error: any) {
    console.error('Tron balance error:', error);
    return NextResponse.json({ error: error.message || 'Error fetching Tron balance' }, { status: 500 });
  }
}
