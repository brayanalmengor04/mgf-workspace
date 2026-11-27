import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatDate, formatMoney } from '../../lib/format';
import type { Database } from '../../../../../types/supabase-database.types';

type Account = Database['public']['Tables']['savings_accounts']['Row'];
type Tx = Database['public']['Tables']['savings_transactions']['Row'];

export default function SavingsAccountPanel({ account }: { account: Account }) {
  const [txs, setTxs] = useState<Tx[]>([]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    supabase
      .from('savings_transactions')
      .select('*')
      .eq('savings_account_id', account.id)
      .order('id', { ascending: false })
      .limit(8)
      .then(({ data }) => setTxs(data ?? []));
  };

  useEffect(() => {
    load();
  }, [account.id]);

  const addDeposit = async () => {
    const val = parseFloat(amount);
    if (!Number.isFinite(val) || val <= 0) return;
    setBusy(true);
    await supabase.from('savings_transactions').insert({
      savings_account_id: account.id,
      amount: val,
      type: 'deposit',
      notes: note || 'Depósito manual',
      occurred_at: new Date().toISOString(),
    });
    await supabase
      .from('savings_accounts')
      .update({ current_balance: Number(account.current_balance) + val })
      .eq('id', account.id);
    setAmount('');
    setNote('');
    load();
    setBusy(false);
    window.location.reload();
  };

  return (
    <div className="border-t border-[var(--crm-border)] pt-4">
      <p className="text-xs font-bold uppercase tracking-wider text-[var(--crm-text-dim)]">Últimos movimientos</p>
      <div className="mgf-table mt-2 w-full overflow-hidden rounded-xl border border-[var(--crm-border)]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Nota</th>
              <th className="text-right">Monto</th>
            </tr>
          </thead>
          <tbody>
            {txs.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-3 text-[var(--crm-text-muted)]">
                  Sin movimientos
                </td>
              </tr>
            ) : (
              txs.map((t) => (
                <tr key={t.id}>
                  <td className="text-[var(--crm-text-dim)]">{formatDate(t.occurred_at ?? t.created_at)}</td>
                  <td className="text-[var(--crm-text)]">{t.notes ?? t.type}</td>
                  <td className="text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatMoney(Number(t.amount), account.currency)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase text-[var(--crm-text-dim)]">
          Monto
          <input className="mgf-input !w-28 text-xs" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="min-w-[8rem] flex-1 flex-col gap-1 text-[10px] font-semibold uppercase text-[var(--crm-text-dim)] flex">
          Nota
          <input className="mgf-input text-xs" placeholder="Opcional" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={addDeposit}
          className="crm-btn-primary shrink-0 px-4 py-2.5 text-xs"
        >
          + Depósito
        </button>
      </div>
    </div>
  );
}