# TripSplit

TripSplit is a collaborative group trip planner with a multi-stop route builder and smart expense settlement. It ships with a pre-filled **"Rajasthan Trip"** demo so you can explore every feature immediately — no setup needed.

## Features

### 1. Trip & Member Management
- Create a trip with a **name, origin, destination, dates, and currency** (INR, USD, EUR, GBP).
- Every trip gets a **6-character join code** (e.g. `RAJDEMO`). Share the invite link (`/?join=CODE`) or the code itself; anyone who joins names themselves and is added as a **Member**.
- **Roles:** the trip creator is the **Admin**; role can be switched per member at any time.
- Each member tracks a **joined_at** date and an optional **left_at** date — these drive the Late Joiner / Early Leaver rule below.

### 2. Multi-Stop Route Planner
- Origin and destination are fixed endpoints; add **unlimited intermediate stops** between them.
- Add a stop, edit it, delete it, and **reorder** it up or down the route.
- Each stop records the **travel mode for the leg arriving at it** — car/cab, bus, train, flight, bike, or walking — plus **arrival time, departure time, stop duration (minutes), and notes**.
- The route renders as a vertical itinerary with a travel-mode badge on every leg.

### 3. Smart Expense Tracker
- Expenses capture **title, amount, category** (stay, food, transport, activities, shopping, other), **date, paid_by, and split_between**.
- **Equal Split** divides the total across eligible members; **Exact Amounts** lets you assign specific shares (validated to sum to the total before saving).

#### Late Joiner / Early Leaver Rule
For every expense, a member is included in the split only if the expense date falls within `[joined_at, left_at]` (`left_at` null = still on the trip). This means:
- Someone who joined two days into the trip is **automatically excluded** from expenses dated before they joined.
- Someone who left early is **excluded from expenses dated after they left**.
- An **Admin override** checkbox bypasses the rule and includes everyone, for cases like a group purchase made before the trip started.

#### Deterministic Rounding (pennies & paise)
All arithmetic is done in **integer smallest units** (paise/cents), never floating point. For an equal split, the per-person base is `floor(total / n)` and the leftover smallest units are distributed **one unit at a time in sorted member-id order**. The shares therefore always add up to the exact total, and the same expense always produces the same split.

### 4. Live Balances & End-of-Trip Settlement
- Every member's **running net balance** (paid − consumed) is visible at all times; positive = is owed money.
- Clicking **Close trip & settle** produces the end-of-trip report:
  - **Total cost** and **per-person spend**
  - **Category-wise pie chart** (Recharts)
  - **Day-wise spending trend** line chart
  - **Paid vs. consumed** bar chart per member
  - **Debt Simplification settlement plan** — who pays whom, and how much

#### Deterministic Settlement (greedy matching)
Balances are partitioned into creditors (net > 0) and debtors (net < 0), each sorted by amount descending with member-id tie-breaking. The largest creditor is repeatedly matched against the largest debtor, settling `min(credit, debt)` each round. This greedy matching minimizes the number of transfers, and since totals always net to zero the plan fully settles the trip. Identical inputs always produce an identical plan.

## Tech Stack
- **React 18 + TypeScript** (Vite)
- **Tailwind CSS** — mobile-first responsive UI with a warm amber/stone travel theme
- **Lucide React** — icons
- **Recharts** — settlement charts
- **Supabase** (Postgres) — persistence with row level security; trips are shareable via join code, no account required

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Provide Supabase credentials in `.env` (already provisioned in this project):
   ```
   VITE_SUPABASE_URL=<your project url>
   VITE_SUPABASE_ANON_KEY=<your anon key>
   ```
3. Run it:
   ```bash
   npm run dev
   ```
   The **Rajasthan Trip** demo (4 members, 5 stops, 7 expenses including a late joiner, an early leaver, an exact-amount split, and an admin override) is seeded automatically on first load. Open its **Balances** tab and click **Close trip & settle** to see the full settlement report.

## Demo trip: where to see each rule
- **Late joiner:** Rohan joined 2 days in — he is excluded from the day-1 expenses (marked with a "late joiner rule" badge).
- **Early leaver:** Sneha left a day ago — she is excluded from expenses after her leave date.
- **Admin override:** the Amber Fort tickets include everyone despite the dates.
- **Rounding:** try a 3-way equal split of ₹10,000 — shares are 3,333.34 / 3,333.33 / 3,333.33, summing to exactly ₹10,000.
