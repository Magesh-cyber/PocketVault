"use client";

import React from "react";
import type { HistoryPoint } from "@/lib/types";

interface SparklineChartProps {
  points: HistoryPoint[];
  assetTicker: string;
  rwaEndValue: number;
  solEndValue: number;
}

export function SparklineChart({
  points,
  assetTicker,
  rwaEndValue,
  solEndValue,
}: SparklineChartProps) {
  if (!points || points.length < 2) {
    return (
      <div className="h-20 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-xs text-slate-400">
        Loading 90-day comparison...
      </div>
    );
  }

  const width = 320;
  const height = 76;
  const padX = 6;
  const padY = 8;

  const allValues = points.flatMap((p) => [p.rwaValue, p.solValue]);
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const span = Math.max(maxVal - minVal, 5);

  const toX = (idx: number) =>
    padX + (idx / (points.length - 1)) * (width - padX * 2);
  const toY = (val: number) =>
    height - padY - ((val - minVal) / span) * (height - padY * 2);

  const rwaPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(p.rwaValue).toFixed(1)}`)
    .join(" ");

  const solPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(p.solValue).toFixed(1)}`)
    .join(" ");

  const baselineY = toY(100);

  return (
    <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-3">
      <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1.5">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            {assetTicker}: ${rwaEndValue}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span className="h-2 w-2 rounded-full bg-slate-400" />
            SOL: ${solEndValue}
          </span>
        </div>
        <span>90d ($100 start)</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-16 overflow-visible"
        role="img"
        aria-label={`90-day comparison chart for ${assetTicker} versus SOL`}
      >
        {baselineY >= padY && baselineY <= height - padY && (
          <line
            x1={padX}
            y1={baselineY}
            x2={width - padX}
            y2={baselineY}
            stroke="#CBD5E1"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
        )}
        <path
          d={solPath}
          fill="none"
          stroke="#94A3B8"
          strokeWidth="1.75"
          strokeDasharray="4 3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={rwaPath}
          fill="none"
          stroke="#059669"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
