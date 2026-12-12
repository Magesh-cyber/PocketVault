"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { DEMO_WALLET_ADDRESS } from "@/lib/solana";
import type {
  CuratedRwaId,
  RwaAssetQuote,
  RwaHistoryResponse,
  RwasApiResponse,
  WalletScanResponse,
  WalletTokenItem,
} from "@/lib/types";
import { DustPortfolioTable } from "./DustPortfolioTable";
import { OrderTicketPanel, type TicketMode } from "./OrderTicketPanel";
import { SpreadGauge } from "./SpreadGauge";
import { type ChartMode, TradingChartPanel } from "./TradingChartPanel";
import { WalletButton } from "./WalletButton";

async function fetchRwas(): Promise<RwasApiResponse> {
  const res = await fetch("/api/rwas");
  if (!res.ok) {
    throw new Error("Failed to load curated RWA prices.");
  }
  return (await res.json()) as RwasApiResponse;
}

async function fetchAssetHistory(
  id: CuratedRwaId,
  days: 7 | 30 | 90
): Promise<RwaHistoryResponse> {
  const res = await fetch(`/api/rwas/${id}/history?days=${days}`);
  if (!res.ok) {
    throw new Error("Failed to load comparison chart.");
  }
  return (await res.json()) as RwaHistoryResponse;
}

async function fetchWalletScan(address: string): Promise<WalletScanResponse> {
  const res = await fetch(`/api/wallet/${encodeURIComponent(address)}`);
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error || "Failed to scan Solana wallet.");
  }
  return json as WalletScanResponse;
}

function pickDefaultSourceSymbol(tokens: WalletTokenItem[]): string {
  const sol = tokens.find((t) => t.symbol === "SOL");
  return sol?.symbol || tokens[0]?.symbol || "SOL";
}

function formatPrice(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return "—";
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const CATEGORY_LABELS: Record<RwaAssetQuote["assetType"], string> = {
  stock: "Stock",
  commodity: "24/7",
  etf: "ETF",
};

export function PocketVaultClient() {
  const { publicKey, connected } = useWallet();
  const connectedAddress = connected && publicKey ? publicKey.toBase58() : null;

  const [rwasData, setRwasData] = useState<RwasApiResponse | null>(null);
  const [rwasLoading, setRwasLoading] = useState(true);
  const [rwasError, setRwasError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<CuratedRwaId>("gold");
  const [timeframe, setTimeframe] = useState<7 | 30 | 90>(90);
  const [chartMode, setChartMode] = useState<ChartMode>("usd");
  const [highlightBenchmark, setHighlightBenchmark] = useState(false);

  const [historyCache, setHistoryCache] = useState<
    Record<string, RwaHistoryResponse>
  >({});
  const [historyLoading, setHistoryLoading] = useState(false);

  const [walletScan, setWalletScan] = useState<WalletScanResponse | null>(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [walletError, setWalletError] = useState<string | null>(null);

  const [ticketMode, setTicketMode] = useState<TicketMode>("buy");
  const [sourceSymbol, setSourceSymbol] = useState<string>("SOL");
  const [amountInput, setAmountInput] = useState<string>("25");
  const [activeQuickTest, setActiveQuickTest] = useState<number | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const assets = useMemo(() => rwasData?.assets ?? [], [rwasData]);
  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedId) ?? assets[0] ?? null,
    [assets, selectedId]
  );

  // Initial RWA market quotes load
  useEffect(() => {
    let cancelled = false;
    fetchRwas()
      .then((data) => {
        if (cancelled) return;
        setRwasData(data);
        setRwasError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setRwasError(
          err instanceof Error ? err.message : "Could not load RWA quotes."
        );
      })
      .finally(() => {
        if (!cancelled) setRwasLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load history whenever selectedId or timeframe changes
  const historyKey = `${selectedId}-${timeframe}`;
  const cachedHistory = historyCache[historyKey];

  useEffect(() => {
    if (cachedHistory) return;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (!cancelled) setHistoryLoading(true);
    });

    fetchAssetHistory(selectedId, timeframe)
      .then((data) => {
        if (cancelled) return;
        setHistoryCache((prev) => ({
          ...prev,
          [historyKey]: data,
        }));
      })
      .catch(() => {
        // handled gracefully in chart panel
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, timeframe, historyKey, cachedHistory]);

  // Auto-load toly.sol demo wallet when disconnected; switch to connected wallet on connect
  useEffect(() => {
    let cancelled = false;
    const targetAddress = connectedAddress || DEMO_WALLET_ADDRESS;

    fetchWalletScan(targetAddress)
      .then((data) => {
        if (cancelled) return;
        setWalletScan(data);
        setWalletError(null);
        setSourceSymbol(pickDefaultSourceSymbol(data.eligibleTokens));
      })
      .catch((err) => {
        if (cancelled) return;
        setWalletError(
          err instanceof Error ? err.message : "Could not scan wallet balances."
        );
      })
      .finally(() => {
        if (!cancelled) setWalletLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [connectedAddress]);

  const handleRefreshRwas = useCallback(async () => {
    setRwasLoading(true);
    setRwasError(null);
    try {
      const data = await fetchRwas();
      setRwasData(data);
      setHistoryCache({});
      showToast("CoinGecko quotes refreshed");
    } catch (err) {
      setRwasError(
        err instanceof Error ? err.message : "Could not refresh RWA quotes."
      );
    } finally {
      setRwasLoading(false);
    }
  }, [showToast]);

  const handleScanAddress = useCallback(async (address: string) => {
    setWalletLoading(true);
    setWalletError(null);
    try {
      const data = await fetchWalletScan(address);
      setWalletScan(data);
      setSourceSymbol(pickDefaultSourceSymbol(data.eligibleTokens));
      return data;
    } catch (err) {
      setWalletError(
        err instanceof Error ? err.message : "Could not scan wallet balances."
      );
      return null;
    } finally {
      setWalletLoading(false);
    }
  }, []);

  const handlePreviewDemoWallet = useCallback(
    async (scrollIntoView = false) => {
      if (scrollIntoView) {
        document
          .getElementById("wallet-scanner")
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      await handleScanAddress(DEMO_WALLET_ADDRESS);
    },
    [handleScanAddress]
  );

  const handleClearPreview = useCallback(() => {
    setWalletError(null);
    if (connectedAddress) {
      void handleScanAddress(connectedAddress);
    } else {
      setWalletScan(null);
      setSourceSymbol("SOL");
    }
  }, [connectedAddress, handleScanAddress]);

  async function handleCopyBlink(asset: RwaAssetQuote) {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";
    const blinkUrl = `https://dial.to/?action=solana-action:${origin}/api/actions/rwa?asset=${asset.id}`;
    try {
      await navigator.clipboard.writeText(blinkUrl);
      setCopiedId(asset.id);
      showToast(`Copied ${asset.ticker} Blink URL`);
      setTimeout(() => {
        setCopiedId((curr) => (curr === asset.id ? null : curr));
      }, 2500);
    } catch {
      showToast(`Blink URL: ${blinkUrl}`);
    }
  }

  function handleSweepToken(token: WalletTokenItem) {
    setTicketMode("sweep");
    setSourceSymbol(token.symbol);
    const suggested = Math.min(Math.max(Math.floor(token.valueUsd), 5), 500);
    setAmountInput(String(suggested));
    const terminalEl = document.getElementById("trade-terminal");
    terminalEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    showToast(`Loaded ${token.symbol} into Execution Dock`);
  }

  // Judge Quick-Test 4 instant triggers
  function handleQuickTestGuard() {
    setActiveQuickTest(1);
    const nextId: CuratedRwaId = selectedId === "gold" ? "nvidia" : "gold";
    setSelectedId(nextId);
    showToast(
      nextId === "nvidia"
        ? "Switched to NVDAx (Equity Fair-Price Guard)"
        : "Switched to GLDx (24/7 Gold Parity)"
    );
  }

  function handleQuickTestBenchmark() {
    setActiveQuickTest(2);
    setTimeframe(90);
    setChartMode("vs_sol");
    setHighlightBenchmark(true);
    setTimeout(() => setHighlightBenchmark(false), 2200);
    showToast("90D $100 vs SOL dual-benchmark active");
  }

  async function handleQuickTestDustSweep() {
    setActiveQuickTest(3);
    let scan = walletScan;
    if (!scan || scan.eligibleTokens.length === 0) {
      scan = await handleScanAddress(DEMO_WALLET_ADDRESS);
    }
    const topToken = scan?.eligibleTokens?.[0];
    if (topToken) {
      setSourceSymbol(topToken.symbol);
    }
    setTicketMode("sweep");
    setAmountInput("25");
    document
      .getElementById("trade-terminal")
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    showToast(
      `Dust Sweep ready: $25 ${topToken?.symbol ?? "SOL"} → ${selectedAsset?.ticker ?? "GLDx"}`
    );
  }

  function handleQuickTestBlink() {
    setActiveQuickTest(4);
    setTicketMode("blink");
    document
      .getElementById("trade-terminal")
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    showToast(`Live Blink preview loaded for ${selectedAsset?.ticker ?? "GLDx"}`);
  }

  const formattedUpdatedTime = useMemo(() => {
    if (!rwasData?.fetchedAt) return "Syncing";
    return new Date(rwasData.fetchedAt).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }, [rwasData]);

  return (
    <div className="min-h-screen flex flex-col bg-[#050505] text-white">
      {/* 1. Slim Top Market Ticker Tape */}
      <div className="bg-[#070709] border-b border-white/[0.08]">
        <div className="w-full max-w-[1920px] mx-auto px-3 lg:px-5 py-1 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar text-[11px]">
          <div className="flex items-center gap-2.5 shrink-0">
            {assets.map((asset) => {
              const up = (asset.change24hPct ?? 0) >= 0;
              const isSelected = asset.id === selectedAsset?.id;
              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setSelectedId(asset.id)}
                  className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 transition cursor-pointer font-mono tabular-nums ${
                    isSelected
                      ? "bg-white text-[#050505] font-bold"
                      : "text-zinc-300 hover:bg-white/[0.06]"
                  }`}
                >
                  <span className="font-bold">{asset.ticker}</span>
                  <span>
                    {formatPrice(
                      asset.solanaDexPriceUsd ?? asset.referencePriceUsd
                    )}
                  </span>
                  {asset.change24hPct !== null && (
                    <span
                      className={`font-semibold ${
                        isSelected
                          ? up
                            ? "text-emerald-700"
                            : "text-red-700"
                          : up
                            ? "text-emerald-400"
                            : "text-red-400"
                      }`}
                    >
                      {up ? "+" : ""}
                      {asset.change24hPct.toFixed(2)}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0 font-mono">
            <span className="hidden md:inline text-[10px] text-zinc-500 tabular-nums">
              {formattedUpdatedTime}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                rwasData?.usMarketOpen
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                  : "bg-red-500/10 text-red-400 border-red-500/25"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  rwasData?.usMarketOpen ? "bg-emerald-400" : "bg-red-400"
                }`}
              />
              {rwasData?.usMarketOpen
                ? "NYSE/NASDAQ OPEN"
                : "AFTER-HOURS · 24/7 RWA"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SOLANA DEVNET
            </span>
          </div>
        </div>
      </div>

      {/* 2. Institutional Navigation Bar (52px) */}
      <header className="sticky top-0 z-30 h-[52px] border-b border-white/10 bg-[#050505]/90 backdrop-blur-xl">
        <div className="w-full max-w-[1920px] mx-auto flex h-full items-center justify-between gap-4 px-3 lg:px-5">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#050505]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="text-base font-extrabold tracking-[-0.02em] text-white">
                PocketVault
              </span>
              <span className="hidden sm:inline-flex items-center rounded border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-mono font-bold text-emerald-400">
                DEVNET
              </span>
            </div>

            <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
              <a
                href="#trade-terminal"
                onClick={() => setTicketMode("buy")}
                className="rounded-lg px-2.5 py-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white transition"
              >
                Vault Terminal
              </a>
              <a
                href="#wallet-scanner"
                className="rounded-lg px-2.5 py-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white transition"
              >
                Dust Scanner
              </a>
              <a
                href="#trade-terminal"
                onClick={() => setTicketMode("blink")}
                className="rounded-lg px-2.5 py-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white transition"
              >
                Share Blink
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://www.coingecko.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0B0D] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 hover:text-white hover:border-white/25 transition"
            >
              Data provided by CoinGecko
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={() => void handlePreviewDemoWallet(true)}
              disabled={walletLoading}
              className="matte-well hidden sm:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:text-white disabled:opacity-60 transition cursor-pointer"
            >
              {walletLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                  Loading toly.sol balances...
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 text-emerald-400" />
                  toly.sol
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleRefreshRwas()}
              disabled={rwasLoading}
              title="Refresh CoinGecko prices"
              className="matte-well inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white transition cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${rwasLoading ? "animate-spin" : ""}`}
              />
            </button>
            <WalletButton />
          </div>
        </div>
      </header>

      {/* 3. Judge Quick-Test Strip (Single-Line Monochrome Bar) */}
      <div className="border-b border-white/[0.08] bg-[#08080A]">
        <div className="w-full max-w-[1920px] mx-auto px-3 lg:px-5 py-1.5 flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-[10px] font-bold tracking-widest uppercase text-zinc-500">
              QUICK TEST:
            </span>
            <button
              type="button"
              onClick={handleQuickTestGuard}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-mono font-semibold transition cursor-pointer ${
                activeQuickTest === 1
                  ? "bg-white text-[#050505] border-white"
                  : "border-white/10 bg-[#0B0B0D] text-zinc-300 hover:border-white/30 hover:text-white"
              }`}
            >
              1. Compare Fair-Price Guard
            </button>
            <button
              type="button"
              onClick={handleQuickTestBenchmark}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-mono font-semibold transition cursor-pointer ${
                activeQuickTest === 2
                  ? "bg-white text-[#050505] border-white"
                  : "border-white/10 bg-[#0B0B0D] text-zinc-300 hover:border-white/30 hover:text-white"
              }`}
            >
              2. $100 vs SOL (90D)
            </button>
            <button
              type="button"
              onClick={() => void handleQuickTestDustSweep()}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-mono font-semibold transition cursor-pointer ${
                activeQuickTest === 3
                  ? "bg-white text-[#050505] border-white"
                  : "border-white/10 bg-[#0B0B0D] text-zinc-300 hover:border-white/30 hover:text-white"
              }`}
            >
              3. Test Dust Sweep
            </button>
            <button
              type="button"
              onClick={handleQuickTestBlink}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-mono font-semibold transition cursor-pointer ${
                activeQuickTest === 4
                  ? "bg-white text-[#050505] border-white"
                  : "border-white/10 bg-[#0B0B0D] text-zinc-300 hover:border-white/30 hover:text-white"
              }`}
            >
              4. Preview Solana Blink
            </button>
          </div>

          <a
            href="https://www.coingecko.com"
            target="_blank"
            rel="noopener noreferrer"
            className="xl:hidden shrink-0 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-zinc-400 hover:text-white"
          >
            Data provided by CoinGecko
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>
      </div>

      {/* Main Swiss-Precision Vault Terminal */}
      <main className="w-full max-w-[1920px] mx-auto flex-1 px-3 lg:px-5 py-3.5 space-y-3.5">
        {rwasError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            {rwasError}
          </div>
        )}

        {/* Asymmetric 3-Column Edge-to-Edge Split */}
        <section
          id="trade-terminal"
          className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch"
        >
          {/* COLUMN 1: Vertical Instrument Matrix (xl:col-span-3) */}
          <div className="xl:col-span-3 gloss-panel relative rounded-2xl overflow-hidden flex flex-col">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-white/30"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-white/30"
            />

            <div className="px-3.5 py-3 border-b border-white/[0.08] flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-widest uppercase text-zinc-500">
                01 // RWA INSTRUMENTS
              </span>
              <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                {assets.length} LIVE
              </span>
            </div>

            {rwasLoading && assets.length === 0 ? (
              <div className="p-3 space-y-2.5 flex-1">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-24 rounded-xl bg-white/[0.04] animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] flex-1 flex flex-col">
                {assets.map((asset) => {
                  const active = asset.id === selectedAsset?.id;
                  const up = (asset.change24hPct ?? 0) >= 0;
                  const guardBadge =
                    asset.guard.tone === "emerald"
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                      : "bg-red-500/10 text-red-400 border-red-500/25";
                  const GuardIcon =
                    asset.guard.tone === "emerald"
                      ? ShieldCheck
                      : asset.guard.tone === "amber"
                        ? AlertTriangle
                        : ShieldAlert;
                  const categoryPill =
                    asset.assetType === "etf"
                      ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                      : asset.assetType === "commodity"
                        ? "bg-blue-500/10 text-blue-300 border-blue-500/25"
                        : "bg-white/[0.06] text-zinc-300 border-white/10";

                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => setSelectedId(asset.id)}
                      className={`w-full text-left px-3.5 py-3 transition cursor-pointer flex-1 flex flex-col justify-between gap-2 ${
                        active
                          ? "gloss-panel-active"
                          : "hover:bg-white/[0.03] border-l-[3px] border-l-transparent"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-sm font-mono font-extrabold ${
                                active ? "text-white" : "text-zinc-200"
                              }`}
                            >
                              {asset.ticker}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase ${categoryPill}`}
                            >
                              {CATEGORY_LABELS[asset.assetType]}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                            {asset.name} · Spot{" "}
                            <span className="font-mono tabular-nums text-zinc-300">
                              {formatPrice(asset.referencePriceUsd)}
                            </span>
                          </div>
                        </div>

                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-sm font-extrabold text-white">
                            {formatPrice(
                              asset.solanaDexPriceUsd ?? asset.referencePriceUsd
                            )}
                          </div>
                          {asset.change24hPct !== null && (
                            <div
                              className={`text-[11px] font-bold ${
                                up ? "text-emerald-400" : "text-red-400"
                              }`}
                            >
                              {up ? "+" : ""}
                              {asset.change24hPct.toFixed(2)}%
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Signature Micro-Scale + Guard Pill */}
                      <div className="space-y-1.5">
                        <SpreadGauge
                          spreadPct={asset.guard.spreadPct}
                          assetType={asset.assetType}
                          guard={asset.guard}
                          compact
                        />
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-mono font-bold ${guardBadge}`}
                          >
                            <GuardIcon className="h-2.5 w-2.5" />
                            {asset.guard.badgeLabel}
                          </span>
                          <span className="font-mono text-[9px] text-zinc-500">
                            {active ? "ACTIVE" : "SELECT"}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* COLUMN 2: Telemetry & Dual-Benchmark Canvas (xl:col-span-5) */}
          <div className="xl:col-span-5">
            {selectedAsset ? (
              <TradingChartPanel
                asset={selectedAsset}
                history={cachedHistory}
                historyLoading={historyLoading}
                timeframe={timeframe}
                onTimeframeChange={setTimeframe}
                chartMode={chartMode}
                onChartModeChange={setChartMode}
                highlightBenchmark={highlightBenchmark}
              />
            ) : (
              <div className="h-full min-h-[380px] rounded-2xl bg-white/[0.04] border border-white/10 animate-pulse" />
            )}
          </div>

          {/* COLUMN 3: Glossy Vault Execution Dock (xl:col-span-4) */}
          <div className="xl:col-span-4">
            {selectedAsset ? (
              <OrderTicketPanel
                selectedAsset={selectedAsset}
                mode={ticketMode}
                onModeChange={setTicketMode}
                walletScan={walletScan}
                walletLoading={walletLoading}
                selectedSourceSymbol={sourceSymbol}
                onSelectSourceSymbol={setSourceSymbol}
                amountInput={amountInput}
                onAmountInputChange={setAmountInput}
                onCopyBlink={(a) => void handleCopyBlink(a)}
                onPreviewDemoWallet={() => void handlePreviewDemoWallet(false)}
                onClearPreview={handleClearPreview}
                isBlinkCopied={copiedId === selectedAsset.id}
              />
            ) : (
              <div className="h-full min-h-[380px] rounded-2xl bg-white/[0.04] border border-white/10 animate-pulse" />
            )}
          </div>
        </section>

        {/* 04 // Above-the-Fold Dust-to-Stocks Ledger */}
        <DustPortfolioTable
          walletScan={walletScan}
          loading={walletLoading}
          error={walletError}
          connectedAddress={connectedAddress}
          targetTicker={selectedAsset?.ticker ?? "GLDx"}
          onPreviewDemoWallet={(scroll) =>
            void handlePreviewDemoWallet(Boolean(scroll))
          }
          onClearPreview={handleClearPreview}
          onScanConnectedWallet={() => {
            if (connectedAddress) void handleScanAddress(connectedAddress);
          }}
          onSweepToken={handleSweepToken}
        />
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#050505] py-4 mt-4">
        <div className="w-full max-w-[1920px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 px-3 lg:px-5 text-[11px] text-zinc-500">
          <div className="flex items-center gap-2 font-mono">
            <span className="font-bold text-white">PocketVault</span>
            <span>·</span>
            <span>Solana Devnet · Solana Actions &amp; Blinks</span>
          </div>
          <a
            href="https://www.coingecko.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-zinc-300 hover:text-white transition-colors"
          >
            Data provided by CoinGecko
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </footer>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-white/15 bg-[#0B0B0D]/95 px-4 py-2.5 text-xs font-mono font-semibold text-white shadow-2xl backdrop-blur-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
