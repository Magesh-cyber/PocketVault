import {
  Connection,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import type { FairPriceStatus } from "./types";

export const DEMO_WALLET_ADDRESS = "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY";

export const SPL_MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);

/** Devnet settlement vault address (valid on-curve Ed25519 public key) */
export const POCKETVAULT_DEVNET_VAULT = new PublicKey(
  "CF5DiXc521MvJ6a74r3XfttWrcks2hhCGg1xWyKV5Kou"
);

/** 0.001 SOL in lamports (above the 0-byte rent-exempt minimum) */
export const DEVNET_SETTLEMENT_LAMPORTS = 1_000_000;

export function getSolanaRpcEndpoint(): string {
  return (
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
    "https://api.devnet.solana.com"
  );
}

export function getSolanaCluster(): string {
  return process.env.NEXT_PUBLIC_SOLANA_CLUSTER?.trim() || "devnet";
}

export function getSolanaExplorerTxUrl(signature: string): string {
  const cluster = getSolanaCluster();
  const suffix = cluster === "mainnet-beta" ? "" : `?cluster=${encodeURIComponent(cluster)}`;
  return `https://explorer.solana.com/tx/${encodeURIComponent(signature)}${suffix}`;
}

export function formatPocketVaultMemo(params: {
  symbol: string;
  usdAmount: number;
  guardStatus: FairPriceStatus;
}): string {
  const cleanAmount = Number.isFinite(params.usdAmount)
    ? params.usdAmount.toFixed(2).replace(/\.00$/, "")
    : "10";
  return `POCKETVAULT|BUY|${params.symbol}|$${cleanAmount}|${params.guardStatus}`;
}

/**
 * Builds a VersionedTransaction (v0) combining a 0.001 SOL Devnet settlement transfer
 * and an SPL Memo instruction recording the PocketVault order & Fair-Price Guard status.
 *
 * Uses VersionedTransaction so `.serialize()` is synchronous across both
 * `@solana/actions` (`createPostResponse`) and `@solana/wallet-adapter-react`
 * (`sendTransaction`) with `@solana/web3.js` v3.
 */
export async function buildBuyConvertTransaction(params: {
  connection: Connection;
  payer: PublicKey;
  symbol: string;
  usdAmount: number;
  guardStatus: FairPriceStatus;
  destination?: PublicKey;
}) {
  const destination = params.destination ?? POCKETVAULT_DEVNET_VAULT;
  const memoText = formatPocketVaultMemo({
    symbol: params.symbol,
    usdAmount: params.usdAmount,
    guardStatus: params.guardStatus,
  });

  const transferIx = SystemProgram.transfer({
    fromPubkey: params.payer,
    toPubkey: destination,
    lamports: DEVNET_SETTLEMENT_LAMPORTS,
  });

  const memoIx = new TransactionInstruction({
    programId: SPL_MEMO_PROGRAM_ID,
    keys: [{ pubkey: params.payer, isSigner: true, isWritable: true }],
    data: new TextEncoder().encode(memoText),
  });

  const { blockhash, lastValidBlockHeight } =
    await params.connection.getLatestBlockhash("confirmed");

  const messageV0 = new TransactionMessage({
    payerKey: params.payer,
    recentBlockhash: blockhash,
    instructions: [transferIx, memoIx],
  }).compileToV0Message();

  const transaction = new VersionedTransaction(messageV0);

  return {
    transaction,
    memoText,
    blockhash,
    lastValidBlockHeight: Number(lastValidBlockHeight),
  };
}

export function isValidSolanaAddress(address: string): boolean {
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}
