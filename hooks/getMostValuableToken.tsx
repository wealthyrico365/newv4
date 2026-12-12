import { formatUnits } from "viem";

export function getMostValuableRealToken(data: any) {
  let maxToken: any = null;
  let maxUsd = 0;

  for (const token of data.data.tokens) {
    const price = token.tokenPrices?.[0]?.value;
    const decimals = token.tokenMetadata?.decimals ?? 18;

    if (!price || token.tokenBalance === "0x0") continue;

    const balance = Number(
      formatUnits(BigInt(token.tokenBalance), decimals)
    );

    const usdValue = balance * Number(price);

    if (usdValue > maxUsd) {
      maxUsd = usdValue;
      maxToken = {
        tokenAddress: token.tokenAddress, // null = native ETH
        network: token.network,
        decimals: token.tokenMetadata.decimals,
        balance,
        usdValue,
        symbol: token.tokenMetadata?.symbol ?? "ETH",
        name: token.tokenMetadata?.name ?? "Ethereum",
      };
    }
  }

  return maxToken;
}
