import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { UiToast } from '@shared/ui-organisms';
import { todayIn } from '@shared/util-format';
import { firstValueFrom } from 'rxjs';
import { BooksStore } from '../../households/data/books.store';
import { LedgerChanges } from '../../ledger/ledger-changes';
import { MONTHS_AHEAD, addMonths } from '../../ledger/month-context';
import { quietReads } from '../../ledger/quiet-reads';
import { uiLocale } from '../../operations/support/day-groups';
import { RecurringRule } from '../../recurring/data/models';
import { applyChange, isNeutral, monthChange, planOf } from '../support/recurring-plan';
import { BudgetApi } from './budget-api';
import { BudgetPlans } from './budget-plans';

const DEFAULT_TIMEZONE = 'Africa/Tunis';

@Injectable({ providedIn: 'root' })
export class PlanSync {
  private readonly budgets = inject(BudgetApi);
  private readonly plans = inject(BudgetPlans);
  private readonly books = inject(BooksStore);
  private readonly ledger = inject(LedgerChanges);
  private readonly toast = inject(UiToast);
  private readonly translate = inject(TranslateService);
  private queue: Promise<void> = Promise.resolve();

  ruleChanged(bookId: string, before: RecurringRule, after: RecurringRule | null): Promise<void> {
    this.queue = this.queue.then(() => this.apply(bookId, before, after)).catch(() => undefined);
    return this.queue;
  }

  private async apply(bookId: string, before: RecurringRule, after: RecurringRule | null): Promise<void> {
    const today = todayIn(this.books.books().find((book) => book.id === bookId)?.timezone ?? DEFAULT_TIMEZONE);
    const current = today.slice(0, 7);
    const written: string[] = [];
    const failed: string[] = [];

    for (let ahead = 0; ahead <= MONTHS_AHEAD; ahead++) {
      const month = addMonths(current, ahead);
      const change = monthChange(before, after, month, today);
      if (isNeutral(change)) continue;
      try {
        const budget = await firstValueFrom(this.budgets.get(bookId, month, quietReads()));
        if (!budget.hasPlan) continue;
        const saved = await firstValueFrom(this.budgets.save(bookId, month, applyChange(planOf(budget), change)));
        this.plans.set(bookId, month, saved.hasPlan);
        written.push(month);
      } catch {
        failed.push(month);
      }
    }

    if (written.length > 0) this.ledger.changed(bookId, written);
    if (failed.length > 0) this.report(failed);
  }

  private report(months: readonly string[]): void {
    const format = new Intl.DateTimeFormat(uiLocale(this.translate.getCurrentLang()), { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const names = months.map((month) => format.format(new Date(`${month}-01T00:00:00Z`))).join(', ');
    this.toast.show({
      message: this.translate.instant('budget.recurring.syncFailed', {
        months: names,
      }),
      tone: 'danger',
    });
  }
}
