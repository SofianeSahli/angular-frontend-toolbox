import { ChangeDetectionStrategy, Component, effect, inject, linkedSignal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { UiSegmentedControl, UiSegmentedOption } from '@shared/ui-molecules';
import { AppLanguage, LanguageService } from '../../i18n/language.service';

const LANGUAGE_OPTIONS: readonly UiSegmentedOption<AppLanguage>[] = [
  { value: 'fr', label: 'FR' },
  { value: 'en', label: 'EN' },
  { value: 'ar', label: 'ع' },
];

@Component({
  selector: 'app-language-switch',
  imports: [FormField, ReactiveFormsModule, TranslatePipe, UiSegmentedControl],
  templateUrl: './language-switch.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageSwitch {
  private readonly languages = inject(LanguageService);
  protected readonly options = LANGUAGE_OPTIONS;
  private readonly model = linkedSignal(
    () => ({ choice: this.languages.language() }),
    { set: (value) => this.languages.use(value.choice) },
  );
  protected readonly form = form(this.model);

  constructor() {
    effect(() => {
      const language = this.languages.language();
      this.model.set({ choice: language });
    });
  }
}
