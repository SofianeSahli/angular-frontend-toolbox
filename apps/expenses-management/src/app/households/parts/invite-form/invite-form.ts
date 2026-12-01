import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { UiButton, UiInput } from '@shared/ui-atoms';
import { UiFormField } from '@shared/ui-molecules';
import { SERVER_ERROR_TEMPLATE, showOnField } from '../../support/server-errors';

const EMAIL_MAX_LENGTH = 255;

@Component({
  selector: 'app-invite-form',
  imports: [FormField, ReactiveFormsModule, TranslatePipe, UiButton, UiFormField, UiInput],
  templateUrl: './invite-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InviteForm {
  readonly busy = input(false);
  readonly serverError = input<string | null>(null);
  readonly invite = output<string>();

  protected readonly maxLength = EMAIL_MAX_LENGTH;
  protected readonly serverErrors = SERVER_ERROR_TEMPLATE;
  private readonly model = signal({ email: '' });
  protected readonly form = form(this.model);

  constructor() {
    effect(() => {
      const message = this.serverError();
      if (message !== null) showOnField(this.form as any, 'email', message);
    });
  }

  clear(): void {
    this.model.set({ email: '' });
  }

  protected submit(): void {
    if (this.busy()) return;
    const email = this.model().email.trim();
    this.model.set({ email });
    if ((this.form.email as any)?.invalid || email === '') {
      (this.form as any).markAllAsTouched?.();
      return;
    }
    this.invite.emit(email);
  }
}
