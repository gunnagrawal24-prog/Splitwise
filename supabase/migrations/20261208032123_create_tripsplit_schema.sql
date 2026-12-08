/*
# TripSplit schema (single-tenant, no auth)

1. New Tables
- `trips`: one row per trip
  - `id` (uuid, primary key), `name`, `origin`, `destination`, `start_date`, `end_date`, `currency` (default INR), `join_code` (unique 6-char shareable code), `is_closed` (boolean, trip settlement done), `created_at`
- `members`: people on a trip
  - `id`, `trip_id` (fk -> trips, cascade), `name`, `role` ('admin' | 'member'), `joined_at` (date, expense-participation start), `left_at` (nullable date, expense-participation end), `created_at`
- `stops`: ordered route stops between origin and destination
  - `id`, `trip_id` (fk, cascade), `name`, `position` (integer, reorderable), `travel_mode` ('car'|'bus'|'train'|'flight'|'bike'|'walk'), `arrival_time`, `departure_time`, `duration_minutes`, `notes`, `created_at`
- `expenses`: shared costs
  - `id`, `trip_id` (fk, cascade), `title`, `amount` (numeric), `category` ('stay'|'food'|'transport'|'activities'|'shopping'|'other'), `expense_date` (date), `paid_by` (uuid fk -> members), `split_mode` ('equal'|'exact'), `admin_override` (boolean, bypasses late-joiner rule), `created_at`
- `expense_splits`: one row per participant in an expense
  - `id`, `expense_id` (fk, cascade), `member_id` (uuid fk -> members, cascade), `share` (numeric, exact share amount in currency units)

2. Security
- RLS enabled on all four tables.
- Single-tenant app with intentionally shared public data (no sign-in screen): policies scoped `TO anon, authenticated` with `USING (true)` / `WITH CHECK (true)`, one policy per CRUD verb.
- Grants: SELECT/INSERT/UPDATE/DELETE on all tables for anon + authenticated; sequence grants not needed (uuid defaults).

3. Notes
- All child tables cascade on trip delete so removing a trip removes its data cleanly.
- `join_code` has a unique index so share links resolve to one trip.
- Indexes on `trip_id` for fast child lookups.
*/

CREATE TABLE IF NOT EXISTS trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  origin text NOT NULL DEFAULT '',
  destination text NOT NULL DEFAULT '',
  start_date date,
  end_date date,
  currency text NOT NULL DEFAULT 'INR',
  join_code text NOT NULL UNIQUE,
  is_closed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  joined_at date NOT NULL DEFAULT CURRENT_DATE,
  left_at date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name text NOT NULL,
  position integer NOT NULL,
  travel_mode text NOT NULL DEFAULT 'car' CHECK (travel_mode IN ('car','bus','train','flight','bike','walk')),
  arrival_time time,
  departure_time time,
  duration_minutes integer,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  title text NOT NULL,
  amount numeric NOT NULL CHECK (amount >= 0),
  category text NOT NULL DEFAULT 'other' CHECK (category IN ('stay','food','transport','activities','shopping','other')),
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  paid_by uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  split_mode text NOT NULL DEFAULT 'equal' CHECK (split_mode IN ('equal','exact')),
  admin_override boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expense_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  share numeric NOT NULL DEFAULT 0
);

ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_splits ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON trips, members, stops, expenses, expense_splits TO anon, authenticated;

DROP POLICY IF EXISTS "trips_select" ON trips;
CREATE POLICY "trips_select" ON trips FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "trips_insert" ON trips;
CREATE POLICY "trips_insert" ON trips FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "trips_update" ON trips;
CREATE POLICY "trips_update" ON trips FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "trips_delete" ON trips;
CREATE POLICY "trips_delete" ON trips FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "members_select" ON members;
CREATE POLICY "members_select" ON members FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "members_insert" ON members;
CREATE POLICY "members_insert" ON members FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "members_update" ON members;
CREATE POLICY "members_update" ON members FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "members_delete" ON members;
CREATE POLICY "members_delete" ON members FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "stops_select" ON stops;
CREATE POLICY "stops_select" ON stops FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "stops_insert" ON stops;
CREATE POLICY "stops_insert" ON stops FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "stops_update" ON stops;
CREATE POLICY "stops_update" ON stops FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "stops_delete" ON stops;
CREATE POLICY "stops_delete" ON stops FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "expenses_select" ON expenses;
CREATE POLICY "expenses_select" ON expenses FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "expenses_insert" ON expenses;
CREATE POLICY "expenses_insert" ON expenses FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "expenses_update" ON expenses;
CREATE POLICY "expenses_update" ON expenses FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "expenses_delete" ON expenses;
CREATE POLICY "expenses_delete" ON expenses FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "splits_select" ON expense_splits;
CREATE POLICY "splits_select" ON expense_splits FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "splits_insert" ON expense_splits;
CREATE POLICY "splits_insert" ON expense_splits FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "splits_update" ON expense_splits;
CREATE POLICY "splits_update" ON expense_splits FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "splits_delete" ON expense_splits;
CREATE POLICY "splits_delete" ON expense_splits FOR DELETE TO anon, authenticated USING (true);
