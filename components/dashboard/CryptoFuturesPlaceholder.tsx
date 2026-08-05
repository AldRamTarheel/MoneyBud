"use client";

/**
 * Phase 2 — Crypto & Futures Tracker Dashboard
 * Planned integrations:
 * - Solana (SOL) wallet balance via RPC / Helius
 * - Bitcoin (BTC) spot balance via exchange API or on-chain
 * - NQ / MNQ futures positions via broker API (Tradovate, IBKR, etc.)
 *
 * Metrics to surface: aggregate USD value, 24h P&amp;L, open contracts, margin used.
 */
export function CryptoFuturesPlaceholder() {
  const placeholders = [
    { symbol: "SOL", label: "Solana", status: "Awaiting wallet RPC" },
    { symbol: "BTC", label: "Bitcoin", status: "Awaiting exchange API" },
    { symbol: "NQ/MNQ", label: "Futures", status: "Awaiting broker feed" },
  ];

  return (
    <section className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/80 p-8">
      <h2 className="mb-2 text-xl font-bold text-slate-800">Crypto &amp; Futures Tracker</h2>
      <p className="mb-6 text-sm text-slate-500">
        Placeholder for Phase 2 — digital assets and funded futures accounts.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {placeholders.map((item) => (
          <div
            key={item.symbol}
            className="rounded-2xl border border-slate-200 bg-white p-5 opacity-70"
          >
            <p className="text-lg font-black text-slate-400">{item.symbol}</p>
            <p className="text-sm font-semibold text-slate-600">{item.label}</p>
            <p className="mt-2 text-xs text-slate-400">{item.status}</p>
            <p className="mt-3 font-mono text-2xl font-bold text-slate-300">—</p>
          </div>
        ))}
      </div>
    </section>
  );
}
