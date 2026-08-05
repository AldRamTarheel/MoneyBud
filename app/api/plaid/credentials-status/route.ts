import { NextResponse } from "next/server";
import { getPlaidEnvDiagnostics } from "@/lib/get-plaid-client";

/**
 * Local debugging: confirms which Plaid host/env the server resolves (no secrets returned).
 * Open: GET http://localhost:3000/api/plaid/credentials-status
 */
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 404 });
  }
  return NextResponse.json(getPlaidEnvDiagnostics());
}
