import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormField, FormRoot, TreeValidationResult, email, form, required } from '@angular/forms/signals';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiError } from '@shared/http-data-access';
import { SessionStore } from '@shared/identity-data-access';
import { UiButton, UiIcon, UiInput } from '@shared/ui-atoms';
import { UiAlert, UiFieldAction, UiFormField } from '@shared/ui-molecules';
import { AuthNavigation } from '../../shared/auth-navigation';
import { countdown } from '../../shared/countdown';
import { GoogleButton } from '../../shared/google-button/google-button';
import { SERVER_ERROR_TEMPLATE, serverFieldErrors } from '../../shared/server-errors';

const HANDLED_CODES = ['auth.invalid_credentials', 'auth.email_unconfirmed', 'auth.password_locked', 'request.throttled'];

@Component({
  selector: 'identity-sign-in-page',
  imports: [FormField, FormRoot, GoogleButton, RouterLink, TranslatePipe, UiAlert, UiButton, UiFieldAction, UiFormField, UiIcon, UiInput],
  templateUrl: './sign-in.page.html',
  styleUrl: '../../shared/identity-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {
  private readonly store = inject(SessionStore);
  private readonly translate = inject(TranslateService);
  protected readonly navigation = inject(AuthNavigation);
  protected readonly paths = this.navigation.config.paths;
  protected readonly serverErrors = SERVER_ERROR_TEMPLATE;

  private readonly model = signal({ email: '', password: '' });
  protected readonly form = form(
    this.model,
    (path) => {
      required(path.email);
      email(path.email);
      required(path.password);
    },
    { submission: { action: () => this.signIn() } },
  );

  protected readonly showPassword = signal(false);
  protected readonly invalidCredentials = signal(false);
  protected readonly googleProblem = signal<string | null>(null);
  private readonly lock = countdown();
  protected readonly lockedSeconds = this.lock.remaining;
  protected readonly locked = computed(() => this.lockedSeconds() > 0);

  constructor() {
    this.navigation.rememberReturnUrl(inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl'));
  }

  private async signIn(): Promise<TreeValidationResult> {
    if (this.locked()) return undefined;
    this.invalidCredentials.set(false);
    const { email, password } = this.model();
    const result = await this.store.signIn(email, password, HANDLED_CODES);
    if (result.outcome === 'error') return this.handleError(result.error, email);
    await this.navigation.afterSignInStep(result);
    return undefined;
  }

  private async handleError(error: ApiError, address: string): Promise<TreeValidationResult> {
    if (error.code === 'auth.invalid_credentials') {
      this.invalidCredentials.set(true);
      this.form.password().reset('');
    } else if (error.code === 'auth.email_unconfirmed') {
      await this.store.resendCode(address, ['request.throttled']);
      await this.navigation.go(this.paths.emailCode);
    } else if (error.kind === 'throttled') {
      this.lock.start(error.retryAfterSeconds ?? 0);
    } else if (error.kind === 'validation') {
      return serverFieldErrors({ email: this.form.email, password: this.form.password }, error, this.translate);
    }
    return undefined;
  }
}
