import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiError } from '@shared/http-data-access';
import { RegisterRequest, SessionStore } from '@shared/identity-data-access';
import { UiButton, UiCheckRow, UiCheckbox, UiFieldMessage, UiIcon, UiInput } from '@shared/ui-atoms';
import { UiAlert, UiFieldAction, UiFieldAffix, UiFormField } from '@shared/ui-molecules';
import { accountLocaleOf } from '../../shared/account-locale';
import { AuthNavigation } from '../../shared/auth-navigation';
import { GoogleButton } from '../../shared/google-button/google-button';
import { SERVER_ERROR_TEMPLATE, applyServerErrors, serverMessage, showOnField } from '../../shared/server-errors';
import { SignUpDraft, SignUpDraftValues } from '../../shared/sign-up-draft';

const HANDLED_CODES = ['email.taken', 'request.throttled'];
const NAME_MAX_LENGTH = 120;
const PASSWORD_MIN_LENGTH = 8;
const PHONE_PREFIX = '+216';
const PHONE_DIGITS = /^[0-9 ]{8,11}$/;
const SPACES = /\s+/g;

interface SignUpValues extends SignUpDraftValues {
  readonly password: string;
}

@Component({
  selector: 'identity-sign-up-page',
  imports: [
    FormField,
    GoogleButton,
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    UiAlert,
    UiButton,
    UiCheckRow,
    UiCheckbox,
    UiFieldAction,
    UiFieldAffix,
    UiFieldMessage,
    UiFormField,
    UiIcon,
    UiInput,
  ],
  templateUrl: './sign-up.page.html',
  styleUrl: '../../shared/identity-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpPage {
  private readonly store = inject(SessionStore);
  private readonly translate = inject(TranslateService);
  private readonly draft = inject(SignUpDraft);
  protected readonly navigation = inject(AuthNavigation);
  protected readonly paths = this.navigation.config.paths;
  protected readonly serverErrors = SERVER_ERROR_TEMPLATE;
  protected readonly nameMaxLength = NAME_MAX_LENGTH;
  protected readonly phonePrefix = PHONE_PREFIX;

  private readonly model = signal({
    name: this.draft.values()?.name ?? '',
    email: this.draft.values()?.email ?? '',
    password: '',
    phone: this.draft.values()?.phone ?? '',
    terms: this.draft.values()?.terms ?? false,
  });
  protected readonly form = form(this.model);

  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly emailTaken = signal(false);
  protected readonly googleProblem = signal<string | null>(null);

  constructor() {
    this.navigation.rememberReturnUrl(inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl'));
  }

  protected termsInvalid(): boolean {
    return (this.form.terms as any)?.touched && (this.form.terms as any)?.invalid;
  }

  protected async submit(): Promise<void> {
    if (this.submitting()) return;
    if ((this.form as any).invalid) {
      (this.form as any).markAllAsTouched?.();
      return;
    }
    this.submitting.set(true);
    this.emailTaken.set(false);
    const values = this.model();
    const result = await this.store.register(this.registerRequest(values as SignUpValues), HANDLED_CODES);
    if (result.outcome === 'error') this.handleError(result.error);
    else {
      this.draft.values.set({ name: values.name, email: values.email, phone: values.phone, terms: values.terms });
      await this.navigation.go(this.paths.emailCode);
    }
    this.submitting.set(false);
  }

  private registerRequest(values: SignUpValues): RegisterRequest {
    const phoneDigits = values.phone.replace(SPACES, '');
    return {
      name: values.name.trim(),
      email: values.email.trim(),
      password: values.password,
      locale: accountLocaleOf(this.translate),
      ...(phoneDigits ? { phone: `${PHONE_PREFIX}${phoneDigits}` } : {}),
    };
  }

  private handleError(error: ApiError): void {
    if (error.code === 'email.taken') {
      this.emailTaken.set(true);
      showOnField(this.form as any, 'email', serverMessage(this.translate, error.code));
    } else if (error.kind === 'validation') {
      applyServerErrors(this.form as any, error, this.translate);
    }
  }
}
