export const CHAIN_COINGECKO_MAP: Record<number, { platformId: string, category: string }> = {
    1: { platformId: 'ethereum', category: 'ethereum-ecosystem' },
    10: { platformId: 'optimistic-ethereum', category: 'optimism-ecosystem' },
    137: { platformId: 'polygon-pos', category: 'polygon-ecosystem' },
    8453: { platformId: 'base', category: 'base-ecosystem' },
    42161: { platformId: 'arbitrum-one', category: 'arbitrum-ecosystem' },
};

export const getChainCategory = (chainId: number) => {
    return CHAIN_COINGECKO_MAP[chainId]?.category || '';
};

export const getChainPlatformId = (chainId: number) => {
    return CHAIN_COINGECKO_MAP[chainId]?.platformId || 'ethereum';
};
