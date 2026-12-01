import { Entry } from '../../operations/data/models';

export function toConfirm(entries: readonly Entry[], today: string, confirmed: ReadonlySet<string>): Entry[] {
  const first = `${today.slice(0, 7)}-01`;
  return entries.filter((entry) => entry.recurringRuleId !== null && entry.date >= first && entry.date <= today && !confirmed.has(entry.id));
}
