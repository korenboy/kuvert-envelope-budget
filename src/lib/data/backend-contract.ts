/// <reference types="node" />
// Shared behavior tests for every DataBackend (memory = reference, SQLite must match).
// Test helper only: imported by memory/memory.test.ts and sqlite/sqlite.test.ts.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { computeMonth, findEnvelopeMonth } from '../budget/index.ts';
import { manualClock, type ManualClock } from '../time/clock.ts';
import { addMonths } from '../time/dates.ts';
import type { DataBackend } from './backend.ts';
import { counterIdGenerator, type IdGenerator } from './ids.ts';
import { DataError, type DataErrorCode } from './repositories.ts';
import { DEFAULT_SETTINGS, type DataTopic } from './types.ts';

export type BackendFactory = (deps: { clock: ManualClock; newId: IdGenerator }) => Promise<DataBackend>;

async function rejectsWith(promise: Promise<unknown>, code: DataErrorCode): Promise<void> {
  await assert.rejects(promise, (e: unknown) => {
    assert.ok(e instanceof DataError, `expected DataError, got ${String(e)}`);
    assert.equal(e.code, code);
    return true;
  });
}

export function runBackendContract(name: string, factory: BackendFactory): void {
  const setup = async (today = '2026-11-04') => {
    const clock = manualClock(today);
    const backend = await factory({ clock, newId: counterIdGenerator('x') });
    const topics: DataTopic[] = [];
    backend.changes.subscribe((t) => topics.push(t));
    return { backend, clock, topics };
  };

  describe(`${name}: settings`, () => {
    test('defaults, set/get, validation', async () => {
      const { backend, topics } = await setup();
      assert.deepEqual(await backend.settings.get(), DEFAULT_SETTINGS);
      await backend.settings.set('currency', 'EUR');
      await backend.settings.set('onboardingCompleted', true);
      await backend.settings.set('analyticsConsent', 'declined');
      await backend.settings.set('lastReviewPromptAt', 1_700_000_000_000);
      assert.deepEqual(await backend.settings.get(), {
        ...DEFAULT_SETTINGS,
        currency: 'EUR',
        onboardingCompleted: true,
        analyticsConsent: 'declined',
        lastReviewPromptAt: 1_700_000_000_000,
      });
      await backend.settings.set('lastReviewPromptAt', null);
      assert.equal((await backend.settings.get()).lastReviewPromptAt, null);
      await rejectsWith(backend.settings.set('currency', 'euro'), 'invalid_input');
      await rejectsWith(backend.settings.set('installVersion', 'v1'), 'invalid_input');
      await rejectsWith(backend.settings.set('installDate', '2026-11-04'), 'invalid_input');
      await rejectsWith(backend.settings.set('analyticsConsent', 'yes' as never), 'invalid_input');
      await backend.settings.set('analyticsConsent', 'accepted');
      assert.equal((await backend.settings.get()).analyticsConsent, 'accepted');
      assert.deepEqual(topics, ['settings', 'settings', 'settings', 'settings', 'settings', 'settings']);
    });

    test('markInstall: founder marker on the first launch, never overwritten', async () => {
      const { backend, topics } = await setup();
      assert.equal(await backend.settings.markInstall('1.0.0'), true);
      assert.deepEqual(await backend.settings.get(), { ...DEFAULT_SETTINGS, founder: true, installVersion: '1.0.0', installDate: '2026-11-04' });
      // Later launches, including after an update to the paid version, keep the first marker.
      assert.equal(await backend.settings.markInstall('1.0.0'), false);
      assert.equal(await backend.settings.markInstall('1.1.0'), false);
      const after = await backend.settings.get();
      assert.equal(after.founder, true);
      assert.equal(after.installVersion, '1.0.0');
      assert.deepEqual(topics, ['settings']);
    });

    test('markInstall: an install on the paid version is not a founder; invalid versions write nothing', async () => {
      const { backend, topics } = await setup();
      assert.equal(await backend.settings.markInstall('not a version'), false);
      assert.deepEqual(await backend.settings.get(), DEFAULT_SETTINGS);
      assert.equal(await backend.settings.markInstall('1.1.0'), true);
      const settings = await backend.settings.get();
      assert.equal(settings.founder, false);
      assert.equal(settings.installVersion, '1.1.0');
      assert.deepEqual(topics, ['settings']);
    });

    test('markInstall survives onboarding, demo seeding and a dev reset', async () => {
      const { backend } = await setup();
      await backend.settings.markInstall('1.0.0');
      await backend.settings.completeOnboarding({ currency: 'USD', envelopes: [{ name: 'Rent', emoji: '🏠' }], startingIncome: null, assignments: [] });
      await backend.dev?.seedDemo();
      let settings = await backend.settings.get();
      assert.equal(settings.founder, true);
      assert.equal(settings.installVersion, '1.0.0');
      await backend.dev?.reset();
      settings = await backend.settings.get();
      assert.deepEqual(settings, { ...DEFAULT_SETTINGS, founder: true, installVersion: '1.0.0', installDate: '2026-11-04' });
    });

    test('the founder marker cannot be changed through set()', async () => {
      const { backend } = await setup();
      await backend.settings.markInstall('1.0.0');
      await rejectsWith(backend.settings.set('founder', false), 'invalid_input');
      await rejectsWith(backend.settings.set('installVersion', null), 'invalid_input');
      await rejectsWith(backend.settings.set('installVersion', '1.1.0'), 'invalid_input');
      const settings = await backend.settings.get();
      assert.equal(settings.founder, true);
      assert.equal(settings.installVersion, '1.0.0');
    });
  });

  describe(`${name}: envelopes`, () => {
    test('create validates and trims; list in sort order', async () => {
      const { backend, topics } = await setup();
      const a = await backend.envelopes.create({ name: '  Groceries  ', emoji: '🛒', targetMinor: 50000 });
      assert.equal(a.name, 'Groceries');
      assert.equal(a.targetMinor, 50000);
      assert.equal(a.archivedAt, null);
      const b = await backend.envelopes.create({ name: 'Rent', emoji: '🏠' });
      assert.equal(b.targetMinor, null);
      assert.ok(b.sortOrder > a.sortOrder);
      await rejectsWith(backend.envelopes.create({ name: '   ', emoji: '🛒' }), 'invalid_input');
      await rejectsWith(backend.envelopes.create({ name: 'x'.repeat(41), emoji: '🛒' }), 'invalid_input');
      await rejectsWith(backend.envelopes.create({ name: 'Ok', emoji: '' }), 'invalid_input');
      await rejectsWith(backend.envelopes.create({ name: 'Ok', emoji: '🛒', targetMinor: 0 }), 'amount_out_of_range');
      await rejectsWith(backend.envelopes.create({ name: 'Ok', emoji: '🛒', targetMinor: 1_000_000_000 }), 'amount_out_of_range');
      assert.equal((await backend.envelopes.create({ name: 'x'.repeat(40), emoji: '🛒' })).name.length, 40);
      assert.deepEqual(
        (await backend.envelopes.list()).map((e) => e.name),
        ['Groceries', 'Rent', 'x'.repeat(40)],
      );
      assert.deepEqual(await backend.envelopes.get(a.id), a);
      assert.equal(await backend.envelopes.get('missing'), null);
      assert.deepEqual(topics, ['envelopes', 'envelopes', 'envelopes']);
    });

    test('createMany appends in order, atomically', async () => {
      const { backend } = await setup();
      await backend.envelopes.create({ name: 'First', emoji: '1️⃣' });
      const many = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️', targetMinor: 100 },
      ]);
      assert.deepEqual(
        many.map((e) => e.name),
        ['A', 'B'],
      );
      await rejectsWith(
        backend.envelopes.createMany([
          { name: 'C', emoji: '🛒' },
          { name: '', emoji: '🛒' },
        ]),
        'invalid_input',
      );
      assert.deepEqual(
        (await backend.envelopes.list()).map((e) => e.name),
        ['First', 'A', 'B'],
      );
    });

    test('update and reorder', async () => {
      const { backend } = await setup();
      const [a, b, c] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
        { name: 'C', emoji: '©️', targetMinor: 500 },
      ]);
      const updated = await backend.envelopes.update(c.id, { name: ' Cee ', targetMinor: null });
      assert.equal(updated.name, 'Cee');
      assert.equal(updated.targetMinor, null);
      assert.equal(updated.emoji, '©️');
      assert.ok(updated.updatedAt > c.updatedAt);
      await rejectsWith(backend.envelopes.update('missing', { name: 'X' }), 'not_found');
      await rejectsWith(backend.envelopes.update(a.id, { name: '' }), 'invalid_input');

      await backend.envelopes.reorder([c.id, a.id, b.id]);
      assert.deepEqual(
        (await backend.envelopes.list()).map((e) => e.id),
        [c.id, a.id, b.id],
      );
      // A partial order keeps the rest after it, in their current order.
      await backend.envelopes.reorder([b.id]);
      assert.deepEqual(
        (await backend.envelopes.list()).map((e) => e.id),
        [b.id, c.id, a.id],
      );
      await rejectsWith(backend.envelopes.reorder([a.id, a.id]), 'invalid_input');
      await rejectsWith(backend.envelopes.reorder(['missing']), 'not_found');
    });

    test('archive with balance is rejected; empty it, archive, unarchive at the end', async () => {
      const { backend, clock } = await setup();
      const [a, b, c] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
        { name: 'C', emoji: '©️' },
      ]);
      const month = clock.currentMonth();
      await backend.transactions.create({ kind: 'income', amountMinor: 10000, envelopeId: null, date: clock.today() });
      await backend.assignments.assign([{ envelopeId: a.id, month, amountMinor: 3000 }]);
      await backend.transactions.create({ kind: 'expense', amountMinor: 1000, envelopeId: a.id, date: clock.today() });
      await rejectsWith(backend.envelopes.archive(a.id), 'envelope_has_balance');
      // A future-month assignment counts too (all-time balance).
      await backend.assignments.assign([{ envelopeId: b.id, month: addMonths(month, 2), amountMinor: 1 }]);
      await rejectsWith(backend.envelopes.archive(b.id), 'envelope_has_balance');

      await backend.assignments.move({ fromEnvelopeId: a.id, toEnvelopeId: c.id, month, amountMinor: 2000 });
      await backend.envelopes.archive(a.id);
      await backend.envelopes.archive(a.id); // idempotent
      assert.deepEqual(
        (await backend.envelopes.list()).map((e) => e.id),
        [b.id, c.id],
      );
      const all = await backend.envelopes.list({ includeArchived: true });
      assert.equal(all.length, 3);
      assert.ok(all.find((e) => e.id === a.id)?.archivedAt);
      await rejectsWith(backend.envelopes.archive('missing'), 'not_found');

      await backend.envelopes.unarchive(a.id);
      assert.deepEqual(
        (await backend.envelopes.list()).map((e) => e.id),
        [b.id, c.id, a.id],
      );
    });

    test('completeOnboarding writes everything at once, or nothing', async () => {
      const { backend, clock } = await setup();
      const month = clock.currentMonth();
      // Invalid input (assignment to an unknown envelope) → nothing written.
      await rejectsWith(
        backend.settings.completeOnboarding({
          currency: 'EUR',
          envelopes: [{ name: 'Rent', emoji: '🏠' }],
          startingIncome: { amountMinor: 5000, note: 'Starting balance', date: clock.today() },
          assignments: [{ envelopeIndex: 3, month, amountMinor: 100 }],
        }),
        'invalid_input',
      );
      assert.equal((await backend.envelopes.list()).length, 0);
      assert.equal((await backend.settings.get()).onboardingCompleted, false);

      const created = await backend.settings.completeOnboarding({
        currency: 'EUR',
        envelopes: [
          { name: 'Rent', emoji: '🏠' },
          { name: 'Fun', emoji: '🎉' },
        ],
        startingIncome: { amountMinor: 5000, note: 'Starting balance', date: clock.today() },
        assignments: [
          { envelopeIndex: 1, month, amountMinor: 1200 },
          { envelopeIndex: 0, month, amountMinor: 0 },
        ],
      });
      assert.deepEqual(created.map((e) => e.name), ['Rent', 'Fun']);
      const settings = await backend.settings.get();
      assert.equal(settings.currency, 'EUR');
      assert.equal(settings.onboardingCompleted, true);
      const data = await backend.budget.load();
      assert.equal(data.transactions.length, 1);
      assert.equal(data.transactions[0].kind, 'income');
      assert.deepEqual(data.assignments.map((a) => [a.envelopeId, a.amountMinor]), [[created[1].id, 1200]]);
    });

    test('emptyAndArchive moves the all-time balance and archives in one step', async () => {
      const { backend, clock } = await setup();
      const [a, b, c, d] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
        { name: 'C', emoji: '©️' },
        { name: 'D', emoji: '🇩' },
      ]);
      const month = clock.currentMonth();
      await backend.transactions.create({ kind: 'income', amountMinor: 10000, envelopeId: null, date: clock.today() });
      await backend.assignments.assign([
        { envelopeId: a.id, month, amountMinor: 3000 },
        { envelopeId: a.id, month: addMonths(month, 1), amountMinor: 500 },
      ]);
      await backend.transactions.create({ kind: 'expense', amountMinor: 1000, envelopeId: a.id, date: clock.today() });
      await backend.transactions.create({ kind: 'expense', amountMinor: 700, envelopeId: b.id, date: clock.today() });

      // Positive all-time balance (incl. the future month) → another envelope, as a transfer pair.
      assert.deepEqual(await backend.envelopes.emptyAndArchive(a.id, { month, to: c.id }), { movedMinor: 2500 });
      const after = await backend.budget.load();
      const moved = after.assignments.filter((x) => x.transferGroup !== null);
      assert.equal(moved.length, 2);
      assert.equal(moved[0].transferGroup, moved[1].transferGroup);
      assert.equal(after.assignments.filter((x) => x.envelopeId === c.id).reduce((s, x) => s + x.amountMinor, 0), 2500);
      assert.ok((await backend.envelopes.get(a.id))?.archivedAt);
      // Already archived → no-op.
      assert.deepEqual(await backend.envelopes.emptyAndArchive(a.id, { month, to: 'rta' }), { movedMinor: 0 });

      // Overspent envelope covered from Ready to Assign.
      assert.deepEqual(await backend.envelopes.emptyAndArchive(b.id, { month, to: 'rta' }), { movedMinor: -700 });
      const bRows = (await backend.budget.load()).assignments.filter((x) => x.envelopeId === b.id);
      assert.deepEqual(bRows.map((x) => [x.amountMinor, x.transferGroup]), [[700, null]]);

      // Invalid targets roll back: nothing archived, nothing moved.
      await rejectsWith(backend.envelopes.emptyAndArchive(d.id, { month, to: d.id }), 'invalid_input');
      await rejectsWith(backend.envelopes.emptyAndArchive(c.id, { month, to: a.id }), 'invalid_input');
      assert.equal((await backend.envelopes.get(c.id))?.archivedAt, null);
      await rejectsWith(backend.envelopes.emptyAndArchive(c.id, { month, to: 'missing' }), 'not_found');
      assert.equal((await backend.envelopes.get(c.id))?.archivedAt, null);
      assert.equal((await backend.budget.load()).assignments.length, 5);
      // Zero balance: just archives.
      assert.deepEqual(await backend.envelopes.emptyAndArchive(d.id, { month, to: 'rta' }), { movedMinor: 0 });
      assert.ok((await backend.envelopes.get(d.id))?.archivedAt);
    });

    test('delete only without history', async () => {
      const { backend, clock } = await setup();
      const [a, b, c] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
        { name: 'C', emoji: '©️' },
      ]);
      await backend.transactions.create({ kind: 'expense', amountMinor: 1, envelopeId: a.id, date: clock.today() });
      await backend.assignments.assign([{ envelopeId: b.id, month: clock.currentMonth(), amountMinor: 5 }]);
      await rejectsWith(backend.envelopes.delete(a.id), 'envelope_has_history');
      await rejectsWith(backend.envelopes.delete(b.id), 'envelope_has_history');
      await backend.envelopes.delete(c.id);
      assert.equal(await backend.envelopes.get(c.id), null);
      await rejectsWith(backend.envelopes.delete(c.id), 'not_found');
    });

    test('delete removes a stale payee rule pointing to the envelope', async () => {
      const { backend, clock } = await setup();
      const [a, b] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
      ]);
      const t = await backend.transactions.create({ kind: 'expense', amountMinor: 1, envelopeId: b.id, payee: 'Shop', date: clock.today() });
      await backend.transactions.delete(t.id);
      assert.equal(await backend.payeeRules.lookup('shop'), b.id);
      await backend.envelopes.delete(b.id);
      assert.equal(await backend.payeeRules.lookup('shop'), null);
      assert.deepEqual(await backend.payeeRules.list(), []);
      assert.ok(await backend.envelopes.get(a.id));
    });
  });

  describe(`${name}: transactions`, () => {
    test('validation', async () => {
      const { backend, clock } = await setup();
      const [a, arch] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'Old', emoji: '📦' },
      ]);
      await backend.envelopes.archive(arch.id);
      const today = clock.today();
      await rejectsWith(backend.transactions.create({ kind: 'expense', amountMinor: 100, envelopeId: null, date: today }), 'invalid_input');
      await rejectsWith(backend.transactions.create({ kind: 'expense', amountMinor: 100, envelopeId: 'missing', date: today }), 'invalid_input');
      await rejectsWith(backend.transactions.create({ kind: 'expense', amountMinor: 100, envelopeId: arch.id, date: today }), 'invalid_input');
      await rejectsWith(backend.transactions.create({ kind: 'income', amountMinor: 100, envelopeId: a.id, date: today }), 'invalid_input');
      await rejectsWith(backend.transactions.create({ kind: 'income', amountMinor: 0, envelopeId: null, date: today }), 'amount_out_of_range');
      await rejectsWith(
        backend.transactions.create({ kind: 'income', amountMinor: 1_000_000_000, envelopeId: null, date: today }),
        'amount_out_of_range',
      );
      await rejectsWith(backend.transactions.create({ kind: 'income', amountMinor: 1.5, envelopeId: null, date: today }), 'invalid_input');
      await rejectsWith(backend.transactions.create({ kind: 'income', amountMinor: 100, envelopeId: null, date: '2026-02-29' }), 'invalid_input');
      await rejectsWith(
        backend.transactions.create({ kind: 'income', amountMinor: 100, envelopeId: null, date: today, payee: 'p'.repeat(61) }),
        'invalid_input',
      );
      await rejectsWith(
        backend.transactions.create({ kind: 'income', amountMinor: 100, envelopeId: null, date: today, note: 'n'.repeat(201) }),
        'invalid_input',
      );
      assert.deepEqual(await backend.transactions.listAll(), []);

      const t = await backend.transactions.create({
        kind: 'expense',
        amountMinor: 999_999_999,
        envelopeId: a.id,
        date: '2028-02-29',
        payee: '  Corner Shop ',
        note: '   ',
      });
      assert.equal(t.payee, 'Corner Shop');
      assert.equal(t.note, null);
      assert.equal(t.importBatchId, null);
      assert.equal(t.importHash, null);
      assert.deepEqual(await backend.transactions.get(t.id), t);
      assert.equal(await backend.transactions.get('missing'), null);
    });

    test('listByMonth newest first, month boundaries', async () => {
      const { backend } = await setup();
      const [a] = await backend.envelopes.createMany([{ name: 'A', emoji: '🅰️' }]);
      const mk = (date: string) => backend.transactions.create({ kind: 'expense', amountMinor: 1, envelopeId: a.id, date });
      const t1 = await mk('2026-11-01');
      const t2 = await mk('2026-11-30');
      const t3 = await mk('2026-11-15');
      const t4 = await mk('2026-11-15'); // same date: later created first
      await mk('2026-10-31');
      await mk('2026-12-01');
      assert.deepEqual(
        (await backend.transactions.listByMonth('2026-11')).map((t) => t.id),
        [t2.id, t4.id, t3.id, t1.id],
      );
      assert.equal((await backend.transactions.listByMonth('2026-12')).length, 1);
      assert.equal((await backend.transactions.listAll()).length, 6);
      assert.equal((await backend.transactions.listAll())[0].date, '2026-12-01');
      await rejectsWith(backend.transactions.listByMonth('2026-13'), 'invalid_input');
    });

    test('update and delete', async () => {
      const { backend, clock, topics } = await setup();
      const [a, b] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
      ]);
      const t = await backend.transactions.create({ kind: 'expense', amountMinor: 500, envelopeId: a.id, date: clock.today() });
      const u = await backend.transactions.update(t.id, { amountMinor: 700, note: 'lunch' });
      assert.equal(u.amountMinor, 700);
      assert.equal(u.note, 'lunch');
      assert.equal(u.envelopeId, a.id);
      assert.equal(u.createdAt, t.createdAt);
      assert.ok(u.updatedAt > t.updatedAt);
      // Editing an expense whose envelope was archived since keeps working.
      await backend.envelopes.archive(b.id);
      const t2 = await backend.transactions.create({ kind: 'expense', amountMinor: 1, envelopeId: a.id, date: clock.today() });
      await rejectsWith(backend.transactions.update(t2.id, { envelopeId: b.id }), 'invalid_input');
      // Switching to income clears the envelope.
      const inc = await backend.transactions.update(t.id, { kind: 'income' });
      assert.equal(inc.kind, 'income');
      assert.equal(inc.envelopeId, null);
      await rejectsWith(backend.transactions.update(t.id, { kind: 'expense' }), 'invalid_input');
      await rejectsWith(backend.transactions.update('missing', { amountMinor: 1 }), 'not_found');
      await backend.transactions.delete(t.id);
      assert.equal(await backend.transactions.get(t.id), null);
      await rejectsWith(backend.transactions.delete(t.id), 'not_found');
      assert.ok(topics.filter((x) => x === 'transactions').length >= 4);
    });

    test('expense on an envelope that is later archived still edits (note only)', async () => {
      const { backend, clock } = await setup();
      const [a] = await backend.envelopes.createMany([{ name: 'A', emoji: '🅰️' }]);
      const t = await backend.transactions.create({ kind: 'expense', amountMinor: 500, envelopeId: a.id, date: clock.today() });
      await backend.assignments.assign([{ envelopeId: a.id, month: clock.currentMonth(), amountMinor: 500 }]);
      await backend.envelopes.archive(a.id);
      const u = await backend.transactions.update(t.id, { note: 'fixed' });
      assert.equal(u.note, 'fixed');
      assert.equal(u.envelopeId, a.id);
    });

    test('payee rules are learned from expenses and ignore archived envelopes', async () => {
      const { backend, clock, topics } = await setup();
      const [a, b] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
      ]);
      const today = clock.today();
      await backend.transactions.create({ kind: 'expense', amountMinor: 1, envelopeId: a.id, date: today, payee: 'Trader  Joe’s' });
      assert.ok(topics.includes('payee_rules'));
      assert.equal(await backend.payeeRules.lookup('trader joes'), a.id);
      assert.equal(await backend.payeeRules.lookup("  TRADER JOE'S "), a.id);
      assert.equal(await backend.payeeRules.lookup('Whole Foods'), null);
      assert.equal(await backend.payeeRules.lookup('   '), null);
      // Re-learn on another expense and on update.
      const t = await backend.transactions.create({ kind: 'expense', amountMinor: 1, envelopeId: b.id, date: today, payee: 'trader joes' });
      assert.equal(await backend.payeeRules.lookup('Trader Joe’s'), b.id);
      await backend.transactions.update(t.id, { envelopeId: a.id });
      assert.equal(await backend.payeeRules.lookup('Trader Joe’s'), a.id);
      // Income never teaches a rule.
      await backend.transactions.create({ kind: 'income', amountMinor: 1, envelopeId: null, date: today, payee: 'Employer' });
      assert.equal(await backend.payeeRules.lookup('employer'), null);
      const rules = await backend.payeeRules.list();
      assert.deepEqual(
        rules.map((r) => [r.payeeKey, r.envelopeId]),
        [['trader joes', a.id]],
      );
      // Archived envelope → no suggestion (cover its two expenses first so it can be archived).
      await backend.assignments.assign([{ envelopeId: a.id, month: clock.currentMonth(), amountMinor: 2 }]);
      await backend.envelopes.archive(a.id);
      assert.equal(await backend.payeeRules.lookup('trader joes'), null);
    });

    test('recent payees and envelope ids', async () => {
      const { backend, clock } = await setup();
      const [a, b, c] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
        { name: 'C', emoji: '©️' },
      ]);
      const today = clock.today();
      const mk = (envelopeId: string | null, payee: string | null) =>
        backend.transactions.create({ kind: envelopeId === null ? 'income' : 'expense', amountMinor: 1, envelopeId, date: today, payee });
      await mk(a.id, 'Shell');
      await mk(b.id, 'Costco');
      await mk(null, 'Employer');
      await mk(a.id, 'SHELL');
      await mk(c.id, null);
      assert.deepEqual(await backend.transactions.recentPayees(10), ['SHELL', 'Employer', 'Costco']);
      assert.deepEqual(await backend.transactions.recentPayees(2), ['SHELL', 'Employer']);
      assert.deepEqual(await backend.transactions.recentEnvelopeIds(10), [c.id, a.id, b.id]);
      assert.deepEqual(await backend.transactions.recentEnvelopeIds(1), [c.id]);
      await backend.assignments.assign([{ envelopeId: c.id, month: clock.currentMonth(), amountMinor: 1 }]);
      await backend.envelopes.archive(c.id);
      assert.deepEqual(await backend.transactions.recentEnvelopeIds(10), [a.id, b.id]);
    });
  });

  describe(`${name}: assignments`, () => {
    test('assign batch skips zeros, is atomic, and drives RTA', async () => {
      const { backend, clock, topics } = await setup();
      const [a, b] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
      ]);
      const month = clock.currentMonth();
      await backend.transactions.create({ kind: 'income', amountMinor: 10000, envelopeId: null, date: clock.today() });
      topics.length = 0;
      const created = await backend.assignments.assign([
        { envelopeId: a.id, month, amountMinor: 4000 },
        { envelopeId: b.id, month, amountMinor: 0 },
        { envelopeId: b.id, month, amountMinor: 1000 },
      ]);
      assert.equal(created.length, 2);
      assert.deepEqual(topics, ['assignments']);
      assert.deepEqual(await backend.assignments.assign([{ envelopeId: a.id, month, amountMinor: 0 }]), []);
      assert.deepEqual(topics, ['assignments']);

      await rejectsWith(
        backend.assignments.assign([
          { envelopeId: a.id, month, amountMinor: 1 },
          { envelopeId: b.id, month: '2026-13', amountMinor: 1 },
        ]),
        'invalid_input',
      );
      await rejectsWith(backend.assignments.assign([{ envelopeId: 'missing', month, amountMinor: 1 }]), 'not_found');
      await rejectsWith(backend.assignments.assign([{ envelopeId: a.id, month, amountMinor: 1_000_000_000 }]), 'amount_out_of_range');
      assert.equal((await backend.assignments.listAll()).length, 2);

      // Un-assign (negative) returns money.
      await backend.assignments.assign([{ envelopeId: a.id, month, amountMinor: -1500 }]);
      const s = computeMonth(await backend.budget.load(), month);
      assert.equal(s.readyToAssignMinor, 10000 - 4000 - 1000 + 1500);
      assert.equal(findEnvelopeMonth(s, a.id)?.availableMinor, 2500);
    });

    test('move money: two rows, same transfer group, RTA unchanged', async () => {
      const { backend, clock } = await setup();
      const [a, b, arch] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
        { name: 'Old', emoji: '📦' },
      ]);
      await backend.envelopes.archive(arch.id);
      const month = clock.currentMonth();
      await backend.transactions.create({ kind: 'income', amountMinor: 10000, envelopeId: null, date: clock.today() });
      await backend.assignments.assign([{ envelopeId: a.id, month, amountMinor: 6000 }]);
      const before = computeMonth(await backend.budget.load(), month);
      await backend.assignments.move({ fromEnvelopeId: a.id, toEnvelopeId: b.id, month, amountMinor: 2500 });
      const after = computeMonth(await backend.budget.load(), month);
      assert.equal(after.readyToAssignMinor, before.readyToAssignMinor);
      assert.equal(findEnvelopeMonth(after, a.id)?.availableMinor, 3500);
      assert.equal(findEnvelopeMonth(after, b.id)?.availableMinor, 2500);
      const rows = (await backend.assignments.listAll()).filter((r) => r.transferGroup !== null);
      assert.equal(rows.length, 2);
      assert.equal(rows[0].transferGroup, rows[1].transferGroup);
      assert.deepEqual(rows.map((r) => r.amountMinor).sort((x, y) => x - y), [-2500, 2500]);

      await rejectsWith(backend.assignments.move({ fromEnvelopeId: a.id, toEnvelopeId: a.id, month, amountMinor: 1 }), 'same_envelope');
      await rejectsWith(backend.assignments.move({ fromEnvelopeId: a.id, toEnvelopeId: b.id, month, amountMinor: 0 }), 'amount_out_of_range');
      await rejectsWith(backend.assignments.move({ fromEnvelopeId: a.id, toEnvelopeId: b.id, month, amountMinor: -5 }), 'amount_out_of_range');
      await rejectsWith(backend.assignments.move({ fromEnvelopeId: a.id, toEnvelopeId: 'missing', month, amountMinor: 1 }), 'not_found');
      await rejectsWith(backend.assignments.move({ fromEnvelopeId: a.id, toEnvelopeId: arch.id, month, amountMinor: 1 }), 'invalid_input');
      assert.equal((await backend.assignments.listAll()).length, 3);
    });

    test('delete assignment; deleting assigned income makes RTA negative', async () => {
      const { backend, clock } = await setup();
      const [a] = await backend.envelopes.createMany([{ name: 'A', emoji: '🅰️' }]);
      const month = clock.currentMonth();
      const income = await backend.transactions.create({ kind: 'income', amountMinor: 5000, envelopeId: null, date: clock.today() });
      const [asg] = await backend.assignments.assign([{ envelopeId: a.id, month, amountMinor: 4000 }]);
      await backend.transactions.delete(income.id);
      assert.equal(computeMonth(await backend.budget.load(), month).readyToAssignMinor, -4000);
      await backend.assignments.delete(asg.id);
      assert.equal(computeMonth(await backend.budget.load(), month).readyToAssignMinor, 0);
      await rejectsWith(backend.assignments.delete(asg.id), 'not_found');
    });
  });

  describe(`${name}: budget, change feed, dev`, () => {
    test('budget.load includes archived envelopes and everything else', async () => {
      const { backend, clock } = await setup();
      const [a, b] = await backend.envelopes.createMany([
        { name: 'A', emoji: '🅰️' },
        { name: 'B', emoji: '🅱️' },
      ]);
      await backend.envelopes.archive(b.id);
      await backend.transactions.create({ kind: 'income', amountMinor: 100, envelopeId: null, date: clock.today() });
      await backend.assignments.assign([{ envelopeId: a.id, month: clock.currentMonth(), amountMinor: 50 }]);
      const d = await backend.budget.load();
      assert.equal(d.envelopes.length, 2);
      assert.equal(d.transactions.length, 1);
      assert.equal(d.assignments.length, 1);
    });

    test('change feed: unsubscribe, failed writes emit nothing', async () => {
      const { backend } = await setup();
      const seen: DataTopic[] = [];
      const off = backend.changes.subscribe((t) => seen.push(t));
      await rejectsWith(backend.envelopes.create({ name: '', emoji: '🛒' }), 'invalid_input');
      assert.deepEqual(seen, []);
      await backend.envelopes.create({ name: 'A', emoji: '🅰️' });
      assert.deepEqual(seen, ['envelopes']);
      off();
      await backend.envelopes.create({ name: 'B', emoji: '🅱️' });
      assert.deepEqual(seen, ['envelopes']);
    });

    test('dev: seedDemo then reset', async () => {
      const { backend, clock, topics } = await setup();
      assert.ok(backend.dev);
      await backend.settings.set('currency', 'EUR');
      await backend.dev.seedDemo();
      assert.ok(topics.includes('envelopes') && topics.includes('transactions') && topics.includes('assignments'));
      const settings = await backend.settings.get();
      assert.equal(settings.currency, 'EUR');
      assert.equal(settings.onboardingCompleted, true);
      const envelopes = await backend.envelopes.list();
      assert.equal(envelopes.length, 8);
      const d = await backend.budget.load();
      const months = new Set(d.transactions.map((t) => t.date.slice(0, 7)));
      assert.deepEqual([...months].sort(), [addMonths(clock.currentMonth(), -2), addMonths(clock.currentMonth(), -1), clock.currentMonth()]);
      assert.ok(d.transactions.every((t) => t.date <= clock.today()));
      const s = computeMonth(d, clock.currentMonth());
      assert.ok(s.overspentCount >= 1);
      assert.ok(s.readyToAssignMinor > 0);
      assert.ok((await backend.payeeRules.list()).length > 5);
      // Seeding twice replaces, not appends.
      await backend.dev.seedDemo();
      assert.equal((await backend.envelopes.list({ includeArchived: true })).length, 8);

      await backend.dev.reset();
      assert.deepEqual(await backend.envelopes.list({ includeArchived: true }), []);
      assert.deepEqual(await backend.transactions.listAll(), []);
      assert.deepEqual(await backend.assignments.listAll(), []);
      assert.deepEqual(await backend.payeeRules.list(), []);
      assert.deepEqual(await backend.settings.get(), DEFAULT_SETTINGS);
    });

    test('demo seed works on the 1st of a month and on a leap day', async () => {
      for (const today of ['2026-01-01', '2028-02-29', '2026-03-31']) {
        const { backend } = await setup(today);
        assert.ok(backend.dev);
        await backend.dev.seedDemo();
        const d = await backend.budget.load();
        assert.ok(d.transactions.every((t) => t.date <= today), today);
        assert.ok(computeMonth(d, today.slice(0, 7)).overspentCount >= 1, today);
      }
    });
  });
}
