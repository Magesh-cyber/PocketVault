import { NextResponse } from "next/server";
import { scanSolanaWallet } from "@/lib/coingecko";
import { isValidSolanaAddress } from "@/lib/solana";

export async function GET(
  _request: Request,
  context: { params: Promise<{ address: string }> }
) {
  const { address } = await context.params;

  if (!isValidSolanaAddress(address)) {
    return NextResponse.json(
      { error: "Invalid Solana wallet address." },
      { status: 400 }
    );
  }

  try {
    const result = await scanSolanaWallet(address);

    // Enforce minimum liquidity ($1,000 pool reserve) and $1.00 value floor
    const eligibleTokens = result.eligibleTokens.filter(
      (token) =>
        token.valueUsd >= 1.0 &&
        token.totalReserveInUsd !== null &&
        token.totalReserveInUsd >= 1000
    );
    const demotedTokens = result.eligibleTokens
      .filter(
        (token) =>
          token.valueUsd < 1.0 ||
          token.totalReserveInUsd === null ||
          token.totalReserveInUsd < 1000
      )
      .map((token) => ({
        ...token,
        liquidityLabel:
          token.totalReserveInUsd !== null && token.totalReserveInUsd < 1000
            ? "Thin Liquidity (<$1K)"
            : token.liquidityLabel,
        filterReason:
          token.filterReason ||
          "Thin DEX pool liquidity (< $1,000) — hidden to protect you from slippage.",
      }));

    const filteredTokens = [...result.filteredTokens, ...demotedTokens];
    const rawEligibleTotal = Number(
      eligibleTokens.reduce((sum, t) => sum + t.valueUsd, 0).toFixed(2)
    );
    const totalValueUsd = Math.max(result.totalValueUsd, rawEligibleTotal);
    const eligibleTotalUsd = Math.min(rawEligibleTotal, totalValueUsd);

    return NextResponse.json({
      ...result,
      totalValueUsd,
      eligibleTotalUsd,
      eligibleTokens,
      filteredTokens,
    });
  } catch (error) {
    console.error(`Error in GET /api/wallet/${address}:`, error);
    return NextResponse.json(
      { error: "Unable to scan Solana wallet balances right now." },
      { status: 500 }
    );
  }
}
