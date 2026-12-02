# 012 — Signal Forms submission: Design

> Status: Approved (2026-12-02, delegated)
> Requirements: [requirements.md](./requirements.md)

## Overview
Each form is `form(model, schema, { submission })` bound with `<form [formRoot]="form">`. `FormRoot` prevents the native submit and calls `submit()`, which marks fields touched, skips the action while invalid and routes returned errors to fields. `submitting` comes from the field tree.

## Schemas and actions
| Form | Schema | Server errors |
|---|---|---|
| Sign-in | email: required, email; password: required | returned by the action |
| Sign-up | name: required, not blank, max 120; email: required, email; password: required, min 8; phone: pattern; terms: required | returned by the action, `email.taken` on email |
| Email code | code: required, 6 digits; `onInvalid` shows "incomplete" | message under the code, code cleared |
| Invite | email: required, email, max 255; server rejection | `serverError` input |
| Rename | name: required, not blank, max 60; server rejection | `serverError` input |
| New household | name: required, not blank, max 60 | returned by the action |
| New book | name as above; other currency: required, 3 letters, only when "other" | returned by the action |

Invite and rename emit to a parent that owns the request, so the rejection is a validator on the input, held while the value is unchanged. They use `ignoreValidators: 'all'` and the action refuses only non-server errors, so a throttled or failed request can be retried without editing (as before the migration).

## Shared changes
- `ui-form-field`, `ui-code-input`: subscribe to `control.events` when present; otherwise read the control inside the effect, which tracks its signals. Signal Forms' `NgControl` has no `events`.
- `ui-form-field`: map `minLength`/`maxLength` error kinds to the `minlength`/`maxlength` texts with `requiredLength`.
- Server-error helpers return `{ kind: 'server', message, fieldTree }`: `serverFieldErrors` in identity `shared/server-errors.ts` and households `support/server-errors.ts`. The reactive helpers stay where reactive forms still use them.

## Requirement coverage
| REQ | Covered by |
|---|---|
| 1.1, 1.2 | `[formRoot]`; per-form button and Enter tests |
| 1.3, 1.7 | schemas |
| 1.4, 1.6 | submission actions |
| 1.5 | server-error helpers |
| 1.8 | `ui-form-field`, `ui-code-input` |
| 1.9 | new book dirty check |

## Risks / alternatives considered
- Reverting PR #17: rejected by the owner.
