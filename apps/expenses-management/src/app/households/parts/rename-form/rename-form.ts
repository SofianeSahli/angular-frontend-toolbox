import { ChangeDetectionStrategy, Component, OnInit, effect, input, linkedSignal, output, signal, untracked } from '@angular/core';
import { FormField, FormRoot, form, maxLength, required, requiredError, validate } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { UiButton, UiInput } from '@shared/ui-atoms';
import { UiFormField } from '@shared/ui-molecules';
import { SERVER_ERROR_TEMPLATE } from '../../support/server-errors';

const NAME_MAX_LENGTH = 60;

@Component({
  selector: 'app-rename-form',
  imports: [FormField, FormRoot, TranslatePipe, UiButton, UiFormField, UiInput],
  templateUrl: './rename-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RenameForm implements OnInit {
  readonly name = input.required<string>();
  readonly busy = input(false);
  readonly serverError = input<string | null>(null);
  readonly rename = output<string>();
  readonly cancelled = output<void>();

  protected readonly maxLength = NAME_MAX_LENGTH;
  protected readonly serverErrors = SERVER_ERROR_TEMPLATE;
  private readonly model = signal({ name: '' });
  private readonly rejected = linkedSignal({
    source: this.serverError,
    computation: (message) => (message === null ? null : { message, value: untracked(this.model).name }),
  });
  // A server refusal must not block a retry, so the action filters the other errors itself.
  protected readonly form = form(
    this.model,
    (path) => {
      validate(path.name, ({ value }) => {
        const rejected = this.rejected();
        return rejected && value() === rejected.value ? { kind: 'server', message: rejected.message } : undefined;
      });
      required(path.name);
      validate(path.name, ({ value }) => (value() !== '' && value().trim() === '' ? requiredError() : undefined));
      maxLength(path.name, NAME_MAX_LENGTH);
    },
    { submission: { action: async () => this.send(), ignoreValidators: 'all' } },
  );

  constructor() {
    effect(() => {
      if (this.serverError() !== null) untracked(() => this.form.name().markAsTouched());
    });
  }

  ngOnInit(): void {
    this.model.set({ name: this.name() });
  }

  private send(): undefined {
    const field = this.form.name();
    if (this.busy() || field.errors().some((error) => error.kind !== 'server')) return;
    this.rename.emit(field.value().trim());
  }
}
