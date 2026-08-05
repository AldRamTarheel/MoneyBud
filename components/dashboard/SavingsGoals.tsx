"use client";

import type { Goal } from "@/lib/database.types";

type Props = {
  goals: Goal[];
};

export function SavingsGoals({ goals }: Props) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <h2 className="mb-6 text-2xl font-bold">Savings Goals</h2>
      {goals.length === 0 ? (
        <p className="italic text-slate-400">
          No goals in the database yet. Add rows to the goals table in Supabase.
        </p>
      ) : (
        <div className="space-y-8">
          {goals.map((goal) => {
            const target = Number(goal.target_amount) || 0;
            const current = Number(goal.current_amount) || 0;
            const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
            return (
              <div key={goal.id}>
                <div className="mb-2 flex justify-between">
                  <span className="font-bold">{goal.name}</span>
                  <span className="text-sm font-medium text-slate-500">
                    ${current.toLocaleString()} / ${target.toLocaleString()}
                  </span>
                </div>
                <div className="h-4 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-700"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1 text-right text-xs text-slate-400">{pct.toFixed(0)}% funded</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
