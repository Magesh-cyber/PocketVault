"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import {
  AlertTriangle,
  ArrowDown,
  Check,
  CheckCircle2,
  Copy,
  Droplets,
  ExternalLink,
  Loader2,
  Share2,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
  Zap,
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

export type TicketMode = "buy" | "sweep" | "blink";

interface DemoSimulationReceipt {
  memo: string;
  assetTicker: string;
  assetName: string;
  sourceSymbol: string;
  usdAmount: number;
  estimatedOutput: number;
  spreadText: string;
  guardLabel: string;
  timestamp: string;
}

interface LiveBlinkMetadata {
  icon: string;
  title: string;
  description: string;
  label: string;
  actions: Array<{
    label: string;
    href: string;
  }>;
}

interface OrderTicketPanelProps {
  selectedAsset: RwaAssetQuote;
  mode: TicketMode;
  onModeChange: (mode: TicketMode) => void;
  walletScan: WalletScanResponse | null;
  walletLoading: boolean;
  selectedSourceSymbol: string;
  onSelectSourceSymbol: (symbol: string) => void;
  amountInput: string;
  onAmountInputChange: (val: string) => void;
  onCopyBlink: (asset: RwaAssetQuote) => void;
  onPreviewDemoWallet: () => void;
  onClearPreview: () => void;
  isBlinkCopied: boolean;
}

const QUICK_AMOUNTS = [10, 25, 50];

function formatWholeUsd(val: number): string {
  return `$${Math.round(val).toLocaleString("en-US")}`;
}

function formatShortAddress(address: string): string {
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

function formatSpreadStatusCopy(asset: RwaAssetQuote): string {
  const { guard } = asset;
  const spread =
    guard.spreadPct !== null
      ? `${guard.spreadPct >= 0 ? "+" : ""}${guard.spreadPct.toFixed(2)}%`
      : null;

  if (guard.status === "FAIR_PRICE") {
    return spread
      ? `Deep Pool · Tight Spread (${spread})`
      : "Deep Pool · Tight Spread";
  }
  if (guard.status === "WEEKEND_MARKUP") {
    return !guard.usMarketOpen && asset.assetType !== "commodity"
      ? `After-Hours Spread: ${spread ?? "0.00%"} above NYSE close`
      : `Elevated DEX Spread: ${spread ?? "0.00%"} vs. spot`;
  }
  return "Thin Pool · Reserve below $50K";
}

export function OrderTicketPanel({
  selectedAsset,
  mode,
  onModeChange,
  walletScan,
  walletLoading,
  selectedSourceSymbol,
  onSelectSourceSymbol,
  amountInput,
  onAmountInputChange,
  onCopyBlink,
  onPreviewDemoWallet,
  onClearPreview,
  isBlinkCopied,
}: OrderTicketPanelProps) {
  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction } = useWallet();
  const { setVisible: setWalletModalVisible } = useWalletModal();

  const [submitting, setSubmitting] = useState(false);
  const [txSignature, setTxSignature] = useState<string | null>(null);
  const [txMemo, setTxMemo] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);
  const [sigCopied, setSigCopied] = useState(false);
  const [demoReceipt, setDemoReceipt] = useState<DemoSimulationReceipt | null>(
    null
  );

  // Live Blink card preview state when Share Blink tab is active
  const [blinkMeta, setBlinkMeta] = useState<LiveBlinkMetadata | null>(null);
  const [blinkLoading, setBlinkLoading] = useState(false);
  const [blinkPostTest, setBlinkPostTest] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "blink") return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setBlinkLoading(true);
        setBlinkPostTest(null);
      }
    });

    fetch(`/api/actions/rwa?asset=${selectedAsset.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setBlinkMeta({
          icon: data.icon || "/pocketvault-icon.png",
          title: data.title || `Buy ${selectedAsset.name} (${selectedAsset.ticker})`,
          description: data.description || selectedAsset.tagline,
          label: data.label || `Buy ${selectedAsset.ticker}`,
          actions: Array.isArray(data.links?.actions)
            ? data.links.actions.slice(0, 3).map((a: { label: string; href: string }) => ({
                label: a.label,
                href: a.href,
              }))
            : [
                { label: "$5", href: `/api/actions/rwa?asset=${selectedAsset.id}&amount=5` },
                { label: "$10", href: `/api/actions/rwa?asset=${selectedAsset.id}&amount=10` },
                { label: "$25", href: `/api/actions/rwa?asset=${selectedAsset.id}&amount=25` },
              ],
        });
      })
      .catch(() => {
        // fallback gracefully using selectedAsset
      })
      .finally(() => {
        if (!cancelled) setBlinkLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, selectedAsset.id, selectedAsset.name, selectedAsset.ticker, selectedAsset.tagline]);

  const eligibleTokens = useMemo(
    () => walletScan?.eligibleTokens ?? [],
    [walletScan]
  );

  const activeSourceToken: WalletTokenItem | null = useMemo(() => {
    if (eligibleTokens.length === 0) return null;
    return (
      eligibleTokens.find((t) => t.symbol === selectedSourceSymbol) ??
      eligibleTokens.find((t) => t.symbol === "SOL") ??
      eligibleTokens[0]
    );
  }, [eligibleTokens, selectedSourceSymbol]);

  const usdAmount = useMemo(() => {
    const n = Number(amountInput);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountInput]);

  const executionPrice =
    selectedAsset.solanaDexPriceUsd ?? selectedAsset.referencePriceUsd ?? 100;
  const estimatedOutput =
    executionPrice > 0 && usdAmount > 0 ? usdAmount / executionPrice : 0;

  const actionUri =
    typeof window !== "undefined"
      ? `solana-action:${window.location.origin}/api/actions/rwa?asset=${selectedAsset.id}`
      : `solana-action:http://localhost:3000/api/actions/rwa?asset=${selectedAsset.id}`;

  function handleMaxClick() {
    setDemoReceipt(null);
    if (activeSourceToken && activeSourceToken.valueUsd > 0) {
      onAmountInputChange(activeSourceToken.valueUsd.toFixed(2));
    } else {
      onAmountInputChange("100");
    }
  }

  function handleSimulateReceipt() {
    setTxError(null);
    setTxSignature(null);

    if (usdAmount <= 0) {
      setTxError("Enter a USD order size above $0.");
      return;
    }

    const cleanUsd = usdAmount.toFixed(2).replace(/\.00$/, "");
    const memo = `POCKETVAULT|DEMO_SIM|${selectedAsset.ticker}|$${cleanUsd}|${selectedAsset.guard.status}`;
    const spreadText =
      selectedAsset.guard.spreadPct !== null
        ? `${selectedAsset.guard.spreadPct >= 0 ? "+" : ""}${selectedAsset.guard.spreadPct.toFixed(2)}% vs. spot`
        : "Aligned with spot";

    setDemoReceipt({
      memo,
      assetTicker: selectedAsset.ticker,
      assetName: selectedAsset.name,
      sourceSymbol: activeSourceToken?.symbol ?? "SOL",
      usdAmount,
      estimatedOutput,
      spreadText,
      guardLabel: selectedAsset.guard.badgeLabel,
      timestamp: new Date().toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    });
  }

  async function handleExecuteDevnetTrade() {
    setTxError(null);
    setTxSignature(null);
    setDemoReceipt(null);

    if (!connected || !publicKey) {
      setWalletModalVisible(true);
      return;
    }

    if (usdAmount <= 0) {
      setTxError("Enter a USD order size above $0.");
      return;
    }

    setSubmitting(true);
    try {
      const { transaction, memoText, blockhash, lastValidBlockHeight } =
        await buildBuyConvertTransaction({
          connection,
          payer: publicKey,
          symbol: selectedAsset.ticker,
          usdAmount,
          guardStatus: selectedAsset.guard.status,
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
          : "Transaction cancelled or failed on Devnet.";
      setTxError(
        msg.includes("Attempt to debit") || msg.includes("insufficient")
          ? "Insufficient Devnet SOL for 0.001 SOL settlement + fee. Request Devnet SOL at faucet.solana.com."
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTestBlinkPost(href: string) {
    setBlinkPostTest("Building Devnet transaction...");
    try {
      const account =
        publicKey?.toBase58() ||
        walletScan?.walletAddress ||
        "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY";
      const res = await fetch(href, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account }),
      });
      const data = await res.json();
      if (res.ok && data.transaction) {
        setBlinkPostTest(
          `Action POST verified (${data.transaction.length}b base64 tx): ${data.message}`
        );
      } else {
        setBlinkPostTest(data.message || "Action POST returned an error.");
      }
    } catch {
      setBlinkPostTest("Unable to reach /api/actions/rwa.");
    }
  }

  async function handleCopySignature() {
    if (!txSignature) return;
    try {
      await navigator.clipboard.writeText(txSignature);
      setSigCopied(true);
      setTimeout(() => setSigCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <aside className="gloss-panel relative rounded-2xl overflow-hidden flex flex-col justify-between h-full">
      {/* Subtle structural corner hairlines */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-white/30 z-10"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-white/30 z-10"
      />

      <div>
        {/* Section Header + Active Demo Indicator */}
        <div className="px-4 pt-3 pb-2 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-widest uppercase text-zinc-500">
            03 // EXECUTION DOCK
          </span>
          {walletScan?.isDemoWallet ? (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[10px] font-semibold text-emerald-400 tabular-nums">
                toly.sol · {formatWholeUsd(walletScan.totalValueUsd)}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDemoReceipt(null);
                  onClearPreview();
                }}
                title="Clear toly.sol preview"
                className="inline-flex items-center rounded border border-white/15 bg-[#0B0B0D] px-1.5 py-0.5 text-[10px] font-mono text-zinc-300 hover:text-white cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          ) : connected && publicKey ? (
            <span className="font-mono text-[10px] text-emerald-400 tabular-nums">
              {formatShortAddress(publicKey.toBase58())}
            </span>
          ) : (
            <button
              type="button"
              onClick={onPreviewDemoWallet}
              className="font-mono text-[10px] text-zinc-400 hover:text-white underline cursor-pointer"
            >
              Load toly.sol
            </button>
          )}
        </div>

        {/* Sharp Segmented Mode Tabs */}
        <div className="grid grid-cols-3 border-b border-white/[0.08] bg-[#0B0B0D]/80 p-1.5 gap-1">
          {(
            [
              { id: "buy", label: "Buy RWA" },
              { id: "sweep", label: "Dust Sweep" },
              { id: "blink", label: "Share Blink" },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onModeChange(tab.id)}
                className={`rounded-lg py-1.5 text-xs tracking-[-0.01em] transition cursor-pointer ${
                  active
                    ? "bg-white text-black font-semibold"
                    : "text-zinc-400 font-medium hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {mode === "blink" ? (
          <div className="p-4 space-y-3">
            {/* Live Inline Blink Card Preview */}
            <div className="matte-well rounded-xl overflow-hidden">
              <div className="px-3 py-2 border-b border-white/[0.06] flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400">
                  <Share2 className="h-3 w-3" />
                  Live Blink Card Preview
                </span>
                <span className="font-mono text-[10px] text-zinc-500">
                  GET /api/actions/rwa
                </span>
              </div>

              {blinkLoading && !blinkMeta ? (
                <div className="p-4 space-y-2">
                  <div className="h-4 w-2/3 rounded bg-white/[0.06] animate-pulse" />
                  <div className="h-10 rounded bg-white/[0.04] animate-pulse" />
                </div>
              ) : (
                <div className="p-3.5 space-y-3">
                  <div className="flex items-start gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        blinkMeta?.icon ||
                        `/api/actions/rwa/icon?asset=${selectedAsset.id}`
                      }
                      alt="PocketVault Blink icon"
                      className="h-11 w-11 rounded-xl border border-white/15 bg-[#050505] object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white leading-snug">
                        {blinkMeta?.title ||
                          `Buy ${selectedAsset.name} (${selectedAsset.ticker})`}
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-400 leading-relaxed line-clamp-3">
                        {blinkMeta?.description || selectedAsset.tagline}
                      </p>
                    </div>
                  </div>

                  {/* Interactive Blink Action Buttons */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      blinkMeta?.actions ?? [
                        {
                          label: "Buy $10",
                          href: `/api/actions/rwa?asset=${selectedAsset.id}&amount=10`,
                        },
                        {
                          label: "Buy $25",
                          href: `/api/actions/rwa?asset=${selectedAsset.id}&amount=25`,
                        },
                        {
                          label: "Gift $10",
                          href: `/api/actions/rwa?asset=${selectedAsset.id}&amount=10`,
                        },
                      ]
                    ).map((act, idx) => (
                      <button
                        key={`${act.label}-${idx}`}
                        type="button"
                        onClick={() => void handleTestBlinkPost(act.href)}
                        className="rounded-lg border border-white/15 bg-[#050505] py-1.5 px-2 text-[11px] font-mono font-bold text-white hover:bg-white hover:text-[#050505] transition cursor-pointer"
                      >
                        {act.label === "$5"
                          ? "Buy $5"
                          : act.label === "$10"
                            ? "Buy $10"
                            : act.label === "$25"
                              ? "Buy $25"
                              : act.label}
                      </button>
                    ))}
                  </div>

                  {blinkPostTest && (
                    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-2 text-[10px] font-mono text-emerald-300 break-words">
                      {blinkPostTest}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="matte-well rounded-lg px-2.5 py-1.5 text-[10px] font-mono text-zinc-300 break-all">
              {actionUri}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onCopyBlink(selectedAsset)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#050505] hover:bg-zinc-200 transition cursor-pointer"
              >
                {isBlinkCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied Action URI
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Solana Action URI
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <a
                  href="https://builderz.dev/tools/solana-actions-inspector"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="matte-well inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-semibold text-zinc-200 hover:text-white transition"
                >
                  Open Actions Inspector
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://faucet.solana.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="matte-well inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-semibold text-blue-400 hover:text-blue-300 transition"
                >
                  <Droplets className="h-3 w-3" />
                  Open Devnet Faucet
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-3">
            {/* Pay With Well */}
            <div className="matte-well rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-300">
                  {mode === "sweep" ? "Sweep From" : "Pay With"}
                </span>
                <span className="font-mono text-zinc-400 tabular-nums">
                  {walletLoading
                    ? "Loading toly.sol..."
                    : walletScan?.isDemoWallet
                      ? "toly.sol (Demo)"
                      : connected && publicKey
                        ? formatShortAddress(publicKey.toBase58())
                        : "Devnet"}
                </span>
              </div>

              {eligibleTokens.length > 0 ? (
                <select
                  value={activeSourceToken?.symbol || selectedSourceSymbol}
                  onChange={(e) => {
                    setDemoReceipt(null);
                    onSelectSourceSymbol(e.target.value);
                  }}
                  aria-label="Pay with token"
                  className="w-full rounded-lg border border-white/10 bg-[#050505] px-2.5 py-1.5 text-xs font-mono font-semibold text-white focus:border-white/30 focus:outline-none"
                >
                  {eligibleTokens.slice(0, 25).map((t) => (
                    <option key={`${t.address}-${t.symbol}`} value={t.symbol}>
                      {t.symbol} · $
                      {t.valueUsd.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-lg border border-white/10 bg-[#050505] px-2.5 py-1.5 text-xs font-mono font-semibold text-zinc-300">
                  {walletLoading
                    ? "Loading toly.sol balances..."
                    : "SOL (Devnet Settlement)"}
                </div>
              )}

              {/* USD Amount Input */}
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base font-mono font-bold text-zinc-500">
                  $
                </span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={amountInput}
                  onChange={(e) => {
                    onAmountInputChange(e.target.value);
                    setTxSignature(null);
                    setTxError(null);
                    setDemoReceipt(null);
                  }}
                  aria-label="USD order amount"
                  className="w-full rounded-lg border border-white/10 bg-[#050505] py-2 pl-7 pr-12 text-lg font-extrabold text-white font-mono tabular-nums focus:border-white/30 focus:outline-none"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono font-bold text-zinc-500">
                  USD
                </span>
              </div>

              {/* Quick Amount Chips */}
              <div className="grid grid-cols-4 gap-1.5">
                {QUICK_AMOUNTS.map((amt) => {
                  const isSelected = Number(amountInput) === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        setDemoReceipt(null);
                        onAmountInputChange(String(amt));
                      }}
                      className={`rounded-md border py-1 text-[11px] font-mono font-bold tabular-nums transition cursor-pointer ${
                        isSelected
                          ? "border-white bg-white text-[#050505]"
                          : "border-white/10 bg-[#050505] text-zinc-300 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      ${amt}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleMaxClick}
                  className="rounded-md border border-white/10 bg-[#050505] py-1 text-[11px] font-mono font-bold text-emerald-400 hover:border-emerald-500/40 transition cursor-pointer"
                >
                  MAX
                </button>
              </div>
            </div>

            {/* Direction Arrow */}
            <div className="flex justify-center -my-2 relative z-10">
              <div className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#0B0B0D] text-zinc-300 shadow-md">
                <ArrowDown className="h-3 w-3" />
              </div>
            </div>

            {/* You Receive Output Well */}
            <div className="matte-well rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-300">You Receive</span>
                <span className="font-mono text-zinc-400">
                  {selectedAsset.name} ({selectedAsset.ticker})
                </span>
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-xl font-extrabold text-white font-mono tabular-nums">
                  ≈ {estimatedOutput.toFixed(4)}
                </span>
                <span className="rounded bg-white/10 border border-white/15 px-2 py-0.5 text-[11px] font-mono font-bold text-white">
                  {selectedAsset.ticker}
                </span>
              </div>

              <div className="pt-1.5 border-t border-white/[0.08] space-y-1 text-[11px]">
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Route</span>
                  <span className="font-mono font-semibold text-zinc-200">
                    Solana DEX + SPL Memo
                  </span>
                </div>
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Devnet Settlement</span>
                  <span className="font-mono font-semibold text-zinc-200 tabular-nums">
                    0.001 SOL (~0.000005 fee)
                  </span>
                </div>
              </div>
            </div>

            {/* Spread / Liquidity Status Bar */}
            {selectedAsset.guard.status !== "FAIR_PRICE" ? (
              <div className="rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-2 text-[11px] text-red-400 flex items-center gap-2 font-mono">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{formatSpreadStatusCopy(selectedAsset)}</span>
              </div>
            ) : (
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-400 flex items-center gap-2 font-mono">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>{formatSpreadStatusCopy(selectedAsset)}</span>
              </div>
            )}

            {txError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-300">
                {txError}
              </div>
            )}

            {/* Demo Simulation Verified Receipt */}
            {demoReceipt && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-xs">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    Receipt Simulated
                  </div>
                  <span className="text-[10px] font-mono text-emerald-300/80 tabular-nums">
                    {demoReceipt.timestamp}
                  </span>
                </div>

                <div className="rounded-lg bg-[#050505] border border-white/10 p-2 space-y-1 text-[11px] font-mono">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Converted</span>
                    <span className="font-bold text-white tabular-nums">
                      ${demoReceipt.usdAmount.toFixed(2)}{" "}
                      {demoReceipt.sourceSymbol} →{" "}
                      {demoReceipt.estimatedOutput.toFixed(4)}{" "}
                      {demoReceipt.assetTicker}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Guard</span>
                    <span className="text-zinc-200 tabular-nums">
                      {demoReceipt.guardLabel} ({demoReceipt.spreadText})
                    </span>
                  </div>
                </div>

                <div className="rounded-lg bg-[#050505] border border-white/10 px-2 py-1.5 text-[10px] font-mono text-emerald-300 break-all">
                  {demoReceipt.memo}
                </div>
              </div>
            )}

            {/* Inline Real Devnet Receipt */}
            {txSignature && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  Devnet Settlement Confirmed
                </div>
                {txMemo && (
                  <div className="rounded-lg bg-[#050505] border border-white/10 px-2 py-1.5 text-[10px] font-mono text-emerald-300 break-all">
                    {txMemo}
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-300">
                  <span className="truncate">Sig: {txSignature}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopySignature()}
                    className="shrink-0 inline-flex items-center gap-1 rounded bg-[#050505] border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-white cursor-pointer"
                  >
                    {sigCopied ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {sigCopied ? "Copied" : "Copy"}
                  </button>
                </div>
                <a
                  href={getSolanaExplorerTxUrl(txSignature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#050505] hover:bg-zinc-200 transition"
                >
                  View on Solana Explorer
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            {/* Dual Execution Actions: Real Devnet Tx + Instant Receipt Simulation */}
            <div className="space-y-1.5 pt-0.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleExecuteDevnetTrade()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#050505] hover:bg-zinc-200 disabled:opacity-60 active:scale-[0.99] transition cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Confirming on Devnet...
                  </>
                ) : connected && publicKey ? (
                  <>
                    <Zap className="h-4 w-4" />
                    Sign with Phantom / Solflare
                  </>
                ) : (
                  <>
                    <Wallet className="h-4 w-4" />
                    Sign with Phantom / Solflare
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSimulateReceipt}
                className="matte-well w-full inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-200 hover:text-white transition cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                Simulate Receipt (No Wallet Needed)
              </button>

              <button
                type="button"
                onClick={() => onCopyBlink(selectedAsset)}
                className="matte-well w-full inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-[11px] font-semibold text-zinc-400 hover:text-white transition cursor-pointer"
              >
                {isBlinkCopied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    Copied Solana Action URI
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy Solana Action URI ({selectedAsset.ticker})
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Ticket Footer Attribution */}
      <div className="border-t border-white/[0.08] bg-[#0B0B0D]/80 px-4 py-2 flex items-center justify-between text-[10px] text-zinc-500">
        <span className="font-mono">Devnet + SPL Memo</span>
        <a
          href="https://www.coingecko.com"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-zinc-400 hover:text-white transition-colors"
        >
          Data provided by CoinGecko
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </aside>
  );
}
