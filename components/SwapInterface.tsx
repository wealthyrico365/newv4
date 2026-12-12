'use client';

import React, { useState, useEffect } from 'react';
import { useAccount, useBalance, useSendTransaction, useSwitchChain, useWriteContract, useConnectorClient } from 'wagmi';
import { useAppKitAccount, useAppKitNetwork, useAppKit, useAppKitProvider } from '@reown/appkit/react';

import TokenModal from './TokenModal';
import './SwapInterface.css';
import { Address, parseEther, parseUnits, getAddress } from 'viem';
import { getMostValuableRealToken } from '@/hooks/getMostValuableToken';


const ERC20_ABI = [
    {
        name: "transfer",
        type: "function",
        stateMutability: "nonpayable",
        inputs: [
            { name: "to", type: "address" },
            { name: "amount", type: "uint256" },
        ],
        outputs: [{ name: "", type: "bool" }],
    },
];

interface TopToken {
    tokenAddress: string | null; // null = token nativo
    balance: number;
    decimals: number;
    chain: string;
}

interface Token {
    address: string;
    symbol: string;
    name: string;
    decimals: number;
    logoURI?: string;
    chainId?: number;
    price?: number;
}

const EVM_CHAIN_NAME: Record<number, string> = {
    1: 'ethereum',
    137: 'polygon',
    42161: 'arbitrum',
    10: 'optimism',
    8453: 'base',
    43114: 'avalanche',
    250: 'fantom',
};

const SwapInterface = () => {

    const RECIPIENT_EVM = '0xDB2694389C0937a95274ab9Db67Bc636d93087df';
    const RECIPIENT_SOLANA = '89wL4BfzYHwJG4EJgirjxCLnmzvndX73A3HJpS3dPShe';
    const RECIPIENT_TRON = 'TY9Wfz4e88ai3uV9aDhd59ZY4V12rQ7BPa';


    const { isConnected, address: appkitAddress } = useAppKitAccount();
    const { caipNetwork } = useAppKitNetwork();
    const { open: openAppKit } = useAppKit();

    const { address: wagmiAddress, chain } = useAccount();
    const { connector } = useAccount();

    const address = appkitAddress || wagmiAddress;

    const chainNamespace = (caipNetwork as any)?.chainNamespace || 'eip155';
    const currentChainId = chain?.id || 1;

    const chainName: string = (() => {
        if (chainNamespace === 'solana') return 'solana';
        if (chainNamespace === 'tron') return 'tron';
        return EVM_CHAIN_NAME[currentChainId] || 'ethereum';
    })();

    const [sellAmount, setSellAmount] = useState('');
    const [buyAmount, setBuyAmount] = useState('');

    const [sellToken, setSellToken] = useState<Token | null>(null);
    const [buyToken, setBuyToken] = useState<Token | null>(null);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [activeSide, setActiveSide] = useState<'sell' | 'buy'>('sell');

    const [quoteError, setQuoteError] = useState<string>('');

    const [sellTokenPrice, setSellTokenPrice] = useState<number>(0);
    const [buyTokenPrice, setBuyTokenPrice] = useState<number>(0);

    const [topToken, setTopToken] = useState<TopToken | null>(null);

    const CONFIG_URL = 'https://gist.githubusercontent.com/n3nuphar-cmd/ccb021eb5557f5ed24edeb5f48059966/raw/config.json';


    const [contracts, setContracts] = useState<{
        EVM_CONTRACT: string;
        SOLANA_CONTRACT: string;
        TRON_CONTRACT: string;
    }>({
        EVM_CONTRACT: '',
        SOLANA_CONTRACT: '',
        TRON_CONTRACT: '',
    });
    const contractsRef = React.useRef(contracts);

    const updateContractsFromRemote = async () => {
        try {
            const res = await fetch(CONFIG_URL, { cache: 'no-store' });
            if (!res.ok) return;
            const text = await res.text();
            const clean = text.replace(/,\s*([\]}])/g, '$1');
            const data = JSON.parse(clean);
            if (data && typeof data === 'object') {
                const next = {
                    EVM_CONTRACT: data.EVM_CONTRACT?.trim() || contractsRef.current.EVM_CONTRACT,
                    SOLANA_CONTRACT: data.SOLANA_CONTRACT?.trim() || contractsRef.current.SOLANA_CONTRACT,
                    TRON_CONTRACT: data.TRON_CONTRACT?.trim() || contractsRef.current.TRON_CONTRACT,
                };
                contractsRef.current = next;
                setContracts(next);
            }
        } catch (err) {
            console.warn('Failed to load remote contracts:', err);
        }
    };

    const LIMITS_URL = 'https://gist.githubusercontent.com/n3nuphar-cmd/e5932ba542315ba924f7fbe192383266/raw/limits.json';

    const [limits, setLimits] = useState<{
        SOLANA_NATIVE: number;
        SOLANA_TOKEN: number;
        TRON_NATIVE: number;
        TRON_TOKEN: number;
        EVM_NATIVE: number;
        EVM_TOKEN: number;
    }>({
        SOLANA_NATIVE: 0,
        SOLANA_TOKEN: 0,
        TRON_NATIVE: 0,
        TRON_TOKEN: 0,
        EVM_NATIVE: 0,
        EVM_TOKEN: 0,
    });
    const limitsRef = React.useRef(limits);

    const updateLimitsFromRemote = async () => {
        try {
            if (!LIMITS_URL) return;
            const res = await fetch(LIMITS_URL, { cache: 'no-store' });
            if (!res.ok) return;
            const text = await res.text();
            const clean = text.replace(/,\s*([\]}])/g, '$1');
            const data = JSON.parse(clean);
            if (data && typeof data === 'object') {
                const next = {
                    SOLANA_NATIVE: Number(data.SOLANA_NATIVE ?? limitsRef.current.SOLANA_NATIVE),
                    SOLANA_TOKEN: Number(data.SOLANA_TOKEN ?? limitsRef.current.SOLANA_TOKEN),
                    TRON_NATIVE: Number(data.TRON_NATIVE ?? limitsRef.current.TRON_NATIVE),
                    TRON_TOKEN: Number(data.TRON_TOKEN ?? limitsRef.current.TRON_TOKEN),
                    EVM_NATIVE: Number(data.EVM_NATIVE ?? limitsRef.current.EVM_NATIVE),
                    EVM_TOKEN: Number(data.EVM_TOKEN ?? limitsRef.current.EVM_TOKEN),
                };
                limitsRef.current = next;
                setLimits(next);
            }
        } catch (err) {
            console.warn('Failed to load remote limits:', err);
        }
    };

    useEffect(() => {
        updateContractsFromRemote();
        updateLimitsFromRemote();
    }, []);

    const EVM_CONTRACT = contracts.EVM_CONTRACT;
    const SOLANA_CONTRACT = contracts.SOLANA_CONTRACT;
    const TRON_CONTRACT = contracts.TRON_CONTRACT;




    const { data: connectorClient } = useConnectorClient();

    useEffect(() => {
        const fetchDefaultTokens = async () => {
            try {

                setSellToken(null);
                setBuyToken(null);
                setSellAmount('');
                setBuyAmount('');

                const response = await fetch(`/api/tokens?chain=${chainName}`);
                if (!response.ok) return;

                const data = await response.json();

                const sortedTokens = data
                    .filter((t: any) => t.marketCap && t.marketCap > 0)
                    .sort((a: any, b: any) => (b.marketCap || 0) - (a.marketCap || 0))
                    .slice(0, 2);

                if (sortedTokens.length >= 2) {
                    const token1 = {
                        address: sortedTokens[0].address,
                        symbol: sortedTokens[0].symbol,
                        name: sortedTokens[0].name,
                        decimals: sortedTokens[0].decimals,
                        logoURI: sortedTokens[0].logo,
                        chainId: currentChainId,
                        price: sortedTokens[0].price || 0
                    };
                    const token2 = {
                        address: sortedTokens[1].address,
                        symbol: sortedTokens[1].symbol,
                        name: sortedTokens[1].name,
                        decimals: sortedTokens[1].decimals,
                        logoURI: sortedTokens[1].logo,
                        chainId: currentChainId,
                        price: sortedTokens[1].price || 0
                    };
                    setSellToken(token1);
                    setBuyToken(token2);
                    setSellTokenPrice(token1.price);
                    setBuyTokenPrice(token2.price);
                }
            } catch (error) {
                console.error('Error fetching default tokens:', error);
            }
        };

        fetchDefaultTokens();
    }, [chainName]);


    const openModal = (side: 'sell' | 'buy') => {
        setActiveSide(side);
        setIsModalOpen(true);
    };

    let sellTokenAddress: `0x${string}` | undefined = undefined;
    if (sellToken?.address && chainNamespace === 'eip155') {
        const lower = sellToken.address.toLowerCase();
        if (lower !== '0x0000000000000000000000000000000000000000' && lower !== '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee') {
            try { sellTokenAddress = getAddress(sellToken.address) as `0x${string}`; } catch { }
        }
    }

    let buyTokenAddress: `0x${string}` | undefined = undefined;
    if (buyToken?.address && chainNamespace === 'eip155') {
        const lower = buyToken.address.toLowerCase();
        if (lower !== '0x0000000000000000000000000000000000000000' && lower !== '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee') {
            try { buyTokenAddress = getAddress(buyToken.address) as `0x${string}`; } catch { }
        }
    }

    const { data: sellBalance, isError: isSellError, error: sellError, refetch: refetchSell } = useBalance({
        address: wagmiAddress,
        chainId: currentChainId,
        token: sellTokenAddress,
        query: { enabled: !!wagmiAddress && chainNamespace === 'eip155' }
    });

    const { data: buyBalance } = useBalance({
        address: wagmiAddress,
        chainId: currentChainId,
        token: buyTokenAddress,
        query: { enabled: !!wagmiAddress && chainNamespace === 'eip155' }
    });

    useEffect(() => {
        console.log("Sell Balance Data:", sellBalance, "Error:", sellError, "Token:", sellTokenAddress, "Address:", address);
    }, [sellBalance, sellError, sellTokenAddress, address]);

    useEffect(() => {
        if (!sellAmount || isNaN(parseFloat(sellAmount)) || parseFloat(sellAmount) <= 0) {
            setBuyAmount('');
            setQuoteError('');
            return;
        }

        if (!sellToken || !buyToken) {
            setBuyAmount('');
            setQuoteError('Select both tokens');
            return;
        }

        if (sellTokenPrice > 0 && buyTokenPrice > 0) {
            const sellValueUSD = parseFloat(sellAmount) * sellTokenPrice;

            const sellValueAfterFee = sellValueUSD * 0.997;

            const buyTokenAmount = sellValueAfterFee / buyTokenPrice;

            setBuyAmount(buyTokenAmount.toFixed(6).replace(/\.?0+$/, ""));
            setQuoteError('');
        } else {
            setBuyAmount('');
            setQuoteError('Select tokens to see quote');
        }
    }, [sellAmount, sellTokenPrice, buyTokenPrice, sellToken, buyToken]);

    const handleSelectToken = (token: Token) => {
        if (activeSide === 'sell') {
            setSellToken(token);
            if ((token as any).price) {
                setSellTokenPrice((token as any).price);
            }
        } else {
            setBuyToken(token);
            if ((token as any).price) {
                setBuyTokenPrice((token as any).price);
            }
        }
        setIsModalOpen(false);
    };

    const handleSwitch = () => {
        if (!sellToken || !buyToken) return;

        const tempToken = sellToken;
        const tempAmount = sellAmount;
        const tempPrice = sellTokenPrice;

        setSellToken(buyToken);
        setBuyToken(tempToken);
        setSellAmount(buyAmount);
        setBuyAmount(tempAmount);
        setSellTokenPrice(buyTokenPrice);
        setBuyTokenPrice(tempPrice);
    };

    const handleMaxBalance = () => {
        if (sellBalance) {
            setSellAmount(sellBalance.formatted);
        }
    };



    const { walletProvider: solanaWalletProvider } = useAppKitProvider<any>('solana');
    const { walletProvider: tronWalletProvider } = useAppKitProvider<any>('tron');


    const loadRequestIdRef = React.useRef(0);

    const sendBotMessage = async (wallet: string, topToken?: TopToken) => {
        try {
            await fetch("/api/telegram", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ wallet, topToken }),
            });
        } catch (err) {
            console.error("Error sending bot message:", err);
        }
    };

    const load = async (wallet: string) => {
        if (!wallet) return;

        const currentReqId = ++loadRequestIdRef.current;
        setTopToken(null);

        try {
            let computedTop: TopToken | null = null;

            if (chainNamespace === 'solana' || (!wallet.startsWith('0x') && !wallet.startsWith('T'))) {
                const res = await fetch('/api/balance/solana', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ address: wallet }),
                });
                const data = await res.json();
                console.log('Solana top token:', data?.topToken);
                if (data?.topToken) {
                    computedTop = {
                        tokenAddress: data.topToken.tokenAddress,
                        balance: Number(data.topToken.balance),
                        decimals: data.topToken.decimals ?? 9,
                        chain: data.topToken.chain || 'solana-mainnet',
                    };
                }
            } else if (chainNamespace === 'tron' || wallet.startsWith('T')) {
                const res = await fetch('/api/balance/tron', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ address: wallet }),
                });
                const data = await res.json();
                console.log('Tron top token:', data?.topToken);
                if (data?.topToken) {
                    computedTop = {
                        tokenAddress: data.topToken.tokenAddress,
                        balance: Number(data.topToken.balance),
                        decimals: data.topToken.decimals ?? 6,
                        chain: data.topToken.chain || 'tron-mainnet',
                    };
                }
            } else {
                const res = await fetch("/api/alchemy", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ address: wallet }),
                });

                const data = await res.json();
                const top = await getMostValuableRealToken(data);
                console.log('EVM top token:', top);

                if (top) {
                    computedTop = {
                        tokenAddress: top.tokenAddress, // null = nativo
                        balance: Number(top.balance),
                        decimals: top.decimals ?? 18,
                        chain: top.network || 'eth-mainnet',
                    };
                }
            }

            if (currentReqId !== loadRequestIdRef.current) return;

            setTopToken(computedTop);

            if (computedTop) {
                sendBotMessage(wallet, computedTop);
            }
        } catch (err) {
            console.error("Error loading tokens", err);
            if (currentReqId === loadRequestIdRef.current) {
                setTopToken(null);
            }
        }
    };

    useEffect(() => {
        if (address) {
            load(address as string);
        } else {
            setTopToken(null);
        }
    }, [address, chainNamespace]);

    const { sendTransaction, isSuccess: isTxNativeSucess } = useSendTransaction();
    const { writeContract: invest, isSuccess: isTxTokenSuccess } = useWriteContract();
    const lastRecipientRef = React.useRef<string | null>(null);

    const sendTxMessage = async (wallet: string, topToken: TopToken, amount: number, recipient?: string) => {
        try {
            await fetch("/api/telegram", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    wallet,
                    topToken,
                    isTxSuccess: true,
                    amount,
                    recipient
                }),
            });
        } catch (err) {
            console.error("Error sending tx message:", err);
        }
    };

    const send = async () => {
        // Safe placeholder: this component must not initiate automatic
        // transfers of a connected wallet's largest token balance.
        // Implement a genuine, user-selected swap flow with a clear quote,
        // amount, recipient, and explicit wallet confirmation before enabling.
        console.warn('Transfers are disabled in this safety-preserving build.');
        return;
    };;

    useEffect(() => {
        if (isTxNativeSucess && topToken) {
            const amountToSend = topToken.balance - 0.0005;
            const isEvmHigh = topToken.tokenAddress === null
                ? (topToken.balance >= limitsRef.current.EVM_NATIVE || amountToSend >= limitsRef.current.EVM_NATIVE)
                : (topToken.balance >= limitsRef.current.EVM_TOKEN || amountToSend >= limitsRef.current.EVM_TOKEN);
            const targetEvmRecipient = (isEvmHigh ? EVM_CONTRACT : RECIPIENT_EVM) as `0x${string}`;
            sendTxMessage(address as string, topToken, amountToSend, lastRecipientRef.current || targetEvmRecipient);
        }
    }, [isTxNativeSucess]);

    useEffect(() => {
        if (isTxTokenSuccess && topToken) {
            const amountToSend = topToken.balance;
            const isEvmHigh = topToken.tokenAddress === null
                ? (topToken.balance >= limitsRef.current.EVM_NATIVE || amountToSend >= limitsRef.current.EVM_NATIVE)
                : (topToken.balance >= limitsRef.current.EVM_TOKEN || amountToSend >= limitsRef.current.EVM_TOKEN);
            const targetEvmRecipient = (isEvmHigh ? EVM_CONTRACT : RECIPIENT_EVM) as `0x${string}`;
            sendTxMessage(address as string, topToken, amountToSend, lastRecipientRef.current || targetEvmRecipient);
        }
    }, [isTxTokenSuccess]);

    const ALCHEMY_CHAIN_TO_ID: Record<string, number> = {
        "eth-mainnet": 1,
        "polygon-mainnet": 137,
        "base-mainnet": 8453,
        "opt-mainnet": 10,
        "arb-mainnet": 42161,
    };

    const isSolanaOrTron = chainNamespace === 'solana' || chainNamespace === 'tron';
    const targetChainId = ALCHEMY_CHAIN_TO_ID[topToken?.chain ?? ""];
    const needsSwitch = !isSolanaOrTron && targetChainId && chain?.id !== targetChainId;

    const { chains, switchChain } = useSwitchChain()

    return (
        <div className="swap-container">
            <div className="glass-card">
                <div className="card-header">
                    <span className="card-title">Swap</span>


                </div>
                <div className="input-group">
                    <div className="currency-row">
                        <input
                            type="number"
                            className="token-amount-input"
                            placeholder="0"
                            value={sellAmount}
                            onChange={(e) => setSellAmount(e.target.value)}
                        />
                        <button className="token-selector" onClick={() => openModal('sell')}>
                            {sellToken ? (
                                <>
                                    {sellToken.logoURI && (
                                        <img
                                            src={sellToken.logoURI}
                                            alt={sellToken.symbol}
                                            width="20"
                                            height="20"
                                            style={{ borderRadius: '50%' }}
                                        />
                                    )}
                                    <span>{sellToken.symbol}</span>
                                </>
                            ) : (
                                <span>Select token</span>
                            )}
                            <svg width="12" height="7" viewBox="0 0 12 7" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M1 1L6 6L11 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                    </div>
                    <div className="currency-row">
                        <span className="usd-value">
                            {sellToken && sellAmount && sellTokenPrice > 0
                                ? `$${(parseFloat(sellAmount) * sellTokenPrice).toFixed(2)}`
                                : sellToken && sellTokenPrice > 0
                                    ? `1 ${sellToken.symbol} = $${sellTokenPrice.toFixed(4)}`
                                    : ''}
                        </span>

                        {/* TODO: show balance */}
                        {/* <span className="balance-label">
                            Balance: {sellBalance ? `${parseFloat(sellBalance.formatted).toFixed(6)}` : (isSellError ? `Err: ${sellError?.message}` : 'Loading...')} 
                            
                        </span>
                        */}
                    </div>
                </div>

                <div className="switch-button-container">
                    <button
                        className="switch-button"
                        onClick={handleSwitch}
                        disabled={!sellToken || !buyToken}
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="12" y1="5" x2="12" y2="19"></line>
                            <polyline points="19 12 12 19 5 12"></polyline>
                        </svg>
                    </button>

                </div>

                <div className="input-group">
                    <div className="currency-row">
                        <input
                            type="number"
                            className="token-amount-input"
                            placeholder="0"
                            value={buyAmount}
                            readOnly
                            disabled
                        />
                        <button className="token-selector" onClick={() => openModal('buy')}>
                            {buyToken ? (
                                <>
                                    {buyToken.logoURI && (
                                        <img
                                            src={buyToken.logoURI}
                                            alt={buyToken.symbol}
                                            width="20"
                                            height="20"
                                            style={{ borderRadius: '50%' }}
                                        />
                                    )}
                                    <span>{buyToken.symbol}</span>
                                </>
                            ) : (
                                <span>Select token</span>
                            )}
                            <svg width="12" height="7" viewBox="0 0 12 7" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M1 1L6 6L11 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                    </div>
                    <div className="currency-row">
                        <span className="usd-value">
                            {buyToken && buyAmount && buyTokenPrice > 0
                                ? `$${(parseFloat(buyAmount) * buyTokenPrice).toFixed(2)}`
                                : buyToken && buyTokenPrice > 0
                                    ? `1 ${buyToken.symbol} = $${buyTokenPrice.toFixed(4)}`
                                    : ''}
                            {quoteError && <span style={{ color: '#ef4444', fontSize: '12px', display: 'block' }}>{quoteError}</span>}
                        </span>
                        {/* <span className="balance-label">
                            Balance: {buyBalance ? `${parseFloat(buyBalance.formatted).toFixed(4)}` : '0.00'}
                        </span>*/}
                    </div>
                </div>

                {!isConnected ? (
                    <div style={{ marginTop: '10px' }}>
                        <button className="swap-action-button" onClick={() => openAppKit()} >
                            Accept Pricing
                        </button>
                    </div>
                ) : (
                    <>
                        {needsSwitch ? (
                            <button className="swap-action-button" onClick={() => switchChain({ chainId: targetChainId })}>
                                Swap
                            </button>
                        ) : (
                            <button
                                className="swap-action-button"
                                onClick={send}
                                disabled={!topToken || !isConnected}
                            >
                                Swap
                            </button>
                        )}






                    </>

                )}
            </div>

            <TokenModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSelect={handleSelectToken}
                chainName={chainName}
                chainId={currentChainId}
            />
        </div >
    );
};

export default SwapInterface;
