"use client";
// 1. ALL IMPORTS GO HERE AT THE TOP
import React, { useState, useEffect } from 'react';
import { Wallet, Target, TrendingDown, PlusCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { usePlaidLink } from 'react-plaid-link';

export default function Dashboard() {
  // 2. STATE HOOKS (Your app's "memory")
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [balance, setBalance] = useState(2500);
  const [goals, setGoals] = useState([
    { id: '1', name: "Lexus Maintenance", target_amount: 1000, current_amount: 450 },
    { id: '2', name: "Puerto Rico Trip", target_amount: 2000, current_amount: 1200 }
  ]);
  const [debts, setDebts] = useState([
    { id: '1', name: "Student Loan", total_amount: 5000, interest_rate: 4.5 }
  ]);

  const { open, ready } = usePlaidLink({
    token: linkToken,
    onSuccess: async (public_token, metadata) => {
      await fetch('/api/plaid/exchange-public-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ public_token }),
      });

      alert("Bank Connected! Your Walmart account is now synced.");
      // Optional: refresh data here
    },
  });

  // 3. FETCH DATA (Talking to your Supabase Database)
  useEffect(() => {
    async function fetchData() {
      const { data: goalsData } = await supabase.from('goals').select('*');
      if (goalsData && goalsData.length > 0) setGoals(goalsData);
      
      const { data: debtsData } = await supabase.from('debts').select('*');
      if (debtsData && debtsData.length > 0) setDebts(debtsData);
    }
    fetchData();
  }, []);

  useEffect(() => {
    const getLinkToken = async () => {
      const response = await fetch('/api/plaid/create-link-token', { method: 'POST' });
      const data = await response.json();
      setLinkToken(data.link_token);
    };
    getLinkToken();
  }, []);

  const handleAddTransaction = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!description || !amount) return alert("Please fill out both fields!");

  setIsSubmitting(true);

  // Send to Supabase
  const { error } = await supabase
    .from('transactions')
    .insert([{ 
        description: description, 
        amount: parseFloat(amount),
        category: 'Manual Entry' 
    }]);

  if (error) {
    console.error("Error adding transaction:", error);
    alert("Something went wrong!");
  } else {
    // Successfully added! Let's update the UI local state
    setBalance(prev => prev + parseFloat(amount));
    setDescription('');
    setAmount('');
    alert("Transaction Added! Your balance updated.");
  }
  setIsSubmitting(false);
};

  return (
    <main className="min-h-screen bg-slate-50 p-8 font-sans text-slate-900">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between text-center md:text-left">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Financial Command Center</h1>
            <p className="text-slate-500 italic">Managing the Lexus fund and the PR getaway.</p>
          </div>
          <button
            type="button"
            onClick={() => open()}
            disabled={!ready || !linkToken}
            className="bg-black text-white px-4 py-2 rounded-lg font-medium hover:bg-slate-800 transition disabled:opacity-50"
          >
            Connect Bank Account
          </button>
        </header>

        {/* Top Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <StatCard title="Total Balance" value={`$${balance}`} icon={<Wallet className="text-blue-500" />} />
          <StatCard title="Active Goals" value={goals.length.toString()} icon={<Target className="text-emerald-500" />} />
          <StatCard title="Total Debt" value={`$${debts.reduce((acc, d) => acc + (Number(d.total_amount) || 0), 0)}`} icon={<TrendingDown className="text-rose-500" />} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Goals Section */}
          <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2 text-slate-800">
              <Target size={20} className="text-emerald-500" /> Savings Goals
            </h2>
            <div className="space-y-6">
              {goals.map(goal => {
                const progress = (goal.current_amount / goal.target_amount) * 100;
                return (
                  <div key={goal.id} className="group">
                    <div className="flex justify-between mb-2">
                      <span className="font-medium text-slate-700">{goal.name}</span>
                      <span className="text-sm text-slate-500">${goal.current_amount} / ${goal.target_amount}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                      <div 
                        className="bg-emerald-500 h-3 rounded-full transition-all duration-1000 ease-out" 
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 lg:col-span-2">
            <h2 className="text-xl font-semibold mb-6 text-slate-800">Recent Activity</h2>
            <div className="divide-y divide-slate-100">
              <div className="py-4 flex justify-between items-center">
                <div>
                  <p className="font-medium text-slate-900">Walmart Payroll</p>
                  <p className="text-sm text-slate-500">April 3, 2026</p>
                </div>
                <span className="text-emerald-600 font-bold">+$850.00</span>
              </div>
              <div className="py-4 flex justify-between items-center">
                <div>
                  <p className="font-medium text-slate-900">Shell Gas Station (Lexus)</p>
                  <p className="text-sm text-slate-500">April 1, 2026</p>
                </div>
                <span className="text-rose-600 font-bold">-$55.20</span>
              </div>
            </div>
          </section>

          {/* Quick Actions Form */}
          <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2 text-slate-800">
              <PlusCircle size={20} className="text-blue-500" /> Quick Add
            </h2>
            <form className="space-y-4" onSubmit={handleAddTransaction}>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Description</label>
                <input 
                  type="text" 
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition" 
                  placeholder="e.g. Walmart Paycheck" 
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Amount</label>
                <input 
                  type="number" 
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition" 
                  placeholder="0.00" 
                />
              </div>
              <button 
                disabled={isSubmitting}
                className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95 disabled:opacity-50"
              >
                {isSubmitting ? 'Syncing...' : 'Update Balance'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}

function StatCard({ title, value, icon }: { title: string, value: string, icon: React.ReactNode }) {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4 hover:border-blue-200 transition">
      <div className="p-3 bg-slate-50 rounded-xl">{icon}</div>
      <div>
        <p className="text-sm text-slate-500 font-medium">{title}</p>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
      </div>
    </div>
  );
}