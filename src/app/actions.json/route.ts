import { ACTIONS_CORS_HEADERS, type ActionsJson } from "@solana/actions";
import { NextResponse } from "next/server";

export async function GET() {
  const payload: ActionsJson = {
    rules: [
      {
        pathPattern: "/rwa/*",
        apiPath: "/api/actions/rwa",
      },
      {
        pathPattern: "/",
        apiPath: "/api/actions/rwa",
      },
    ],
  };

  return NextResponse.json(payload, {
    headers: ACTIONS_CORS_HEADERS,
  });
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: ACTIONS_CORS_HEADERS,
  });
}
