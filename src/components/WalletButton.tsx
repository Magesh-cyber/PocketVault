"use client";

import React, { useSyncExternalStore } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

const emptySubscribe = () => () => {};

export function WalletButton() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <div
        aria-hidden="true"
        className="h-10 w-[160px] rounded-full bg-slate-900/10 animate-pulse"
      />
    );
  }

  return <WalletMultiButton className="pocketvault-wallet-btn" />;
}
