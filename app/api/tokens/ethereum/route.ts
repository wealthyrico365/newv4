import { NextResponse } from 'next/server';

type SwingToken = {
  symbol: string;
  name: string;
  address: string;
  chain: string;
  decimals: number;
  logo?: string;
  coingeckoId?: string;
  [key: string]: any;
};

export async function GET(_req: Request) {
  try {
    const chainName = 'ethereum'; // o hacer dinámico según params

    const res = await fetch(
      `https://platform.swing.xyz/api/v1/tokens?chain=${chainName}`,
      {
        headers: {
          'Accept': 'application/json',
          'x-swing-environment': 'production',
        },
        cache: 'no-store',
      }
    );

    if (!res.ok) {
      const text = await res.text();
      console.error('Swing API error:', text);
      throw new Error('Error fetching tokens from Swing API');
    }

    const data: SwingToken[] = await res.json();

    const top20 = data
      .filter((t) => t.marketCap && t.marketCap > 0)
      .sort((a, b) => b.marketCap - a.marketCap)
      .slice(0, 50)
      .map((t) => ({
        symbol: t.symbol,
        name: t.name,
        address: t.address,
        decimals: t.decimals,
        chainId: chainName,
        coingeckoId: t.coingeckoId || '',
        logo: t.logo || '',
      }));

    return NextResponse.json({ tokens: top20 });
  } catch (err: any) {
    console.error('API Route error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
