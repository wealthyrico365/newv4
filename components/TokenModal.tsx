'use client';

import React, { useState, useEffect } from 'react';
import './TokenModal.css';

interface Token {
    address: string;
    symbol: string;
    name: string;
    decimals: number;
    logoURI?: string;
    chainId?: number;
    price?: number;
    marketCap?: number;
    priceChange24h?: number;
}

interface TokenModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (token: Token) => void;
    /** Nombre de cadena normalizado: 'ethereum' | 'polygon' | 'solana' | 'tron' | etc. */
    chainName: string;
    /** Solo para ecosistema EVM — usado para búsqueda por dirección 0x */
    chainId?: number;
}

function mapToken(token: any, chainName: string, chainId?: number): Token {
    return {
        address:        token.address,
        symbol:         token.symbol,
        name:           token.name,
        decimals:       token.decimals,
        logoURI:        token.logo,
        chainId:        chainId,
        price:          token.price          || 0,
        marketCap:      token.marketCap       || 0,
        priceChange24h: token.priceChange24h  || 0,
    };
}

const TokenModal: React.FC<TokenModalProps> = ({ isOpen, onClose, onSelect, chainName, chainId }) => {
    const [search, setSearch] = useState('');
    const [tokens, setTokens] = useState<Token[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [totalLoaded, setTotalLoaded] = useState(0);
    const [error, setError] = useState<string>('');

    // Solo EVM tiene búsqueda por dirección 0x
    const isEVM = chainName !== 'solana' && chainName !== 'tron';
    const isAddress = isEVM && search.startsWith('0x') && search.length === 42;

    // Progressive token loading: fast first paint (25) + background (4×250)
    useEffect(() => {
        if (!isOpen) return;

        let cancelled = false;

        const fetchPage = async (page: number, pageSize: number): Promise<Token[]> => {
            const res = await fetch(`/api/tokens?chain=${chainName}&page=${page}&pageSize=${pageSize}`);
            if (!res.ok) return [];
            const data = await res.json();
            return (data as any[]).map(t => mapToken(t, chainName, chainId));
        };

        const loadTokens = async () => {
            setIsLoading(true);
            setIsLoadingMore(false);
            setError('');
            setTokens([]);
            setTotalLoaded(0);

            try {
                // ── Phase 1: First 25 tokens (instant) ──────────────────────
                const initial = await fetchPage(1, 25);
                if (cancelled) return;
                setTokens(initial);
                setTotalLoaded(initial.length);
                setIsLoading(false);

                // ── Phase 2: Background load 4 pages of 250 ─────────────────
                setIsLoadingMore(true);
                const seen = new Set<string>(initial.map(t => t.address.toLowerCase()));
                let accumulated: Token[] = [];

                for (let page = 1; page <= 4; page++) {
                    if (cancelled) break;
                    const batch = await fetchPage(page, 250);
                    if (cancelled) break;

                    for (const t of batch) {
                        const key = t.address.toLowerCase();
                        if (!seen.has(key)) {
                            seen.add(key);
                            accumulated.push(t);
                        }
                    }

                    // Page 1: replace initial 25 with full 250
                    if (page === 1) {
                        accumulated = batch;
                        seen.clear();
                        batch.forEach(t => seen.add(t.address.toLowerCase()));
                    }

                    if (!cancelled) {
                        setTokens([...accumulated]);
                        setTotalLoaded(accumulated.length);
                    }
                }
            } catch (err) {
                if (!cancelled) {
                    console.error('Error fetching tokens:', err);
                    setError('Failed to load tokens. Please try again.');
                    setIsLoading(false);
                }
            } finally {
                if (!cancelled) setIsLoadingMore(false);
            }
        };

        loadTokens();
        return () => { cancelled = true; };
    }, [isOpen, chainName]);

    if (!isOpen) return null;

    const filteredTokens = tokens.filter(t =>
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.symbol.toLowerCase().includes(search.toLowerCase()) ||
        t.address.toLowerCase().includes(search.toLowerCase())
    );

    const searchPlaceholder =
        chainName === 'solana' ? 'Search name or paste address' :
        chainName === 'tron'   ? 'Search name or paste TRC20 address' :
        'Search name or paste address';

    const ecosystemLabel =
        chainName === 'solana' ? '🟣 Solana' :
        chainName === 'tron'   ? '🔴 Tron' :
        '';

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <h2>Select a token</h2>
                        {ecosystemLabel && (
                            <span style={{
                                fontSize: '11px',
                                padding: '2px 8px',
                                borderRadius: '12px',
                                background: 'rgba(255,255,255,0.08)',
                                color: '#9ca3af',
                                fontWeight: 500,
                            }}>
                                {ecosystemLabel}
                            </span>
                        )}
                    </div>
                    <button className="close-button" onClick={onClose}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                </div>

                <div className="modal-body">
                    <div className="search-container">
                        <input
                            type="text"
                            className="search-input"
                            placeholder={searchPlaceholder}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            autoFocus
                        />
                    </div>

                    <div className="token-list">
                        {/* Loading inicial */}
                        {isLoading && (
                            <div className="loading-container">Loading tokens...</div>
                        )}

                        {/* Error */}
                        {error && (
                            <div className="loading-container" style={{ color: '#ef4444' }}>
                                {error}
                            </div>
                        )}

                        {/* Lista de tokens */}
                        {!isLoading && !error && filteredTokens.map((token, i) => (
                            <div key={`${token.address}-${i}`} className="token-item" onClick={() => onSelect(token)}>
                                <div className="token-info">
                                    <div className="token-icon">
                                        {token.logoURI ? (
                                            <img
                                                src={token.logoURI}
                                                alt={token.symbol}
                                                width="36"
                                                height="36"
                                                onError={(e) => {
                                                    e.currentTarget.style.display = 'none';
                                                    e.currentTarget.parentElement!.textContent = token.symbol[0];
                                                }}
                                            />
                                        ) : (
                                            token.symbol[0]
                                        )}
                                    </div>
                                    <div className="token-details">
                                        <span className="token-name">{token.name}</span>
                                        <span className="token-symbol">{token.symbol}</span>
                                    </div>
                                </div>
                                {token.price && token.price > 0 && (
                                    <div style={{ textAlign: 'right', fontSize: '14px' }}>
                                        <div style={{ fontWeight: '500' }}>${token.price.toFixed(token.price >= 1 ? 2 : 6)}</div>
                                        {token.priceChange24h !== undefined && token.priceChange24h !== 0 && (
                                            <div style={{
                                                fontSize: '11px',
                                                color: token.priceChange24h >= 0 ? '#22c55e' : '#ef4444',
                                                marginTop: '2px'
                                            }}>
                                                {token.priceChange24h >= 0 ? '+' : ''}{token.priceChange24h.toFixed(2)}%
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}

                        {/* Loading more */}
                        {isLoadingMore && !search && (
                            <div style={{
                                textAlign: 'center',
                                padding: '8px',
                                fontSize: '12px',
                                color: '#6b7280',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px',
                            }}>
                                <span style={{
                                    width: '12px', height: '12px',
                                    border: '2px solid #6b7280',
                                    borderTopColor: 'transparent',
                                    borderRadius: '50%',
                                    display: 'inline-block',
                                    animation: 'spin 0.8s linear infinite',
                                }} />
                                Loading more... ({totalLoaded})
                            </div>
                        )}

                        {/* Sin resultados */}
                        {!isLoading && !error && filteredTokens.length === 0 && !isAddress && (
                            <div className="loading-container">No tokens found</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TokenModal;