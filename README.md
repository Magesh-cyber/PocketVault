# PocketVault

Consumer-first Solana RWA vault terminal and Solana Blink platform for buying or sweeping leftover wallet tokens ("dust") into 24/7 tokenized US stocks, ETFs, and bullion (`NVDAx`, `GLDx`, `SPYx`, `TSLAx`) with real-time Fair-Price Guard protection.

Built from scratch between December 1–15, 2026 for the **CoinGecko × Superteam Long Tail Hackathon** (*Consumer Apps with CoinGecko Data* track).

- **Live App:** https://pocketvault-five.vercel.app
- **Solana Actions Manifest:** https://pocketvault-five.vercel.app/actions.json
- **Gold (`GLDx`) Solana Action Endpoint:** https://pocketvault-five.vercel.app/api/actions/rwa?asset=gold
- **Inspect Live Blink:** https://builderz.dev/tools/solana-actions-inspector
- **Demo Video (3 Min):** _Uploading shortly_

---

## Screenshots

| Vault Terminal & Fair-Price Guard | Dust-to-Stocks Wallet Scanner (`toly.sol`) |
| :---: | :---: |
| ![PocketVault Vault Terminal](./public/screenshots/home.png) | ![Wallet Balance Scanner](./public/screenshots/wallet_balance.png) |

| Zero-Liquidity Spam & Dust Filter | RWA Checkout & Devnet Execution Dock |
| :---: | :---: |
| ![Filtered Illiquid Dust](./public/screenshots/dust_spam.png) | ![Checkout and Receipt](./public/screenshots/checkout.png) |

---

## How CoinGecko API is Used

All CoinGecko requests execute inside server-side Next.js App Router endpoints (`src/app/api/**`) using `COINGECKO_API_KEY` with 60-second caching (`{ next: { revalidate: 60 } }`) and explicit CoinGecko attribution across the UI:

1. **RWA Reference Pricing & Solana Mint Discovery (`GET /api/rwas`):**
   - Queries `GET /rwas/markets` and `GET /rwas/{id}?tokens=true&tokenized_market_data=true` for `nvidia`, `spdr-gold-shares`, `spdr-s-p-500-etf-trust`, and `tesla` to retrieve real-world spot reference prices, 24h changes, and Solana SPL token mint addresses.
2. **Live Solana DEX Pool Quotes & Fair-Price Guard (`GET /api/rwas`):**
   - Queries CoinGecko Onchain `GET /onchain/simple/networks/solana/token_price/{addresses}?include_total_reserve_in_usd=true` to compare real-time Solana DEX execution quotes and USD pool liquidity against off-chain spot prices—flagging `FAIR PRICE`, `WEEKEND MARKUP` (during US equity market off-hours), or `THIN LIQUIDITY`.
3. **90-Day `$100` Performance Benchmark (`GET /api/rwas/[id]/history`):**
   - Queries `GET /rwas/{id}/market_chart?vs_currency=usd&days=90` (`tokenized_prices`) and `GET /coins/solana/market_chart?vs_currency=usd&days=90` (`prices`) to calculate what `$100` invested 90 days ago in each RWA is worth today compared to `SOL`.
4. **Dust-to-Stocks Wallet Scanner (`GET /api/wallet/[address]`):**
   - Queries CoinGecko Onchain `GET /onchain/wallets/{address}/balances?networks=solana` to separate verified liquid holdings from zero-liquidity spam and unswappable dust tokens.

---

## How Solana is Used

1. **Wallet Standard Auto-Discovery (`src/components/WalletContextProvider.tsx`):**
   - Integrates `@solana/wallet-adapter-react` with Wallet Standard (`wallets={[]}`) for one-click Phantom, Solflare, and Backpack connection on Solana Devnet.
2. **Verifiable Devnet Settlement + SPL Memo Receipts (`src/lib/solana.ts`):**
   - Builds a `VersionedTransaction` combining a `0.001 SOL` Devnet settlement transfer with an on-chain SPL Memo (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) recording `POCKETVAULT|BUY|<SYMBOL>|<USD_AMOUNT>|<GUARD_STATUS>`, verifiable directly on Solana Explorer.
3. **Native Solana Actions & Blinks (`@solana/actions` + `next/og`):**
   - Exposes `GET /actions.json`, `GET / POST /api/actions/rwa`, and dynamic PNG icon generation at `GET /api/actions/rwa/icon` with `ACTIONS_CORS_HEADERS` so any RWA vault (`NVDAx`, `GLDx`, `SPYx`, `TSLAx`) can be shared and executed as a Solana Blink.

---

## Local Setup

1. Clone the repository and install dependencies:
   ```bash
   git clone [https://github.com/Magesh-cyber/PocketVault.git](https://github.com/Magesh-cyber/PocketVault.git)
   cd PocketVault
   npm install --legacy-peer-deps