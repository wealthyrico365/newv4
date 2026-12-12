'use client';

import React from 'react';
import { cookieStorage, createStorage } from '@wagmi/core';
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi';
import { SolanaAdapter } from '@reown/appkit-adapter-solana/react';
import { TronAdapter } from '@reown/appkit-adapter-tron';
import { TronLinkAdapter } from '@tronweb3/tronwallet-adapter-tronlink';
import {
    mainnet,
    polygon,
    optimism,
    arbitrum,
    base,
    solana,
    tronMainnet,
    type AppKitNetwork,
} from '@reown/appkit/networks';
import { createAppKit } from '@reown/appkit/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider, type Config } from 'wagmi';
import { cookieToInitialState } from 'wagmi';

// ─── Project ID ────────────────────────────────────────────────────────────────
export const projectId = 'fb891a4358793924de2f3d20c8494a3f';

// ─── Networks ─────────────────────────────────────────────────────────────────
export const evmNetworks = [mainnet, polygon, optimism, arbitrum, base];
export const allNetworks: [AppKitNetwork, ...AppKitNetwork[]] = [mainnet, polygon, optimism, arbitrum, base, solana, tronMainnet];

// ─── Adapters ─────────────────────────────────────────────────────────────────

// EVM adapter (Wagmi)
export const wagmiAdapter = new WagmiAdapter({
    storage: createStorage({ storage: cookieStorage }),
    ssr: true,
    projectId,
    networks: evmNetworks,
});

// Solana adapter
const solanaAdapter = new SolanaAdapter();

// Tron adapter with TronLink support
const tronAdapter = new TronAdapter({
    walletAdapters: [
        new TronLinkAdapter({
            openUrlWhenWalletNotFound: false,
            checkTimeout: 3000,
        }),
    ],
});

// ─── AppKit metadata ──────────────────────────────────────────────────────────
const metadata = {
    name: 'Velocity',
    description: 'Multichain swap',
    url: typeof window !== 'undefined' ? window.location.origin : ' https://www.swapvelocity.io',
    icons: ['https://avatars.githubusercontent.com/u/179229932'],
};

// ─── Create AppKit modal (singleton) ─────────────────────────────────────────
createAppKit({
    adapters: [wagmiAdapter, solanaAdapter, tronAdapter],
    projectId,
    networks: allNetworks,
    defaultNetwork: mainnet,
    metadata,
    features: {
        analytics: true,
    },
});

// ─── React Query client ───────────────────────────────────────────────────────
const queryClient = new QueryClient();

// ─── Provider ─────────────────────────────────────────────────────────────────
export function Web3Provider({
    children,
    cookies,
}: {
    children: React.ReactNode;
    cookies?: string | null;
}) {
    const initialState = cookieToInitialState(
        wagmiAdapter.wagmiConfig as Config,
        cookies ?? null,
    );

    return (
        <WagmiProvider config={wagmiAdapter.wagmiConfig as Config} initialState={initialState}>
            <QueryClientProvider client={queryClient}>
                {children}
            </QueryClientProvider>
        </WagmiProvider>
    );
}