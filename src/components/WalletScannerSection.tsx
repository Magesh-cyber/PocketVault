"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Coins,
  ExternalLink,
  Eye,
  Filter,
  Loader2,
  Sparkles,
  Wallet,
} from "lucide-react";
import type { WalletScanResponse, WalletTokenItem } from "@/lib/types";

interface WalletScannerSectionProps {
  walletScan: WalletScanResponse | null;
  loading: boolean;
  error: string | null;
  connectedAddress: string | null;
  onPreviewDemoWallet: () => void;
  onScanConnectedWallet: () => void;
  onConvertToken: (token?: WalletTokenItem) => void;
}

function formatUsd(val: number): string {
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatTokenQty(qty: number): string {
  if (qty >= 1_000) {
    return qty.toLocaleString("en-US", { maximumFractionDigits: 1 });
  }
  if (qty >= 1) {
    return qty.toLocaleString("en-US", { maximumFractionDigits: 3 });
  }
  return qty.toLocaleString("en-US", { maximumFractionDigits: 5 });
}

export function WalletScannerSection({
  walletScan,
  loading,
  error,
  connectedAddress,
  onPreviewDemoWallet,
  onScanConnectedWallet,
  onConvertToken,
}: WalletScannerSectionProps) {
  const [showFiltered, setShowFiltered] = useState(false);

  return (
    <section
      id="wallet-scanner"
      className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-7 shadow-xs"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
            <Coins className="h-3.5 w-3.5" />
            Dust-to-Stocks Wallet Scanner
          </div>
          <h2 className="mt-2.5 text-xl sm:text-2xl font-bold text-slate-900">
            Turn Leftover Wallet Tokens Into Stocks & Gold
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Connect your Solana wallet or preview with{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-slate-800">
              toly.sol
            </code>{" "}
            to scan live balances. PocketVault automatically filters out spam
            airdrops and zero-liquidity dust.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {connectedAddress && (
            <button
              type="button"
              onClick={onScanConnectedWallet}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition cursor-pointer"
            >
              <Wallet className="h-4 w-4 text-emerald-600" />
              Scan Connected Wallet
            </button>
          )}
          <button
            type="button"
            onClick={onPreviewDemoWallet}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Eye className="h-4 w-4 text-emerald-400" />
            )}
            Preview with Demo Wallet (toly.sol)
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!walletScan && !loading && (
        <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            Ready to inspect your wallet? Click{" "}
            <span className="font-semibold text-slate-900">
              Preview with Demo Wallet (toly.sol)
            </span>{" "}
            or connect your Solana wallet above.
          </p>
        </div>
      )}

      {loading && !walletScan && (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-20 rounded-xl bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      )}

      {walletScan && (
        <div className="mt-5 space-y-5">
          {/* Summary Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-mono font-semibold text-slate-700">
                {walletScan.isDemoWallet ? "toly.sol · " : ""}
                {walletScan.walletAddress.slice(0, 6)}…
                {walletScan.walletAddress.slice(-6)}
              </span>
              <span className="text-sm text-slate-700">
                <strong className="text-slate-900">
                  {formatUsd(walletScan.eligibleTotalUsd)}
                </strong>{" "}
                eligible to convert across{" "}
                <strong className="text-slate-900">
                  {walletScan.eligibleTokens.length}
                </strong>{" "}
                liquid token{walletScan.eligibleTokens.length === 1 ? "" : "s"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onConvertToken(walletScan.eligibleTokens[0])}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Convert Eligible Balance
            </button>
          </div>

          {/* Eligible to Convert */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Eligible to Convert (Liquid ≥ $1.00)
              </h3>
              <span className="text-xs text-slate-500">
                {walletScan.eligibleTokens.length} token
                {walletScan.eligibleTokens.length === 1 ? "" : "s"}
              </span>
            </div>

            {walletScan.eligibleTokens.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
                No liquid tokens worth $1.00 or more were found in this
                wallet. Try{" "}
                <button
                  type="button"
                  onClick={onPreviewDemoWallet}
                  className="font-semibold text-emerald-700 underline cursor-pointer"
                >
                  Preview with Demo Wallet (toly.sol)
                </button>{" "}
                or click any asset card above to test a Devnet order.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {walletScan.eligibleTokens.slice(0, 8).map((token) => (
                  <div
                    key={`${token.address}-${token.symbol}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 hover:border-emerald-300 transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">
                          {token.symbol}
                        </span>
                        <span className="text-xs text-slate-500 truncate">
                          {token.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {formatTokenQty(token.balance)} {token.symbol} ·{" "}
                        <span className="font-semibold text-slate-700">
                          {formatUsd(token.valueUsd)}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onConvertToken(token)}
                      className="shrink-0 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                    >
                      Convert
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Illiquid Dust Filtered Out */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <Filter className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800">
                    Illiquid Dust Filtered Out ({walletScan.filteredTokens.length})
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {walletScan.filteredExplanation}
                  </p>
                </div>
              </div>

              {walletScan.filteredTokens.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowFiltered((prev) => !prev)}
                  className="inline-flex items-center gap-1 self-start sm:self-center text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {showFiltered ? "Hide filtered tokens" : "View filtered"}
                  {showFiltered ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>

            {showFiltered && walletScan.filteredTokens.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
                {walletScan.filteredTokens.slice(0, 10).map((dust) => (
                  <div
                    key={`${dust.address}-${dust.symbol}`}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-700">
                        {dust.symbol}
                      </span>{" "}
                      <span className="text-slate-500">({dust.name})</span>
                    </div>
                    <span className="text-slate-500">
                      {dust.filterReason || "Zero DEX liquidity or under $1.00"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card Footer Attribution */}
          <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
            <span>
              {walletScan.isFallback
                ? "Using offline demo snapshot"
                : "Live Solana wallet scan"}
            </span>
            <a
              href="https://www.coingecko.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-500 hover:text-emerald-700 font-medium transition-colors"
            >
              Data provided by CoinGecko
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
