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
  name: string;
  ticker: string;
  assetType: AssetType;
  tagline: string;
  issuer: string;
  accentColor: string;
  defaultMint: string;
  fallbackReferencePrice: number;
  fallbackChange24h: number;
}

export const CURATED_RWAS: CuratedRwaConfig[] = [
  {
    id: "nvidia",
    name: "NVIDIA",
    ticker: "NVDAx",
    assetType: "stock",
    tagline: "AI computing leader, tokenized 1:1",
    issuer: "Backed / xStocks",
    accentColor: "#059669",
    defaultMint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
    fallbackReferencePrice: 138.25,
    fallbackChange24h: 1.42,
  },
  {
    id: "gold",
    name: "Gold",
    ticker: "GLDx",
    assetType: "commodity",
    tagline: "Physical gold tracker, trades 24/7",
    issuer: "Backed / xStocks",
    accentColor: "#D97706",
    defaultMint: "Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re",
    fallbackReferencePrice: 265.4,
    fallbackChange24h: 0.64,
  },
  {
    id: "sp-500",
    name: "S&P 500",
    ticker: "SPYx",
    assetType: "etf",
    tagline: "Top 500 US companies in one token",
    issuer: "Backed / xStocks",
    accentColor: "#2563EB",
    defaultMint: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
    fallbackReferencePrice: 598.1,
    fallbackChange24h: 0.38,
  },
  {
    id: "tesla",
    name: "Tesla",
    ticker: "TSLAx",
    assetType: "stock",
    tagline: "EV, robotics & energy storage",
    issuer: "Backed / xStocks",
    accentColor: "#DC2626",
    defaultMint: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
    fallbackReferencePrice: 342.8,
    fallbackChange24h: -0.95,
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
    referencePriceUsd && referencePriceUsd > 0 && solanaDexPriceUsd && solanaDexPriceUsd > 0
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
  const hasHighSpread = absSpreadPct !== null && absSpreadPct > MAX_FAIR_SPREAD_PCT;

  if (hasHighSpread || isEquityClosed) {
    const spreadText =
      absSpreadPct !== null
        ? `${absSpreadPct.toFixed(2)}% ${spreadPct! >= 0 ? "above" : "below"} reference`
        : "market-closed pricing";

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
        ? `US stock markets are closed right now (${spreadText}). On-chain Solana pools still trade 24/7, often at a slight markup or discount.`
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

interface CgRwaMarketItem {
  id: string;
  symbol?: string;
  name?: string;
  asset_type?: string;
  current_price?: number;
  price_change_percentage_24h?: number;
  last_updated?: string;
}

interface CgRwaDetailToken {
  id?: string;
  symbol?: string;
  name?: string;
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
  tokenized_market_data?: {
    current_price?: number;
    price_change_percentage_24h?: number;
    last_updated?: string;
  };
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

function pickSolanaMint(
  tokens: CgRwaDetailToken[] | undefined,
  preferredTicker: string,
  fallbackMint: string
): string {
  if (!Array.isArray(tokens) || tokens.length === 0) {
    return fallbackMint;
  }

  const withSolana = tokens.filter(
    (t) => typeof t.platforms?.solana === "string" && t.platforms.solana.trim().length > 0
  );

  if (withSolana.length === 0) {
    return fallbackMint;
  }

  const lowerTicker = preferredTicker.toLowerCase();
  const exactMatch = withSolana.find(
    (t) => t.symbol?.toLowerCase() === lowerTicker
  );
  if (exactMatch?.platforms?.solana) {
    return exactMatch.platforms.solana.trim();
  }

  const xStockMatch = withSolana.find((t) =>
    t.symbol?.toLowerCase().endsWith("x")
  );
  if (xStockMatch?.platforms?.solana) {
    return xStockMatch.platforms.solana.trim();
  }

  return withSolana[0].platforms!.solana!.trim();
}

function lookupAddressValue(
  record: Record<string, string | null> | undefined,
  address: string
): number | null {
  if (!record) return null;
  const direct = record[address];
  if (direct !== undefined && direct !== null) {
    const n = Number(direct);
    return Number.isFinite(n) ? n : null;
  }
  const lower = address.toLowerCase();
  for (const [k, v] of Object.entries(record)) {
    if (k.toLowerCase() === lower && v !== null) {
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    }
  }
  return null;
}

function normalizeAssetType(raw: string | undefined, fallback: AssetType): AssetType {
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
      cgFetch<CgRwaDetailResponse>(`/rwas/${cfg.id}?tokens=true`, 60)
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
    return pickSolanaMint(detail?.tokens, cfg.ticker, cfg.defaultMint);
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

  const assets: RwaAssetQuote[] = CURATED_RWAS.map((cfg, index) => {
    const market = marketById.get(cfg.id);
    const detail = detailResults[index];
    const solanaMint = resolvedMints[index];

    const liveRefPrice =
      detail?.tokenized_market_data?.current_price ??
      market?.current_price ??
      null;

    const hasLiveRef = typeof liveRefPrice === "number" && Number.isFinite(liveRefPrice) && liveRefPrice > 0;
    const referencePriceUsd = hasLiveRef ? liveRefPrice : cfg.fallbackReferencePrice;

    const liveChange24h =
      detail?.tokenized_market_data?.price_change_percentage_24h ??
      market?.price_change_percentage_24h ??
      null;
    const change24hPct =
      typeof liveChange24h === "number" && Number.isFinite(liveChange24h)
        ? liveChange24h
        : cfg.fallbackChange24h;

    const solanaDexPriceUsd = lookupAddressValue(tokenPricesMap, solanaMint);
    const poolLiquidityUsd = lookupAddressValue(reserveMap, solanaMint);
    const isLiveSolanaQuote =
      solanaDexPriceUsd !== null && solanaDexPriceUsd > 0;

    const effectiveDexPrice = isLiveSolanaQuote
      ? solanaDexPriceUsd
      : hasLiveRef
        ? null
        : Number((cfg.fallbackReferencePrice * (cfg.assetType === "commodity" ? 1.003 : usMarketOpen ? 1.004 : 1.014)).toFixed(2));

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

    return {
      id: cfg.id,
      name: detail?.name || market?.name || cfg.name,
      ticker: cfg.ticker,
      assetType,
      tagline: cfg.tagline,
      issuer: cfg.issuer,
      accentColor: cfg.accentColor,
      imageUrl: detail?.image?.small || detail?.image?.large || null,
      solanaMint,
      referencePriceUsd,
      change24hPct,
      solanaDexPriceUsd: effectiveDexPrice,
      poolLiquidityUsd: effectiveLiquidity,
      isLiveSolanaQuote,
      isFallbackData: !hasLiveRef,
      guard,
      lastUpdated:
        detail?.tokenized_market_data?.last_updated ??
        market?.last_updated ??
        null,
      attribution: "Data provided by CoinGecko",
    };
  });

  return {
    assets,
    usMarketOpen,
    marketStatusLabel: usMarketOpen
      ? "US Stock Market Open (9:30 AM – 4:00 PM ET)"
      : "US Stock Market Closed — Gold & Solana DEXs Active 24/7",
    fetchedAt: new Date().toISOString(),
    attribution: "Data provided by CoinGecko",
  };
}

interface CgMarketChartResponse {
  prices?: [number, number][];
}

function downsampleSeries(
  rwaPrices: [number, number][],
  solPrices: [number, number][],
  targetPoints = 36
): {
  points: HistoryPoint[];
  rwaEndValue: number;
  solEndValue: number;
  rwaReturnPct: number;
  solReturnPct: number;
} {
  const rwaStart = rwaPrices[0][1];
  const solStart = solPrices[0][1];
  const count = Math.min(rwaPrices.length, solPrices.length);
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

  const points: HistoryPoint[] = indices.map((idx) => {
    const [ts, rwaP] = rwaPrices[idx];
    const [, solP] = solPrices[idx];
    const rwaVal = rwaStart > 0 ? (rwaP / rwaStart) * 100 : 100;
    const solVal = solStart > 0 ? (solP / solStart) * 100 : 100;
    return {
      timestamp: ts,
      dateLabel: formatter.format(new Date(ts)),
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

function buildFallbackHistory(cfg: CuratedRwaConfig): RwaHistoryResponse {
  const days = 90;
  const now = Date.now();
  const rwaTrends: Record<CuratedRwaId, number> = {
    nvidia: 118,
    gold: 112,
    "sp-500": 107,
    tesla: 114,
  };
  const rwaTarget = rwaTrends[cfg.id];
  const solTarget = 88;
  const count = 30;
  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });

  const points: HistoryPoint[] = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const ts = now - (days - Math.round(t * days)) * 86_400_000;
    const wave = Math.sin(t * Math.PI * 3) * 2.2;
    const solWave = Math.cos(t * Math.PI * 3.5) * 5.5;
    const rwaValue = i === 0 ? 100 : Number((100 + (rwaTarget - 100) * t + wave * (1 - t * 0.4)).toFixed(2));
    const solValue = i === 0 ? 100 : Number((100 + (solTarget - 100) * t + solWave * (1 - t * 0.3)).toFixed(2));
    return {
      timestamp: ts,
      dateLabel: formatter.format(new Date(ts)),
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
    rwaReturnPct: Number((rwaEndValue - 100).toFixed(1)),
    solReturnPct: Number((solEndValue - 100).toFixed(1)),
    summarySentence: `$100 put into ${cfg.name} 90 days ago would be worth about $${rwaEndValue} today, compared to about $${solEndValue} in SOL.`,
    points,
    isFallback: true,
    attribution: "Data provided by CoinGecko",
  };
}

export async function getRwaHistory(id: CuratedRwaId): Promise<RwaHistoryResponse> {
  const cfg = CURATED_RWA_MAP[id];
  const [rwaChart, solChart] = await Promise.all([
    cgFetch<CgMarketChartResponse>(
      `/rwas/${id}/market_chart?vs_currency=usd&days=90`,
      60
    ),
    cgFetch<CgMarketChartResponse>(
      `/coins/solana/market_chart?vs_currency=usd&days=90`,
      60
    ),
  ]);

  const rwaPrices = rwaChart?.prices?.filter((p) => Array.isArray(p) && p[1] > 0) ?? [];
  const solPrices = solChart?.prices?.filter((p) => Array.isArray(p) && p[1] > 0) ?? [];

  if (rwaPrices.length < 2 || solPrices.length < 2) {
    return buildFallbackHistory(cfg);
  }

  const { points, rwaEndValue, solEndValue, rwaReturnPct, solReturnPct } =
    downsampleSeries(rwaPrices, solPrices);

  return {
    id: cfg.id,
    name: cfg.name,
    ticker: cfg.ticker,
    days: 90,
    rwaEndValue,
    solEndValue,
    rwaReturnPct,
    solReturnPct,
    summarySentence: `$100 put into ${cfg.name} 90 days ago would be worth about $${rwaEndValue} today, compared to about $${solEndValue} in SOL.`,
    points,
    isFallback: false,
    attribution: "Data provided by CoinGecko",
  };
}

interface CgWalletBalancesResponse {
  data?: {
    attributes?: {
      wallet_address?: string;
      total_value_usd?: string;
      balances?: Array<{
        network?: string;
        address?: string;
        token_type?: string;
        name?: string;
        symbol?: string;
        decimals?: number;
        coingecko_coin_id?: string | null;
        balance?: string | null;
        price_usd?: string | null;
        value_usd?: string | null;
        h24_price_change_percentage?: string | null;
        total_reserve_in_usd?: string | null;
      }>;
    };
  };
}

function buildFallbackWalletScan(walletAddress: string, isDemoWallet: boolean): WalletScanResponse {
  if (!isDemoWallet) {
    return {
      walletAddress,
      isDemoWallet: false,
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
      address: "So11111111111111111111111111111111111111112",
      name: "Solana",
      symbol: "SOL",
      decimals: 9,
      coingeckoCoinId: "solana",
      balance: 2.45,
      priceUsd: 162.4,
      valueUsd: 397.88,
      h24PriceChangePct: 1.8,
      totalReserveInUsd: 85_000_000,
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
    },
    {
      address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
      name: "Bonk",
      symbol: "BONK",
      decimals: 5,
      coingeckoCoinId: "bonk",
      balance: 620_000,
      priceUsd: 0.000024,
      valueUsd: 14.88,
      h24PriceChangePct: -2.3,
      totalReserveInUsd: 9_400_000,
    },
    {
      address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
      name: "Jupiter",
      symbol: "JUP",
      decimals: 6,
      coingeckoCoinId: "jupiter-exchange-solana",
      balance: 11.5,
      priceUsd: 0.92,
      valueUsd: 10.58,
      h24PriceChangePct: 0.7,
      totalReserveInUsd: 18_200_000,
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
      filterReason:
        "Zero DEX liquidity — hidden automatically so you don't waste fees on unswappable spam.",
    },
    {
      address: "5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm",
      name: "Micro Meme Dust",
      symbol: "DUST",
      decimals: 6,
      coingeckoCoinId: null,
      balance: 420,
      priceUsd: 0.0005,
      valueUsd: 0.21,
      h24PriceChangePct: null,
      totalReserveInUsd: 120,
      filterReason:
        "Under $1.00 — excluded so network fees don't eat your conversion.",
    },
  ];

  return {
    walletAddress,
    isDemoWallet: true,
    totalValueUsd: 471.75,
    eligibleTotalUsd: 471.54,
    eligibleTokens,
    filteredTokens,
    filteredExplanation:
      "PocketVault automatically hides tokens with zero DEX liquidity or balances under $1.00 so newcomers never interact with spam airdrops or unprofitable dust.",
    isFallback: true,
    attribution: "Data provided by CoinGecko",
  };
}

export async function scanSolanaWallet(address: string): Promise<WalletScanResponse> {
  if (!isValidSolanaAddress(address)) {
    throw new Error("Invalid Solana wallet address.");
  }

  const isDemoWallet = address === DEMO_WALLET_ADDRESS;
  const response = await cgFetch<CgWalletBalancesResponse>(
    `/onchain/wallets/${encodeURIComponent(address)}/balances?networks=solana`,
    60
  );

  const rawBalances = response?.data?.attributes?.balances;
  if (!Array.isArray(rawBalances)) {
    return buildFallbackWalletScan(address, isDemoWallet);
  }

  const eligibleTokens: WalletTokenItem[] = [];
  const filteredTokens: WalletTokenItem[] = [];

  for (const item of rawBalances) {
    if (item.network && item.network.toLowerCase() !== "solana") {
      continue;
    }

    const balance = Number(item.balance ?? 0);
    if (!Number.isFinite(balance) || balance <= 0) {
      continue;
    }

    const priceUsd =
      item.price_usd !== null && item.price_usd !== undefined
        ? Number(item.price_usd)
        : null;
    const rawValue =
      item.value_usd !== null && item.value_usd !== undefined
        ? Number(item.value_usd)
        : priceUsd !== null
          ? balance * priceUsd
          : 0;
    const valueUsd = Number.isFinite(rawValue) ? rawValue : 0;

    const totalReserveInUsd =
      item.total_reserve_in_usd !== null && item.total_reserve_in_usd !== undefined
        ? Number(item.total_reserve_in_usd)
        : null;

    const h24PriceChangePct =
      item.h24_price_change_percentage !== null &&
      item.h24_price_change_percentage !== undefined
        ? Number(item.h24_price_change_percentage)
        : null;

    const token: WalletTokenItem = {
      address: item.address || "",
      name: item.name || item.symbol || "Unknown Token",
      symbol: (item.symbol || "TOKEN").toUpperCase(),
      decimals: Number(item.decimals ?? 6),
      coingeckoCoinId: item.coingecko_coin_id ?? null,
      balance,
      priceUsd: priceUsd !== null && Number.isFinite(priceUsd) ? priceUsd : null,
      valueUsd,
      h24PriceChangePct:
        h24PriceChangePct !== null && Number.isFinite(h24PriceChangePct)
          ? h24PriceChangePct
          : null,
      totalReserveInUsd:
        totalReserveInUsd !== null && Number.isFinite(totalReserveInUsd)
          ? totalReserveInUsd
          : null,
    };

    const hasZeroLiquidity =
      token.totalReserveInUsd !== null && token.totalReserveInUsd <= 0;
    const hasNoPrice = token.priceUsd === null || token.priceUsd <= 0;

    if (hasZeroLiquidity || hasNoPrice) {
      token.filterReason =
        "Zero DEX liquidity — hidden automatically so you don't waste fees on unswappable or spam tokens.";
      filteredTokens.push(token);
    } else if (token.valueUsd < 1) {
      token.filterReason =
        "Under $1.00 — excluded so transaction fees don't outweigh the conversion.";
      filteredTokens.push(token);
    } else {
      eligibleTokens.push(token);
    }
  }

  eligibleTokens.sort((a, b) => b.valueUsd - a.valueUsd);
  filteredTokens.sort((a, b) => b.valueUsd - a.valueUsd);

  const eligibleTotalUsd = eligibleTokens.reduce((sum, t) => sum + t.valueUsd, 0);
  const parsedTotal = Number(response?.data?.attributes?.total_value_usd ?? 0);
  const totalValueUsd =
    Number.isFinite(parsedTotal) && parsedTotal > 0
      ? parsedTotal
      : eligibleTotalUsd +
        filteredTokens.reduce((sum, t) => sum + t.valueUsd, 0);

  return {
    walletAddress: address,
    isDemoWallet,
    totalValueUsd: Number(totalValueUsd.toFixed(2)),
    eligibleTotalUsd: Number(eligibleTotalUsd.toFixed(2)),
    eligibleTokens,
    filteredTokens,
    filteredExplanation:
      filteredTokens.length > 0
        ? `Filtered out ${filteredTokens.length} zero-liquidity or sub-$1 token${filteredTokens.length === 1 ? "" : "s"} to protect you from spam airdrops and unswappable dust.`
        : "Every token detected in this wallet has active liquidity and is worth $1 or more.",
    isFallback: false,
    attribution: "Data provided by CoinGecko",
  };
}
