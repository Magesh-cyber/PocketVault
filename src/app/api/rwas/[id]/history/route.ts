import { NextResponse } from "next/server";
import { CURATED_RWA_MAP, getRwaHistory } from "@/lib/coingecko";
import type { CuratedRwaId } from "@/lib/types";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!(id in CURATED_RWA_MAP)) {
    return NextResponse.json(
      {
        error: `Unknown asset "${id}". Supported assets: nvidia, gold, sp-500, tesla.`,
      },
      { status: 404 }
    );
  }

  const url = new URL(request.url);
  const daysParam = Number(url.searchParams.get("days") ?? "90");

  try {
    const history = await getRwaHistory(id as CuratedRwaId, daysParam);
    return NextResponse.json(history);
  } catch (error) {
    console.error(`Error in GET /api/rwas/${id}/history:`, error);
    return NextResponse.json(
      { error: "Unable to load comparison chart data right now." },
      { status: 500 }
    );
  }
}
