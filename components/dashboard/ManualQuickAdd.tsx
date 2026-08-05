"use client";

import { useState } from "react";
import { PlusCircle } from "lucide-react";

type Props = {
  onAdded: () => void;
};

/**
 * Manual Quick Add — fallback when Plaid is unavailable or for cash transactions.
 * Writes to Supabase via POST /api/transactions/manual (service role).
 */
export function ManualQuickAdd({ onAdded }: Props) {
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Cash");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = parseFloat(amount);
    if (!merchant.trim() || !Number.isFinite(parsed) || parsed === 0) {
      setError("Enter a merchant and non-zero amount.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/transactions/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_name: merchant.trim(),
          amount: parsed,
          category: category.trim() || "Cash",
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Failed to save transaction");
      }
      setMerchant("");
      setAmount("");
      onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
        <PlusCircle size={20} aria-hidden />
        Manual Quick Add
      </h2>
      <p className="mb-4 text-sm text-slate-500">
        Log cash spending or income. Use a positive amount for expenses, negative for deposits
        (Plaid convention).
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="flex min-w-[140px] flex-1 flex-col gap-1 text-sm font-medium">
          Merchant
          <input
            type="text"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="Coffee shop"
            className="rounded-xl border border-slate-200 px-3 py-2 text-base"
          />
        </label>
        <label className="flex w-full flex-col gap-1 text-sm font-medium sm:w-28">
          Amount
          <input
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="12.50"
            className="rounded-xl border border-slate-200 px-3 py-2 text-base"
          />
        </label>
        <label className="flex w-full flex-col gap-1 text-sm font-medium sm:w-32">
          Category
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-base"
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-emerald-600 px-5 py-2.5 font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
        >
          {submitting ? "Saving…" : "Add"}
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
    </section>
  );
}
