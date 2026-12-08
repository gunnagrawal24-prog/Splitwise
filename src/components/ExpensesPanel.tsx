import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Plus, Users, Wallet } from 'lucide-react';
import type { Expense, ExpenseSplit, Member, SplitMode } from '@/lib/types';
import { CATEGORIES } from '@/lib/types';
import {
  computeSplits,
  eligibleMembers,
  formatMoney,
  fromMinor,
} from '@/lib/settlement';
import { Button, Card, EmptyState, Field, Modal, inputClass } from './ui';

export interface ExpenseDraft {
  title: string;
  amount: string;
  category: Expense['category'];
  expense_date: string;
  paid_by: string;
  split_mode: SplitMode;
  admin_override: boolean;
  exact: { member_id: string; share: string }[];
}

export function ExpensesPanel({
  expenses,
  members,
  splits,
  currency,
  onAdd,
  onDelete,
}: {
  expenses: Expense[];
  members: Member[];
  splits: ExpenseSplit[];
  currency: string;
  onAdd: (draft: ExpenseDraft) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-3">
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">Expenses</h3>
            <p className="text-xs text-stone-500">{expenses.length} recorded</p>
          </div>
          <Button onClick={() => setOpen(true)} className="shrink-0">
            <Plus size={15} /> Add expense
          </Button>
        </div>

        {expenses.length === 0 ? (
          <EmptyState
            icon={<Wallet size={22} />}
            title="No expenses yet"
            hint="Add the first shared cost of the trip."
          />
        ) : (
          <ul className="divide-y divide-stone-100">
            {expenses.map((e) => {
              const payer = members.find((m) => m.id === e.paid_by);
              const shareMap = computeSplits(
                e,
                members,
                splits.filter((s) => s.expense_id === e.id)
              );
              const participants = [...shareMap.keys()]
                .map((id) => members.find((m) => m.id === id)?.name)
                .filter(Boolean)
                .join(', ');
              const excludedCount =
                members.length - (e.admin_override ? members.length : eligibleMembers(e, members).length);

              return (
                <li key={e.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-stone-900">{e.title}</p>
                      {excludedCount > 0 && !e.admin_override && (
                        <span
                          className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
                          title={`${excludedCount} member(s) excluded by the late-joiner / early-leaver rule`}
                        >
                          <AlertTriangle size={10} /> late joiner rule
                        </span>
                      )}
                      {e.admin_override && (
                        <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600">
                          admin override
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {e.expense_date} · {e.category} · paid by {payer?.name ?? '—'} ·{' '}
                      {e.split_mode === 'equal' ? 'equal split' : 'exact amounts'}
                    </p>
                    {participants && (
                      <p className="mt-0.5 truncate text-xs text-stone-400">
                        <Users size={10} className="mr-1 inline" />
                        {participants}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-semibold text-stone-900">
                      {formatMoney(e.amount, currency)}
                    </span>
                    <button
                      onClick={() => onDelete(e.id)}
                      className="rounded p-1 text-stone-300 hover:bg-red-50 hover:text-red-500"
                      aria-label="Delete expense"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                      </svg>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {open && (
        <ExpenseForm
          members={members}
          currency={currency}
          onClose={() => setOpen(false)}
          onSave={(draft) => {
            onAdd(draft);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function ExpenseForm({
  members,
  currency,
  onClose,
  onSave,
}: {
  members: Member[];
  currency: string;
  onClose: () => void;
  onSave: (draft: ExpenseDraft) => void;
}) {
  const sorted = [...members].sort((a, b) => a.name.localeCompare(b.name));
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Expense['category']>('food');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [paidBy, setPaidBy] = useState(members[0]?.id ?? '');
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [override, setOverride] = useState(false);
  const [exact, setExact] = useState<Record<string, string>>({});

  const amountNum = parseFloat(amount) || 0;

  const defaultEligible = useMemo(
    () =>
      members.filter(
        (m) => date >= m.joined_at && (m.left_at === null || date <= m.left_at)
      ),
    [members, date]
  );

  const participantIds = useMemo(() => {
    if (override) return sorted.map((m) => m.id);
    return defaultEligible.map((m) => m.id);
  }, [override, defaultEligible, sorted]);

  const exactTotal = participantIds.reduce(
    (sum, id) => sum + (parseFloat(exact[id]) || 0),
    0
  );
  const exactDiff = Math.round((amountNum - exactTotal) * 100) / 100;

  const save = () => {
    if (!title.trim() || amountNum <= 0 || !paidBy) return;
    onSave({
      title: title.trim(),
      amount: String(amountNum),
      category,
      expense_date: date,
      paid_by: paidBy,
      split_mode: splitMode,
      admin_override: override,
      exact: participantIds.map((id) => ({
        member_id: id,
        share: exact[id] ?? '0',
      })),
    });
  };

  return (
    <Modal title="Add expense" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Title">
          <input
            className={inputClass}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Dinner at Chokhi Dhani"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Amount (${currency})`}>
            <input
              type="number"
              min="0"
              step="0.01"
              className={inputClass}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
          </Field>
          <Field label="Category">
            <select
              className={inputClass}
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as Expense['category'])
              }
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <input
              type="date"
              className={inputClass}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Paid by">
            <select
              className={inputClass}
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
            >
              {sorted.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Split between">
          <div className="rounded-lg border border-stone-200 p-2.5">
            {sorted.map((m) => {
              const eligible = participantIds.includes(m.id);
              return (
                <div key={m.id} className="flex items-center justify-between py-1">
                  <span
                    className={`flex items-center gap-1.5 text-sm ${
                      eligible ? 'text-stone-800' : 'text-stone-400'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                        eligible
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-stone-300 bg-stone-100 text-stone-300'
                      }`}
                    >
                      {eligible && <Check size={10} strokeWidth={3} />}
                    </span>
                    {m.name}
                    {!eligible && (
                      <span className="text-[10px] text-stone-400">
                        (outside dates)
                      </span>
                    )}
                  </span>
                  {splitMode === 'equal' && eligible && (
                    <span className="text-xs text-stone-500">
                      {formatMoney(amountNum / participantIds.length, currency)}
                    </span>
                  )}
                  {splitMode === 'exact' && eligible && (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="w-24 rounded border border-stone-300 px-2 py-1 text-right text-xs"
                      value={exact[m.id] ?? ''}
                      onChange={(e) =>
                        setExact({ ...exact, [m.id]: e.target.value })
                      }
                      placeholder="0.00"
                    />
                  )}
                </div>
              );
            })}
            {splitMode === 'exact' && (
              <p
                className={`mt-1 border-t border-stone-100 pt-1.5 text-xs ${
                  exactDiff === 0 ? 'text-emerald-600' : 'text-red-500'
                }`}
              >
                Assigned {formatMoney(exactTotal, currency)} of{' '}
                {formatMoney(amountNum, currency)}
                {exactDiff !== 0 && ` — ${formatMoney(Math.abs(exactDiff), currency)} ${exactDiff > 0 ? 'left over' : 'too much'}`}
              </p>
            )}
          </div>
        </Field>

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input
              type="radio"
              checked={splitMode === 'equal'}
              onChange={() => setSplitMode('equal')}
            />
            Equal split
          </label>
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input
              type="radio"
              checked={splitMode === 'exact'}
              onChange={() => setSplitMode('exact')}
            />
            Exact amounts
          </label>
        </div>

        <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800">
          <input
            type="checkbox"
            checked={override}
            onChange={(e) => setOverride(e.target.checked)}
            className="mt-0.5"
          />
          Admin override: include everyone in the split even if the expense date
          falls outside their joined/left dates.
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={save}
            disabled={
              !title.trim() ||
              amountNum <= 0 ||
              participantIds.length === 0 ||
              (splitMode === 'exact' && exactDiff !== 0)
            }
          >
            Add expense
          </Button>
        </div>
      </div>
    </Modal>
  );
}
