/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { Assignment, BudgetData, Envelope, Transaction } from '../data/types.ts';
import {
  canArchive,
  canDelete,
  computeMonth,
  engine,
  envelopeAllTimeAvailable,
  envelopeAvailable,
  findEnvelopeMonth,
  isValidAmount,
  planFillAllToTarget,
  planFillEvenly,
  planFillToTarget,
  readyToAssign,
} from './index.ts';

// ---------- builders ----------
let seq = 0;
function env(id: string, sortOrder: number, targetMinor: number | null = null, archived = false): Envelope {
  return { id, name: id, emoji: '✉️', sortOrder, targetMinor, archivedAt: archived ? 1 : null, createdAt: sortOrder, updatedAt: sortOrder };
}
function income(amountMinor: number, date: string): Transaction {
  seq += 1;
  return {
    id: `t${seq}`,
    kind: 'income',
    amountMinor,
    envelopeId: null,
    payee: null,
    note: null,
    date,
    importBatchId: null,
    importHash: null,
    createdAt: seq,
    updatedAt: seq,
  };
}
function expense(envelopeId: string, amountMinor: number, date: string): Transaction {
  return { ...income(amountMinor, date), kind: 'expense', envelopeId };
}
function assign(envelopeId: string, month: string, amountMinor: number, transferGroup: string | null = null): Assignment {
  seq += 1;
  return { id: `a${seq}`, envelopeId, month, amountMinor, transferGroup, createdAt: seq };
}
function data(envelopes: readonly Envelope[], transactions: readonly Transaction[], assignments: readonly Assignment[]): BudgetData {
  return { envelopes, transactions, assignments };
}
function row(d: BudgetData, month: string, id: string) {
  const r = findEnvelopeMonth(computeMonth(d, month), id);
  assert.ok(r, `envelope ${id} in ${month}`);
  return r;
}

describe('rollover and available (rule 5)', () => {
  test('leftovers roll over across months', () => {
    const d = data(
      [env('food', 0, 50000)],
      [income(100000, '2026-09-01'), expense('food', 30000, '2026-09-10'), expense('food', 10000, '2026-10-02')],
      [assign('food', '2026-09', 50000), assign('food', '2026-10', 20000)],
    );
    const sep = row(d, '2026-09', 'food');
    assert.equal(sep.rolloverMinor, 0);
    assert.equal(sep.assignedMinor, 50000);
    assert.equal(sep.spentMinor, 30000);
    assert.equal(sep.availableMinor, 20000);
    const oct = row(d, '2026-10', 'food');
    assert.equal(oct.rolloverMinor, 20000);
    assert.equal(oct.assignedMinor, 20000);
    assert.equal(oct.spentMinor, 10000);
    assert.equal(oct.availableMinor, 30000);
    // A month with no activity just carries the balance.
    const dec = row(d, '2026-12', 'food');
    assert.equal(dec.rolloverMinor, 30000);
    assert.equal(dec.availableMinor, 30000);
    assert.equal(dec.assignedMinor, 0);
    assert.equal(dec.spentMinor, 0);
    assert.equal(envelopeAvailable(d, 'food', '2026-10'), 30000);
    assert.equal(envelopeAvailable(d, 'food', '2026-08'), 0);
  });

  test('overspending is negative, stays negative until covered', () => {
    const d = data(
      [env('fun', 0)],
      [income(50000, '2026-09-01'), expense('fun', 15000, '2026-09-20')],
      [assign('fun', '2026-09', 10000)],
    );
    const sep = row(d, '2026-09', 'fun');
    assert.equal(sep.availableMinor, -5000);
    assert.equal(sep.overspent, true);
    assert.equal(computeMonth(d, '2026-09').overspentCount, 1);
    const oct = row(d, '2026-10', 'fun');
    assert.equal(oct.rolloverMinor, -5000);
    assert.equal(oct.availableMinor, -5000);
    assert.equal(oct.overspent, true);
    // Covering it in November.
    const covered = data(d.envelopes, d.transactions, [...d.assignments, assign('fun', '2026-11', 5000)]);
    assert.equal(row(covered, '2026-11', 'fun').availableMinor, 0);
    assert.equal(row(covered, '2026-11', 'fun').overspent, false);
    assert.equal(row(covered, '2026-10', 'fun').overspent, true);
  });

  test('expenses in a future month do not affect earlier months', () => {
    const d = data([env('a', 0)], [expense('a', 500, '2026-12-01')], [assign('a', '2026-11', 1000)]);
    assert.equal(row(d, '2026-11', 'a').availableMinor, 1000);
    assert.equal(row(d, '2026-12', 'a').availableMinor, 500);
  });
});

describe('ready to assign (rule 6)', () => {
  test('income minus assignments, cumulative', () => {
    const d = data(
      [env('a', 0), env('b', 1)],
      [income(100000, '2026-09-01'), income(50000, '2026-10-15')],
      [assign('a', '2026-09', 60000), assign('b', '2026-10', 30000)],
    );
    assert.equal(readyToAssign(d, '2026-08'), 0);
    assert.equal(readyToAssign(d, '2026-09'), 40000);
    assert.equal(readyToAssign(d, '2026-10'), 60000);
    const oct = computeMonth(d, '2026-10');
    assert.equal(oct.readyToAssignMinor, 60000);
    assert.equal(oct.incomeMinor, 50000);
    assert.equal(oct.assignedMinor, 30000);
  });

  test('negative RTA when assigning more than received', () => {
    const d = data([env('a', 0)], [income(1000, '2026-11-01')], [assign('a', '2026-11', 2500)]);
    assert.equal(readyToAssign(d, '2026-11'), -1500);
    assert.equal(computeMonth(d, '2026-11').readyToAssignMinor, -1500);
  });

  test('un-assigning (negative assignment) returns money to RTA', () => {
    const d = data([env('a', 0)], [income(1000, '2026-11-01')], [assign('a', '2026-11', 800), assign('a', '2026-11', -300)]);
    assert.equal(readyToAssign(d, '2026-11'), 500);
    assert.equal(row(d, '2026-11', 'a').assignedMinor, 500);
  });

  test('expenses never change RTA', () => {
    const d = data([env('a', 0)], [income(1000, '2026-11-01'), expense('a', 700, '2026-11-02')], [assign('a', '2026-11', 500)]);
    assert.equal(readyToAssign(d, '2026-11'), 500);
    assert.equal(computeMonth(d, '2026-11').spentMinor, 700);
  });

  test('deleting income that was already assigned makes RTA negative', () => {
    const paycheck = income(200000, '2026-11-01');
    const before = data([env('rent', 0)], [paycheck], [assign('rent', '2026-11', 150000)]);
    assert.equal(readyToAssign(before, '2026-11'), 50000);
    const after = data(before.envelopes, [], before.assignments);
    assert.equal(readyToAssign(after, '2026-11'), -150000);
    assert.equal(row(after, '2026-11', 'rent').availableMinor, 150000);
  });

  test('future-month assignments affect RTA only from that month on', () => {
    const d = data([env('a', 0)], [income(10000, '2026-11-01')], [assign('a', '2026-12', 4000)]);
    assert.equal(readyToAssign(d, '2026-11'), 10000);
    assert.equal(readyToAssign(d, '2026-12'), 6000);
    assert.equal(row(d, '2026-11', 'a').availableMinor, 0);
    assert.equal(row(d, '2026-12', 'a').availableMinor, 4000);
    assert.equal(envelopeAllTimeAvailable(d, 'a'), 4000);
  });

  test('future-dated income counts from its month on', () => {
    const d = data([], [income(500, '2027-01-01')], []);
    assert.equal(readyToAssign(d, '2026-12'), 0);
    assert.equal(readyToAssign(d, '2027-01'), 500);
  });
});

describe('moving money (rule 3)', () => {
  test('moves between envelopes without changing RTA', () => {
    const base = data([env('a', 0), env('b', 1)], [income(10000, '2026-11-01')], [assign('a', '2026-11', 6000)]);
    const rtaBefore = readyToAssign(base, '2026-11');
    const moved = data(base.envelopes, base.transactions, [
      ...base.assignments,
      assign('a', '2026-11', -2500, 'g1'),
      assign('b', '2026-11', 2500, 'g1'),
    ]);
    assert.equal(readyToAssign(moved, '2026-11'), rtaBefore);
    assert.equal(row(moved, '2026-11', 'a').availableMinor, 3500);
    assert.equal(row(moved, '2026-11', 'b').availableMinor, 2500);
    assert.equal(computeMonth(moved, '2026-11').assignedMinor, 6000);
  });
});

describe('month boundaries and leap years', () => {
  test('Dec → Jan rollover and the 31st', () => {
    const d = data(
      [env('a', 0)],
      [income(10000, '2026-12-31'), expense('a', 100, '2026-12-31'), expense('a', 200, '2027-01-01')],
      [assign('a', '2026-12', 1000)],
    );
    const dec = row(d, '2026-12', 'a');
    assert.equal(dec.spentMinor, 100);
    assert.equal(dec.availableMinor, 900);
    const jan = row(d, '2027-01', 'a');
    assert.equal(jan.rolloverMinor, 900);
    assert.equal(jan.spentMinor, 200);
    assert.equal(jan.availableMinor, 700);
    assert.equal(computeMonth(d, '2026-12').incomeMinor, 10000);
    assert.equal(computeMonth(d, '2027-01').incomeMinor, 0);
    assert.equal(readyToAssign(d, '2027-01'), 9000);
  });

  test('2028-02-29 belongs to February', () => {
    const d = data([env('a', 0)], [income(500, '2028-02-29'), expense('a', 50, '2028-02-29')], [assign('a', '2028-02', 100)]);
    assert.equal(computeMonth(d, '2028-02').incomeMinor, 500);
    assert.equal(row(d, '2028-02', 'a').spentMinor, 50);
    assert.equal(row(d, '2028-03', 'a').rolloverMinor, 50);
    assert.equal(computeMonth(d, '2028-01').incomeMinor, 0);
  });
});

describe('large amounts (rule 12)', () => {
  test('999,999,999 × many: exact integers', () => {
    const max = 999_999_999;
    const tx: Transaction[] = [];
    const asg: Assignment[] = [];
    for (let i = 0; i < 1000; i += 1) {
      tx.push(income(max, '2026-11-01'));
      asg.push(assign('a', '2026-11', max));
      tx.push(expense('a', max - 1, '2026-11-02'));
    }
    tx.push(income(1, '2026-11-03'));
    const d = data([env('a', 0)], tx, asg);
    const nov = computeMonth(d, '2026-11');
    assert.equal(nov.incomeMinor, max * 1000 + 1);
    assert.equal(nov.readyToAssignMinor, 1);
    assert.equal(row(d, '2026-11', 'a').availableMinor, 1000);
    assert.ok(Number.isSafeInteger(nov.incomeMinor));
  });

  test('isValidAmount', () => {
    assert.equal(isValidAmount(1), true);
    assert.equal(isValidAmount(999_999_999), true);
    assert.equal(isValidAmount(0), false);
    assert.equal(isValidAmount(-1), false);
    assert.equal(isValidAmount(1_000_000_000), false);
    assert.equal(isValidAmount(1.5), false);
    assert.equal(isValidAmount(Number.NaN), false);
  });
});

describe('month list (rule 7, archived)', () => {
  test('archived envelopes are excluded from the list but counted in RTA math', () => {
    const d = data(
      [env('b', 2), env('old', 1, null, true), env('a', 0)],
      [income(10000, '2026-11-01'), expense('old', 300, '2026-11-02')],
      [assign('old', '2026-11', 3000), assign('a', '2026-11', 1000)],
    );
    const nov = computeMonth(d, '2026-11');
    assert.deepEqual(
      nov.envelopes.map((e) => e.envelope.id),
      ['a', 'b'],
    );
    assert.equal(nov.readyToAssignMinor, 6000);
    assert.equal(nov.assignedMinor, 4000);
    assert.equal(nov.spentMinor, 300);
  });

  test('fill bar and toTarget', () => {
    const d = data(
      [env('t', 0, 10000), env('n', 1), env('neg', 2, 5000), env('empty', 3)],
      [income(100000, '2026-10-01'), expense('t', 2000, '2026-11-05'), expense('neg', 1000, '2026-11-05')],
      [assign('t', '2026-10', 3000), assign('t', '2026-11', 4000), assign('n', '2026-11', 2000)],
    );
    const t = row(d, '2026-11', 't');
    // available 5000 / max(10000, 4000 + 3000) = 0.5
    assert.equal(t.availableMinor, 5000);
    assert.equal(t.fill, 0.5);
    assert.equal(t.toTargetMinor, 6000);
    const n = row(d, '2026-11', 'n');
    assert.equal(n.fill, 1);
    assert.equal(n.toTargetMinor, 0);
    const neg = row(d, '2026-11', 'neg');
    assert.equal(neg.fill, 0);
    assert.equal(neg.overspent, true);
    assert.equal(neg.toTargetMinor, 5000);
    const empty = row(d, '2026-11', 'empty');
    assert.equal(empty.fill, 0);
  });

  test('target met by assigning more than target → toTarget 0, fill clamped to 1', () => {
    const d = data([env('t', 0, 1000)], [income(5000, '2026-11-01')], [assign('t', '2026-11', 1500)]);
    const t = row(d, '2026-11', 't');
    assert.equal(t.toTargetMinor, 0);
    assert.equal(t.fill, 1);
  });
});

describe('fill to target (rule 8)', () => {
  const envelopes = [env('rent', 0, 100000), env('food', 1, 40000), env('fun', 2, 10000), env('free', 3)];

  test('fills the gap when RTA is enough', () => {
    const d = data(envelopes, [income(200000, '2026-11-01')], [assign('food', '2026-11', 15000)]);
    const s = computeMonth(d, '2026-11');
    assert.deepEqual(planFillToTarget(s, 'food'), {
      allocations: [{ envelopeId: 'food', amountMinor: 25000 }],
      totalMinor: 25000,
      result: 'filled',
    });
  });

  test('insufficient RTA → partial (bounded by RTA)', () => {
    const d = data(envelopes, [income(30000, '2026-11-01')], []);
    const p = planFillToTarget(computeMonth(d, '2026-11'), 'rent');
    assert.deepEqual(p, { allocations: [{ envelopeId: 'rent', amountMinor: 30000 }], totalMinor: 30000, result: 'partial' });
  });

  test('RTA ≤ 0 → no_money', () => {
    const d = data(envelopes, [income(1000, '2026-11-01')], [assign('free', '2026-11', 2000)]);
    assert.deepEqual(planFillToTarget(computeMonth(d, '2026-11'), 'rent'), { allocations: [], totalMinor: 0, result: 'no_money' });
    const zero = data(envelopes, [], []);
    assert.equal(planFillToTarget(computeMonth(zero, '2026-11'), 'rent').result, 'no_money');
  });

  test('no gap → nothing_to_fill (met target, no target, unknown envelope)', () => {
    const d = data(envelopes, [income(500000, '2026-11-01')], [assign('fun', '2026-11', 10000)]);
    const s = computeMonth(d, '2026-11');
    assert.equal(planFillToTarget(s, 'fun').result, 'nothing_to_fill');
    assert.equal(planFillToTarget(s, 'free').result, 'nothing_to_fill');
    assert.equal(planFillToTarget(s, 'nope').result, 'nothing_to_fill');
  });

  test('fill all: sort order until RTA runs out', () => {
    const d = data(envelopes, [income(120000, '2026-11-01')], []);
    const p = planFillAllToTarget(computeMonth(d, '2026-11'));
    assert.deepEqual(p, {
      allocations: [
        { envelopeId: 'rent', amountMinor: 100000 },
        { envelopeId: 'food', amountMinor: 20000 },
      ],
      totalMinor: 120000,
      result: 'partial',
    });
  });

  test('fill all: enough money → filled, exact', () => {
    const d = data(envelopes, [income(150000, '2026-11-01')], [assign('rent', '2026-11', 100000)]);
    const p = planFillAllToTarget(computeMonth(d, '2026-11'));
    assert.deepEqual(p.allocations, [
      { envelopeId: 'food', amountMinor: 40000 },
      { envelopeId: 'fun', amountMinor: 10000 },
    ]);
    assert.equal(p.result, 'filled');
    assert.equal(p.totalMinor, 50000);
  });

  test('fill all: RTA exactly the last gap → filled; RTA runs out before a gap → partial', () => {
    const exact = data(envelopes, [income(150000, '2026-11-01')], []);
    assert.equal(planFillAllToTarget(computeMonth(exact, '2026-11')).result, 'filled');
    const short = data(envelopes, [income(140000, '2026-11-01')], []);
    const p = planFillAllToTarget(computeMonth(short, '2026-11'));
    assert.equal(p.result, 'partial');
    assert.deepEqual(p.allocations.map((a) => a.envelopeId), ['rent', 'food']);
  });

  test('fill all: no_money and nothing_to_fill', () => {
    assert.equal(planFillAllToTarget(computeMonth(data(envelopes, [], []), '2026-11')).result, 'no_money');
    assert.equal(
      planFillAllToTarget(computeMonth(data([env('free', 0)], [income(100, '2026-11-01')], []), '2026-11')).result,
      'nothing_to_fill',
    );
  });

  test('fill all skips archived envelopes', () => {
    const d = data([env('arch', 0, 5000, true), env('a', 1, 1000)], [income(10000, '2026-11-01')], []);
    assert.deepEqual(planFillAllToTarget(computeMonth(d, '2026-11')).allocations, [{ envelopeId: 'a', amountMinor: 1000 }]);
  });
});

describe('fill evenly', () => {
  test('remainder cents go to the first envelopes', () => {
    assert.deepEqual(planFillEvenly(1000, ['a', 'b', 'c']), {
      allocations: [
        { envelopeId: 'a', amountMinor: 334 },
        { envelopeId: 'b', amountMinor: 333 },
        { envelopeId: 'c', amountMinor: 333 },
      ],
      totalMinor: 1000,
      result: 'filled',
    });
    const p = planFillEvenly(1001, ['a', 'b', 'c']);
    assert.deepEqual(p.allocations.map((a) => a.amountMinor), [334, 334, 333]);
  });

  test('fewer cents than envelopes: zeros are left out', () => {
    const p = planFillEvenly(2, ['a', 'b', 'c']);
    assert.deepEqual(p.allocations, [
      { envelopeId: 'a', amountMinor: 1 },
      { envelopeId: 'b', amountMinor: 1 },
    ]);
    assert.equal(p.totalMinor, 2);
  });

  test('no money / no envelopes / duplicates', () => {
    assert.equal(planFillEvenly(0, ['a']).result, 'no_money');
    assert.equal(planFillEvenly(-5, ['a']).result, 'no_money');
    assert.equal(planFillEvenly(100, []).result, 'nothing_to_fill');
    assert.deepEqual(planFillEvenly(100, ['a', 'a', 'b']).allocations.map((a) => a.amountMinor), [50, 50]);
  });

  test('large RTA splits exactly', () => {
    const p = planFillEvenly(999_999_999 * 7, ['a', 'b', 'c', 'd', 'e', 'f']);
    assert.equal(p.totalMinor, 999_999_999 * 7);
  });
});

describe('archive / delete checks (rules 9, 10)', () => {
  test('archive with balance is rejected, with zero balance allowed', () => {
    const d = data([env('a', 0)], [income(5000, '2026-11-01'), expense('a', 300, '2026-11-02')], [assign('a', '2026-11', 1000)]);
    assert.deepEqual(canArchive(d, 'a'), { ok: false, reason: 'has_balance', availableMinor: 700 });
    const emptied = data(d.envelopes, d.transactions, [...d.assignments, assign('a', '2026-11', -700)]);
    assert.deepEqual(canArchive(emptied, 'a'), { ok: true });
  });

  test('archive with a negative balance is rejected too', () => {
    const d = data([env('a', 0)], [expense('a', 300, '2026-11-02')], []);
    assert.deepEqual(canArchive(d, 'a'), { ok: false, reason: 'has_balance', availableMinor: -300 });
  });

  test('archive counts future-month assignments (all-time balance)', () => {
    const d = data([env('a', 0)], [], [assign('a', '2027-03', 100)]);
    assert.equal(canArchive(d, 'a').ok, false);
  });

  test('delete with history is rejected', () => {
    const fresh = data([env('a', 0), env('b', 1)], [], []);
    assert.deepEqual(canDelete(fresh, 'a'), { ok: true });
    const withExpense = data(fresh.envelopes, [expense('a', 1, '2026-11-01')], []);
    assert.deepEqual(canDelete(withExpense, 'a'), { ok: false, reason: 'has_history' });
    assert.deepEqual(canDelete(withExpense, 'b'), { ok: true });
    const withAssignment = data(fresh.envelopes, [], [assign('b', '2026-11', 5)]);
    assert.deepEqual(canDelete(withAssignment, 'b'), { ok: false, reason: 'has_history' });
    // Assigned and un-assigned to zero still counts as history.
    const netZero = data(fresh.envelopes, [], [assign('a', '2026-11', 5), assign('a', '2026-11', -5)]);
    assert.deepEqual(canDelete(netZero, 'a'), { ok: false, reason: 'has_history' });
  });
});

describe('performance', () => {
  test('computeMonth: 50 envelopes × 10k transactions in well under 50 ms', () => {
    const envelopes = Array.from({ length: 50 }, (_, i) => env(`e${i}`, i, 10000));
    const transactions: Transaction[] = [];
    const assignments: Assignment[] = [];
    for (let i = 0; i < 10000; i += 1) {
      const month = `2026-${String((i % 12) + 1).padStart(2, '0')}`;
      transactions.push(i % 10 === 0 ? income(50000, `${month}-01`) : expense(`e${i % 50}`, 1234, `${month}-15`));
    }
    for (let m = 1; m <= 12; m += 1) {
      for (let i = 0; i < 50; i += 1) assignments.push(assign(`e${i}`, `2026-${String(m).padStart(2, '0')}`, 5000));
    }
    const d = data(envelopes, transactions, assignments);
    computeMonth(d, '2026-06'); // warm-up
    const start = performance.now();
    for (let i = 0; i < 10; i += 1) computeMonth(d, '2026-06');
    const perCall = (performance.now() - start) / 10;
    assert.ok(perCall < 50, `computeMonth took ${perCall.toFixed(1)} ms`);
  });
});

test('engine object satisfies EngineApi', () => {
  assert.equal(typeof engine.computeMonth, 'function');
  assert.equal(Object.keys(engine).length, 10);
});
