import { ACTIONS_CORS_HEADERS } from "@solana/actions";
import { ImageResponse } from "next/og";

const ASSET_ICON_MAP = {
  nvidia: { ticker: "NVDAx", accent: "#10B981", label: "NVIDIA" },
  gold: { ticker: "GLDx", accent: "#F59E0B", label: "GOLD" },
  "sp-500": { ticker: "SPYx", accent: "#3B82F6", label: "S&P 500" },
  tesla: { ticker: "TSLAx", accent: "#EF4444", label: "TESLA" },
} as const;

type AllowedAssetKey = keyof typeof ASSET_ICON_MAP;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawAsset = searchParams.get("asset");
  const key: AllowedAssetKey =
    rawAsset && rawAsset in ASSET_ICON_MAP
      ? (rawAsset as AllowedAssetKey)
      : "gold";
  const asset = ASSET_ICON_MAP[key];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#050505",
          padding: "36px",
          fontFamily: "sans-serif",
          color: "#FFFFFF",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            borderRadius: "36px",
            border: "2px solid rgba(255, 255, 255, 0.16)",
            background:
              "linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(15, 15, 18, 0.95) 55%, #050505 100%)",
            padding: "40px",
          }}
        >
          {/* Top Row: Shield Vault Emblem + Accent Pill */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "68px",
                height: "68px",
                borderRadius: "18px",
                backgroundColor: "#FFFFFF",
              }}
            >
              <svg
                width="38"
                height="38"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#050505"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 18px",
                borderRadius: "999px",
                border: `1.5px solid ${asset.accent}`,
                backgroundColor: "rgba(255, 255, 255, 0.04)",
                fontSize: "16px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: asset.accent,
              }}
            >
              POCKETVAULT · SOLANA RWA
            </div>
          </div>

          {/* Center: Large Asset Ticker */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "22px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: "#A1A1AA",
              }}
            >
              {asset.label}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "96px",
                fontWeight: 800,
                letterSpacing: "-0.04em",
                lineHeight: 1,
                color: "#FFFFFF",
              }}
            >
              {asset.ticker}
            </div>
          </div>

          {/* Bottom Footer */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              paddingTop: "20px",
              borderTop: "1px solid rgba(255, 255, 255, 0.12)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                fontSize: "20px",
                fontWeight: 600,
                color: "#D4D4D8",
              }}
            >
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "999px",
                  backgroundColor: asset.accent,
                }}
              />
              Solana × CoinGecko
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "18px",
                fontWeight: 700,
                color: "#71717A",
              }}
            >
              BLINK
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 512,
      height: 512,
      headers: {
        ...ACTIONS_CORS_HEADERS,
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600",
      },
    }
  );
}
