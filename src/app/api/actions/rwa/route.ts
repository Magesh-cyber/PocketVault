import {
  ACTIONS_CORS_HEADERS,
  createPostResponse,
  type ActionError,
  type ActionGetResponse,
  type ActionPostRequest,
} from "@solana/actions";
import { Connection, PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";
import { CURATED_RWA_MAP, getCuratedRwas } from "@/lib/coingecko";
import {
  buildBuyConvertTransaction,
  getSolanaRpcEndpoint,
} from "@/lib/solana";
import type { CuratedRwaId } from "@/lib/types";

function resolveAssetId(raw: string | null): CuratedRwaId {
  if (raw && raw in CURATED_RWA_MAP) {
    return raw as CuratedRwaId;
  }
  return "gold";
}

function formatUsd(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return "N/A";
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const assetId = resolveAssetId(url.searchParams.get("asset"));
    const requestOrigin = url.origin;
    const envOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
    const origin =
      envOrigin &&
      !(
        envOrigin.includes("localhost") &&
        !requestOrigin.includes("localhost") &&
        !requestOrigin.includes("127.0.0.1")
      )
        ? envOrigin
        : requestOrigin;

    const rwas = await getCuratedRwas();
    const asset =
      rwas.assets.find((a) => a.id === assetId) ?? rwas.assets[0];

    const payload: ActionGetResponse = {
      type: "action",
      icon: `${origin}/api/actions/rwa/icon?asset=${asset.id}`,
      title: `Buy ${asset.name} (${asset.ticker}) · ${asset.guard.badgeLabel}`,
      description: `${asset.tagline}. Real-world reference: ${formatUsd(asset.referencePriceUsd)} | Solana DEX: ${formatUsd(asset.solanaDexPriceUsd)}. ${asset.guard.explanation} Settles a 0.001 SOL Devnet order + SPL Memo. Data provided by CoinGecko.`,
      label: `Buy ${asset.ticker}`,
      links: {
        actions: [
          {
            type: "transaction",
            label: "$5",
            href: `/api/actions/rwa?asset=${asset.id}&amount=5`,
          },
          {
            type: "transaction",
            label: "$10",
            href: `/api/actions/rwa?asset=${asset.id}&amount=10`,
          },
          {
            type: "transaction",
            label: "$25",
            href: `/api/actions/rwa?asset=${asset.id}&amount=25`,
          },
          {
            type: "transaction",
            label: `Buy ${asset.ticker}`,
            href: `/api/actions/rwa?asset=${asset.id}&amount={amount}`,
            parameters: [
              {
                name: "amount",
                label: "Custom USD amount (e.g. 15)",
                required: true,
              },
            ],
          },
        ],
      },
    };

    return NextResponse.json(payload, {
      headers: ACTIONS_CORS_HEADERS,
    });
  } catch (error) {
    console.error("Error in GET /api/actions/rwa:", error);
    const errPayload: ActionError = {
      message: "Unable to load PocketVault Blink metadata.",
    };
    return NextResponse.json(errPayload, {
      status: 500,
      headers: ACTIONS_CORS_HEADERS,
    });
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: ACTIONS_CORS_HEADERS,
  });
}

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const assetId = resolveAssetId(url.searchParams.get("asset"));
    const rawAmount = Number(url.searchParams.get("amount") ?? "10");
    const usdAmount =
      Number.isFinite(rawAmount) && rawAmount > 0 ? Math.min(rawAmount, 100_000) : 10;

    let body: ActionPostRequest;
    try {
      body = (await request.json()) as ActionPostRequest;
    } catch {
      const err: ActionError = { message: "Invalid JSON request body." };
      return NextResponse.json(err, {
        status: 400,
        headers: ACTIONS_CORS_HEADERS,
      });
    }

    if (!body?.account) {
      const err: ActionError = { message: "Missing Solana account address." };
      return NextResponse.json(err, {
        status: 400,
        headers: ACTIONS_CORS_HEADERS,
      });
    }

    let payer: PublicKey;
    try {
      payer = new PublicKey(body.account);
    } catch {
      const err: ActionError = { message: "Invalid Solana account public key." };
      return NextResponse.json(err, {
        status: 400,
        headers: ACTIONS_CORS_HEADERS,
      });
    }

    const rwas = await getCuratedRwas();
    const asset =
      rwas.assets.find((a) => a.id === assetId) ?? rwas.assets[0];

    const connection = new Connection(getSolanaRpcEndpoint(), "confirmed");
    const { transaction, memoText } = await buildBuyConvertTransaction({
      connection,
      payer,
      symbol: asset.ticker,
      usdAmount,
      guardStatus: asset.guard.status,
    });

    const payload = await createPostResponse({
      fields: {
        type: "transaction",
        // VersionedTransaction from @solana/web3.js v3 matches @solana/actions' synchronous serialize() contract
        transaction: transaction as unknown as Parameters<
          typeof createPostResponse
        >[0]["fields"]["transaction"],
        message: `Prepared $${usdAmount} ${asset.name} (${asset.ticker}) order on Solana Devnet [${memoText}]. Data provided by CoinGecko.`,
      },
    });

    return NextResponse.json(payload, {
      headers: ACTIONS_CORS_HEADERS,
    });
  } catch (error) {
    console.error("Error in POST /api/actions/rwa:", error);
    const err: ActionError = {
      message: "Failed to build Solana Blink transaction.",
    };
    return NextResponse.json(err, {
      status: 500,
      headers: ACTIONS_CORS_HEADERS,
    });
  }
}
