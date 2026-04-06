import { supabase } from '@/lib/supabase';
import { Configuration, PlaidApi, PlaidEnvironments } from 'plaid';
import { NextResponse } from 'next/server';

const configuration = new Configuration({
    basePath: PlaidEnvironments[process.env.PLAID_ENV || 'sandbox'],
    baseOptions: {
        headers: {
            'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
            'PLAID-SECRET': process.env.PLAID_SECRET,
        },
    },
});

const plaidClient = new PlaidApi(configuration);

export async function POST(request: Request) {
  const { access_token } = await request.json();

  // 1. Fetch transactions from Plaid (last 30 days)
  const response = await plaidClient.transactionsGet({
    access_token: access_token,
    start_date: '2026-03-01', 
    end_date: '2026-04-05',
  });

  const transactions = response.data.transactions;

  // 2. Map them to your Supabase table format
  const formattedData = transactions.map(t => ({
    description: t.name,
    amount: t.amount,
    category: t.category?.[0] || 'General',
    created_at: t.date
  }));

  // 3. Insert into Supabase
  const { error } = await supabase.from('transactions').insert(formattedData);

  return NextResponse.json({ success: !error });
}