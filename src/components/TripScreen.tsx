import { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  Flag,
  Loader2,
  Map,
  Scale,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  Expense,
  ExpenseSplit,
  Member,
  MemberRole,
  RouteStop,
  Trip,
  TripBundle,
} from '@/lib/types';
import { supabase } from '@/lib/supabase';
import {
  BalancesPanel,
} from './BalancesPanel';
import { ExpensesPanel, type ExpenseDraft } from './ExpensesPanel';
import { MembersPanel } from './MembersPanel';
import { RoutePanel, type StopDraft } from './RoutePanel';

type Tab = 'route' | 'expenses' | 'balances' | 'members';

const TABS: { id: Tab; label: string; icon: typeof Map }[] = [
  { id: 'route', label: 'Route', icon: Map },
  { id: 'expenses', label: 'Expenses', icon: Wallet },
  { id: 'balances', label: 'Balances', icon: Scale },
  { id: 'members', label: 'Members', icon: Users },
];

export function TripScreen({
  bundle,
  onBack,
}: {
  bundle: TripBundle;
  onBack: () => void;
}) {
  const { trip, members, stops, expenses, splits } = bundle;
  const [tab, setTab] = useState<Tab>('route');
  const [tripState, setTripState] = useState<Trip>(trip);
  const [membersState, setMembersState] = useState<Member[]>(members);
  const [stopsState, setStopsState] = useState<RouteStop[]>(stops);
  const [expensesState, setExpensesState] = useState<Expense[]>(expenses);
  const [splitsState, setSplitsState] = useState<ExpenseSplit[]>(splits);

  useEffect(() => {
    setTripState(trip);
    setMembersState(members);
    setStopsState(stops);
    setExpensesState(expenses);
    setSplitsState(splits);
  }, [trip, members, stops, expenses, splits]);

  const totalSpent = useMemo(
    () => expensesState.reduce((s, e) => s + e.amount, 0),
    [expensesState]
  );

  const patchTrip = async (patch: Partial<Trip>) => {
    const { error } = await supabase
      .from('trips')
      .update(patch)
      .eq('id', tripState.id);
    if (error) return alert(error.message);
    setTripState((t) => ({ ...t, ...patch }));
  };

  const addStop = async (draft: StopDraft) => {
    const maxPos = stopsState.reduce((m, s) => Math.max(m, s.position), -1);
    const { data, error } = await supabase
      .from('stops')
      .insert({
        trip_id: tripState.id,
        name: draft.name.trim(),
        position: maxPos + 1,
        travel_mode: draft.travel_mode,
        arrival_time: draft.arrival_time || null,
        departure_time: draft.departure_time || null,
        duration_minutes: draft.duration_minutes
          ? parseInt(draft.duration_minutes, 10)
          : null,
        notes: draft.notes.trim() || null,
      })
      .select()
      .single();
    if (error) return alert(error.message);
    setStopsState((s) => [...s, data as RouteStop].sort((a, b) => a.position - b.position));
  };

  const updateStop = async (id: string, draft: StopDraft) => {
    const { data, error } = await supabase
      .from('stops')
      .update({
        name: draft.name.trim(),
        travel_mode: draft.travel_mode,
        arrival_time: draft.arrival_time || null,
        departure_time: draft.departure_time || null,
        duration_minutes: draft.duration_minutes
          ? parseInt(draft.duration_minutes, 10)
          : null,
        notes: draft.notes.trim() || null,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) return alert(error.message);
    setStopsState((s) =>
      s.map((st) => (st.id === id ? (data as RouteStop) : st))
    );
  };

  const deleteStop = async (id: string) => {
    const { error } = await supabase.from('stops').delete().eq('id', id);
    if (error) return alert(error.message);
    setStopsState((s) => s.filter((st) => st.id !== id));
  };

  const moveStop = async (id: string, dir: -1 | 1) => {
    const sorted = [...stopsState].sort((a, b) => a.position - b.position);
    const idx = sorted.findIndex((s) => s.id === id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
    const a = sorted[idx];
    const b = sorted[swapIdx];
    const { error } = await supabase
      .from('stops')
      .update({ position: b.position })
      .eq('id', a.id);
    if (!error) {
      const { error: e2 } = await supabase
        .from('stops')
        .update({ position: a.position })
        .eq('id', b.id);
      if (e2) return alert(e2.message);
      setStopsState((s) =>
        s.map((st) =>
          st.id === a.id
            ? { ...st, position: b.position }
            : st.id === b.id
              ? { ...st, position: a.position }
              : st
        )
      );
    } else {
      alert(error.message);
    }
  };

  const addExpense = async (draft: ExpenseDraft) => {
    const { data, error } = await supabase
      .from('expenses')
      .insert({
        trip_id: tripState.id,
        title: draft.title,
        amount: draft.amount,
        category: draft.category,
        expense_date: draft.expense_date,
        paid_by: draft.paid_by,
        split_mode: draft.split_mode,
        admin_override: draft.admin_override,
      })
      .select()
      .single();
    if (error) return alert(error.message);
    const expense = data as Expense;

    const rows = draft.exact.map((x) => ({
      expense_id: expense.id,
      member_id: x.member_id,
      share: x.share === '' ? 0 : parseFloat(x.share),
    }));
    const { data: splitRows, error: splitError } = await supabase
      .from('expense_splits')
      .insert(rows)
      .select();
    if (splitError) return alert(splitError.message);

    setExpensesState((es) =>
      [...es, expense].sort((a, b) =>
        a.expense_date.localeCompare(b.expense_date) || a.created_at.localeCompare(b.created_at)
      )
    );
    if (splitRows) setSplitsState((ss) => [...ss, ...(splitRows as ExpenseSplit[])]);
  };

  const deleteExpense = async (id: string) => {
    const { error } = await supabase.from('expenses').delete().eq('id', id);
    if (error) return alert(error.message);
    setExpensesState((es) => es.filter((e) => e.id !== id));
    setSplitsState((ss) => ss.filter((s) => s.expense_id !== id));
  };

  const addMember = async (name: string, joinedAt: string) => {
    const { data, error } = await supabase
      .from('members')
      .insert({
        trip_id: tripState.id,
        name,
        role: 'member',
        joined_at: joinedAt,
      })
      .select()
      .single();
    if (error) return alert(error.message);
    setMembersState((ms) => [...ms, data as Member]);
  };

  const updateMember = async (
    id: string,
    patch: { role?: MemberRole; left_at?: string | null }
  ) => {
    const { error } = await supabase
      .from('members')
      .update(patch)
      .eq('id', id);
    if (error) return alert(error.message);
    setMembersState((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const deleteMember = async (id: string) => {
    const { error } = await supabase.from('members').delete().eq('id', id);
    if (error) return alert(error.message);
    setMembersState((ms) => ms.filter((m) => m.id !== id));
    setExpensesState((es) => es.filter((e) => e.paid_by !== id));
    setSplitsState((ss) => ss.filter((s) => s.member_id !== id));
  };

  return (
    <div className="min-h-screen bg-stone-100 pb-20 sm:pb-8">
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-3xl px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              aria-label="All trips"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-semibold text-stone-900">
                {tripState.name}
              </h1>
              <p className="flex flex-wrap items-center gap-x-3 text-xs text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <Flag size={11} />
                  {tripState.origin || '—'} → {tripState.destination || '—'}
                </span>
                {tripState.start_date && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarRange size={11} />
                    {tripState.start_date} to {tripState.end_date ?? '...'}
                  </span>
                )}
                <span className="font-medium text-amber-700">{tripState.currency}</span>
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[10px] uppercase tracking-wide text-stone-400">Spent</p>
              <p className="text-sm font-semibold text-stone-900">
                {tripState.currency} {totalSpent.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <nav className="mt-3 flex gap-1 overflow-x-auto sm:hidden">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  tab === t.id
                    ? 'bg-amber-600 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-4 sm:pt-6">
        <div className="hidden sm:mb-4 sm:grid sm:grid-cols-4 sm:gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                tab === t.id
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-white text-stone-600 hover:bg-stone-50 border border-stone-200'
              }`}
            >
              {t.label === 'Route' && <Map size={15} />}
              {t.label === 'Expenses' && <Wallet size={15} />}
              {t.label === 'Balances' && <Scale size={15} />}
              {t.label === 'Members' && <Users size={15} />}
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'route' && (
          <RoutePanel
            origin={tripState.origin}
            destination={tripState.destination}
            stops={[...stopsState].sort((a, b) => a.position - b.position)}
            onStopAdd={addStop}
            onStopUpdate={updateStop}
            onStopDelete={deleteStop}
            onStopMove={moveStop}
          />
        )}
        {tab === 'expenses' && (
          <ExpensesPanel
            expenses={expensesState}
            members={membersState}
            splits={splitsState}
            currency={tripState.currency}
            onAdd={addExpense}
            onDelete={deleteExpense}
          />
        )}
        {tab === 'balances' && (
          <BalancesPanel
            trip={tripState}
            expenses={expensesState}
            members={membersState}
            splits={splitsState}
            onCloseTrip={() => patchTrip({ is_closed: true })}
            onReopenTrip={() => patchTrip({ is_closed: false })}
          />
        )}
        {tab === 'members' && (
          <MembersPanel
            members={membersState}
            joinCode={tripState.join_code}
            onAdd={addMember}
            onUpdate={updateMember}
            onDelete={deleteMember}
          />
        )}
      </main>
    </div>
  );
}

export function TripScreenLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100">
      <Loader2 className="animate-spin text-amber-600" size={28} />
    </div>
  );
}
