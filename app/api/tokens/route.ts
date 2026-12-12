import { NextRequest, NextResponse } from 'next/server';

const RUBIC_NETWORKS: Record<string, string> = {
    ethereum: 'ETH',
    polygon:  'POLYGON',
    arbitrum: 'ARBITRUM',
    optimism: 'OPTIMISM',
    base:     'BASE',
    avalanche:'AVALANCHE',
    fantom:   'FANTOM',
    solana:   'SOLANA',
    tron:     'TRON',
};

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const chain    = searchParams.get('chain')    || 'ethereum';
    const page     = searchParams.get('page')     || '1';
    const pageSize = searchParams.get('pageSize') || '250';
    const network  = RUBIC_NETWORKS[chain]        || 'ETH';

    try {
        const url = `https://api-v2.rubic.exchange/api/tokens/?network=${network}&pageSize=${pageSize}&page=${page}`;

        const res = await fetch(url, {
            headers: { accept: 'application/json' },
            next: { revalidate: 120 }, // cache 2 min
        });

        if (!res.ok) {
            return NextResponse.json({ error: `Rubic API error: ${res.status}` }, { status: res.status });
        }

        const data = await res.json();

        const result = (data.results || []).map((t: any) => ({
            address:        t.address,
            symbol:         t.symbol,
            name:           t.name,
            decimals:       t.decimals,
            logo:           t.image || '',
            chain,
            price:          t.usdPrice ?? 0,
            marketCap:      t.rank    ?? 0,
            priceChange24h: t.usdPriceChangePercentage24h ?? 0,
        }));

        return NextResponse.json(result);

    } catch (error) {
        console.error('Rubic token proxy error:', error);
        return NextResponse.json({ error: 'Failed to fetch tokens' }, { status: 500 });
    }
}
