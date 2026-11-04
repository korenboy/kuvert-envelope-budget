// Realistic demo budget (dev only: Settings → Developer → Seed demo data, dev gallery).
// Pure: everything is derived from the clock and the id generator, so both backends seed the
// same shape. 3 months of history ending today; "Dining Out" is overspent (last month's
// overspending was not covered yet).
import { addMonths, daysInMonth, localNoonMs, makeDate, monthParts } from '../time/dates.ts';
import type { IdGenerator } from './ids.ts';
import { normalizePayee } from './payee.ts';
import type { Clock } from './repositories.ts';
import type { Assignment, Envelope, PayeeRule, Transaction, YearMonth } from './types.ts';

export type DemoSeed = {
  envelopes: Envelope[];
  transactions: Transaction[];
  assignments: Assignment[];
  payeeRules: PayeeRule[];
};

type EnvelopeSeed = { key: string; name: string; emoji: string; target: number | null; assign: number };

const ENVELOPES: readonly EnvelopeSeed[] = [
  { key: 'rent', name: 'Rent', emoji: '🏠', target: 150000, assign: 150000 },
  { key: 'groceries', name: 'Groceries', emoji: '🛒', target: 60000, assign: 60000 },
  { key: 'utilities', name: 'Utilities', emoji: '💡', target: 18000, assign: 18000 },
  { key: 'transport', name: 'Transport', emoji: '⛽', target: 15000, assign: 15000 },
  { key: 'dining', name: 'Dining Out', emoji: '🍽️', target: 20000, assign: 20000 },
  { key: 'fun', name: 'Fun', emoji: '🎉', target: null, assign: 10000 },
  { key: 'subscriptions', name: 'Subscriptions', emoji: '📺', target: 4500, assign: 4500 },
  { key: 'savings', name: 'Savings', emoji: '💰', target: 50000, assign: 100000 },
];

type ExpenseSeed = { key: string; payee: string; amount: number; day: number; note?: string };

/** One month of spending; `variant` shifts amounts a little so months differ. */
function monthlyExpenses(variant: number): ExpenseSeed[] {
  const v = (base: number, step: number) => base + variant * step;
  return [
    { key: 'rent', payee: 'Maple Street Apartments', amount: 150000, day: 1 },
    { key: 'subscriptions', payee: 'Netflix', amount: 1549, day: 3 },
    { key: 'groceries', payee: 'Trader Joe’s', amount: v(6432, 311), day: 3 },
    { key: 'transport', payee: 'Shell', amount: v(4210, 157), day: 5 },
    { key: 'dining', payee: 'Chipotle', amount: v(1385, 40), day: 6 },
    { key: 'groceries', payee: 'Whole Foods Market', amount: v(8917, 205), day: 9 },
    { key: 'subscriptions', payee: 'Spotify', amount: 1199, day: 10 },
    { key: 'fun', payee: 'AMC Theatres', amount: v(3250, 120), day: 11, note: 'Movie night' },
    { key: 'utilities', payee: 'Con Edison', amount: v(9420, 615), day: 12 },
    { key: 'dining', payee: 'Sweetgreen', amount: v(1695, 25), day: 13 },
    { key: 'groceries', payee: 'Costco', amount: v(14388, 402), day: 16 },
    { key: 'utilities', payee: 'Verizon', amount: 6500, day: 18 },
    { key: 'transport', payee: 'Shell', amount: v(3980, 133), day: 19 },
    { key: 'dining', payee: 'Joe’s Pizza', amount: v(2840, 60), day: 20 },
    { key: 'groceries', payee: 'Trader Joe’s', amount: v(5711, 190), day: 23 },
    { key: 'fun', payee: 'Steam', amount: v(1999, 300), day: 25 },
    { key: 'dining', payee: 'The Cheesecake Factory', amount: v(7650, 1900), day: 27, note: 'Birthday dinner' },
    { key: 'groceries', payee: 'Whole Foods Market', amount: v(7302, 250), day: 29 },
  ];
}

const PAYCHECK = 245000;
const EMPLOYER = 'Acme Corp Payroll';

/** Builds the demo rows for the 3 months ending in the clock's current month (only dates ≤ today). */
export function buildDemoSeed(clock: Clock, newId: IdGenerator): DemoSeed {
  const today = clock.today();
  const current = clock.currentMonth();
  const months: YearMonth[] = [addMonths(current, -2), addMonths(current, -1), current];
  const start = localNoonMs(`${months[0]}-01`) - 3 * 24 * 60 * 60 * 1000;

  const ids = new Map<string, string>();
  const envelopes: Envelope[] = ENVELOPES.map((seed, i) => {
    const id = newId();
    ids.set(seed.key, id);
    return {
      id,
      name: seed.name,
      emoji: seed.emoji,
      sortOrder: i,
      targetMinor: seed.target,
      archivedAt: null,
      createdAt: start + i,
      updatedAt: start + i,
    };
  });
  const envelopeId = (key: string): string => {
    const id = ids.get(key);
    if (id === undefined) throw new Error(`demo seed: unknown envelope ${key}`);
    return id;
  };

  const transactions: Transaction[] = [];
  const assignments: Assignment[] = [];
  let tick = 0;
  const addTransaction = (t: Omit<Transaction, 'id' | 'importBatchId' | 'importHash' | 'createdAt' | 'updatedAt'>) => {
    tick += 1;
    const at = localNoonMs(t.date) + tick;
    transactions.push({ ...t, id: newId(), importBatchId: null, importHash: null, createdAt: at, updatedAt: at });
  };

  months.forEach((month, index) => {
    const isCurrent = month === current;
    const { year, month: m } = monthParts(month);
    const lastDay = daysInMonth(month);
    const dateOf = (day: number) => makeDate(year, m, Math.min(day, lastDay));
    const reached = (day: number) => !isCurrent || dateOf(day) <= today;

    for (const day of [1, 15]) {
      if (reached(day)) {
        addTransaction({ kind: 'income', amountMinor: PAYCHECK, envelopeId: null, payee: EMPLOYER, note: null, date: dateOf(day) });
      }
    }

    // Assign at the start of the month. In the current month Dining Out gets nothing yet, so
    // last month's overspending carries over and the envelope shows as overspent.
    const assignedAt = localNoonMs(`${month}-01`) + 1000;
    for (const seed of ENVELOPES) {
      let amount = seed.assign;
      if (isCurrent && seed.key === 'dining') continue;
      if (isCurrent && seed.key === 'savings') amount = 50000;
      assignments.push({
        id: newId(),
        envelopeId: envelopeId(seed.key),
        month,
        amountMinor: amount,
        transferGroup: null,
        createdAt: assignedAt + assignments.length,
      });
    }

    // Last month: move a little from Fun to Groceries (shows a transfer pair in history).
    if (index === 1) {
      const group = newId();
      for (const [key, amount] of [
        ['fun', -2500],
        ['groceries', 2500],
      ] as const) {
        assignments.push({
          id: newId(),
          envelopeId: envelopeId(key),
          month,
          amountMinor: amount,
          transferGroup: group,
          createdAt: localNoonMs(dateOf(20)) + assignments.length,
        });
      }
    }

    const expenses = monthlyExpenses(index);
    // Last month's splurge overspends Dining Out (rollover makes it negative this month too).
    if (index === 1) expenses.push({ key: 'dining', payee: 'Le Bernardin', amount: 21000, day: 22, note: 'Anniversary' });
    for (const e of expenses) {
      if (!reached(e.day)) continue;
      addTransaction({
        kind: 'expense',
        amountMinor: e.amount,
        envelopeId: envelopeId(e.key),
        payee: e.payee,
        note: e.note ?? null,
        date: dateOf(e.day),
      });
    }
  });

  const rules = new Map<string, PayeeRule>();
  for (const t of transactions) {
    if (t.kind !== 'expense' || t.payee === null || t.envelopeId === null) continue;
    const payeeKey = normalizePayee(t.payee);
    rules.set(payeeKey, { payeeKey, envelopeId: t.envelopeId, updatedAt: t.updatedAt });
  }

  return { envelopes, transactions, assignments, payeeRules: [...rules.values()] };
}
