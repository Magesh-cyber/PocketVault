export type CuratedRwaId = "nvidia" | "gold" | "sp-500" | "tesla";

export type AssetType = "stock" | "commodity" | "etf";

export type FairPriceStatus = "FAIR_PRICE" | "WEEKEND_MARKUP" | "THIN_LIQUIDITY";

export interface FairPriceGuard {
  status: FairPriceStatus;
  badgeLabel: "FAIR PRICE" | "WEEKEND MARKUP" | "THIN LIQUIDITY";
  tone: "emerald" | "amber" | "rose";
  spreadPct: number | null;
  absSpreadPct: number | null;
  usMarketOpen: boolean;
  headline: string;
  explanation: string;
}

export interface RwaAssetQuote {
  id: CuratedRwaId;
  coingeckoRwaId: string;
  name: string;
  ticker: string;
  assetType: AssetType;
  tagline: string;
  issuer: string;
  accentColor: string;
  imageUrl: string | null;
  solanaMint: string;
  referencePriceUsd: number | null;
  change24hPct: number | null;
  solanaDexPriceUsd: number | null;
  poolLiquidityUsd: number | null;
  estPriceImpactPct: number | null;
  isLiveSolanaQuote: boolean;
  isFallbackData: boolean;
  guard: FairPriceGuard;
  lastUpdated: string | null;
  attribution: "Data provided by CoinGecko";
}

export interface RwasApiResponse {
  assets: RwaAssetQuote[];
  usMarketOpen: boolean;
  marketStatusLabel: string;
  fetchedAt: string;
  attribution: "Data provided by CoinGecko";
}

export interface HistoryPoint {
  timestamp: number;
  dateLabel: string;
  rwaPriceUsd: number;
  rwaValue: number;
  solValue: number;
}

export interface RwaHistoryResponse {
  id: CuratedRwaId;
  name: string;
  ticker: string;
  days: number;
  rwaEndValue: number;
  solEndValue: number;
  rwaReturnPct: number;
  solReturnPct: number;
  summarySentence: string;
  points: HistoryPoint[];
  isFallback: boolean;
  attribution: "Data provided by CoinGecko";
}

export interface WalletTokenItem {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  coingeckoCoinId: string | null;
  balance: number;
  priceUsd: number | null;
  valueUsd: number;
  h24PriceChangePct: number | null;
  totalReserveInUsd: number | null;
  liquidityLabel: string;
  filterReason?: string;
}

export type WalletToken = WalletTokenItem;

export interface WalletScanResponse {
  walletAddress: string;
  isDemoWallet: boolean;
  totalHoldingsCount: number;
  totalValueUsd: number;
  eligibleTotalUsd: number;
  eligibleTokens: WalletTokenItem[];
  filteredTokens: WalletTokenItem[];
  filteredExplanation: string;
  isFallback: boolean;
  attribution: "Data provided by CoinGecko";
}
