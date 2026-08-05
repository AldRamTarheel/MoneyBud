import { NextResponse } from "next/server";
import { getSupabaseForServer } from "@/lib/supabase-server";
import { FINANCE_COMMAND_USER_ID } from "@/lib/constants";

/**
 * Manual Quick Add — writes a cash transaction directly to Supabase.
 * Body: { merchant_name, amount, category?, transaction_date? }
 * amount: positive = expense (outflow), negative = income (Plaid convention)
 */
export async function POST(request: Request) {
  let body: {
    merchant_name?: unknown;
    amount?: unknown;
    category?: unknown;
    transaction_date?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const merchant_name =
    typeof body.merchant_name === "string" ? body.merchant_name.trim() : "";
  const amount = Number(body.amount);

  if (!merchant_name) {
    return NextResponse.json({ error: "merchant_name is required" }, { status: 400 });
  }
  if (!Number.isFinite(amount) || amount === 0) {
    return NextResponse.json({ error: "amount must be a non-zero number" }, { status: 400 });
  }

  const category =
    typeof body.category === "string" && body.category.trim()
      ? [body.category.trim()]
      : ["Manual"];

  const transaction_date =
    typeof body.transaction_date === "string" && body.transaction_date.trim()
      ? body.transaction_date.trim()
      : new Date().toISOString().slice(0, 10);

  const manualId = `manual-${crypto.randomUUID()}`;
  const supabase = getSupabaseForServer();

  const { data, error } = await supabase
    .from("transactions")
    .insert({
      user_id: FINANCE_COMMAND_USER_ID,
      plaid_transaction_id: manualId,
      merchant_name,
      name: merchant_name,
      description: merchant_name,
      amount,
      pending: false,
      category,
      source: "manual",
      transaction_date,
      created_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, id: data?.id });
}
