"use client";

import React from "react";
import type { AssetType, FairPriceGuard } from "@/lib/types";

interface SpreadGaugeProps {
  spreadPct: number | null;
  assetType: AssetType;
  guard: FairPriceGuard;
  compact?: boolean;
}

/**
 * Monochrome micro-scale plotting real-time Spot vs. Solana DEX spread
 * (`SPOT |----●----| DEX`) with emerald (FAIR PRICE), blue (24/7), or crimson (MARKUP).
 */
export function SpreadGauge({
  spreadPct,
  assetType,
  guard,
  compact = false,
}: SpreadGaugeProps) {
  // Clamp spread to [-2.0%, +2.0%] for visual micro-scale positioning (50% = parity)
  const clamped =
    spreadPct !== null && Number.isFinite(spreadPct)
      ? Math.max(-2, Math.min(2, spreadPct))
      : 0;
  const dotLeftPct = 50 + (clamped / 2) * 44; // keep dot neatly inside [6%, 94%]

  const dotColor =
    guard.status !== "FAIR_PRICE"
      ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]"
      : assetType === "commodity"
        ? "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]"
        : "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]";

  const textColor =
    guard.status !== "FAIR_PRICE"
      ? "text-red-400"
      : assetType === "commodity"
        ? "text-blue-400"
        : "text-emerald-400";

  const spreadLabel =
    spreadPct !== null && Number.isFinite(spreadPct)
      ? `${spreadPct >= 0 ? "+" : ""}${spreadPct.toFixed(2)}%`
      : "0.00%";

  return (
    <div
      className={`flex items-center gap-2 font-mono tabular-nums ${
        compact ? "text-[9px]" : "text-[10px]"
      }`}
    >
      <span className="text-zinc-500 tracking-wider shrink-0">SPOT</span>
      <div className="relative flex-1 min-w-[54px] h-3 flex items-center">
        {/* Track hairline */}
        <div className="w-full h-px bg-white/15" />
        {/* End ticks & center parity tick */}
        <div className="absolute left-0 h-2 w-px bg-white/25" />
        <div className="absolute left-1/2 -translate-x-1/2 h-2.5 w-px bg-white/35" />
        <div className="absolute right-0 h-2 w-px bg-white/25" />
        {/* Live spread indicator dot */}
        <span
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2 w-2 rounded-full transition-all duration-300 ${dotColor}`}
          style={{ left: `${dotLeftPct}%` }}
        />
      </div>
      <span className="text-zinc-500 tracking-wider shrink-0">DEX</span>
      <span className={`font-bold shrink-0 ${textColor}`}>{spreadLabel}</span>
    </div>
  );
}
