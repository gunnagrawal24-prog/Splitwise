import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, PieChart as PieIcon, Scale } from 'lucide-react';
import type { Expense, ExpenseSplit, Member, Trip } from '@/lib/types';
import { CATEGORIES, CATEGORY_COLORS } from '@/lib/types';
import {
  type MemberBalance,
  type Settlement,
  computeBalances,
  formatMoney,
  fromMinor,
  settleBalances,
  toMinor,
} from '@/lib/settlement';
import { Card, EmptyState } from './ui';

export function BalancesPanel({
  trip,
  expenses,
  members,
  splits,
  onCloseTrip,
  onReopenTrip,
}: {
  trip: Trip;
  expenses: Expense[];
  members: Member[];
  splits: ExpenseSplit[];
  onCloseTrip: () => void;
  onReopenTrip: () => void;
}) {
  const currency = trip.currency;
  const balances = useMemo(
    () => computeBalances(expenses, members, splits),
    [expenses, members, splits]
  );
  const settlements = useMemo(() => settleBalances(balances), [balances]);
  const closed = trip.is_closed;

  const totalMinor = expenses.reduce((s, e) => s + toMinor(e.amount), 0);
  const activeCount = members.length;
  const perPersonMinor =
    activeCount > 0 ? Math.round(totalMinor / activeCount) : 0;

  const categoryData = CATEGORIES.map((c) => ({
    name: c.label,
    value:
      expenses
        .filter((e) => e.category === c.value)
        .reduce((s, e) => s + toMinor(e.amount), 0) / 100,
    color: CATEGORY_COLORS[c.value],
  })).filter((d) => d.value > 0);

  const dayData = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const e of expenses) {
      byDay.set(e.expense_date, (byDay.get(e.expense_date) ?? 0) + toMinor(e.amount));
    }
    return [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, minor]) => ({
        day: day.slice(5),
        amount: minor / 100,
      }));
  }, [expenses]);

  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? '—';

  if (members.length === 0) return null;

  return (
    <div className="space-y-3">
      <Card className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">Live balances</h3>
            <p className="text-xs text-stone-500">
              Net = paid − consumed. Positive means the member is owed money.
            </p>
          </div>
          {closed ? (
            <button
              onClick={onReopenTrip}
              className="shrink-0 rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
            >
              Reopen trip
            </button>
          ) : (
            <button
              onClick={onCloseTrip}
              className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Close trip & settle
            </button>
          )}
        </div>

        <ul className="mt-3 divide-y divide-stone-100">
          {balances.map((b) => (
            <li key={b.member.id} className="flex items-center justify-between py-2.5">
              <div>
                <p className="text-sm font-medium text-stone-900">{b.member.name}</p>
                <p className="text-xs text-stone-500">
                  paid {formatMoney(fromMinor(b.paid), currency)} · consumed{' '}
                  {formatMoney(fromMinor(b.consumed), currency)}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-sm font-semibold ${
                  b.net > 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : b.net < 0
                      ? 'bg-red-50 text-red-600'
                      : 'bg-stone-100 text-stone-600'
                }`}
              >
                {b.net > 0 ? '+' : ''}
                {formatMoney(fromMinor(b.net), currency)}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {closed && (
        <>
          <Card className="border-emerald-200 bg-emerald-50/60 p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-600" />
              <h3 className="text-sm font-semibold text-emerald-900">
                Trip closed — settlement plan
              </h3>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Total cost" value={formatMoney(fromMinor(totalMinor), currency)} />
              <Stat
                label="Per person"
                value={formatMoney(fromMinor(perPersonMinor), currency)}
                hint={`across ${activeCount} member${activeCount === 1 ? '' : 's'}`}
              />
              <Stat label="Expenses" value={String(expenses.length)} />
              <Stat
                label="Transfers needed"
                value={String(settlements.length)}
                hint="minimized"
              />
            </div>

            <div className="mt-4">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800">
                <Scale size={13} /> Who pays whom
              </h4>
              {settlements.length === 0 ? (
                <p className="rounded-lg bg-white p-3 text-sm text-stone-600">
                  Everyone is square — no transfers needed.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {settlements.map((s: Settlement, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2 rounded-lg bg-white p-2.5 text-sm"
                    >
                      <span className="font-medium text-red-600">{nameOf(s.fromId)}</span>
                      <ArrowRight size={14} className="shrink-0 text-stone-400" />
                      <span className="font-medium text-emerald-700">{nameOf(s.toId)}</span>
                      <span className="ml-auto font-semibold text-stone-900">
                        {formatMoney(fromMinor(s.amountMinor), currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-stone-900">
              <PieIcon size={15} className="text-stone-500" /> Category breakdown
            </h3>
            {categoryData.length === 0 ? (
              <EmptyState icon={<PieIcon size={20} />} title="No expenses to chart" />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={50}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {categoryData.map((d, i) => (
                        <Cell key={i} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v) => formatMoney(Number(v), currency)}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-stone-900">
              Day-wise spending trend
            </h3>
            {dayData.length === 0 ? (
              <EmptyState icon={<PieIcon size={20} />} title="No expenses to chart" />
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dayData} margin={{ left: 0, right: 8, top: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="#a8a29e" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#a8a29e" width={56} />
                    <Tooltip
                      formatter={(v) => formatMoney(Number(v), currency)}
                    />
                    <Line
                      type="monotone"
                      dataKey="amount"
                      stroke="#d97706"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#d97706' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-stone-900">
              Paid vs consumed
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={balances.map((b) => ({
                    name: b.member.name,
                    Paid: fromMinor(b.paid),
                    Consumed: fromMinor(b.consumed),
                  }))}
                  margin={{ left: 0, right: 8, top: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#a8a29e" />
                  <YAxis tick={{ fontSize: 11 }} stroke="#a8a29e" width={56} />
                  <Tooltip
                    formatter={(v) => formatMoney(Number(v), currency)}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Paid" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Consumed" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-lg bg-white p-2.5">
      <p className="text-[11px] uppercase tracking-wide text-stone-400">{label}</p>
      <p className="text-sm font-semibold text-stone-900">{value}</p>
      {hint && <p className="text-[10px] text-stone-400">{hint}</p>}
    </div>
  );
}
