"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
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
import { ConverterModal } from "./ConverterModal";
import { RwaCard } from "./RwaCard";
import { WalletButton } from "./WalletButton";
import { WalletScannerSection } from "./WalletScannerSection";

async function fetchRwasAndHistories(): Promise<{
  rwas: RwasApiResponse;
  histories: Partial<Record<CuratedRwaId, RwaHistoryResponse>>;
}> {
  const res = await fetch("/api/rwas");
  if (!res.ok) {
    throw new Error("Failed to load curated RWA prices.");
  }
  const rwas = (await res.json()) as RwasApiResponse;

  const historyResults = await Promise.allSettled(
    rwas.assets.map(async (asset) => {
      const hRes = await fetch(`/api/rwas/${asset.id}/history`);
      if (!hRes.ok) return null;
      return (await hRes.json()) as RwaHistoryResponse;
    })
  );

  const histories: Partial<Record<CuratedRwaId, RwaHistoryResponse>> = {};
  for (const result of historyResults) {
    if (result.status === "fulfilled" && result.value) {
      histories[result.value.id] = result.value;
    }
  }

  return { rwas, histories };
}

async function fetchWalletScan(address: string): Promise<WalletScanResponse> {
  const res = await fetch(`/api/wallet/${encodeURIComponent(address)}`);
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error || "Failed to scan Solana wallet.");
  }
  return json as WalletScanResponse;
}

export function PocketVaultClient() {
  const { publicKey, connected } = useWallet();
  const connectedAddress = connected && publicKey ? publicKey.toBase58() : null;

  const [rwasData, setRwasData] = useState<RwasApiResponse | null>(null);
  const [rwasLoading, setRwasLoading] = useState(true);
  const [rwasError, setRwasError] = useState<string | null>(null);

  const [histories, setHistories] = useState<
    Partial<Record<CuratedRwaId, RwaHistoryResponse>>
  >({});

  const [walletScan, setWalletScan] = useState<WalletScanResponse | null>(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [walletError, setWalletError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalAsset, setModalAsset] = useState<RwaAssetQuote | null>(null);
  const [modalSourceToken, setModalSourceToken] =
    useState<WalletTokenItem | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const handleRefreshRwas = useCallback(async () => {
    setRwasLoading(true);
    setRwasError(null);
    try {
      const { rwas, histories: nextHistories } = await fetchRwasAndHistories();
      setRwasData(rwas);
      setHistories(nextHistories);
    } catch (err) {
      setRwasError(
        err instanceof Error ? err.message : "Could not load RWA quotes."
      );
    } finally {
      setRwasLoading(false);
    }
  }, []);

  const handleScanAddress = useCallback(async (address: string) => {
    setWalletLoading(true);
    setWalletError(null);
    try {
      const data = await fetchWalletScan(address);
      setWalletScan(data);
    } catch (err) {
      setWalletError(
        err instanceof Error ? err.message : "Could not scan wallet balances."
      );
    } finally {
      setWalletLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchRwasAndHistories()
      .then(({ rwas, histories: nextHistories }) => {
        if (cancelled) return;
        setRwasData(rwas);
        setHistories(nextHistories);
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

  useEffect(() => {
    let cancelled = false;
    const targetAddress = connectedAddress || DEMO_WALLET_ADDRESS;
    fetchWalletScan(targetAddress)
      .then((data) => {
        if (cancelled) return;
        setWalletScan(data);
        setWalletError(null);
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

  function handleOpenModal(
    asset?: RwaAssetQuote,
    sourceToken?: WalletTokenItem
  ) {
    setModalAsset(asset ?? rwasData?.assets?.[0] ?? null);
    setModalSourceToken(sourceToken ?? null);
    setModalOpen(true);
  }

  async function handleCopyBlink(asset: RwaAssetQuote) {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";
    const blinkUrl = `https://dial.to/?action=solana-action:${origin}/api/actions/rwa?asset=${asset.id}`;
    try {
      await navigator.clipboard.writeText(blinkUrl);
      setCopiedId(asset.id);
      showToast(`Copied ${asset.ticker} Blink URL to clipboard!`);
      setTimeout(() => {
        setCopiedId((curr) => (curr === asset.id ? null : curr));
      }, 2500);
    } catch {
      showToast(`Blink URL: ${blinkUrl}`);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight text-slate-900">
                  PocketVault
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Devnet Judge Mode
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                24/7 Tokenized Stocks, ETFs &amp; Gold on Solana
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="sm:hidden inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
              Devnet
            </span>
            <WalletButton />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {/* Hero */}
        <section className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-9 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                Fair-Price Guard + Solana Blinks
              </div>
              <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
                Own Real Stocks &amp; Gold on Solana — Without Overpaying.
              </h1>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Convert idle wallet tokens into{" "}
                <strong className="text-slate-800">NVIDIA</strong>,{" "}
                <strong className="text-slate-800">Gold</strong>,{" "}
                <strong className="text-slate-800">S&amp;P 500</strong>, and{" "}
                <strong className="text-slate-800">Tesla</strong> in plain
                English. We compare live Solana DEX pools against real-world
                prices so you never overpay on weekends or thin pools.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenModal(rwasData?.assets?.[0])}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
              >
                <Zap className="h-4 w-4" />
                One-Tap Buy / Convert
              </button>
              <a
                href="#wallet-scanner"
                className="inline-flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Scan Wallet Dust
              </a>
            </div>
          </div>

          {/* Market Status Strip */}
          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="font-medium">
                {rwasData?.marketStatusLabel ??
                  "Checking Wall Street & Solana DEX market hours..."}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleRefreshRwas()}
              disabled={rwasLoading}
              className="inline-flex items-center gap-1.5 self-start sm:self-auto text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${rwasLoading ? "animate-spin" : ""}`}
              />
              Refresh live quotes
            </button>
          </div>
        </section>

        {/* Curated RWA Storefront */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Curated Real-World Assets
              </h2>
              <p className="text-sm text-slate-600">
                Live CoinGecko reference prices paired with Solana DEX pool
                depth checks.
              </p>
            </div>
          </div>

          {rwasError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {rwasError}
            </div>
          )}

          {rwasLoading && !rwasData ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-96 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(rwasData?.assets ?? []).map((asset) => (
                <RwaCard
                  key={asset.id}
                  asset={asset}
                  history={histories[asset.id]}
                  isCopied={copiedId === asset.id}
                  onBuyConvert={(a) => handleOpenModal(a)}
                  onCopyBlink={(a) => void handleCopyBlink(a)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Dust-to-Stocks Wallet Scanner */}
        <WalletScannerSection
          walletScan={walletScan}
          loading={walletLoading}
          error={walletError}
          connectedAddress={connectedAddress}
          onPreviewDemoWallet={() => void handleScanAddress(DEMO_WALLET_ADDRESS)}
          onScanConnectedWallet={() => {
            if (connectedAddress) void handleScanAddress(connectedAddress);
          }}
          onConvertToken={(token) =>
            handleOpenModal(rwasData?.assets?.[0], token)
          }
        />
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E2E8F0] bg-white py-6 mt-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-800">PocketVault</span>
            <span>·</span>
            <span>Built on Solana Devnet with Solana Actions &amp; Blinks</span>
          </div>
          <a
            href="https://www.coingecko.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-emerald-700 transition-colors"
          >
            Data provided by CoinGecko
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </footer>

      {/* Converter Modal */}
      {modalOpen && (
        <ConverterModal
          key={`${modalAsset?.id ?? "gold"}-${modalSourceToken?.symbol ?? "SOL"}`}
          onClose={() => setModalOpen(false)}
          assets={rwasData?.assets ?? []}
          selectedAsset={modalAsset}
          walletScan={walletScan}
          initialSourceToken={modalSourceToken}
        />
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs sm:text-sm font-semibold text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
