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
    return NextResponse.json(result);
  } catch (error) {
    console.error(`Error in GET /api/wallet/${address}:`, error);
    return NextResponse.json(
      { error: "Unable to scan Solana wallet balances right now." },
      { status: 500 }
    );
  }
}
