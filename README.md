# PocketVault

> **Own Real Stocks & Gold on Solana — Without Overpaying.**

PocketVault is a consumer-first Solana web application and Solana Blink platform built for the **CoinGecko × Superteam Long Tail Hackathon** (*"Long Tail: Consumer Apps with CoinGecko Data"* track). It lets everyday crypto newcomers convert idle wallet tokens ("dust") into 24/7 tokenized real-world assets on Solana—**NVIDIA (`NVDAx`)**, **Gold (`GLDx`)**, **S&P 500 (`SPYx`)**, and **Tesla (`TSLAx`)**—with plain-English pricing protection and zero trading jargon.

*Data provided by [CoinGecko](https://www.coingecko.com).*

---

## Key Features

- **Fair-Price Guard Storefront:** Compares real-world RWA reference prices against live Solana DEX pool prices and pool liquidity, displaying plain-English badges (`FAIR PRICE`, `WEEKEND MARKUP`, or `THIN LIQUIDITY`) and checking US equity market hours (9:30 AM – 4:00 PM ET, Mon–Fri).
- **Plain-English 90-Day Comparison:** Translates historical RWA vs. `SOL` performance into an intuitive *"$100 put into X 90 days ago..."* insight alongside a dual-line sparkline.
- **Dust-to-Stocks Wallet Scanner:** Scans Solana wallet balances, separates **Eligible to Convert** tokens (`>= $1.00`) from **Illiquid Dust Filtered Out** (zero-liquidity spam airdrops and sub-dollar dust), and supports one-click **Preview with Demo Wallet (`toly.sol`)** (`86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY`).
- **One-Tap Solana Devnet Settlement + SPL Memo:** Executes a real Solana Devnet transaction combining a `0.001 SOL` settlement transfer and an SPL Memo instruction (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) recording `POCKETVAULT|BUY|<SYMBOL>|<USD_AMOUNT>|<GUARD_STATUS>`.
- **Shareable Solana Blinks (`@solana/actions`):** Exposes `/actions.json` and `/api/actions/rwa` so any RWA card can be copied as a `solana-action:` URI and inspected via [Builderz Solana Actions Inspector](https://builderz.dev/tools/solana-actions-inspector).

---

## Local Setup

### 1. Prerequisites
- Node.js `>= 20`
- A CoinGecko Pro or Demo API key

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and add your CoinGecko API key:

```bash
cp .env.example .env.local
```

See [`.env.example`](./.env.example):
```env
# CoinGecko API Configuration (Server-side only — NEVER prefix with NEXT_PUBLIC_)
COINGECKO_API_KEY=your_coingecko_pro_or_demo_api_key
# Use https://pro-api.coingecko.com/api/v3 (x-cg-pro-api-key)
# or https://api.coingecko.com/api/v3 (x-cg-demo-api-key)
COINGECKO_API_BASE_URL=https://pro-api.coingecko.com/api/v3

# Solana Client Configuration (Public Devnet for Hackathon Judging)
NEXT_PUBLIC_SOLANA_CLUSTER=devnet
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> **Security Note:** `COINGECKO_API_KEY` is strictly server-side and is never exposed to the browser or prefixed with `NEXT_PUBLIC_`.

### 4. Run Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## How CoinGecko API is Used

All CoinGecko requests are executed server-side in Next.js App Router API routes (`src/lib/coingecko.ts` and `src/app/api/...`) with `{ next: { revalidate: 60 } }` caching and automatic header switching (`x-cg-pro-api-key` for `pro-api.coingecko.com`, `x-cg-demo-api-key` for `api.coingecko.com`):

1. **Curated RWA Storefront & Fair-Price Guard (`GET /api/rwas`)**
   - Calls `GET /rwas/markets` and `GET /rwas/{id}?tokens=true&tokenized_market_data=true` for `nvidia`, `spdr-gold-shares` (Gold `GLDx`), `spdr-s-p-500-etf-trust` (S&P 500 `SPYx`), and `tesla` to retrieve real-world reference prices, 24h changes, `asset_type` (`stock`, `commodity`, `etf`), and dynamically extracted Solana token mint addresses.
   - Calls CoinGecko Onchain `GET /onchain/simple/networks/solana/token_price/{addresses}?include_total_reserve_in_usd=true` to fetch live Solana DEX spot prices and USD pool liquidity reserves.
   - Computes percentage spread vs. real-world reference price and US market hours status to assign `FAIR PRICE`, `WEEKEND MARKUP`, or `THIN LIQUIDITY`.

2. **7D / 30D / 90D Plain-English Comparison (`GET /api/rwas/[id]/history`)**
   - Calls `GET /rwas/{id}/market_chart?vs_currency=usd&days=90` (reading `tokenized_prices`) and `GET /coins/solana/market_chart?vs_currency=usd&days=90` (reading `prices`).
   - Normalizes both series to a `$100` starting investment and returns a plain-English comparison sentence plus interactive chart points.

3. **Dust-to-Stocks Wallet Scanner (`GET /api/wallet/[address]`)**
   - Calls CoinGecko Onchain `GET /onchain/wallets/{address}/balances?networks=solana`.
   - Filters out zero-liquidity spam and sub-`$1.00` dust while surfacing liquid tokens eligible for one-tap sweeping into RWAs.

---

## How Solana is Used

- **Wallet Standard Auto-Discovery (`src/components/WalletContextProvider.tsx`):** Wraps the app in `ConnectionProvider`, `WalletProvider` (`wallets={[]}` for Phantom, Solflare, and Backpack auto-detection), and `WalletModalProvider` configured for Solana Devnet.
- **Devnet Settlement + SPL Memo (`src/lib/solana.ts` & `src/components/OrderTicketPanel.tsx`):** Builds a `VersionedTransaction` (`@solana/web3.js`) combining a `0.001 SOL` Devnet settlement transfer (`SystemProgram.transfer`) with an SPL Memo instruction (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) recording `POCKETVAULT|BUY|<SYMBOL>|<USD_AMOUNT>|<GUARD_STATUS>`, then links directly to Solana Explorer.
- **Solana Actions & Blinks (`src/app/actions.json/route.ts` & `src/app/api/actions/rwa/route.ts`):** Implements `@solana/actions` (`ActionGetResponse`, `ActionPostRequest`, `createPostResponse`, and `ACTIONS_CORS_HEADERS`) so every RWA card generates a ready-to-share `solana-action:` URI with dynamic PNG icons (`/api/actions/rwa/icon`).

---

## Demo & Screenshots

- **Demo Video:** _[Add Demo Video Link Here]_
- **Screenshots:**
  - _[Add Fair-Price Storefront Screenshot Placeholder]_
  - _[Add Dust-to-Stocks Wallet Scanner & Converter Modal Screenshot Placeholder]_
  - _[Add Solana Blink Preview Screenshot Placeholder]_
