export default function TransactionList({ transactions }: { transactions: any[] }) {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
      <h2 className="text-xl font-semibold mb-6 text-slate-800">Recent Activity</h2>
      <div className="divide-y divide-slate-100">
        {transactions.map((t) => (
          <div key={t.id} className="py-4 flex justify-between items-center group">
            <div>
              <p className="font-medium text-slate-900 group-hover:text-blue-600 transition">{t.description}</p>
              <p className="text-xs text-slate-400 uppercase tracking-widest">{t.category}</p>
            </div>
            <span className={`font-bold ${t.amount < 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
              {t.amount < 0 ? '-' : '+'}${Math.abs(t.amount).toFixed(2)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}