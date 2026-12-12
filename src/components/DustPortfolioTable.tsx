"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Coins,
  ExternalLink,
  Eye,
  Filter,
  Loader2,
  Search,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import type { WalletScanResponse, WalletTokenItem } from "@/lib/types";

interface DustPortfolioTableProps {
  walletScan: WalletScanResponse | null;
  loading: boolean;
  error: string | null;
  connectedAddress: string | null;
  targetTicker: string;
  onPreviewDemoWallet: (scrollIntoView?: boolean) => void;
  onClearPreview: () => void;
  onScanConnectedWallet: () => void;
  onSweepToken: (token: WalletTokenItem) => void;
}

function formatUsd(val: number): string {
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatTokenPrice(price: number | null): string {
  if (price === null || !Number.isFinite(price)) return "—";
  if (price < 0.01) return `$${price.toFixed(6)}`;
  if (price < 1) return `$${price.toFixed(4)}`;
  return `$${price.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPoolDepth(reserve: number | null): string {
  if (reserve === null || !Number.isFinite(reserve)) return "Unverified";
  if (reserve >= 1_000_000_000) return `$${(reserve / 1_000_000_000).toFixed(2)}B`;
  if (reserve >= 1_000_000) return `$${(reserve / 1_000_000).toFixed(2)}M`;
  if (reserve >= 1_000) return `$${(reserve / 1_000).toFixed(1)}K`;
  return `$${reserve.toFixed(0)}`;
}

function formatWholeUsd(val: number): string {
  return `$${Math.round(val).toLocaleString("en-US")}`;
}

function formatShortAddress(address: string): string {
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

function formatTokenQty(qty: number): string {
  if (qty >= 10_000) {
    return qty.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  if (qty >= 1) {
    return qty.toLocaleString("en-US", { maximumFractionDigits: 3 });
  }
  return qty.toLocaleString("en-US", { maximumFractionDigits: 5 });
}

export function DustPortfolioTable({
  walletScan,
  loading,
  error,
  connectedAddress,
  targetTicker,
  onPreviewDemoWallet,
  onClearPreview,
  onScanConnectedWallet,
  onSweepToken,
}: DustPortfolioTableProps) {
  const [activeTab, setActiveTab] = useState<"eligible" | "filtered">(
    "eligible"
  );
  const [searchQuery, setSearchQuery] = useState("");

  const filteredEligible = useMemo(() => {
    const tokens = walletScan?.eligibleTokens ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tokens;
    return tokens.filter(
      (t) =>
        t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q)
    );
  }, [walletScan, searchQuery]);

  const filteredDust = useMemo(() => {
    const tokens = walletScan?.filteredTokens ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tokens;
    return tokens.filter(
      (t) =>
        t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q)
    );
  }, [walletScan, searchQuery]);

  return (
    <section
      id="wallet-scanner"
      className="gloss-panel relative w-full rounded-2xl overflow-hidden"
    >
      {/* Subtle structural corner hairlines */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-white/30"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-white/30"
      />

      {/* Top Toolbar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[10px] tracking-widest uppercase text-zinc-500">
              04 // DUST-TO-STOCKS SCANNER
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-400">
              <Coins className="h-2.5 w-2.5" />
              SOLANA BALANCES
            </span>
          </div>
          <h2 className="mt-1 text-base font-bold text-white tracking-[-0.02em]">
            Wallet Balances &amp; Liquidity Filter
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Sweep verified liquid tokens ($1+ value, $1K+ pool depth) into{" "}
            <span className="font-mono font-semibold text-zinc-200">
              {targetTicker}
            </span>
            . Thin pools and unpriced spam are excluded.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {connectedAddress && (
            <button
              type="button"
              onClick={onScanConnectedWallet}
              disabled={loading}
              className="matte-well inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60 transition cursor-pointer"
            >
              <Wallet className="h-3.5 w-3.5 text-emerald-400" />
              Scan Connected Wallet
            </button>
          )}
          <button
            type="button"
            onClick={() => onPreviewDemoWallet(false)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#050505] hover:bg-zinc-200 disabled:opacity-60 transition cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading toly.sol balances...
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-emerald-600" />
                Preview with Demo Wallet (toly.sol)
              </>
            )}
          </button>
        </div>
      </div>

      {/* Active Demo Wallet Banner */}
      {walletScan?.isDemoWallet && (
        <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-4 sm:px-5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-300 tabular-nums">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
            <span>
              Previewing Demo Wallet: toly.sol (
              {formatShortAddress(walletScan.walletAddress)}) ·{" "}
              {formatWholeUsd(walletScan.totalValueUsd)} Portfolio
            </span>
          </div>
          <button
            type="button"
            onClick={onClearPreview}
            className="inline-flex items-center gap-1 self-start sm:self-auto rounded-lg border border-emerald-500/30 bg-[#0B0B0D] px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/15 transition cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Clear Preview
          </button>
        </div>
      )}

      {error && (
        <div className="m-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
            Loading toly.sol balances...
          </div>
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-11 rounded-xl bg-white/[0.04] animate-pulse"
            />
          ))}
        </div>
      ) : walletScan ? (
        <div>
          {/* Summary + Search + Tab Drawer Switcher */}
          <div className="px-4 sm:px-5 py-3 bg-[#0B0B0D]/70 border-b border-white/[0.08] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="rounded-md bg-white/[0.06] border border-white/10 px-2 py-0.5 font-mono font-semibold text-zinc-200">
                {walletScan.isDemoWallet ? "toly.sol · " : ""}
                {formatShortAddress(walletScan.walletAddress)}
              </span>
              <span className="text-zinc-400 font-mono tabular-nums">
                Eligible{" "}
                <strong className="text-white">
                  {formatUsd(walletScan.eligibleTotalUsd)}
                </strong>{" "}
                / {formatUsd(walletScan.totalValueUsd)} ·{" "}
                {walletScan.totalHoldingsCount.toLocaleString()} holdings
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search Bar */}
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter ticker or name..."
                  aria-label="Filter wallet tokens"
                  className="matte-well rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none w-44 sm:w-52"
                />
              </div>

              <div className="matte-well inline-flex rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("eligible")}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-mono font-bold transition cursor-pointer tabular-nums ${
                    activeTab === "eligible"
                      ? "bg-white text-[#050505]"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Eligible ({walletScan.eligibleTokens.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("filtered")}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-mono font-bold transition cursor-pointer tabular-nums ${
                    activeTab === "filtered"
                      ? "bg-red-500/20 text-red-300 border border-red-500/30"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Filtered Illiquid Dust ({walletScan.filteredTokens.length})
                </button>
              </div>
            </div>
          </div>

          {activeTab === "eligible" ? (
            filteredEligible.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                {searchQuery
                  ? `No eligible tokens matching "${searchQuery}".`
                  : "No eligible liquid tokens ($1+ value, $1K+ pool depth) found."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 bg-[#0B0B0D]/40">
                      <th className="py-2.5 px-4 sm:px-5">Asset</th>
                      <th className="py-2.5 px-4 text-right">Balance</th>
                      <th className="py-2.5 px-4 text-right">Price</th>
                      <th className="py-2.5 px-4 text-right">Value (USD)</th>
                      <th className="py-2.5 px-4">Pool Depth</th>
                      <th className="py-2.5 px-4 sm:px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-xs sm:text-sm">
                    {filteredEligible.slice(0, 15).map((token) => (
                      <tr
                        key={`${token.address}-${token.symbol}`}
                        className="hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3 px-4 sm:px-5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.08] border border-white/10 text-[10px] font-mono font-bold text-white">
                              {token.symbol.slice(0, 3)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-white text-xs sm:text-sm">
                                {token.symbol}
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate max-w-[180px]">
                                {token.name}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-xs text-zinc-300 tabular-nums">
                          {formatTokenQty(token.balance)}
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-xs text-zinc-400 tabular-nums">
                          {formatTokenPrice(token.priceUsd)}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-bold text-white tabular-nums">
                          {formatUsd(token.valueUsd)}
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-emerald-400 tabular-nums">
                            <ShieldCheck className="h-3 w-3" />
                            {formatPoolDepth(token.totalReserveInUsd)}
                          </span>
                        </td>

                        <td className="py-3 px-4 sm:px-5 text-right">
                          <button
                            type="button"
                            onClick={() => onSweepToken(token)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.08] border border-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white hover:text-[#050505] transition cursor-pointer"
                          >
                            Sweep into {targetTicker}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="p-4 sm:p-5 space-y-3">
              <div className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-red-300">
                <Filter className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />
                <div>
                  <span className="font-bold">Dust &amp; Spam Filter: </span>
                  {walletScan.filteredExplanation}
                </div>
              </div>

              {filteredDust.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  No illiquid spam or sub-$1 dust tokens matched.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 bg-[#0B0B0D]">
                        <th className="py-2.5 px-4">Filtered Token</th>
                        <th className="py-2.5 px-4 text-right">Balance</th>
                        <th className="py-2.5 px-4">Reason Excluded</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-xs">
                      {filteredDust.slice(0, 15).map((dust) => (
                        <tr key={`${dust.address}-${dust.symbol}`}>
                          <td className="py-2.5 px-4">
                            <span className="font-bold text-white">
                              {dust.symbol}
                            </span>{" "}
                            <span className="text-zinc-500">({dust.name})</span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-zinc-400 tabular-nums">
                            {formatTokenQty(dust.balance)}
                          </td>
                          <td className="py-2.5 px-4 text-zinc-400">
                            {dust.filterReason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Table Footer Attribution */}
          <div className="border-t border-white/[0.08] bg-[#0B0B0D]/80 px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
            <span className="font-mono">
              {walletScan.isFallback
                ? "Offline snapshot"
                : "Solana SPL & native balances · CoinGecko Onchain"}
            </span>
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
        </div>
      ) : (
        <div className="p-8 text-center space-y-3">
          <p className="text-xs sm:text-sm text-zinc-400">
            Preview live Solana balances and liquidity filtering with{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-mono text-white">
              toly.sol
            </code>{" "}
            or connect a wallet.
          </p>
          <button
            type="button"
            onClick={() => onPreviewDemoWallet(false)}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#050505] hover:bg-zinc-200 transition cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5 text-emerald-600" />
            Preview with Demo Wallet (toly.sol)
          </button>
        </div>
      )}
    </section>
  );
}
