import { rule } from '../../recurring/testing';
import { budget, lineDto } from '../testing';
import { applyChange, contribution, isNeutral, mergePlans, monthChange, planFromRules } from './recurring-plan';

const rent = (overrides: Parameters<typeof rule>[1] = {}) =>
  rule('rent', {
    amount: 650000,
    category: 'home.housing.rent',
    starts_on: '2026-01-05',
    ...overrides,
  });
const plan = (lines: Record<string, number>, expectedIncome: number | null = null, plannedSaving: number | null = null) => ({
  expectedIncome,
  plannedSaving,
  lines: Object.entries(lines).map(([category, planned]) => ({
    category,
    planned,
  })),
});

describe('rule contributions (spec 010 REQ-3, D2–D4)', () => {
  it('counts the due dates of the month for each frequency, interval and end date', () => {
    expect(contribution(rent(), '2026-11')?.amount).toBe(650000);
    expect(contribution(rent({ frequency: 'weekly', starts_on: '2026-11-02' }), '2026-11')?.amount).toBe(5 * 650000);
    expect(contribution(rent({ interval: 2 }), '2026-12')).toBeNull();
    expect(contribution(rent({ frequency: 'yearly' }), '2027-01')?.amount).toBe(650000);
    expect(contribution(rent({ frequency: 'yearly' }), '2026-11')).toBeNull();
    expect(contribution(rent({ ends_on: '2026-10-31' }), '2026-11')).toBeNull();
  });

  it('counts only the dates after today in the current month for an edit or a stop', () => {
    expect(monthChange(rent(), null, '2026-11', '2026-11-26')).toEqual({
      removed: null,
      added: null,
    });
    expect(monthChange(rent(), null, '2026-12', '2026-11-26').removed?.amount).toBe(650000);
    expect(monthChange(null, rent(), '2026-11', '2026-11-26').added?.amount).toBe(650000);
  });

  it('is neutral when only unrelated fields change', () => {
    expect(isNeutral(monthChange(rent(), rent({ comment: 'Autre' }), '2026-12', '2026-11-26'))).toBe(true);
    expect(isNeutral(monthChange(rent(), rent({ amount: 700000 }), '2026-12', '2026-11-26'))).toBe(false);
  });

  it('builds a plan from the rules due in the month, one line per group', () => {
    const rules = [
      rent(),
      rent({ amount: 50000, category: 'home.housing.charges' }),
      rent({ type: 'income', category: 'salary.pay.monthly', amount: 2800000 }),
      rent({
        type: 'saving',
        category: 'savings.account.deposit',
        amount: 200000,
      }),
    ];
    expect(planFromRules(rules, '2026-11')).toEqual(plan({ 'home.housing': 700000 }, 2800000, 200000));
    expect(planFromRules([rent({ ends_on: '2026-10-31' })], '2026-11')).toBeNull();
  });

  it('adds to the line that covers the category and moves it on a category change', () => {
    const added = {
      type: 'expense' as const,
      category: 'home.housing.rent',
      amount: 100,
    };
    expect(applyChange(plan({ home: 500 }), { removed: null, added })).toEqual(plan({ home: 600 }));
    const moved = {
      type: 'expense' as const,
      category: 'food.groceries.bakery',
      amount: 100,
    };
    expect(
      applyChange(plan({ 'home.housing': 100 }), {
        removed: added,
        added: moved,
      })
    ).toEqual(plan({ 'food.groceries': 100 }));
    expect(applyChange(plan({ home: 100 }), { removed: added, added })).toEqual(plan({ home: 100 }));
  });

  it('never subtracts below zero, removes emptied lines and ignores a missing line', () => {
    const removed = {
      type: 'expense' as const,
      category: 'home.housing.rent',
      amount: 900,
    };
    expect(
      applyChange(plan({ 'home.housing': 500, transport: 0 }), {
        removed,
        added: null,
      })
    ).toEqual(plan({ transport: 0 }));
    expect(applyChange(plan({ transport: 100 }), { removed, added: null })).toEqual(plan({ transport: 100 }));
    expect(
      applyChange(plan({}, 500, 1200), {
        removed: {
          type: 'income',
          category: 'salary.pay.monthly',
          amount: 900,
        },
        added: null,
      })
    ).toEqual(plan({}, null, 1200));
  });

  it('merges keeping current amounts and leaving out overlapping previous lines (REQ-3.8)', () => {
    const current = budget({
      lines: [lineDto('home.housing', { planned: 1 })],
      income: { expected: null, actual: 0 },
      saving: { planned: 5, actual: 0 },
    });
    const previous = budget({
      lines: [lineDto('home', { planned: 9 }), lineDto('transport', { planned: 7 }), lineDto('food', { retired: true })],
    });
    expect(mergePlans(current, previous)).toEqual(plan({ 'home.housing': 1, transport: 7 }, 2500000, 5));
  });
});
