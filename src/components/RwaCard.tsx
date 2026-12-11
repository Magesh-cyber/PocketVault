"use client";

import React from "react";
import {
  ArrowRightLeft,
  Check,
  Copy,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import type { RwaAssetQuote, RwaHistoryResponse } from "@/lib/types";
import { SparklineChart } from "./SparklineChart";

interface RwaCardProps {
  asset: RwaAssetQuote;
  history?: RwaHistoryResponse;
  isCopied: boolean;
  onBuyConvert: (asset: RwaAssetQuote) => void;
  onCopyBlink: (asset: RwaAssetQuote) => void;
}

function formatPrice(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return "—";
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatLiquidity(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return "Unavailable";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

const ASSET_TYPE_LABELS: Record<RwaAssetQuote["assetType"], string> = {
  stock: "US Stock",
  commodity: "24/7 Commodity",
  etf: "Index ETF",
};

export function RwaCard({
  asset,
  history,
  isCopied,
  onBuyConvert,
  onCopyBlink,
}: RwaCardProps) {
  const { guard } = asset;

  const badgeStyles =
    guard.tone === "emerald"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : guard.tone === "amber"
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-rose-50 text-rose-700 border-rose-200";

  const BadgeIcon =
    guard.tone === "emerald"
      ? ShieldCheck
      : guard.tone === "amber"
        ? AlertTriangle
        : ShieldAlert;

  const changePositive = (asset.change24hPct ?? 0) >= 0;

  return (
    <article className="flex flex-col justify-between rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-xs hover:shadow-md transition-shadow">
      <div>
        {/* Top Row: Identity + Fair-Price Guard Badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white font-bold text-sm shadow-xs"
              style={{ backgroundColor: asset.accentColor }}
            >
              {asset.ticker.replace("x", "")}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-slate-900 leading-tight">
                  {asset.name}
                </h3>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono font-semibold text-slate-700">
                  {asset.ticker}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {ASSET_TYPE_LABELS[asset.assetType]} · {asset.tagline}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide ${badgeStyles}`}
          >
            <BadgeIcon className="h-3.5 w-3.5" />
            {guard.badgeLabel}
          </span>
        </div>

        {/* Pricing Comparison Grid */}
        <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Real-World Price
            </p>
            <p className="mt-0.5 text-base sm:text-lg font-bold text-slate-900 tabular-nums">
              {formatPrice(asset.referencePriceUsd)}
            </p>
            {asset.change24hPct !== null && (
              <p
                className={`text-[11px] font-semibold tabular-nums ${
                  changePositive ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {changePositive ? "+" : ""}
                {asset.change24hPct.toFixed(2)}% (24h)
              </p>
            )}
          </div>

          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Solana DEX
            </p>
            <p className="mt-0.5 text-base sm:text-lg font-bold text-slate-900 tabular-nums">
              {formatPrice(asset.solanaDexPriceUsd)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {guard.spreadPct !== null
                ? `${guard.spreadPct >= 0 ? "+" : ""}${guard.spreadPct.toFixed(2)}% spread`
                : "Quote pending"}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Pool Liquidity
            </p>
            <p className="mt-0.5 text-base sm:text-lg font-bold text-slate-900 tabular-nums">
              {formatLiquidity(asset.poolLiquidityUsd)}
            </p>
            <p className="text-[11px] text-slate-500">
              {asset.isLiveSolanaQuote ? "Live pool" : "Est. reserve"}
            </p>
          </div>
        </div>

        {/* Fair-Price Guard Plain-English Explanation */}
        <div
          className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${badgeStyles}`}
        >
          <span className="font-semibold">{guard.headline}:</span>{" "}
          {guard.explanation}
        </div>

        {/* 90-Day $100 Plain-English Comparison + Sparkline */}
        <div className="mt-4 space-y-2.5">
          {history ? (
            <>
              <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed font-medium">
                {history.summarySentence}
              </p>
              <SparklineChart
                points={history.points}
                assetTicker={asset.ticker}
                rwaEndValue={history.rwaEndValue}
                solEndValue={history.solEndValue}
              />
            </>
          ) : (
            <div className="h-24 rounded-xl bg-slate-50 border border-slate-200/70 animate-pulse" />
          )}
        </div>
      </div>

      {/* Actions & CoinGecko Attribution */}
      <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => onBuyConvert(asset)}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 active:scale-[0.99] transition cursor-pointer"
          >
            <ArrowRightLeft className="h-4 w-4" />
            Buy / Convert
          </button>

          <button
            type="button"
            onClick={() => onCopyBlink(asset)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.99] transition cursor-pointer"
          >
            {isCopied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                Copied Blink
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slate-500" />
                Copy Blink URL
              </>
            )}
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="font-mono truncate max-w-[170px]" title={asset.solanaMint}>
            Mint: {asset.solanaMint.slice(0, 6)}…{asset.solanaMint.slice(-4)}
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
    </article>
  );
}
