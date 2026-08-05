import { getSupabaseForServer } from "@/lib/supabase-server";
import { FINANCE_COMMAND_USER_ID } from "@/lib/constants";

export async function upsertBankAccount(params: {
  item_id: string;
  access_token: string;
  institution_name?: string | null;
  current_balance?: number;
}) {
  const supabase = getSupabaseForServer();
  const { error } = await supabase.from("bank_accounts").upsert(
    {
      user_id: FINANCE_COMMAND_USER_ID,
      item_id: params.item_id,
      access_token: params.access_token,
      institution_name: params.institution_name ?? null,
      current_balance: params.current_balance ?? 0,
      last_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "item_id" }
  );
  return { error: error?.message };
}

export async function listBankAccountsForUser(userId = FINANCE_COMMAND_USER_ID) {
  const supabase = getSupabaseForServer();
  const { data, error } = await supabase
    .from("bank_accounts")
    .select("id, user_id, item_id, access_token, institution_name, current_balance, last_synced_at")
    .eq("user_id", userId);
  return { accounts: data ?? [], error: error?.message };
}

export async function updateBankAccountBalance(
  itemId: string,
  currentBalance: number
) {
  const supabase = getSupabaseForServer();
  const { error } = await supabase
    .from("bank_accounts")
    .update({
      current_balance: currentBalance,
      last_synced_at: new Date().toISOString(),
    })
    .eq("item_id", itemId);
  return { error: error?.message };
}
