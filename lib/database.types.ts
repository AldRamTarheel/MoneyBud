export type Goal = {
  id: string;
  user_id?: string;
  name: string;
  target_amount: number;
  current_amount: number;
  created_at?: string;
};

export type TransactionRow = {
  id: string;
  user_id?: string;
  plaid_transaction_id?: string | null;
  account_id?: string | null;
  merchant_name?: string | null;
  name?: string | null;
  description?: string | null;
  amount: number;
  pending: boolean;
  category?: string[] | null;
  source?: "plaid" | "manual";
  transaction_date?: string | null;
  created_at: string | null;
};

export type BankAccountRow = {
  id: string;
  user_id: string;
  item_id: string;
  access_token: string;
  institution_name: string | null;
  current_balance: number | null;
  last_synced_at: string | null;
};
