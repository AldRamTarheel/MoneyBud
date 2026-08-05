import { NextResponse } from "next/server";
import { getSupabaseForServer } from "@/lib/supabase-server";
import { FINANCE_COMMAND_USER_ID } from "@/lib/constants";

/** Aggregated dashboard metrics for the client (balance from linked banks). */
export async function GET() {
  const supabase = getSupabaseForServer();

  const { data: accounts, error: accountsError } = await supabase
    .from("bank_accounts")
    .select("institution_name, current_balance, last_synced_at")
    .eq("user_id", FINANCE_COMMAND_USER_ID);

  if (accountsError) {
    return NextResponse.json({ error: accountsError.message }, { status: 500 });
  }

  const balance = (accounts ?? []).reduce(
    (sum, a) => sum + Number(a.current_balance ?? 0),
    0
  );

  return NextResponse.json({
    balance,
    linked_banks: (accounts ?? []).map((a) => ({
      institution_name: a.institution_name,
      current_balance: a.current_balance,
      last_synced_at: a.last_synced_at,
    })),
  });
}
