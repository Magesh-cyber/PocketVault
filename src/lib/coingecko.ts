import type {
  AssetType,
  CuratedRwaId,
  FairPriceGuard,
  HistoryPoint,
  RwaAssetQuote,
  RwaHistoryResponse,
  RwasApiResponse,
  WalletScanResponse,
  WalletTokenItem,
} from "./types";
import { DEMO_WALLET_ADDRESS, isValidSolanaAddress } from "./solana";

export interface CuratedRwaConfig {
  id: CuratedRwaId;
  /** CoinGecko /rwas/{id} identifier matching the Solana xStock price unit */
  coingeckoRwaId: string;
  name: string;
  ticker: string;
  assetType: AssetType;
  tagline: string;
  issuer: string;
  accentColor: string;
  preferredTokenSymbols: string[];
  defaultMint: string;
  fallbackReferencePrice: number;
  fallbackChange24h: number;
}

export const CURATED_RWAS: CuratedRwaConfig[] = [
  {
    id: "nvidia",
    coingeckoRwaId: "nvidia",
    name: "NVIDIA",
    ticker: "NVDAx",
    assetType: "stock",
    tagline: "AI computing leader, tokenized 1:1",
    issuer: "Backed / xStocks",
    accentColor: "#059669",
    preferredTokenSymbols: ["nvdax", "nvdaon", "nvda"],
    defaultMint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
    fallbackReferencePrice: 128.34,
    fallbackChange24h: 1.71,
  },
  {
    id: "gold",
    coingeckoRwaId: "spdr-gold-shares",
    name: "Gold",
    ticker: "GLDx",
    assetType: "commodity",
    tagline: "Physical gold shares, trades 24/7",
    issuer: "Backed / xStocks",
    accentColor: "#D97706",
    preferredTokenSymbols: ["gldx", "gldon", "paxg"],
    defaultMint: "Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re",
    fallbackReferencePrice: 339.45,
    fallbackChange24h: 0.48,
  },
  {
    id: "sp-500",
    coingeckoRwaId: "spdr-s-p-500-etf-trust",
    name: "S&P 500",
    ticker: "SPYx",
    assetType: "etf",
    tagline: "Top 500 US companies in one token",
    issuer: "Backed / xStocks",
    accentColor: "#2563EB",
    preferredTokenSymbols: ["spyx", "spyon", "spy"],
    defaultMint: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
    fallbackReferencePrice: 707.67,
    fallbackChange24h: 0.35,
  },
  {
    id: "tesla",
    coingeckoRwaId: "tesla",
    name: "Tesla",
    ticker: "TSLAx",
    assetType: "stock",
    tagline: "EV, robotics & energy storage",
    issuer: "Backed / xStocks",
    accentColor: "#E11D48",
    preferredTokenSymbols: ["tslax", "tslaon", "tsla"],
    defaultMint: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
    fallbackReferencePrice: 349.82,
    fallbackChange24h: 1.35,
  },
];

export const CURATED_RWA_MAP: Record<CuratedRwaId, CuratedRwaConfig> = {
  nvidia: CURATED_RWAS[0],
  gold: CURATED_RWAS[1],
  "sp-500": CURATED_RWAS[2],
  tesla: CURATED_RWAS[3],
};

const MIN_POOL_LIQUIDITY_USD = 50_000;
const MAX_FAIR_SPREAD_PCT = 1.0;

function getCoinGeckoConfig() {
  const apiKey = process.env.COINGECKO_API_KEY?.trim() || "";
  const rawBaseUrl =
    process.env.COINGECKO_API_BASE_URL?.trim() ||
    "https://pro-api.coingecko.com/api/v3";
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const isDemoEndpoint =
    baseUrl.includes("api.coingecko.com") &&
    !baseUrl.includes("pro-api.coingecko.com");
  const authHeader = isDemoEndpoint
    ? "x-cg-demo-api-key"
    : "x-cg-pro-api-key";

  return { apiKey, baseUrl, authHeader };
}

async function cgFetch<T>(path: string, revalidate = 60): Promise<T | null> {
  const { apiKey, baseUrl, authHeader } = getCoinGeckoConfig();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (apiKey) {
    headers[authHeader] = apiKey;
  }

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      headers,
      next: { revalidate },
    });
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function isUsEquityMarketOpen(date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(date);

  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");

  if (weekday === "Sat" || weekday === "Sun") {
    return false;
  }

  const totalMinutes = hour * 60 + minute;
  // Regular US equity hours: 9:30 AM (570) to 4:00 PM (960) ET
  return totalMinutes >= 570 && totalMinutes < 960;
}

export function computeFairPriceGuard(params: {
  assetType: AssetType;
  assetName: string;
  referencePriceUsd: number | null;
  solanaDexPriceUsd: number | null;
  poolLiquidityUsd: number | null;
  usMarketOpen: boolean;
}): FairPriceGuard {
  const {
    assetType,
    assetName,
    referencePriceUsd,
    solanaDexPriceUsd,
    poolLiquidityUsd,
    usMarketOpen,
  } = params;

  const spreadPct =
    referencePriceUsd &&
    referencePriceUsd > 0 &&
    solanaDexPriceUsd &&
    solanaDexPriceUsd > 0
      ? ((solanaDexPriceUsd - referencePriceUsd) / referencePriceUsd) * 100
      : null;

  const absSpreadPct = spreadPct !== null ? Math.abs(spreadPct) : null;

  if (poolLiquidityUsd === null || poolLiquidityUsd < MIN_POOL_LIQUIDITY_USD) {
    return {
      status: "THIN_LIQUIDITY",
      badgeLabel: "THIN LIQUIDITY",
      tone: "rose",
      spreadPct,
      absSpreadPct,
      usMarketOpen,
      headline: "Low Solana DEX liquidity",
      explanation:
        poolLiquidityUsd === null
          ? `Live Solana DEX pool depth for ${assetName} is temporarily unavailable. Keep order sizes small.`
          : `Solana DEX pool liquidity is below $50,000, so larger conversions can experience extra slippage.`,
    };
  }

  const isEquityClosed = assetType !== "commodity" && !usMarketOpen;
  const hasHighSpread =
    absSpreadPct !== null && absSpreadPct > MAX_FAIR_SPREAD_PCT;

  if (hasHighSpread || isEquityClosed) {
    const spreadText =
      absSpreadPct !== null
        ? `${absSpreadPct.toFixed(2)}% ${spreadPct! >= 0 ? "above" : "below"} spot`
        : "after-hours quote";

    return {
      status: "WEEKEND_MARKUP",
      badgeLabel: "WEEKEND MARKUP",
      tone: "amber",
      spreadPct,
      absSpreadPct,
      usMarketOpen,
      headline: isEquityClosed
        ? "US market closed — check spread"
        : "Elevated DEX spread",
      explanation: isEquityClosed
        ? `US stock markets are closed right now (${spreadText}). On-chain Solana pools trade 24/7, often at a slight markup or discount.`
        : `Solana DEX price is ${spreadText}. Waiting for tighter liquidity can save on entry price.`,
    };
  }

  return {
    status: "FAIR_PRICE",
    badgeLabel: "FAIR PRICE",
    tone: "emerald",
    spreadPct,
    absSpreadPct,
    usMarketOpen,
    headline:
      assetType === "commodity"
        ? "24/7 global pricing & deep pool"
        : "Aligned with Wall Street price",
    explanation:
      absSpreadPct !== null
        ? `Solana DEX price is within ${absSpreadPct.toFixed(2)}% of the real-world reference price with strong pool liquidity.`
        : "Pool liquidity is healthy and aligned with the real-world reference price.",
  };
}

interface CgTokenizedMarketData {
  current_price?: number;
  price_change_percentage_24h?: number;
  last_updated?: string;
}

interface CgRwaMarketItem {
  id: string;
  symbol?: string;
  name?: string;
  asset_type?: string;
  image?: string;
  current_price?: number;
  price_change_percentage_24h?: number;
  last_updated?: string;
  tokenized_market_data?: CgTokenizedMarketData;
}

interface CgRwaDetailToken {
  id?: string;
  symbol?: string;
  name?: string;
  platform?: string;
  asset_platform_id?: string;
  contract_address?: string;
  platforms?: Record<string, string>;
}

interface CgRwaDetailResponse {
  id?: string;
  symbol?: string;
  name?: string;
  asset_type?: string;
  image?: {
    thumb?: string;
    small?: string;
    large?: string;
  };
  tokens?: CgRwaDetailToken[];
  tokenized_market_data?: CgTokenizedMarketData;
  last_updated?: string;
}

interface CgOnchainTokenPriceResponse {
  data?: {
    attributes?: {
      token_prices?: Record<string, string | null>;
      total_reserve_in_usd?: Record<string, string | null>;
      h24_price_change_percentage?: Record<string, string | null>;
    };
  };
}

function getTokenSolanaAddress(token: CgRwaDetailToken): string | null {
  if (
    typeof token.platforms?.solana === "string" &&
    token.platforms.solana.trim().length > 0
  ) {
    return token.platforms.solana.trim();
  }
  if (
    (token.asset_platform_id === "solana" || token.platform === "solana") &&
    typeof token.contract_address === "string" &&
    token.contract_address.trim().length > 0
  ) {
    return token.contract_address.trim();
  }
  return null;
}

function extractSolanaMint(
  tokens: CgRwaDetailToken[] | undefined,
  preferredSymbols: string[],
  fallbackMint: string
): string {
  if (!Array.isArray(tokens) || tokens.length === 0) {
    return fallbackMint;
  }

  const solanaCandidates = tokens
    .map((t) => ({
      symbol: (t.symbol || "").toLowerCase(),
      address: getTokenSolanaAddress(t),
    }))
    .filter((c): c is { symbol: string; address: string } => Boolean(c.address));

  if (solanaCandidates.length === 0) {
    return fallbackMint;
  }

  for (const preferred of preferredSymbols) {
    const match = solanaCandidates.find((c) => c.symbol === preferred);
    if (match) return match.address;
  }

  const xStockMatch = solanaCandidates.find((c) => c.symbol.endsWith("x"));
  if (xStockMatch) return xStockMatch.address;

  return solanaCandidates[0].address;
}

function lookupAddressValue(
  record: Record<string, string | null> | undefined,
  address: string
): number | null {
  if (!record) return null;
  const direct = record[address];
  if (direct !== undefined && direct !== null && direct !== "") {
    const n = Number(direct);
    return Number.isFinite(n) ? n : null;
  }
  const lower = address.toLowerCase();
  for (const [k, v] of Object.entries(record)) {
    if (k.toLowerCase() === lower && v !== null && v !== "") {
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    }
  }
  return null;
}

function normalizeAssetType(
  raw: string | undefined,
  fallback: AssetType
): AssetType {
  // Keep Gold labeled as 24/7 commodity for consumer clarity & weekend rules
  if (fallback === "commodity") return "commodity";
  const lower = raw?.toLowerCase();
  if (lower === "stock" || lower === "commodity" || lower === "etf") {
    return lower;
  }
  return fallback;
}

export async function getCuratedRwas(): Promise<RwasApiResponse> {
  const usMarketOpen = isUsEquityMarketOpen();

  const [marketsData, ...detailResults] = await Promise.all([
    cgFetch<CgRwaMarketItem[]>("/rwas/markets?vs_currency=usd&per_page=250", 60),
    ...CURATED_RWAS.map((cfg) =>
      cgFetch<CgRwaDetailResponse>(
        `/rwas/${cfg.coingeckoRwaId}?tokens=true&tokenized_market_data=true`,
        60
      )
    ),
  ]);

  const marketById = new Map<string, CgRwaMarketItem>();
  if (Array.isArray(marketsData)) {
    for (const item of marketsData) {
      if (item?.id) {
        marketById.set(item.id, item);
      }
    }
  }

  const resolvedMints = CURATED_RWAS.map((cfg, index) => {
    const detail = detailResults[index];
    return extractSolanaMint(
      detail?.tokens,
      cfg.preferredTokenSymbols,
      cfg.defaultMint
    );
  });

  const uniqueMints = Array.from(new Set(resolvedMints));
  const onchainPrices =
    uniqueMints.length > 0
      ? await cgFetch<CgOnchainTokenPriceResponse>(
          `/onchain/simple/networks/solana/token_price/${uniqueMints.join(",")}?include_total_reserve_in_usd=true&include_24hr_price_change=true`,
          60
        )
      : null;

  const tokenPricesMap = onchainPrices?.data?.attributes?.token_prices;
  const reserveMap = onchainPrices?.data?.attributes?.total_reserve_in_usd;
  const onchainChangeMap =
    onchainPrices?.data?.attributes?.h24_price_change_percentage;

  const assets: RwaAssetQuote[] = CURATED_RWAS.map((cfg, index) => {
    const market = marketById.get(cfg.coingeckoRwaId);
    const detail = detailResults[index];
    const solanaMint = resolvedMints[index];

    const liveRefPrice =
      detail?.tokenized_market_data?.current_price ??
      market?.tokenized_market_data?.current_price ??
      market?.current_price ??
      null;

    const hasLiveRef =
      typeof liveRefPrice === "number" &&
      Number.isFinite(liveRefPrice) &&
      liveRefPrice > 0;
    const referencePriceUsd = hasLiveRef
      ? liveRefPrice
      : cfg.fallbackReferencePrice;

    const solanaDexPriceUsd = lookupAddressValue(tokenPricesMap, solanaMint);
    const poolLiquidityUsd = lookupAddressValue(reserveMap, solanaMint);
    const onchainChange24h = lookupAddressValue(onchainChangeMap, solanaMint);

    const liveChange24h =
      detail?.tokenized_market_data?.price_change_percentage_24h ??
      market?.tokenized_market_data?.price_change_percentage_24h ??
      market?.price_change_percentage_24h ??
      onchainChange24h ??
      null;

    const change24hPct =
      typeof liveChange24h === "number" && Number.isFinite(liveChange24h)
        ? liveChange24h
        : cfg.fallbackChange24h;

    const isLiveSolanaQuote =
      solanaDexPriceUsd !== null && solanaDexPriceUsd > 0;

    const effectiveDexPrice = isLiveSolanaQuote
      ? solanaDexPriceUsd
      : hasLiveRef
        ? null
        : Number(
            (
              cfg.fallbackReferencePrice *
              (cfg.assetType === "commodity"
                ? 1.003
                : usMarketOpen
                  ? 1.004
                  : 1.014)
            ).toFixed(2)
          );

    const effectiveLiquidity =
      poolLiquidityUsd !== null
        ? poolLiquidityUsd
        : !hasLiveRef
          ? cfg.id === "tesla"
            ? 42_000
            : 280_000
          : null;

    const assetType = normalizeAssetType(
      detail?.asset_type ?? market?.asset_type,
      cfg.assetType
    );

    const guard = computeFairPriceGuard({
      assetType,
      assetName: cfg.name,
      referencePriceUsd,
      solanaDexPriceUsd: effectiveDexPrice,
      poolLiquidityUsd: effectiveLiquidity,
      usMarketOpen,
    });

    // Estimate price impact for a $100 consumer trade against pool reserve
    const estPriceImpactPct =
      effectiveLiquidity && effectiveLiquidity > 0
        ? Number(Math.max(0.01, (100 / effectiveLiquidity) * 100).toFixed(3))
        : null;

    return {
      id: cfg.id,
      coingeckoRwaId: cfg.coingeckoRwaId,
      name: cfg.name,
      ticker: cfg.ticker,
      assetType,
      tagline: cfg.tagline,
      issuer: cfg.issuer,
      accentColor: cfg.accentColor,
      imageUrl: detail?.image?.small || detail?.image?.large || market?.image || null,
      solanaMint,
      referencePriceUsd,
      change24hPct,
      solanaDexPriceUsd: effectiveDexPrice,
      poolLiquidityUsd: effectiveLiquidity,
      estPriceImpactPct,
      isLiveSolanaQuote,
      isFallbackData: !hasLiveRef,
      guard,
      lastUpdated:
        detail?.tokenized_market_data?.last_updated ??
        detail?.last_updated ??
        market?.tokenized_market_data?.last_updated ??
        market?.last_updated ??
        null,
      attribution: "Data provided by CoinGecko",
    };
  });

  return {
    assets,
    usMarketOpen,
    marketStatusLabel: usMarketOpen
      ? "NYSE / NASDAQ OPEN · Wall Street Live"
      : "AFTER-HOURS · 24/7 RWA & Gold Pools Active",
    fetchedAt: new Date().toISOString(),
    attribution: "Data provided by CoinGecko",
  };
}

interface CgRwaMarketChartResponse {
  tokenized_prices?: [number, number][];
  prices?: [number, number][];
}

interface CgCoinMarketChartResponse {
  prices?: [number, number][];
}

function alignAndDownsampleSeries(
  rwaPrices: [number, number][],
  solPrices: [number, number][],
  days: number,
  targetPoints = 45
): {
  points: HistoryPoint[];
  rwaEndValue: number;
  solEndValue: number;
  rwaReturnPct: number;
  solReturnPct: number;
} {
  const cutoffTs = Date.now() - days * 86_400_000;
  const filteredRwa = rwaPrices.filter(([ts]) => ts >= cutoffTs);
  const filteredSol = solPrices.filter(([ts]) => ts >= cutoffTs);

  const rwaSeries = filteredRwa.length >= 2 ? filteredRwa : rwaPrices;
  const solSeries = filteredSol.length >= 2 ? filteredSol : solPrices;

  const rwaStart = rwaSeries[0][1];
  const solStart = solSeries[0][1];

  // Match each sampled RWA point to the closest SOL timestamp
  const count = rwaSeries.length;
  const step = Math.max(1, Math.floor((count - 1) / (targetPoints - 1)));
  const indices: number[] = [];
  for (let i = 0; i < count; i += step) {
    indices.push(i);
  }
  if (indices[indices.length - 1] !== count - 1) {
    indices.push(count - 1);
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });

  let solIdx = 0;
  const points: HistoryPoint[] = indices.map((idx) => {
    const [ts, rwaPriceUsd] = rwaSeries[idx];
    while (
      solIdx + 1 < solSeries.length &&
      Math.abs(solSeries[solIdx + 1][0] - ts) <=
        Math.abs(solSeries[solIdx][0] - ts)
    ) {
      solIdx++;
    }
    const solP = solSeries[solIdx][1];
    const rwaVal = rwaStart > 0 ? (rwaPriceUsd / rwaStart) * 100 : 100;
    const solVal = solStart > 0 ? (solP / solStart) * 100 : 100;

    return {
      timestamp: ts,
      dateLabel: formatter.format(new Date(ts)),
      rwaPriceUsd: Number(rwaPriceUsd.toFixed(2)),
      rwaValue: Number(rwaVal.toFixed(2)),
      solValue: Number(solVal.toFixed(2)),
    };
  });

  const lastPoint = points[points.length - 1];
  const rwaEndValue = Math.round(lastPoint.rwaValue);
  const solEndValue = Math.round(lastPoint.solValue);

  return {
    points,
    rwaEndValue,
    solEndValue,
    rwaReturnPct: Number((lastPoint.rwaValue - 100).toFixed(1)),
    solReturnPct: Number((lastPoint.solValue - 100).toFixed(1)),
  };
}

function buildFallbackHistory(
  cfg: CuratedRwaConfig,
  days: number
): RwaHistoryResponse {
  const now = Date.now();
  const rwaTrends: Record<CuratedRwaId, number> = {
    nvidia: 118,
    gold: 112,
    "sp-500": 107,
    tesla: 114,
  };
  const scale = days / 90;
  const rwaTarget = 100 + (rwaTrends[cfg.id] - 100) * scale;
  const solTarget = 100 + (88 - 100) * scale;
  const count = 32;
  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });

  const points: HistoryPoint[] = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const ts = now - (days - Math.round(t * days)) * 86_400_000;
    const wave = Math.sin(t * Math.PI * 3) * 1.8;
    const solWave = Math.cos(t * Math.PI * 3.5) * 4.2;
    const rwaValue =
      i === 0
        ? 100
        : Number(
            (100 + (rwaTarget - 100) * t + wave * (1 - t * 0.4)).toFixed(2)
          );
    const solValue =
      i === 0
        ? 100
        : Number(
            (100 + (solTarget - 100) * t + solWave * (1 - t * 0.3)).toFixed(2)
          );
    const rwaPriceUsd = Number(
      (cfg.fallbackReferencePrice * (rwaValue / rwaTarget)).toFixed(2)
    );
    return {
      timestamp: ts,
      dateLabel: formatter.format(new Date(ts)),
      rwaPriceUsd,
      rwaValue,
      solValue,
    };
  });

  const last = points[points.length - 1];
  const rwaEndValue = Math.round(last.rwaValue);
  const solEndValue = Math.round(last.solValue);

  return {
    id: cfg.id,
    name: cfg.name,
    ticker: cfg.ticker,
    days,
    rwaEndValue,
    solEndValue,
    rwaReturnPct: Number((last.rwaValue - 100).toFixed(1)),
    solReturnPct: Number((last.solValue - 100).toFixed(1)),
    summarySentence: `$100 put into ${cfg.name} ${days} days ago would be worth about $${rwaEndValue} today, compared to about $${solEndValue} in SOL.`,
    points,
    isFallback: true,
    attribution: "Data provided by CoinGecko",
  };
}

export async function getRwaHistory(
  id: CuratedRwaId,
  requestedDays = 90
): Promise<RwaHistoryResponse> {
  const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 90;
  const cfg = CURATED_RWA_MAP[id];

  const [rwaChart, solChart] = await Promise.all([
    cgFetch<CgRwaMarketChartResponse>(
      `/rwas/${cfg.coingeckoRwaId}/market_chart?vs_currency=usd&days=90`,
      60
    ),
    cgFetch<CgCoinMarketChartResponse>(
      `/coins/solana/market_chart?vs_currency=usd&days=90`,
      60
    ),
  ]);

  // CoinGecko /rwas/{id}/market_chart returns `tokenized_prices`
  const rawRwaSeries = rwaChart?.tokenized_prices ?? rwaChart?.prices ?? [];
  const rwaPrices = rawRwaSeries.filter((p) => Array.isArray(p) && p[1] > 0);
  const solPrices = (solChart?.prices ?? []).filter(
    (p) => Array.isArray(p) && p[1] > 0
  );

  if (rwaPrices.length < 2 || solPrices.length < 2) {
    return buildFallbackHistory(cfg, days);
  }

  const { points, rwaEndValue, solEndValue, rwaReturnPct, solReturnPct } =
    alignAndDownsampleSeries(rwaPrices, solPrices, days);

  return {
    id: cfg.id,
    name: cfg.name,
    ticker: cfg.ticker,
    days,
    rwaEndValue,
    solEndValue,
    rwaReturnPct,
    solReturnPct,
    summarySentence: `$100 put into ${cfg.name} ${days} days ago would be worth about $${rwaEndValue} today, compared to about $${solEndValue} in SOL.`,
    points,
    isFallback: false,
    attribution: "Data provided by CoinGecko",
  };
}

interface CgWalletBalanceAttributes {
  network?: string;
  address?: string;
  token_type?: string;
  name?: string | null;
  symbol?: string | null;
  decimals?: number;
  coingecko_coin_id?: string | null;
  balance?: string | null;
  amount?: string | null;
  price_usd?: string | null;
  value_usd?: string | null;
  h24_price_change_percentage?: string | null;
  total_reserve_in_usd?: string | null;
}

interface CgWalletBalancesResponse {
  data?:
    | {
        attributes?: {
          wallet_address?: string;
          total_value_usd?: string;
          total_holdings?: number;
          balances?: CgWalletBalanceAttributes[];
        };
      }
    | Array<{
        id?: string;
        type?: string;
        attributes?: CgWalletBalanceAttributes;
      }>;
}

function parseWalletBalances(response: CgWalletBalancesResponse | null): {
  items: CgWalletBalanceAttributes[];
  totalHoldings: number;
  totalValueUsd: number | null;
} | null {
  if (!response?.data) return null;

  if (Array.isArray(response.data)) {
    const items = response.data
      .map((entry) => entry.attributes)
      .filter((a): a is CgWalletBalanceAttributes => Boolean(a));
    return {
      items,
      totalHoldings: items.length,
      totalValueUsd: null,
    };
  }

  const attrs = response.data.attributes;
  if (!Array.isArray(attrs?.balances)) {
    return null;
  }

  const parsedTotal = Number(attrs.total_value_usd ?? 0);
  return {
    items: attrs.balances,
    totalHoldings: Number(attrs.total_holdings ?? attrs.balances.length),
    totalValueUsd:
      Number.isFinite(parsedTotal) && parsedTotal > 0 ? parsedTotal : null,
  };
}

function classifyWalletItems(items: CgWalletBalanceAttributes[]): {
  eligibleTokens: WalletTokenItem[];
  filteredTokens: WalletTokenItem[];
} {
  const eligibleTokens: WalletTokenItem[] = [];
  const filteredTokens: WalletTokenItem[] = [];
  const seenAddresses = new Set<string>();

  for (const item of items) {
    if (item.network && item.network.toLowerCase() !== "solana") {
      continue;
    }

    const address = (item.address || "").trim();
    if (address && seenAddresses.has(address)) {
      continue;
    }
    if (address) {
      seenAddresses.add(address);
    }

    const balance = Number(item.balance ?? item.amount ?? 0);
    if (!Number.isFinite(balance) || balance <= 0) {
      continue;
    }

    const priceUsd =
      item.price_usd !== null &&
      item.price_usd !== undefined &&
      item.price_usd !== ""
        ? Number(item.price_usd)
        : null;

    const rawValue =
      item.value_usd !== null &&
      item.value_usd !== undefined &&
      item.value_usd !== ""
        ? Number(item.value_usd)
        : priceUsd !== null && Number.isFinite(priceUsd)
          ? balance * priceUsd
          : 0;
    const valueUsd = Number.isFinite(rawValue) ? rawValue : 0;

    const totalReserveInUsd =
      item.total_reserve_in_usd !== null &&
      item.total_reserve_in_usd !== undefined &&
      item.total_reserve_in_usd !== ""
        ? Number(item.total_reserve_in_usd)
        : null;

    const h24PriceChangePct =
      item.h24_price_change_percentage !== null &&
      item.h24_price_change_percentage !== undefined &&
      item.h24_price_change_percentage !== ""
        ? Number(item.h24_price_change_percentage)
        : null;

    const hasZeroOrThinLiquidity =
      totalReserveInUsd === null ||
      !Number.isFinite(totalReserveInUsd) ||
      totalReserveInUsd < 1000;
    const hasNoPrice =
      priceUsd === null || !Number.isFinite(priceUsd) || priceUsd <= 0;
    const isDust = valueUsd < 1;

    const liquidityLabel =
      hasNoPrice
        ? "No Price"
        : hasZeroOrThinLiquidity
          ? totalReserveInUsd !== null && totalReserveInUsd > 0
            ? "Thin Liquidity (<$1K)"
            : "No Liquidity"
          : isDust
            ? "Sub-$1 Dust"
            : totalReserveInUsd >= 50_000
              ? "Deep Liquidity"
              : "Verified Liquid";

    const token: WalletTokenItem = {
      address,
      name: item.name || item.symbol || "Unverified SPL Token",
      symbol: (item.symbol || "SPL").toUpperCase(),
      decimals: Number(item.decimals ?? 6),
      coingeckoCoinId: item.coingecko_coin_id ?? null,
      balance,
      priceUsd:
        priceUsd !== null && Number.isFinite(priceUsd) ? priceUsd : null,
      valueUsd,
      h24PriceChangePct:
        h24PriceChangePct !== null && Number.isFinite(h24PriceChangePct)
          ? h24PriceChangePct
          : null,
      totalReserveInUsd:
        totalReserveInUsd !== null && Number.isFinite(totalReserveInUsd)
          ? totalReserveInUsd
          : null,
      liquidityLabel,
    };

    if (hasZeroOrThinLiquidity || hasNoPrice) {
      token.filterReason =
        totalReserveInUsd !== null && totalReserveInUsd > 0 && totalReserveInUsd < 1000
          ? `Thin DEX liquidity ($${totalReserveInUsd.toFixed(0)} < $1,000) — hidden to protect you from high slippage.`
          : "Zero or unverified DEX liquidity — hidden so you don't waste fees on unswappable spam.";
      filteredTokens.push(token);
    } else if (isDust) {
      token.filterReason =
        "Worth under $1.00 — excluded so network swap fees don't outweigh the conversion.";
      filteredTokens.push(token);
    } else {
      eligibleTokens.push(token);
    }
  }

  eligibleTokens.sort((a, b) => b.valueUsd - a.valueUsd);
  filteredTokens.sort((a, b) => b.valueUsd - a.valueUsd);

  return { eligibleTokens, filteredTokens };
}

function buildFallbackWalletScan(
  walletAddress: string,
  isDemoWallet: boolean
): WalletScanResponse {
  if (!isDemoWallet) {
    return {
      walletAddress,
      isDemoWallet: false,
      totalHoldingsCount: 0,
      totalValueUsd: 0,
      eligibleTotalUsd: 0,
      eligibleTokens: [],
      filteredTokens: [],
      filteredExplanation:
        "No zero-liquidity spam or sub-$1 dust tokens found in this wallet.",
      isFallback: true,
      attribution: "Data provided by CoinGecko",
    };
  }

  const eligibleTokens: WalletTokenItem[] = [
    {
      address: "11111111111111111111111111111111",
      name: "Solana",
      symbol: "SOL",
      decimals: 9,
      coingeckoCoinId: "solana",
      balance: 2.45,
      priceUsd: 162.4,
      valueUsd: 397.88,
      h24PriceChangePct: 1.8,
      totalReserveInUsd: 85_000_000,
      liquidityLabel: "Deep Liquidity",
    },
    {
      address: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      name: "USD Coin",
      symbol: "USDC",
      decimals: 6,
      coingeckoCoinId: "usd-coin",
      balance: 48.2,
      priceUsd: 1.0,
      valueUsd: 48.2,
      h24PriceChangePct: 0.01,
      totalReserveInUsd: 120_000_000,
      liquidityLabel: "Deep Liquidity",
    },
  ];

  const filteredTokens: WalletTokenItem[] = [
    {
      address: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
      name: "Airdrop Claim Voucher",
      symbol: "CLAIM-AIRDROP",
      decimals: 6,
      coingeckoCoinId: null,
      balance: 10_000,
      priceUsd: 0,
      valueUsd: 0,
      h24PriceChangePct: null,
      totalReserveInUsd: 0,
      liquidityLabel: "No Liquidity",
      filterReason:
        "Zero or negligible DEX liquidity — hidden so you don't waste fees on unswappable spam.",
    },
  ];

  return {
    walletAddress,
    isDemoWallet: true,
    totalHoldingsCount: 3,
    totalValueUsd: 446.08,
    eligibleTotalUsd: 446.08,
    eligibleTokens,
    filteredTokens,
    filteredExplanation:
      "PocketVault automatically hides tokens with zero DEX liquidity or balances under $1.00 so newcomers never interact with spam airdrops or unprofitable dust.",
    isFallback: true,
    attribution: "Data provided by CoinGecko",
  };
}

export async function scanSolanaWallet(
  address: string
): Promise<WalletScanResponse> {
  if (!isValidSolanaAddress(address)) {
    throw new Error("Invalid Solana wallet address.");
  }

  const isDemoWallet = address === DEMO_WALLET_ADDRESS;
  const page1Response = await cgFetch<CgWalletBalancesResponse>(
    `/onchain/wallets/${encodeURIComponent(address)}/balances?networks=solana`,
    60
  );

  const parsedPage1 = parseWalletBalances(page1Response);
  if (!parsedPage1) {
    return buildFallbackWalletScan(address, isDemoWallet);
  }

  let combinedItems = [...parsedPage1.items];

  // CoinGecko wallet balances paginate at 50 items per page sorted by USD value;
  // also inspect the tail page when total_holdings > 50 to surface illiquid/dust tokens.
  if (parsedPage1.totalHoldings > 50) {
    const tailPage = Math.max(2, Math.ceil(parsedPage1.totalHoldings / 50));
    const tailResponse = await cgFetch<CgWalletBalancesResponse>(
      `/onchain/wallets/${encodeURIComponent(address)}/balances?networks=solana&page=${tailPage}`,
      60
    );
    const parsedTail = parseWalletBalances(tailResponse);
    if (parsedTail) {
      combinedItems = [...combinedItems, ...parsedTail.items];
    }
  }

  const { eligibleTokens, filteredTokens } = classifyWalletItems(combinedItems);
  const rawEligibleTotalUsd = eligibleTokens.reduce(
    (sum, t) => sum + t.valueUsd,
    0
  );
  const rawTotalValueUsd =
    parsedPage1.totalValueUsd ??
    rawEligibleTotalUsd + filteredTokens.reduce((sum, t) => sum + t.valueUsd, 0);
  const totalValueUsd = Math.max(rawTotalValueUsd, rawEligibleTotalUsd);
  const eligibleTotalUsd = Math.min(rawEligibleTotalUsd, totalValueUsd);

  return {
    walletAddress: address,
    isDemoWallet,
    totalHoldingsCount: parsedPage1.totalHoldings,
    totalValueUsd: Number(totalValueUsd.toFixed(2)),
    eligibleTotalUsd: Number(eligibleTotalUsd.toFixed(2)),
    eligibleTokens,
    filteredTokens,
    filteredExplanation:
      filteredTokens.length > 0
        ? `Filtered out ${filteredTokens.length} zero-liquidity or sub-$1 token${filteredTokens.length === 1 ? "" : "s"} out of ${parsedPage1.totalHoldings.toLocaleString()} holdings to protect you from spam airdrops and unswappable dust.`
        : "Every token detected in this wallet has active liquidity and is worth $1.00 or more.",
    isFallback: false,
    attribution: "Data provided by CoinGecko",
  };
}
