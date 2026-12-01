import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { UiButton, UiInput } from '@shared/ui-atoms';
import { UiFormField } from '@shared/ui-molecules';
import { SERVER_ERROR_TEMPLATE } from '../../support/server-errors';

const NAME_MAX_LENGTH = 60;

@Component({
  selector: 'app-rename-form',
  imports: [FormField, ReactiveFormsModule, TranslatePipe, UiButton, UiFormField, UiInput],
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
  protected readonly form = form(this.model);

  ngOnInit(): void {
    this.model.set({ name: this.name() });
  }

  protected submit(): void {
    if (this.busy()) return;
    const name = this.model().name.trim();
    if (name.length > NAME_MAX_LENGTH || name === '') {
      return;
    }
    this.rename.emit(name);
  }
}
