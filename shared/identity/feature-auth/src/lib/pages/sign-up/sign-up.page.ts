import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  FormField,
  FormRoot,
  TreeValidationResult,
  email,
  form,
  maxLength,
  minLength,
  pattern,
  required,
  requiredError,
  validate,
} from '@angular/forms/signals';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiError } from '@shared/http-data-access';
import { RegisterRequest, SessionStore } from '@shared/identity-data-access';
import { UiButton, UiCheckRow, UiCheckbox, UiFieldMessage, UiIcon, UiInput } from '@shared/ui-atoms';
import { UiAlert, UiFieldAction, UiFieldAffix, UiFormField } from '@shared/ui-molecules';
import { accountLocaleOf } from '../../shared/account-locale';
import { AuthNavigation } from '../../shared/auth-navigation';
import { GoogleButton } from '../../shared/google-button/google-button';
import { SERVER_ERROR_TEMPLATE, fieldError, serverFieldErrors, serverMessage } from '../../shared/server-errors';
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
    FormRoot,
    GoogleButton,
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
  protected readonly form = form(
    this.model,
    (path) => {
      required(path.name);
      validate(path.name, ({ value }) => (value() !== '' && value().trim() === '' ? requiredError() : undefined));
      maxLength(path.name, NAME_MAX_LENGTH);
      required(path.email);
      email(path.email);
      required(path.password);
      minLength(path.password, PASSWORD_MIN_LENGTH);
      pattern(path.phone, PHONE_DIGITS);
      required(path.terms);
    },
    { submission: { action: () => this.register() } },
  );

  protected readonly showPassword = signal(false);
  protected readonly emailTaken = signal(false);
  protected readonly googleProblem = signal<string | null>(null);

  constructor() {
    this.navigation.rememberReturnUrl(inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl'));
  }

  protected termsInvalid(): boolean {
    const terms = this.form.terms();
    return terms.touched() && terms.invalid();
  }

  private async register(): Promise<TreeValidationResult> {
    this.emailTaken.set(false);
    const values = this.model();
    const result = await this.store.register(this.registerRequest(values), HANDLED_CODES);
    if (result.outcome === 'error') return this.handleError(result.error);
    this.draft.values.set({ name: values.name, email: values.email, phone: values.phone, terms: values.terms });
    await this.navigation.go(this.paths.emailCode);
    return undefined;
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

  private handleError(error: ApiError): TreeValidationResult {
    if (error.code === 'email.taken') {
      this.emailTaken.set(true);
      return fieldError(this.form.email, serverMessage(this.translate, error.code));
    }
    if (error.kind !== 'validation') return undefined;
    const { name, email, password, phone } = this.form;
    return serverFieldErrors({ name, email, password, phone }, error, this.translate);
  }
}
