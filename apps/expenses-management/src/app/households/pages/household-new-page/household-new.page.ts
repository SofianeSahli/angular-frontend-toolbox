import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, FormRoot, TreeValidationResult, form, maxLength, required, requiredError, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { UiButton, UiInput } from '@shared/ui-atoms';
import { UiAlert, UiFormField } from '@shared/ui-molecules';
import { UiToast } from '@shared/ui-organisms';
import { UiFlowLayout } from '@shared/ui-templates';
import { BooksStore } from '../../data/books.store';
import { HouseholdStore } from '../../data/household.store';
import { SERVER_ERROR_TEMPLATE, householdsMessage, serverFieldErrors } from '../../support/server-errors';

const NAME_MAX_LENGTH = 60;

@Component({
  selector: 'app-household-new-page',
  imports: [FormField, FormRoot, TranslatePipe, UiAlert, UiButton, UiFormField, UiFlowLayout, UiInput],
  templateUrl: './household-new.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HouseholdNewPage {
  private readonly household = inject(HouseholdStore);
  private readonly books = inject(BooksStore);
  private readonly router = inject(Router);
  private readonly toast = inject(UiToast);
  private readonly translate = inject(TranslateService);

  protected readonly maxLength = NAME_MAX_LENGTH;
  protected readonly serverErrors = SERVER_ERROR_TEMPLATE;
  private readonly model = signal({ name: '' });
  protected readonly form = form(
    this.model,
    (path) => {
      required(path.name);
      validate(path.name, ({ value }) => (value() !== '' && value().trim() === '' ? requiredError() : undefined));
      maxLength(path.name, NAME_MAX_LENGTH);
    },
    { submission: { action: () => this.create() } },
  );
  protected readonly message = signal<string | null>(null);

  protected leave(url: string): void {
    void this.router.navigateByUrl(url);
  }

  private async create(): Promise<TreeValidationResult> {
    this.message.set(null);
    const result = await this.household.create(this.model().name.trim());
    if (result.outcome === 'done') {
      await this.router.navigateByUrl('/carnets/nouveau?foyer=1');
    } else if (result.error.code === 'household.limit_reached') {
      await this.books.load({ force: true });
      this.toast.show({ message: this.translate.instant('households.newHousehold.alreadyJoined') });
      await this.router.navigateByUrl('/foyer');
    } else if (result.error.code === 'request.throttled') {
      this.message.set(householdsMessage(this.translate, result.error));
    } else if (result.error.kind === 'validation') {
      const errors = serverFieldErrors({ name: this.form.name }, result.error, this.translate);
      if (errors.length > 0) return errors;
      this.message.set(householdsMessage(this.translate, result.error));
    }
    return undefined;
  }
}
