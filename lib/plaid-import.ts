import { CountryCode, type AccountBase, type Transaction } from "plaid";
import axios from "axios";
import { getPlaidClient } from "@/lib/get-plaid-client";
import { getSupabaseForServer } from "@/lib/supabase-server";
import { FINANCE_COMMAND_USER_ID, PLAID_TRANSACTIONS_LOOKBACK_DAYS } from "@/lib/constants";
import { updateBankAccountBalance } from "@/lib/bank-accounts";

function sumDepositoryCurrent(accounts: AccountBase[]): number {
  const depos = accounts.filter((a) => a.type === "depository");
  const sum = (xs: AccountBase[]) =>
    xs.reduce((s, a) => s + (a.balances?.current != null ? Number(a.balances.current) : 0), 0);
  if (depos.length > 0) return sum(depos);
  return sum(accounts);
}

function parsePlaidErrorBody(data: unknown): string | null {
  if (data == null) return null;

  if (typeof data === "string") {
    const t = data.trim();
    if (!t) return null;
    try {
      return parsePlaidErrorBody(JSON.parse(t));
    } catch {
      return t.length > 400 ? `${t.slice(0, 400)}…` : t;
    }
  }

  if (Buffer.isBuffer(data)) {
    return parsePlaidErrorBody(data.toString("utf8"));
  }

  if (typeof data !== "object") return null;
  const o = data as Record<string, unknown>;

  if (typeof o.display_message === "string" && o.display_message.trim()) {
    return o.display_message.trim();
  }

  if (typeof o.error_message === "string" && o.error_message.trim()) {
    const parts: string[] = [o.error_message.trim()];
    if (typeof o.error_code === "string" && o.error_code) parts.push(`(${o.error_code})`);
    if (typeof o.error_type === "string" && o.error_type) parts.push(`[${o.error_type}]`);
    if (typeof o.request_id === "string" && o.request_id) parts.push(`request_id=${o.request_id}`);
    return parts.join(" ");
  }

  const nested = o.error;
  if (nested && typeof nested === "object") {
    const inner = parsePlaidErrorBody(nested);
    if (inner) return inner;
  }

  return null;
}

/** Prefer Plaid's JSON body over Axios' generic "Request failed with status code 400". */
export function formatPlaidApiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const parsed = parsePlaidErrorBody(err.response?.data);
    if (parsed) return parsed;

    const st = err.response?.status;
    const raw = err.response?.data;
    let body = "";
    try {
      body =
        raw === undefined
          ? ""
          : typeof raw === "string"
            ? raw
            : JSON.stringify(raw);
    } catch {
      body = String(raw);
    }
    const snippet = body && body !== "{}" ? ` Response: ${body.slice(0, 400)}` : "";
    if (st) return `Plaid HTTP ${st}${err.response?.statusText ? ` ${err.response.statusText}` : ""}.${snippet}`;
  }
  if (err instanceof Error) return err.message;
  return "Unknown error";
}

function categoryArray(t: Transaction): string[] {
  if (t.category?.length) return t.category;
  const primary = t.personal_finance_category?.primary;
  if (primary) return [primary];
  return ["General"];
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isPlaidNotReadyError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  const code = (err.response?.data as { error_code?: string } | undefined)?.error_code;
  return (
    code === "PRODUCT_NOT_READY" ||
    code === "TRANSACTIONS_NOT_READY" ||
    code === "ITEM_NOT_READY"
  );
}

async function withPlaidNotReadyRetries<T>(fn: () => Promise<T>): Promise<T> {
  const maxAttempts = 6;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (isPlaidNotReadyError(e) && attempt < maxAttempts) {
        await sleep(2000);
        continue;
      }
      throw e;
    }
  }
  throw new Error("Plaid retry exhausted");
}

function isoDateDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function mapPlaidTransactionToRow(t: Transaction) {
  return {
    user_id: FINANCE_COMMAND_USER_ID,
    plaid_transaction_id: t.transaction_id,
    account_id: t.account_id ?? null,
    merchant_name: t.merchant_name ?? null,
    name: t.name ?? null,
    description: t.merchant_name || t.name || null,
    amount: t.amount,
    pending: Boolean(t.pending),
    category: categoryArray(t),
    iso_currency_code: t.iso_currency_code ?? "USD",
    payment_channel: t.payment_channel ?? null,
    source: "plaid" as const,
    transaction_date: t.date,
    created_at: `${t.date}T12:00:00.000Z`,
  };
}

async function fetchTransactionsLast30Days(accessToken: string): Promise<Transaction[]> {
  const plaid = getPlaidClient();
  const start_date = isoDateDaysAgo(PLAID_TRANSACTIONS_LOOKBACK_DAYS);
  const end_date = todayIsoDate();
  const all: Transaction[] = [];
  let offset = 0;
  const count = 500;

  while (true) {
    const res = await withPlaidNotReadyRetries(() =>
      plaid.transactionsGet({
        access_token: accessToken,
        start_date,
        end_date,
        options: { count, offset },
      })
    );
    const batch = res.data.transactions;
    all.push(...batch);
    const total = res.data.total_transactions;
    offset += batch.length;
    if (batch.length === 0 || offset >= total) break;
  }

  return all;
}

export async function resolveInstitutionName(accessToken: string): Promise<string | null> {
  try {
    const plaid = getPlaidClient();
    const itemRes = await plaid.itemGet({ access_token: accessToken });
    const institutionId = itemRes.data.item.institution_id;
    if (!institutionId) return null;
    const instRes = await plaid.institutionsGetById({
      institution_id: institutionId,
      country_codes: [CountryCode.Us],
    });
    return instRes.data.institution.name ?? null;
  } catch {
    return null;
  }
}

export type PlaidImportResult = {
  current_balance: number;
  imported: number;
  institution_name?: string | null;
  supabase_error?: string;
  plaid_error?: string;
};

/**
 * Fetches checking/savings balance + last 30 days of transactions from Plaid,
 * upserts into Supabase `transactions` on `plaid_transaction_id`.
 */
export async function importPlaidTransactionsAndBalance(
  accessToken: string,
  itemId?: string
): Promise<PlaidImportResult> {
  const supabase = getSupabaseForServer();

  let current_balance = 0;
  try {
    const plaid = getPlaidClient();
    const accountsRes = await withPlaidNotReadyRetries(() =>
      plaid.accountsGet({ access_token: accessToken })
    );
    current_balance = sumDepositoryCurrent(accountsRes.data.accounts);
  } catch (e) {
    console.error("[plaid-import] accountsGet failed:", formatPlaidApiError(e));
    return {
      current_balance: 0,
      imported: 0,
      plaid_error: formatPlaidApiError(e),
    };
  }

  if (itemId) {
    await updateBankAccountBalance(itemId, current_balance);
  }

  let all: Transaction[] = [];
  try {
    all = await fetchTransactionsLast30Days(accessToken);
  } catch (e) {
    console.error("[plaid-import] transactionsGet failed:", formatPlaidApiError(e));
    return {
      current_balance,
      imported: 0,
      plaid_error: formatPlaidApiError(e),
    };
  }

  const rows = all.map(mapPlaidTransactionToRow);

  if (rows.length === 0) {
    return { current_balance, imported: 0 };
  }

  const { error } = await supabase
    .from("transactions")
    .upsert(rows, { onConflict: "plaid_transaction_id", ignoreDuplicates: false });

  if (error) {
    return {
      current_balance,
      imported: 0,
      supabase_error: error.message,
    };
  }

  return { current_balance, imported: rows.length };
}
