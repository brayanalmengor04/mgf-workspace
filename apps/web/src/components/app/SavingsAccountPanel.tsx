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
    window.location.reload();
  };

  return (
    <Profile className="mt-4 border-t border-[var(--crm-border)] pt-4">
      <p className="text-xs font-bold uppercase text-[var(--crm-text-dim)]">Movimientos</p>
      <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-[var(--crm-text-muted)]">
        {txs.map((t) => (
          <li key={t.id} className="flex justify-between">
            <span>{t.notes ?? t.type}</span>
            <span className="tabular-nums">{formatMoney(Number(t.amount), account.currency)}</span>
          </li>
        ))}
      </ul>
      <motion className="mt-3 flex flex-wrap gap-2">
        <input className="mgf-input !w-24 text-xs" placeholder="Monto" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <input className="mgf-input flex-1 text-xs" placeholder="Nota" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="button" onClick={addDeposit} className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
          + Depósito
        </button>
      </motion>
    </Profile>
  );
}

function Profile({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}
function motion({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}