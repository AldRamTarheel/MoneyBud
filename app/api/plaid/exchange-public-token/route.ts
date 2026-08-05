import axios from "axios";
import { NextResponse } from "next/server";
import {
  formatPlaidApiError,
  importPlaidTransactionsAndBalance,
  resolveInstitutionName,
} from "@/lib/plaid-import";
import { getPlaidClient } from "@/lib/get-plaid-client";
import { upsertBankAccount } from "@/lib/bank-accounts";

export async function POST(request: Request) {
  let body: { public_token?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const public_token = body?.public_token;
  if (typeof public_token !== "string" || !public_token.trim()) {
    return NextResponse.json({ error: "public_token is required" }, { status: 400 });
  }

  try {
    const plaid = getPlaidClient();
    const response = await plaid.itemPublicTokenExchange({ public_token });

    const accessToken = response.data.access_token;
    const itemId = response.data.item_id;

    const institution_name = await resolveInstitutionName(accessToken);

    const importResult = await importPlaidTransactionsAndBalance(accessToken, itemId);

    const bankSave = await upsertBankAccount({
      item_id: itemId,
      access_token: accessToken,
      institution_name,
      current_balance: importResult.current_balance,
    });

    return NextResponse.json({
      status: "success",
      item_id: itemId,
      institution_name,
      current_balance: importResult.current_balance,
      imported: importResult.imported,
      supabase_error: importResult.supabase_error ?? bankSave.error,
      plaid_error: importResult.plaid_error,
    });
  } catch (error: unknown) {
    const message = formatPlaidApiError(error);
    console.error("[exchange-public-token]", message);
    const status = axios.isAxiosError(error) && error.response?.status ? error.response.status : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
