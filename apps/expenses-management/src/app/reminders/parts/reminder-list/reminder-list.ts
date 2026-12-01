import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { UiButton, UiIcon, UiSkeleton } from '@shared/ui-atoms';
import { UiAlert } from '@shared/ui-molecules';
import { formatMinor } from '@shared/util-format';
import { CategoriesStore } from '../../../categories/data/categories.store';
import { CategoryLabels } from '../../../categories/data/category-labels';
import { BooksStore } from '../../../households/data/books.store';
import { injectTranslationRevision } from '../../../i18n/translation-revision';
import { uiLocale } from '../../../operations/support/day-groups';
import { frequencyText } from '../../../recurring/support/frequency-text';
import { RemindersStore } from '../../data/reminders.store';

export type ReminderContext = 'sheet' | 'page';

const DEFAULT_EXPONENT = 3;

interface ReminderCard {
  readonly id: string;
  readonly income: boolean;
  readonly name: string;
  readonly meta: string;
  readonly amount: string;
  readonly question: string;
  readonly yes: string;
}

@Component({
  selector: 'app-reminder-list',
  imports: [RouterLink, TranslatePipe, UiAlert, UiButton, UiIcon, UiSkeleton],
  templateUrl: './reminder-list.html',
  styleUrl: './reminder-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReminderList implements OnInit {
  readonly context = input<ReminderContext>('page');
  readonly titleId = input('reminders-title');
  readonly closed = output<void>();

  protected readonly store = inject(RemindersStore);
  private readonly categories = inject(CategoriesStore);
  private readonly labels = inject(CategoryLabels);
  private readonly translate = inject(TranslateService);
  private readonly books = inject(BooksStore);
  private readonly revision = injectTranslationRevision();
  private readonly exponent = computed(() => this.books.selectedBook()?.currency.exponent ?? DEFAULT_EXPONENT);

  protected readonly header = computed(() => {
    this.revision();
    const today = this.store.today();
    if (today === '') return null;
    const day = Number(today.slice(8, 10));
    const dayText = day === 1 ? this.translate.instant('reminders.firstDay') : String(day);
    const format = new Intl.DateTimeFormat(uiLocale(this.translate.getCurrentLang()), { day: 'numeric', month: 'long', timeZone: 'UTC' });
    const date = format
      .formatToParts(new Date(`${today}T00:00:00Z`))
      .map((part) => (day === 1 && part.type === 'day' ? dayText : part.value))
      .join('');
    return { date, day: dayText };
  });

  protected readonly cards = computed<readonly ReminderCard[]>(() => {
    this.revision();
    const rules = new Map(this.store.rules().map((rule) => [rule.id, rule]));
    return this.store.visible().map((entry) => {
      const income = entry.type === 'income';
      const currency = { code: entry.currency, exponent: this.exponent() };
      const rule = rules.get(entry.recurringRuleId ?? '');
      const category = this.labels.name(entry.category);
      const amount = formatMinor(entry.amount, currency);
      return {
        id: entry.id,
        income,
        name: entry.otherName || category,
        meta: rule === undefined ? category : `${category} · ${frequencyText(this.translate, rule.frequency, rule.interval)}`,
        amount: formatMinor(income ? entry.amount : -entry.amount, currency, {
          signed: true,
        }),
        question: this.translate.instant(income ? 'reminders.questionIncome' : 'reminders.questionExpense', { amount }),
        yes: this.translate.instant(income ? 'reminders.yesIncome' : 'reminders.yesExpense'),
      };
    });
  });

  protected readonly postponedCount = computed(() => this.store.pending().length - this.store.visible().length);

  ngOnInit(): void {
    void this.categories.load();
    void this.store.openList();
  }
}
