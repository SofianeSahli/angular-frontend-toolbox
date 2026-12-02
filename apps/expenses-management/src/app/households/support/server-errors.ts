import { FieldTree, ValidationError } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { ApiError } from '@shared/http-data-access';
import { retryText } from './retry-text';

export const SERVER_ERROR_TEMPLATE: Readonly<Record<string, string>> = { server: '{{message}}' };

export function householdsMessage(translate: TranslateService, error: ApiError): string {
  const key = `households.errors.${error.code}`;
  const params = { retry: retryText(translate, error.retryAfterSeconds) };
  return translate.instant(translate.instant(key) === key ? 'households.errors.generic' : key, params);
}

export function fieldMessage(translate: TranslateService, error: ApiError, field: string): string | null {
  const code = error.fields[field]?.[0];
  if (code === undefined) return null;
  const key = `households.fields.${code}`;
  return translate.instant(translate.instant(key) === key ? 'households.fields.generic' : key);
}

export function serverFieldErrors(
  fields: Readonly<Record<string, FieldTree<unknown>>>,
  error: ApiError,
  translate: TranslateService,
): ValidationError.WithFieldTree[] {
  return Object.entries(fields).flatMap(([name, fieldTree]) => {
    const message = fieldMessage(translate, error, name);
    return message === null ? [] : [{ kind: 'server', message, fieldTree }];
  });
}
