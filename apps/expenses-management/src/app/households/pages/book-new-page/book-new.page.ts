import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  FormField,
  FormRoot,
  TreeValidationResult,
  form,
  maxLength,
  pattern,
  required,
  requiredError,
  validate,
} from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiError } from '@shared/http-data-access';
import { UiButton, UiInput, UiSelect } from '@shared/ui-atoms';
import { UiAlert, UiFormField } from '@shared/ui-molecules';
import { UiToast } from '@shared/ui-organisms';
import { UiFlowLayout } from '@shared/ui-templates';
import { EntrySheetService } from '../../../operations/entry-sheet.service';
import { BooksStore } from '../../data/books.store';
import { HouseholdStore } from '../../data/household.store';
import { NewBook } from '../../data/models';
import { CURRENCY_CHOICES, CURRENCY_CODE_PATTERN, DEFAULT_CURRENCY, OTHER_CURRENCY } from '../../support/currencies';
import { SERVER_ERROR_TEMPLATE, householdsMessage, serverFieldErrors } from '../../support/server-errors';
import { DEFAULT_TIMEZONE, timezoneList } from '../../support/timezones';

const NAME_MAX_LENGTH = 60;
const STALE_CODES = new Set(['household.forbidden', 'book.household_has_book', 'household_id.not_found']);

@Component({
  selector: 'app-book-new-page',
  imports: [FormField, FormRoot, TranslatePipe, UiAlert, UiButton, UiFormField, UiFlowLayout, UiInput, UiSelect],
  templateUrl: './book-new.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookNewPage {
  private readonly books = inject(BooksStore);
  private readonly household = inject(HouseholdStore);
  private readonly router = inject(Router);
  private readonly toast = inject(UiToast);
  private readonly translate = inject(TranslateService);
  private readonly sheets = inject(EntrySheetService);

  protected readonly forHousehold = inject(ActivatedRoute).snapshot.queryParamMap.get('foyer') === '1';
  protected readonly firstRun = this.books.books().length === 0;
  protected readonly maxLength = NAME_MAX_LENGTH;
  protected readonly currencies = CURRENCY_CHOICES;
  protected readonly otherCurrency = OTHER_CURRENCY;
  protected readonly timezones = timezoneList();
  protected readonly serverErrors = SERVER_ERROR_TEMPLATE;

  private readonly model = signal({
    name: '',
    currency: DEFAULT_CURRENCY,
    otherCurrency: '',
    timezone: DEFAULT_TIMEZONE,
  });
  protected readonly form = form(
    this.model,
    (path) => {
      required(path.name);
      validate(path.name, ({ value }) => (value() !== '' && value().trim() === '' ? requiredError() : undefined));
      maxLength(path.name, NAME_MAX_LENGTH);
      required(path.otherCurrency, { when: ({ valueOf }) => valueOf(path.currency) === OTHER_CURRENCY });
      pattern(path.otherCurrency, CURRENCY_CODE_PATTERN, { when: ({ valueOf }) => valueOf(path.currency) === OTHER_CURRENCY });
    },
    { submission: { action: () => this.create() } },
  );
  protected readonly isOther = computed(() => this.model().currency === OTHER_CURRENCY);
  protected readonly message = signal<string | null>(null);

  protected upperCase(): void {
    this.form.otherCurrency().value.update((code) => code.toUpperCase());
  }

  protected clearOtherCurrency(): void {
    this.form.otherCurrency().reset('');
  }

  protected back(): void {
    void this.router.navigateByUrl(this.forHousehold ? '/bienvenue' : this.home());
  }

  protected exit(): void {
    void this.router.navigateByUrl(this.home());
  }

  private home(): string {
    return this.books.books().length > 0 ? '/' : '/bienvenue';
  }

  private buildRequest(): NewBook | null {
    const value = this.model();
    const input: { -readonly [K in keyof NewBook]: NewBook[K] } = { name: value.name.trim() };
    if (this.form.currency().dirty()) {
      input.currency = value.currency === OTHER_CURRENCY ? value.otherCurrency.toUpperCase() : value.currency;
    }
    if (this.form.timezone().dirty()) input.timezone = value.timezone;
    if (this.forHousehold) {
      const id = this.household.household()?.id;
      if (id === undefined) return null;
      input.householdId = id;
    }
    return input;
  }

  private async create(): Promise<TreeValidationResult> {
    const request = this.buildRequest();
    if (request === null) {
      await this.router.navigateByUrl('/bienvenue');
      return undefined;
    }
    this.message.set(null);
    const result = await this.books.create(request);
    if (result.outcome !== 'done') return this.fail(result.error);
    const arrived = await this.router.navigateByUrl('/');
    if (arrived && this.firstRun) this.sheets.openNew();
    return undefined;
  }

  private async fail(error: ApiError): Promise<TreeValidationResult> {
    if (error.code === 'book.limit_reached') {
      this.toast.show({ message: this.translate.instant('households.newBook.limitReached'), tone: 'danger' });
      await this.books.load({ force: true });
      await this.router.navigateByUrl('/');
    } else if (STALE_CODES.has(error.code)) {
      await this.books.load({ force: true });
      await this.router.navigateByUrl(this.home());
    } else if (error.code === 'request.throttled') {
      this.message.set(householdsMessage(this.translate, error));
    } else if (error.kind === 'validation') {
      const errors = this.fieldErrors(error);
      if (errors.length > 0) return errors;
      this.message.set(householdsMessage(this.translate, error));
    }
    return undefined;
  }

  private fieldErrors(error: ApiError) {
    const { name, currency, otherCurrency, timezone } = this.form;
    const errors = serverFieldErrors({ name, currency, timezone }, error, this.translate);
    if (this.model().currency !== OTHER_CURRENCY) return errors;
    return [...errors, ...errors.filter((item) => item.fieldTree === currency).map((item) => ({ ...item, fieldTree: otherCurrency }))];
  }
}
