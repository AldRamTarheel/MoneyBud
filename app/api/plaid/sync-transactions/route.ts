import { NextResponse } from "next/server";
import { formatPlaidApiError, importPlaidTransactionsAndBalance } from "@/lib/plaid-import";
import { listBankAccountsForUser } from "@/lib/bank-accounts";

/**
 * Re-syncs transactions for all linked bank accounts (last 30 days per account).
 * Optional body: { item_id?: string } to sync a single Plaid Item.
 */
export async function POST(request: Request) {
  let itemIdFilter: string | undefined;
  try {
    const body = await request.json().catch(() => ({}));
    if (body?.item_id && typeof body.item_id === "string") {
      itemIdFilter = body.item_id;
    }
  } catch {
    /* empty body is fine */
  }

  const { accounts, error: listError } = await listBankAccountsForUser();
  if (listError) {
    return NextResponse.json({ error: listError }, { status: 500 });
  }

  const targets = itemIdFilter
    ? accounts.filter((a) => a.item_id === itemIdFilter)
    : accounts;

  if (targets.length === 0) {
    return NextResponse.json(
      {
        error: itemIdFilter
          ? `No bank account found for item_id ${itemIdFilter}`
          : "No linked bank accounts. Connect a bank first.",
      },
      { status: 404 }
    );
  }

  let totalImported = 0;
  let totalBalance = 0;
  const errors: string[] = [];

  for (const account of targets) {
    try {
      const result = await importPlaidTransactionsAndBalance(
        account.access_token,
        account.item_id
      );
      totalImported += result.imported;
      totalBalance += result.current_balance;
      if (result.supabase_error) errors.push(`${account.institution_name ?? account.item_id}: ${result.supabase_error}`);
      if (result.plaid_error) errors.push(`${account.institution_name ?? account.item_id}: ${result.plaid_error}`);
    } catch (e) {
      errors.push(
        `${account.institution_name ?? account.item_id}: ${formatPlaidApiError(e)}`
      );
    }
  }

  return NextResponse.json({
    success: errors.length === 0,
    synced_accounts: targets.length,
    imported: totalImported,
    current_balance: totalBalance,
    errors: errors.length ? errors : undefined,
  });
}
