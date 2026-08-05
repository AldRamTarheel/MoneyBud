-- Finance Command — core schema (run in Supabase SQL Editor or via CLI)
-- Safe to re-run: uses IF NOT EXISTS / conditional alters where possible.

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- bank_accounts — Plaid access tokens (server-only writes via service role)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL DEFAULT 'local-user',
  item_id TEXT NOT NULL UNIQUE,
  access_token TEXT NOT NULL,
  institution_name TEXT,
  current_balance NUMERIC(14, 2) DEFAULT 0,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bank_accounts_user_id_idx ON public.bank_accounts (user_id);

-- ---------------------------------------------------------------------------
-- transactions — Plaid-shaped rows + manual entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL DEFAULT 'local-user',
  plaid_transaction_id TEXT UNIQUE,
  account_id TEXT,
  merchant_name TEXT,
  name TEXT,
  description TEXT,
  amount NUMERIC(14, 2) NOT NULL,
  pending BOOLEAN NOT NULL DEFAULT false,
  category TEXT[] DEFAULT '{}',
  iso_currency_code TEXT DEFAULT 'USD',
  payment_channel TEXT,
  source TEXT NOT NULL DEFAULT 'plaid' CHECK (source IN ('plaid', 'manual')),
  transaction_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS transactions_user_id_idx ON public.transactions (user_id);
CREATE INDEX IF NOT EXISTS transactions_created_at_idx ON public.transactions (created_at DESC);
CREATE INDEX IF NOT EXISTS transactions_transaction_date_idx ON public.transactions (transaction_date DESC);

-- Migrate legacy columns if an older `transactions` table already exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'transactions'
  ) THEN
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS user_id TEXT NOT NULL DEFAULT 'local-user';
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS plaid_transaction_id TEXT;
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS account_id TEXT;
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS merchant_name TEXT;
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS name TEXT;
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS pending BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS category TEXT[] DEFAULT '{}';
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS iso_currency_code TEXT DEFAULT 'USD';
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS payment_channel TEXT;
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'plaid';
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS transaction_date DATE;
    ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
  END IF;
END $$;

-- Backfill category from legacy TEXT column if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'transactions' AND column_name = 'category'
      AND data_type = 'text'
  ) THEN
    ALTER TABLE public.transactions
      ALTER COLUMN category TYPE TEXT[] USING (
        CASE
          WHEN category IS NULL OR category = '' THEN '{}'::TEXT[]
          ELSE ARRAY[category]::TEXT[]
        END
      );
  END IF;
EXCEPTION
  WHEN others THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- goals — savings buckets
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL DEFAULT 'local-user',
  name TEXT NOT NULL,
  target_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  current_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS goals_user_id_idx ON public.goals (user_id);

-- Seed demo goals only when table is empty (optional — remove if undesired)
INSERT INTO public.goals (name, target_amount, current_amount)
SELECT * FROM (VALUES
  ('Emergency Fund', 10000::NUMERIC, 2500::NUMERIC),
  ('Lexus Down Payment', 15000::NUMERIC, 4200::NUMERIC)
) AS v(name, target_amount, current_amount)
WHERE NOT EXISTS (SELECT 1 FROM public.goals LIMIT 1);

-- ---------------------------------------------------------------------------
-- Row Level Security — permissive read for local dashboard (no auth yet)
-- Writes from browser should go through Next.js API routes (service role).
-- ---------------------------------------------------------------------------
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transactions_select_anon" ON public.transactions;
CREATE POLICY "transactions_select_anon" ON public.transactions
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "goals_select_anon" ON public.goals;
CREATE POLICY "goals_select_anon" ON public.goals
  FOR SELECT TO anon, authenticated USING (true);

-- bank_accounts: no anon policies (tokens stay server-side only)

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS bank_accounts_updated_at ON public.bank_accounts;
CREATE TRIGGER bank_accounts_updated_at
  BEFORE UPDATE ON public.bank_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS transactions_updated_at ON public.transactions;
CREATE TRIGGER transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
