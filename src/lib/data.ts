import { supabase } from './supabase';
import type {
  Expense,
  ExpenseSplit,
  Member,
  RouteStop,
  Trip,
  TripBundle,
} from './types';

export function makeJoinCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export async function listTrips(): Promise<Trip[]> {
  const { data, error } = await supabase
    .from('trips')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Trip[];
}

export async function loadTripBundle(tripId: string): Promise<TripBundle> {
  const [tripRes, membersRes, stopsRes, expensesRes] = await Promise.all([
    supabase.from('trips').select('*').eq('id', tripId).maybeSingle(),
    supabase.from('members').select('*').eq('trip_id', tripId).order('created_at'),
    supabase.from('stops').select('*').eq('trip_id', tripId).order('position'),
    supabase.from('expenses').select('*').eq('trip_id', tripId).order('expense_date'),
  ]);
  if (tripRes.error) throw tripRes.error;
  if (!tripRes.data) throw new Error('Trip not found');
  for (const r of [membersRes, stopsRes, expensesRes]) {
    if (r.error) throw r.error;
  }

  const expenses = expensesRes.data as Expense[];
  let splits: ExpenseSplit[] = [];
  if (expenses.length > 0) {
    const { data, error } = await supabase
      .from('expense_splits')
      .select('*')
      .in(
        'expense_id',
        expenses.map((e) => e.id)
      );
    if (error) throw error;
    splits = (data ?? []) as ExpenseSplit[];
  }

  return {
    trip: tripRes.data as Trip,
    members: membersRes.data as Member[],
    stops: stopsRes.data as RouteStop[],
    expenses,
    splits,
  };
}

export async function loadTripByCode(code: string): Promise<Trip | null> {
  const { data, error } = await supabase
    .from('trips')
    .select('*')
    .eq('join_code', code.trim().toUpperCase())
    .maybeSingle();
  if (error) throw error;
  return (data as Trip) ?? null;
}

export interface NewTripInput {
  name: string;
  origin: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  currency: string;
  adminName: string;
}

export async function createTrip(input: NewTripInput): Promise<string> {
  const { data: trip, error } = await supabase
    .from('trips')
    .insert({
      name: input.name,
      origin: input.origin,
      destination: input.destination,
      start_date: input.start_date,
      end_date: input.end_date,
      currency: input.currency,
      join_code: makeJoinCode(),
    })
    .select()
    .single();
  if (error) throw error;

  const { error: memberError } = await supabase.from('members').insert({
    trip_id: trip.id,
    name: input.adminName,
    role: 'admin',
    joined_at: input.start_date ?? new Date().toISOString().slice(0, 10),
  });
  if (memberError) throw memberError;
  return trip.id as string;
}

export async function joinTrip(
  tripId: string,
  name: string,
  joinedAt: string
): Promise<void> {
  const { error } = await supabase.from('members').insert({
    trip_id: tripId,
    name,
    role: 'member',
    joined_at: joinedAt,
  });
  if (error) throw error;
}

function today(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Seed the pre-filled "Rajasthan Trip" demo so evaluators can test
 * immediately. Idempotent: if a demo trip already exists it is reused.
 */
export async function ensureDemoTrip(): Promise<TripBundle> {
  const { data: existing } = await supabase
    .from('trips')
    .select('*')
    .eq('join_code', 'RAJDEMO')
    .maybeSingle();
  if (existing) {
    return loadTripBundle((existing as Trip).id);
  }

  const start = today(-4);
  const end = today(3);

  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .insert({
      name: 'Rajasthan Trip',
      origin: 'Delhi',
      destination: 'Udaipur',
      start_date: start,
      end_date: end,
      currency: 'INR',
      join_code: 'RAJDEMO',
    })
    .select()
    .single();
  if (tripError) throw tripError;
  const tripId = trip.id as string;

  const { data: members, error: memberError } = await supabase
    .from('members')
    .insert([
      { trip_id: tripId, name: 'Aarav', role: 'admin', joined_at: start },
      { trip_id: tripId, name: 'Priya', role: 'member', joined_at: start },
      { trip_id: tripId, name: 'Rohan', role: 'member', joined_at: today(-2) },
      {
        trip_id: tripId,
        name: 'Sneha',
        role: 'member',
        joined_at: start,
        left_at: today(-1),
      },
    ])
    .select();
  if (memberError) throw memberError;
  const byName = new Map(
    (members as Member[]).map((m) => [m.name, m.id])
  );

  const { error: stopError } = await supabase.from('stops').insert([
    {
      trip_id: tripId,
      name: 'Delhi (Origin)',
      position: 0,
      travel_mode: 'car',
      departure_time: '06:00:00',
      duration_minutes: 240,
      notes: 'Pick up the rented tempo traveller.',
    },
    {
      trip_id: tripId,
      name: 'Jaipur',
      position: 1,
      travel_mode: 'car',
      arrival_time: '11:30:00',
      departure_time: '15:00:00',
      duration_minutes: 210,
      notes: 'Amber Fort + Hawa Mahal, lunch at LMB.',
    },
    {
      trip_id: tripId,
      name: 'Pushkar',
      position: 2,
      travel_mode: 'bus',
      arrival_time: '18:00:00',
      departure_time: '09:30:00',
      duration_minutes: 150,
      notes: 'Sunset at Savitri Temple.',
    },
    {
      trip_id: tripId,
      name: 'Jodhpur',
      position: 3,
      travel_mode: 'train',
      arrival_time: '13:00:00',
      departure_time: '17:45:00',
      duration_minutes: 285,
      notes: 'Mehrangarh Fort; buy handicrafts.',
    },
    {
      trip_id: tripId,
      name: 'Udaipur (Destination)',
      position: 4,
      travel_mode: 'car',
      arrival_time: '21:00:00',
      duration_minutes: 195,
      notes: 'Lake Pichola boat ride next morning.',
    },
  ]);
  if (stopError) throw stopError;

  type SeedExpense = {
    title: string;
    amount: number;
    category: Expense['category'];
    expense_date: string;
    paid_by: string;
    split_mode: 'equal' | 'exact';
    admin_override?: boolean;
    exact?: { name: string; share: number }[];
  };

  const seedExpenses: SeedExpense[] = [
    {
      title: 'Hotel Jaipur - 2 nights',
      amount: 9600,
      category: 'stay',
      expense_date: today(-4),
      paid_by: byName.get('Aarav')!,
      split_mode: 'exact',
      exact: [
        { name: 'Aarav', share: 3200 },
        { name: 'Priya', share: 3200 },
        { name: 'Sneha', share: 3200 },
      ],
    },
    {
      title: 'Rajasthani thali lunch',
      amount: 1840,
      category: 'food',
      expense_date: today(-4),
      paid_by: byName.get('Priya')!,
      split_mode: 'equal',
    },
    {
      title: 'Tempo traveller fuel + tolls',
      amount: 12550,
      category: 'transport',
      expense_date: today(-3),
      paid_by: byName.get('Aarav')!,
      split_mode: 'equal',
    },
    {
      title: 'Amber Fort tickets',
      amount: 2100,
      category: 'activities',
      expense_date: today(-3),
      paid_by: byName.get('Rohan')!,
      split_mode: 'equal',
      admin_override: true,
    },
    {
      title: 'Pushkar souvenir shopping',
      amount: 3250,
      category: 'shopping',
      expense_date: today(-2),
      paid_by: byName.get('Sneha')!,
      split_mode: 'equal',
    },
    {
      title: 'Jodhpur dinner + cab',
      amount: 4275,
      category: 'food',
      expense_date: today(-1),
      paid_by: byName.get('Rohan')!,
      split_mode: 'equal',
    },
    {
      title: 'Lake Pichola boat ride',
      amount: 1500,
      category: 'activities',
      expense_date: today(0),
      paid_by: byName.get('Priya')!,
      split_mode: 'equal',
    },
  ];

  for (const e of seedExpenses) {
    const { data: inserted, error: expError } = await supabase
      .from('expenses')
      .insert({
        trip_id: tripId,
        title: e.title,
        amount: e.amount,
        category: e.category,
        expense_date: e.expense_date,
        paid_by: e.paid_by,
        split_mode: e.split_mode,
        admin_override: e.admin_override ?? false,
      })
      .select()
      .single();
    if (expError) throw expError;

    const expense = inserted as Expense;
    let rows: { expense_id: string; member_id: string; share: number }[];
    if (e.split_mode === 'exact') {
      rows = (e.exact ?? []).map((s) => ({
        expense_id: expense.id,
        member_id: byName.get(s.name)!,
        share: s.share,
      }));
    } else {
      rows = ['Aarav', 'Priya', 'Rohan', 'Sneha']
        .filter((n) => byName.has(n))
        .map((n) => ({
          expense_id: expense.id,
          member_id: byName.get(n)!,
          share: 0,
        }));
    }
    const { error: splitError } = await supabase
      .from('expense_splits')
      .insert(rows);
    if (splitError) throw splitError;
  }

  return loadTripBundle(tripId);
}
