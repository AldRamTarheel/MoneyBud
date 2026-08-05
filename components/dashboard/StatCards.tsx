"use client";

import { Wallet, Target, TrendingDown } from "lucide-react";

type Props = {
  balance: number;
  goalsCount: number;
  transactionCount: number;
};

function StatCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-5 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="rounded-2xl bg-slate-50 p-4">{icon}</div>
      <div>
        <p className="text-sm font-bold uppercase tracking-widest text-slate-400">{title}</p>
        <p className="text-3xl font-black">{value}</p>
      </div>
    </div>
  );
}

export function StatCards({ balance, goalsCount, transactionCount }: Props) {
  return (
    <div className="mb-12 grid grid-cols-1 gap-6 md:grid-cols-3">
      <StatCard
        title="Bank Balance"
        value={`$${balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        icon={<Wallet className="text-blue-500" />}
      />
      <StatCard title="Active Goals" value={goalsCount} icon={<Target className="text-emerald-500" />} />
      <StatCard
        title="Synced Transactions"
        value={transactionCount}
        icon={<TrendingDown className="text-rose-500" />}
      />
    </div>
  );
}
