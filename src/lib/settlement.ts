import type { Expense, ExpenseSplit, Member } from './types';

/** Convert a decimal currency amount to smallest-unit integer (paise/cents). */
export function toMinor(amount: number): number {
  return Math.round(amount * 100);
}

/** Convert smallest-unit integer back to decimal currency amount. */
export function fromMinor(minor: number): number {
  return minor / 100;
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/**
 * Split `amount` (minor units) equally among `memberIds`, deterministic:
 * the remainder is distributed one smallest-unit at a time in member-id
 * (sorted) order, so the shares always sum exactly to the total.
 */
export function equalSplitMinor(
  totalMinor: number,
  memberIds: string[]
): Map<string, number> {
  const shares = new Map<string, number>();
  if (memberIds.length === 0) return shares;

  const sorted = [...memberIds].sort();
  const base = Math.floor(totalMinor / sorted.length);
  let remainder = totalMinor - base * sorted.length;

  for (const id of sorted) {
    let share = base;
    if (remainder > 0) {
      share += 1;
      remainder -= 1;
    }
    shares.set(id, share);
  }
  return shares;
}

/**
 * Late Joiner / Early Leaver Rule.
 * A member participates in an expense if the expense date falls within
 * [joined_at, left_at] (left_at null = still on the trip).
 * When `adminOverride` is true the rule is bypassed and everyone listed
 * in the split participates regardless of dates.
 */
export function eligibleMembers(
  expense: Pick<Expense, 'expense_date' | 'admin_override'>,
  candidates: Member[]
): Member[] {
  if (expense.admin_override) return candidates;
  return candidates.filter(
    (m) =>
      expense.expense_date >= m.joined_at &&
      (m.left_at === null || expense.expense_date <= m.left_at)
  );
}

/**
 * Compute the splits for one expense, honoring split mode, the
 * late-joiner rule and exact-amount shares. Returns minor-unit shares
 * per member. For 'equal', shares always sum exactly to the total.
 * For 'exact', shares are taken as given (already in major units).
 */
export function computeSplits(
  expense: Expense,
  members: Member[],
  existingSplits: ExpenseSplit[]
): Map<string, number> {
  const candidates = eligibleMembers(expense, members);
  if (candidates.length === 0) return new Map();

  if (expense.split_mode === 'exact') {
    const shares = new Map<string, number>();
    for (const m of candidates) {
      const s = existingSplits.find(
        (sp) => sp.member_id === m.id
      );
      if (s) shares.set(m.id, toMinor(s.share));
    }
    return shares;
  }

  return equalSplitMinor(
    toMinor(expense.amount),
    candidates.map((m) => m.id)
  );
}

export interface MemberBalance {
  member: Member;
  paid: number;
  consumed: number;
  net: number;
}

/**
 * Paid vs consumed vs net per member (minor units).
 * net = paid - consumed. Positive net = is owed money.
 */
export function computeBalances(
  expenses: Expense[],
  members: Member[],
  splits: ExpenseSplit[]
): MemberBalance[] {
  const paid = new Map<string, number>();
  const consumed = new Map<string, number>();

  for (const m of members) {
    paid.set(m.id, 0);
    consumed.set(m.id, 0);
  }

  for (const e of expenses) {
    paid.set(e.paid_by, (paid.get(e.paid_by) ?? 0) + toMinor(e.amount));
    const shareMap = computeSplits(e, members, splits.filter((s) => s.expense_id === e.id));
    for (const [memberId, shareMinor] of shareMap) {
      consumed.set(memberId, (consumed.get(memberId) ?? 0) + shareMinor);
    }
  }

  return members
    .map((m) => ({
      member: m,
      paid: paid.get(m.id) ?? 0,
      consumed: consumed.get(m.id) ?? 0,
      net: (paid.get(m.id) ?? 0) - (consumed.get(m.id) ?? 0),
    }))
    .sort((a, b) => b.net - a.net || a.member.name.localeCompare(b.member.name));
}

export interface Settlement {
  fromId: string;
  toId: string;
  amountMinor: number;
}

/**
 * Debt simplification via deterministic greedy matching.
 * Repeatedly match the largest creditor against the largest debtor
 * (ties broken by member id) to minimize the number of transfers.
 * The result always nets to zero.
 */
export function settleBalances(balances: MemberBalance[]): Settlement[] {
  const creditors = balances
    .filter((b) => b.net > 0)
    .map((b) => ({ id: b.member.id, amount: b.net }))
    .sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id));

  const debtors = balances
    .filter((b) => b.net < 0)
    .map((b) => ({ id: b.member.id, amount: -b.net }))
    .sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id));

  const settlements: Settlement[] = [];
  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const credit = creditors[ci];
    const debt = debtors[di];
    const amount = Math.min(credit.amount, debt.amount);
    settlements.push({ fromId: debt.id, toId: credit.id, amountMinor: amount });

    credit.amount -= amount;
    debt.amount -= amount;

    if (credit.amount === 0) ci += 1;
    if (debt.amount === 0) di += 1;
  }

  return settlements;
}
