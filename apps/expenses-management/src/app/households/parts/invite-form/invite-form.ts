import { ChangeDetectionStrategy, Component, effect, input, linkedSignal, output, signal, untracked } from '@angular/core';
import { FormField, FormRoot, email, form, maxLength, required, validate } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { UiButton, UiInput } from '@shared/ui-atoms';
import { UiFormField } from '@shared/ui-molecules';
import { SERVER_ERROR_TEMPLATE } from '../../support/server-errors';

const EMAIL_MAX_LENGTH = 255;

@Component({
  selector: 'app-invite-form',
  imports: [FormField, FormRoot, TranslatePipe, UiButton, UiFormField, UiInput],
  templateUrl: './invite-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InviteForm {
  readonly busy = input(false);
  readonly serverError = input<string | null>(null);
  readonly invite = output<string>();

  protected readonly serverErrors = SERVER_ERROR_TEMPLATE;
  private readonly model = signal({ email: '' });
  private readonly rejected = linkedSignal({
    source: this.serverError,
    computation: (message) => (message === null ? null : { message, value: untracked(this.model).email }),
  });
  // A server refusal must not block a retry, so the action filters the other errors itself.
  protected readonly form = form(
    this.model,
    (path) => {
      validate(path.email, ({ value }) => {
        const rejected = this.rejected();
        return rejected && value() === rejected.value ? { kind: 'server', message: rejected.message } : undefined;
      });
      required(path.email);
      email(path.email);
      maxLength(path.email, EMAIL_MAX_LENGTH);
    },
    { submission: { action: async () => this.send(), ignoreValidators: 'all' } },
  );

  constructor() {
    effect(() => {
      if (this.serverError() !== null) untracked(() => this.form.email().markAsTouched());
    });
  }

  clear(): void {
    this.form().reset({ email: '' });
  }

  private send(): undefined {
    const field = this.form.email();
    if (this.busy() || field.errors().some((error) => error.kind !== 'server')) return;
    this.invite.emit(field.value().trim());
  }
}
