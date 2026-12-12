"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { RwaAssetQuote, RwaHistoryResponse } from "@/lib/types";
import { SpreadGauge } from "./SpreadGauge";

export type ChartMode = "usd" | "vs_sol";

interface TradingChartPanelProps {
  asset: RwaAssetQuote;
  history: RwaHistoryResponse | undefined;
  historyLoading: boolean;
  timeframe: 7 | 30 | 90;
  onTimeframeChange: (days: 7 | 30 | 90) => void;
  chartMode: ChartMode;
  onChartModeChange: (mode: ChartMode) => void;
  highlightBenchmark?: boolean;
}

function formatUsd(val: number | null, digits = 2): string {
  if (val === null || !Number.isFinite(val)) return "—";
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

function formatLiquidity(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return "N/A";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

export function TradingChartPanel({
  asset,
  history,
  historyLoading,
  timeframe,
  onTimeframeChange,
  chartMode,
  onChartModeChange,
  highlightBenchmark = false,
}: TradingChartPanelProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const points = useMemo(() => history?.points ?? [], [history]);

  const activeIndex =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < points.length
      ? hoverIdx
      : points.length > 0
        ? points.length - 1
        : null;

  const activePoint = activeIndex !== null ? points[activeIndex] : null;

  const chartGeometry = useMemo(() => {
    if (points.length < 2) return null;

    const width = 680;
    const height = 200;
    const padLeft = 8;
    const padRight = 8;
    const padTop = 14;
    const padBottom = 14;

    const values =
      chartMode === "usd"
        ? points.map((p) => p.rwaPriceUsd)
        : points.flatMap((p) => [p.rwaValue, p.solValue]);

    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = Math.max(maxVal - minVal, chartMode === "usd" ? 1 : 4);
    const yMin = minVal - range * 0.08;
    const yMax = maxVal + range * 0.08;
    const ySpan = yMax - yMin;

    const toX = (i: number) =>
      padLeft + (i / (points.length - 1)) * (width - padLeft - padRight);
    const toY = (v: number) =>
      height - padBottom - ((v - yMin) / ySpan) * (height - padTop - padBottom);

    const primaryValues =
      chartMode === "usd"
        ? points.map((p) => p.rwaPriceUsd)
        : points.map((p) => p.rwaValue);

    const primaryPath = primaryValues
      .map(
        (v, i) =>
          `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`
      )
      .join(" ");

    const areaPath = `${primaryPath} L ${toX(points.length - 1).toFixed(1)} ${(
      height - padBottom
    ).toFixed(1)} L ${toX(0).toFixed(1)} ${(height - padBottom).toFixed(1)} Z`;

    const solPath =
      chartMode === "vs_sol"
        ? points
            .map(
              (p, i) =>
                `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(
                  p.solValue
                ).toFixed(1)}`
            )
            .join(" ")
        : null;

    const gridLines = [0.2, 0.5, 0.8].map((ratio) => {
      const val = yMin + ySpan * (1 - ratio);
      return {
        y: toY(val),
        label:
          chartMode === "usd"
            ? `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
            : `$${val.toFixed(0)}`,
      };
    });

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      toX,
      toY,
      primaryPath,
      areaPath,
      solPath,
      gridLines,
    };
  }, [points, chartMode]);

  const { guard } = asset;
  const badgeStyles =
    guard.tone === "emerald"
      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
      : "bg-red-500/10 text-red-400 border-red-500/25";

  const BadgeIcon =
    guard.tone === "emerald"
      ? ShieldCheck
      : guard.tone === "amber"
        ? AlertTriangle
        : ShieldAlert;

  const isPositive24h = (asset.change24hPct ?? 0) >= 0;
  const displayedPrice =
    chartMode === "usd" && activePoint && hoverIdx !== null
      ? activePoint.rwaPriceUsd
      : (asset.solanaDexPriceUsd ?? asset.referencePriceUsd);

  const benchmarkText = history
    ? `${history.days}D Benchmark: $100 in ${history.name} = $${history.rwaEndValue} today vs. $${history.solEndValue} in SOL`
    : `Loading ${timeframe}D benchmark for ${asset.name} vs. SOL`;

  const benchmarkDelta = history
    ? history.rwaEndValue - history.solEndValue
    : null;

  return (
    <div className="gloss-panel relative rounded-2xl overflow-hidden flex flex-col justify-between h-full">
      {/* Subtle structural corner hairlines */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-white/30"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-white/30"
      />

      {/* Section Tag + Header */}
      <div className="px-4 pt-3 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="font-mono text-[10px] tracking-widest uppercase text-zinc-500">
            02 // TELEMETRY &amp; GUARD
          </span>
          <span className="font-mono text-[10px] text-zinc-500 uppercase tracking-wider">
            {asset.issuer}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white tracking-[-0.02em]">
                {asset.name}
              </h2>
              <span className="rounded bg-white/[0.07] border border-white/10 px-1.5 py-0.5 text-[11px] font-mono font-bold text-zinc-200">
                {asset.ticker}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-mono font-bold ${badgeStyles}`}
              >
                <BadgeIcon className="h-3 w-3" />
                {guard.badgeLabel}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
              <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono tabular-nums tracking-[-0.03em]">
                {formatUsd(displayedPrice)}
              </span>

              {asset.change24hPct !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-mono font-bold tabular-nums ${
                    isPositive24h
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                      : "bg-red-500/10 text-red-400 border-red-500/25"
                  }`}
                >
                  {isPositive24h ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {isPositive24h ? "+" : ""}
                  {asset.change24hPct.toFixed(2)}%
                </span>
              )}
            </div>
          </div>

          {/* Toggles */}
          <div className="flex sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
            <div className="matte-well inline-flex rounded-lg p-0.5">
              {([7, 30, 90] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => onTimeframeChange(days)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-mono font-bold transition cursor-pointer tabular-nums ${
                    timeframe === days
                      ? "bg-white text-[#050505]"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>

            <div className="matte-well inline-flex rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => onChartModeChange("usd")}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                  chartMode === "usd"
                    ? "bg-white text-[#050505]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                USD Price
              </button>
              <button
                type="button"
                onClick={() => onChartModeChange("vs_sol")}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                  chartMode === "vs_sol"
                    ? "bg-blue-500/20 text-blue-300 border border-blue-500/35"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                $100 vs SOL
              </button>
            </div>
          </div>
        </div>

        {/* Signature Spot vs DEX Spread Gauge */}
        <div className="mt-2.5 pt-2 border-t border-white/[0.06]">
          <SpreadGauge
            spreadPct={guard.spreadPct}
            assetType={asset.assetType}
            guard={guard}
          />
        </div>
      </div>

      {/* Interactive SVG Area Chart */}
      <div className="px-4 pt-2.5 pb-1.5">
        {historyLoading && points.length === 0 ? (
          <div className="h-44 sm:h-48 rounded-xl bg-white/[0.03] animate-pulse" />
        ) : chartGeometry ? (
          <div className="relative">
            {chartMode === "vs_sol" && history && (
              <div className="mb-1.5 flex items-center gap-4 text-[11px] font-mono">
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  {asset.ticker}: ${history.rwaEndValue}
                </span>
                <span className="inline-flex items-center gap-1.5 text-blue-400 font-semibold tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-blue-400" />
                  SOL: ${history.solEndValue}
                </span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
              className="w-full h-44 sm:h-48 select-none overflow-visible"
              onMouseLeave={() => setHoverIdx(null)}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const relX =
                  ((e.clientX - rect.left) / rect.width) * chartGeometry.width;
                const clamped = Math.max(
                  chartGeometry.padLeft,
                  Math.min(
                    chartGeometry.width - chartGeometry.padRight,
                    relX
                  )
                );
                const ratio =
                  (clamped - chartGeometry.padLeft) /
                  (chartGeometry.width -
                    chartGeometry.padLeft -
                    chartGeometry.padRight);
                const idx = Math.round(ratio * (points.length - 1));
                setHoverIdx(idx);
              }}
              role="img"
              aria-label={`${asset.name} ${timeframe}-day interactive price chart`}
            >
              <defs>
                <linearGradient
                  id="pocketvault-emerald-glow"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {chartGeometry.gridLines.map((gl, idx) => (
                <g key={idx}>
                  <line
                    x1={chartGeometry.padLeft}
                    y1={gl.y}
                    x2={chartGeometry.width - chartGeometry.padRight}
                    y2={gl.y}
                    stroke="rgba(255, 255, 255, 0.06)"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  <text
                    x={chartGeometry.width - chartGeometry.padRight}
                    y={gl.y - 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#71717A"
                    className="font-mono tabular-nums"
                  >
                    {gl.label}
                  </text>
                </g>
              ))}

              <path
                d={chartGeometry.areaPath}
                fill="url(#pocketvault-emerald-glow)"
              />

              {chartGeometry.solPath && (
                <path
                  d={chartGeometry.solPath}
                  fill="none"
                  stroke="#3B82F6"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              <path
                d={chartGeometry.primaryPath}
                fill="none"
                stroke="#10B981"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {activeIndex !== null && activePoint && (
                <g>
                  <line
                    x1={chartGeometry.toX(activeIndex)}
                    y1={chartGeometry.padTop}
                    x2={chartGeometry.toX(activeIndex)}
                    y2={chartGeometry.height - chartGeometry.padBottom}
                    stroke="rgba(255, 255, 255, 0.25)"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <circle
                    cx={chartGeometry.toX(activeIndex)}
                    cy={chartGeometry.toY(
                      chartMode === "usd"
                        ? activePoint.rwaPriceUsd
                        : activePoint.rwaValue
                    )}
                    r="4.5"
                    fill="#10B981"
                    stroke="#050505"
                    strokeWidth="2"
                  />
                </g>
              )}
            </svg>

            {/* Hover Tooltip */}
            {hoverIdx !== null && activePoint && (
              <div className="pointer-events-none absolute top-1 left-1 rounded-lg bg-[#0B0B0D]/95 border border-white/15 px-2.5 py-1.5 text-[11px] text-white shadow-xl font-mono tabular-nums">
                <div className="text-[10px] text-zinc-400">
                  {activePoint.dateLabel}
                </div>
                <div className="font-bold text-white">
                  {asset.ticker}: {formatUsd(activePoint.rwaPriceUsd)}
                </div>
                <div className="text-[10px] text-blue-400">
                  $100 Index: ${activePoint.rwaValue.toFixed(0)} vs SOL $
                  {activePoint.solValue.toFixed(0)}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="h-44 sm:h-48 flex items-center justify-center text-xs text-zinc-500">
            Chart telemetry unavailable
          </div>
        )}
      </div>

      {/* Benchmark Strip + 4 Execution Tiles */}
      <div className="px-4 pb-3.5 space-y-2.5">
        <div
          className={`matte-well rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 transition-all ${
            highlightBenchmark
              ? "border-blue-500/60 shadow-[0_0_20px_-4px_rgba(59,130,246,0.45)]"
              : ""
          }`}
        >
          <p className="text-[11px] sm:text-xs font-mono font-medium text-zinc-200 tabular-nums">
            {benchmarkText}
          </p>
          {benchmarkDelta !== null && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums ${
                benchmarkDelta >= 0
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/25"
                  : "bg-red-500/10 text-red-400 border border-red-500/25"
              }`}
            >
              {benchmarkDelta >= 0 ? "+" : ""}${benchmarkDelta} vs SOL
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="matte-well rounded-xl px-3 py-2">
            <div className="text-[10px] text-zinc-400">Real-World Spot</div>
            <div className="mt-0.5 text-xs sm:text-sm font-bold text-white font-mono tabular-nums">
              {formatUsd(asset.referencePriceUsd)}
            </div>
          </div>

          <div className="matte-well rounded-xl px-3 py-2">
            <div className="text-[10px] text-zinc-400">Solana DEX Quote</div>
            <div className="mt-0.5 text-xs sm:text-sm font-bold text-white font-mono tabular-nums">
              {formatUsd(asset.solanaDexPriceUsd)}
            </div>
          </div>

          <div className="matte-well rounded-xl px-3 py-2">
            <div className="text-[10px] text-zinc-400">Pool Liquidity</div>
            <div className="mt-0.5 text-xs sm:text-sm font-bold text-white font-mono tabular-nums">
              {formatLiquidity(asset.poolLiquidityUsd)}
            </div>
          </div>

          <div className="matte-well rounded-xl px-3 py-2">
            <div className="text-[10px] text-zinc-400">Est. Price Impact</div>
            <div className="mt-0.5 text-xs sm:text-sm font-bold text-emerald-400 font-mono tabular-nums">
              {asset.estPriceImpactPct !== null
                ? `< ${asset.estPriceImpactPct.toFixed(2)}%`
                : "< 0.01%"}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10px] text-zinc-500">
          <span className="font-mono">
            Mint {asset.solanaMint.slice(0, 6)}…{asset.solanaMint.slice(-6)}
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
    </div>
  );
}
