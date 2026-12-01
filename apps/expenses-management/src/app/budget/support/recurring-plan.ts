import { CategoryType } from '../../categories/data/models';
import { overlaps } from '../../categories/data/overlap';
import { RecurringRule } from '../../recurring/data/models';
import { dueDatesIn } from '../../recurring/support/due-dates';
import { Budget, BudgetInput, BudgetLineInput } from '../data/models';

export type PlanRule = Pick<RecurringRule, 'amount' | 'type' | 'category' | 'startsOn' | 'frequency' | 'interval' | 'endsOn'>;

export interface Contribution {
  readonly type: CategoryType;
  readonly category: string;
  readonly amount: number;
}

export interface PlanChange {
  readonly removed: Contribution | null;
  readonly added: Contribution | null;
}

const EMPTY_PLAN: BudgetInput = {
  expectedIncome: null,
  plannedSaving: null,
  lines: [],
};

export function covers(line: string, category: string): boolean {
  return category === line || category.startsWith(`${line}.`);
}

function groupOf(category: string): string {
  return category.split('.').slice(0, 2).join('.');
}

export function contribution(rule: PlanRule, month: string, after?: string): Contribution | null {
  const dates = dueDatesIn(rule, month).filter((date) => after === undefined || date > after);
  return dates.length === 0
    ? null
    : {
        type: rule.type,
        category: rule.category,
        amount: rule.amount * dates.length,
      };
}

export function monthChange(before: PlanRule | null, after: PlanRule | null, month: string, today: string): PlanChange {
  const from = before !== null && month === today.slice(0, 7) ? today : undefined;
  return {
    removed: before === null ? null : contribution(before, month, from),
    added: after === null ? null : contribution(after, month, from),
  };
}

export function isNeutral({ removed, added }: PlanChange): boolean {
  if (removed === null || added === null) return removed === added;
  return removed.type === added.type && removed.category === added.category && removed.amount === added.amount;
}

export function planOf(budget: Budget): BudgetInput {
  return {
    expectedIncome: budget.income.expected,
    plannedSaving: budget.saving.planned,
    lines: budget.lines.map((line) => ({
      category: line.category,
      planned: line.planned,
    })),
  };
}

export function applyChange(plan: BudgetInput, { removed, added }: PlanChange): BudgetInput {
  const lines: { category: string; planned: number }[] = plan.lines.map((line) => ({ ...line }));
  const emptied = new Set<BudgetLineInput>();
  let { expectedIncome, plannedSaving } = plan;
  const subtract = (value: number | null, amount: number): number | null => (value === null ? null : Math.max(value - amount, 0) || null);

  if (removed?.type === 'expense') {
    const line = lines.find((candidate) => covers(candidate.category, removed.category));
    if (line !== undefined) {
      line.planned = Math.max(line.planned - removed.amount, 0);
      emptied.add(line);
    }
  } else if (removed?.type === 'income') {
    expectedIncome = subtract(expectedIncome, removed.amount);
  } else if (removed?.type === 'saving') {
    plannedSaving = subtract(plannedSaving, removed.amount);
  }

  if (added?.type === 'expense') {
    let line = lines.find((candidate) => covers(candidate.category, added.category));
    if (line === undefined) {
      line = { category: groupOf(added.category), planned: 0 };
      lines.push(line);
    }
    line.planned += added.amount;
  } else if (added?.type === 'income') {
    expectedIncome = (expectedIncome ?? 0) + added.amount;
  } else if (added?.type === 'saving') {
    plannedSaving = (plannedSaving ?? 0) + added.amount;
  }

  return {
    expectedIncome,
    plannedSaving,
    lines: lines.filter((line) => !(emptied.has(line) && line.planned === 0)),
  };
}

export function planFromRules(rules: readonly PlanRule[], month: string): BudgetInput | null {
  const due = rules.map((rule) => contribution(rule, month)).filter((item) => item !== null);
  if (due.length === 0) return null;
  return due.reduce((plan, added) => applyChange(plan, { removed: null, added }), EMPTY_PLAN);
}

export function mergePlans(current: Budget, previous: Budget): BudgetInput {
  const kept = planOf(current);
  const added = previous.lines
    .filter((line) => !line.retired && !current.lines.some((existing) => overlaps(existing.category, line.category)))
    .map((line) => ({ category: line.category, planned: line.planned }));
  return {
    expectedIncome: kept.expectedIncome ?? previous.income.expected,
    plannedSaving: kept.plannedSaving ?? previous.saving.planned,
    lines: [...kept.lines, ...added],
  };
}
