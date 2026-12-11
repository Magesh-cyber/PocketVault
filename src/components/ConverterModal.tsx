"use client";

import React, { useMemo, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  buildBuyConvertTransaction,
  getSolanaExplorerTxUrl,
} from "@/lib/solana";
import type {
  RwaAssetQuote,
  WalletScanResponse,
  WalletTokenItem,
} from "@/lib/types";

interface ConverterModalProps {
  onClose: () => void;
  assets: RwaAssetQuote[];
  selectedAsset: RwaAssetQuote | null;
  walletScan: WalletScanResponse | null;
  initialSourceToken?: WalletTokenItem | null;
}

const PRESET_USD_AMOUNTS = [5, 10, 25];

export function ConverterModal({
  onClose,
  assets,
  selectedAsset,
  walletScan,
  initialSourceToken,
}: ConverterModalProps) {
  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction } = useWallet();
  const { setVisible: setWalletModalVisible } = useWalletModal();

  const [targetId, setTargetId] = useState<string>(
    selectedAsset?.id || assets[0]?.id || "gold"
  );
  const [sourceSymbol, setSourceSymbol] = useState<string>(
    initialSourceToken?.symbol ||
      walletScan?.eligibleTokens?.[0]?.symbol ||
      "SOL"
  );
  const [amountInput, setAmountInput] = useState<string>("10");
  const [submitting, setSubmitting] = useState(false);
  const [txSignature, setTxSignature] = useState<string | null>(null);
  const [txMemo, setTxMemo] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);

  const targetAsset = useMemo(
    () => assets.find((a) => a.id === targetId) ?? assets[0] ?? null,
    [assets, targetId]
  );

  const eligibleTokens = useMemo(
    () => walletScan?.eligibleTokens ?? [],
    [walletScan]
  );

  const activeSourceToken = useMemo(
    () =>
      eligibleTokens.find((t) => t.symbol === sourceSymbol) ??
      eligibleTokens[0] ??
      null,
    [eligibleTokens, sourceSymbol]
  );

  const usdAmount = useMemo(() => {
    const parsed = Number(amountInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [amountInput]);

  if (!targetAsset) return null;

  const estimatedPrice =
    targetAsset.solanaDexPriceUsd ?? targetAsset.referencePriceUsd ?? 100;
  const estimatedShares =
    estimatedPrice > 0 && usdAmount > 0 ? usdAmount / estimatedPrice : 0;

  async function handleConfirmOrder() {
    if (!targetAsset) return;
    setTxError(null);
    setTxSignature(null);

    if (!connected || !publicKey) {
      setWalletModalVisible(true);
      return;
    }

    if (usdAmount <= 0) {
      setTxError("Please enter a USD amount greater than $0.");
      return;
    }

    setSubmitting(true);
    try {
      const { transaction, memoText, blockhash, lastValidBlockHeight } =
        await buildBuyConvertTransaction({
          connection,
          payer: publicKey,
          symbol: targetAsset.ticker,
          usdAmount,
          guardStatus: targetAsset.guard.status,
        });

      const signature = await sendTransaction(transaction, connection);
      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        "confirmed"
      );

      setTxSignature(signature);
      setTxMemo(memoText);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Transaction was cancelled or failed on Devnet.";
      setTxError(
        msg.includes("Attempt to debit") || msg.includes("insufficient")
          ? "Your Devnet wallet needs a little Devnet SOL for the 0.001 SOL settlement + fee. Visit faucet.solana.com to grab free Devnet SOL."
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="converter-modal-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl bg-white border border-[#E2E8F0] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              One-Tap Dust-to-Stocks · Solana Devnet
            </span>
            <h2
              id="converter-modal-title"
              className="mt-2 text-xl font-bold text-slate-900"
            >
              Buy or Convert into {targetAsset.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Target Asset Selector */}
        <div className="mt-5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            1. Choose Real-World Asset
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {assets.map((item) => {
              const active = item.id === targetAsset.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTargetId(item.id);
                    setTxSignature(null);
                    setTxError(null);
                  }}
                  className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                    active
                      ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                      : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <div className="text-xs font-bold">{item.ticker}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {item.name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Source Balance Preview */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              2. Pay From Wallet Balance
            </label>
            <span className="text-[11px] text-slate-500">
              {connected && publicKey
                ? `Connected: ${publicKey.toBase58().slice(0, 4)}…${publicKey.toBase58().slice(-4)}`
                : walletScan?.isDemoWallet
                  ? "Previewing toly.sol"
                  : "Devnet SOL"}
            </span>
          </div>

          {eligibleTokens.length > 0 ? (
            <select
              value={activeSourceToken?.symbol || sourceSymbol}
              onChange={(e) => setSourceSymbol(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-500 focus:outline-none"
            >
              {eligibleTokens.map((t) => (
                <option key={`${t.address}-${t.symbol}`} value={t.symbol}>
                  {t.symbol} ({t.name}) — ${t.valueUsd.toFixed(2)} available
                </option>
              ))}
            </select>
          ) : (
            <div className="rounded-xl border border-[#E2E8F0] bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
              Devnet SOL settlement (0.001 SOL + SPL Memo order receipt)
            </div>
          )}
        </div>

        {/* Amount Picker */}
        <div className="mt-4">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            3. Order Amount (USD)
          </label>
          <div className="flex gap-2 mb-2.5">
            {PRESET_USD_AMOUNTS.map((preset) => {
              const selected = Number(amountInput) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmountInput(String(preset))}
                  className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition cursor-pointer ${
                    selected
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  ${preset}
                </button>
              );
            })}
            <div className="relative flex-1 min-w-[100px]">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                $
              </span>
              <input
                type="number"
                min="1"
                step="1"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                aria-label="Custom USD amount"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-6 pr-3 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Fair-Price Guard & Plain-English Summary */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Fair-Price Guard Status
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                targetAsset.guard.tone === "emerald"
                  ? "bg-emerald-100 text-emerald-800"
                  : targetAsset.guard.tone === "amber"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-rose-100 text-rose-800"
              }`}
            >
              {targetAsset.guard.tone === "emerald" ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              {targetAsset.guard.badgeLabel}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            You&apos;re placing a{" "}
            <strong className="text-slate-900">${usdAmount.toFixed(2)}</strong>{" "}
            order for{" "}
            <strong className="text-slate-900">
              ~{estimatedShares.toFixed(4)} {targetAsset.ticker}
            </strong>{" "}
            ({targetAsset.name})
            {activeSourceToken ? ` using ${activeSourceToken.symbol}` : ""}. On
            Solana Devnet, this signs a{" "}
            <strong className="text-slate-900">0.001 SOL</strong> settlement
            transfer + an on-chain SPL Memo recording{" "}
            <code className="rounded bg-white px-1 py-0.5 text-[11px] font-mono border border-slate-200">
              POCKETVAULT|BUY|{targetAsset.ticker}|${usdAmount || 10}|
              {targetAsset.guard.status}
            </code>
            .
          </p>
        </div>

        {txError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700">
            {txError}
          </div>
        )}

        {txSignature && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              Devnet Order Confirmed On-Chain!
            </div>
            {txMemo && (
              <p className="text-xs font-mono text-emerald-900 bg-white/80 rounded-lg px-2.5 py-1.5 border border-emerald-200 break-all">
                SPL Memo: {txMemo}
              </p>
            )}
            <a
              href={getSolanaExplorerTxUrl(txSignature)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition"
            >
              View on Solana Explorer
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* Primary Action Button */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmOrder}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Waiting for Wallet Signature…
              </>
            ) : connected && publicKey ? (
              `Sign & Execute on Solana Devnet`
            ) : (
              `Connect Solana Wallet to Sign on Devnet`
            )}
          </button>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Solana Devnet · SPL Memo verified</span>
            <a
              href="https://www.coingecko.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-500 hover:text-emerald-700 font-medium"
            >
              Data provided by CoinGecko
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
