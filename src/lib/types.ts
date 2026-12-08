export type MemberRole = 'admin' | 'member';

export type TravelMode = 'car' | 'bus' | 'train' | 'flight' | 'bike' | 'walk';

export type ExpenseCategory =
  | 'stay'
  | 'food'
  | 'transport'
  | 'activities'
  | 'shopping'
  | 'other';

export type SplitMode = 'equal' | 'exact';

export interface Trip {
  id: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  currency: string;
  join_code: string;
  is_closed: boolean;
  created_at: string;
}

export interface Member {
  id: string;
  trip_id: string;
  name: string;
  role: MemberRole;
  joined_at: string;
  left_at: string | null;
  created_at: string;
}

export interface RouteStop {
  id: string;
  trip_id: string;
  name: string;
  position: number;
  travel_mode: TravelMode;
  arrival_time: string | null;
  departure_time: string | null;
  duration_minutes: number | null;
  notes: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  trip_id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  expense_date: string;
  paid_by: string;
  split_mode: SplitMode;
  admin_override: boolean;
  created_at: string;
}

export interface ExpenseSplit {
  id: string;
  expense_id: string;
  member_id: string;
  share: number;
}

export interface TripBundle {
  trip: Trip;
  members: Member[];
  stops: RouteStop[];
  expenses: Expense[];
  splits: ExpenseSplit[];
}

export const TRAVEL_MODES: { value: TravelMode; label: string }[] = [
  { value: 'car', label: 'Car / Cab' },
  { value: 'bus', label: 'Bus' },
  { value: 'train', label: 'Train' },
  { value: 'flight', label: 'Flight' },
  { value: 'bike', label: 'Bike' },
  { value: 'walk', label: 'Walking' },
];

export const CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'stay', label: 'Stay' },
  { value: 'food', label: 'Food' },
  { value: 'transport', label: 'Transport' },
  { value: 'activities', label: 'Activities' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'other', label: 'Other' },
];

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  stay: '#0ea5e9',
  food: '#f59e0b',
  transport: '#10b981',
  activities: '#ef4444',
  shopping: '#8b5cf6',
  other: '#64748b',
};
