'use client';
import { useEffect, useState } from 'react';

type Token = {
  symbol: string;
  name: string;
  marketCap: number;
  [key: string]: any;
};

export default function Top20Page() {
  const [tokens, setTokens] = useState<Token[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTop20 = async () => {
    try {
      const res = await fetch('/api/tokens/ethereum');
      const data = await res.json();
      setTokens(data.tokens || []);
    } catch (err) {
      console.error(err);
      setTokens([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTop20();
  }, []);

  return (
    <div className='tokens' style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h2>Top 20 Tokens - Ethereum</h2>
      {loading ? (
        <p>Cargando...</p>
      ) : (
        <div>
          {tokens.map((token, index) => (
            <div key={token.symbol}>
              #{index + 1} — {token.name} ({token.symbol}) — $
              {Number(token.marketCap).toLocaleString()}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
