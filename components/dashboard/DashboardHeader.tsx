"use client";

import { PlusCircle, RefreshCcw } from "lucide-react";

type Props = {
  onConnectBank: () => void;
  onRefresh: () => void;
  connectDisabled: boolean;
  refreshing: boolean;
  linkedBankCount: number;
};

export function DashboardHeader({
  onConnectBank,
  onRefresh,
  connectDisabled,
  refreshing,
  linkedBankCount,
}: Props) {
  return (
    <header className="mb-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
      <div>
        <h1 className="text-4xl font-black tracking-tighter text-slate-900">FINANCE COMMAND</h1>
        <p className="mt-1 font-medium text-slate-500">
          Real-time bank sync
          {linkedBankCount > 0
            ? ` · ${linkedBankCount} linked account${linkedBankCount === 1 ? "" : "s"}`
            : ""}
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onConnectBank}
          disabled={connectDisabled}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-8 py-4 text-base font-bold text-white shadow-lg shadow-slate-900/20 transition hover:bg-slate-800 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <PlusCircle size={22} aria-hidden />
          Connect Real Bank
        </button>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCcw size={18} className={refreshing ? "animate-spin" : ""} aria-hidden />
          {refreshing ? "Syncing…" : "Sync & Refresh"}
        </button>
      </div>
    </header>
  );
}
