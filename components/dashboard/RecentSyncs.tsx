"use client";

import { RefreshCcw } from "lucide-react";
import type { TransactionRow } from "@/lib/database.types";

function formatDisplayDate(t: TransactionRow): string {
  const raw = t.transaction_date || t.created_at;
  if (!raw) return "—";
  return new Date(raw).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function displayLabel(t: TransactionRow): string {
  return t.merchant_name || t.name || t.description || "Transaction";
}

/** Plaid: positive amount = money out (expense); negative = money in (credit). */
function amountClasses(amount: number): string {
  return amount < 0 ? "text-emerald-600" : "text-rose-600";
}

function formatAmount(amount: number): string {
  const prefix = amount < 0 ? "+" : "-";
  return `${prefix}$${Math.abs(amount).toFixed(2)}`;
}

type Props = {
  transactions: TransactionRow[];
};

export function RecentSyncs({ transactions }: Props) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <h2 className="mb-6 flex items-center gap-2 text-2xl font-bold">
        <RefreshCcw size={22} aria-hidden />
        Recent Syncs
      </h2>
      <div className="space-y-4">
        {transactions.length > 0 ? (
          transactions.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between border-b border-slate-50 py-3 last:border-0"
            >
              <div>
                <p className="font-bold">{displayLabel(t)}</p>
                <p className="text-xs uppercase tracking-widest text-slate-400">
                  {formatDisplayDate(t)}
                  {t.pending ? " · Pending" : ""}
                  {t.source === "manual" ? " · Manual" : ""}
                </p>
              </div>
              <span className={`font-black tabular-nums ${amountClasses(t.amount)}`}>
                {formatAmount(Number(t.amount))}
              </span>
            </div>
          ))
        ) : (
          <p className="italic text-slate-400">
            No transactions synced yet. Connect your bank or use Quick Add below.
          </p>
        )}
      </div>
    </section>
  );
}
