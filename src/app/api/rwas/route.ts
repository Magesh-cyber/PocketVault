import { NextResponse } from "next/server";
import { getCuratedRwas } from "@/lib/coingecko";

export async function GET() {
  try {
    const data = await getCuratedRwas();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in GET /api/rwas:", error);
    return NextResponse.json(
      { error: "Unable to load tokenized real-world asset quotes right now." },
      { status: 500 }
    );
  }
}
