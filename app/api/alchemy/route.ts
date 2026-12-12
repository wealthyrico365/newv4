import { NextResponse } from "next/server";

const ALCHEMY_URL = `https://api.g.alchemy.com/data/v1/7U-KI3WziCi1aDqgyWpH_mrQmiDPLWRJ/assets/tokens/by-address`;

export async function POST(req: Request) {
  const { address } = await req.json();

  const res = await fetch(ALCHEMY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      addresses: [
        {
          address,
          networks: [
            "eth-mainnet",
            "polygon-mainnet",
            "base-mainnet",
            "opt-mainnet",
            "arb-mainnet",
          ],
        },
      ],
    }),
  });

  const data = await res.json();

  return NextResponse.json(data);
}
