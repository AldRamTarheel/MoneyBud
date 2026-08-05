/** Single-user placeholder until Supabase Auth is wired. Override via .env.local */
export const FINANCE_COMMAND_USER_ID =
  process.env.FINANCE_COMMAND_USER_ID?.trim() || "local-user";

export const PLAID_TRANSACTIONS_LOOKBACK_DAYS = 30;
