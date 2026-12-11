import type { Metadata } from "next";
import "@solana/wallet-adapter-react-ui/styles.css";
import "./globals.css";
import { WalletContextProvider } from "@/components/WalletContextProvider";

export const metadata: Metadata = {
  title: "PocketVault — Own Real Stocks & Gold on Solana",
  description:
    "Convert leftover Solana wallet tokens into 24/7 tokenized stocks, ETFs, and Gold with live CoinGecko Fair-Price Guard.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-slate-900">
        <WalletContextProvider>{children}</WalletContextProvider>
      </body>
    </html>
  );
}
