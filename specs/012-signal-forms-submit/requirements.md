# 012 — Signal Forms submission: Requirements

> Status: Approved (2026-12-02, delegated by the owner: written and approved without a review gate; for later review)
> Scope: `shared/identity/feature-auth`, `shared/ui/molecules`, `apps/expenses-management` (households)

## Context
The Signal Forms migration (PR #17) left seven forms as `<form (ngSubmit)>` with no directive behind it. Their handlers never ran and the browser submitted natively, putting typed values, passwords included, in the URL. Client validation, server field errors and touched-state display were lost with it. The migration is kept and fixed forward. No earlier spec covers it.

Forms: sign-in, sign-up, email code, invite, rename household, new household, new book.

## User stories
- **US-1** — As a user, I want my forms to submit safely and tell me what is wrong, so that nothing I type leaks and I can correct it.

## Acceptance criteria (EARS)
- **REQ-1.1** WHEN a form is submitted (button or Enter) THE SYSTEM SHALL prevent the native submit and run its handler.
- **REQ-1.2** THE SYSTEM SHALL NOT put an email, password or other typed value in the URL, history or a query string.
- **REQ-1.3** IF input is empty, blank or invalid WHEN a form is submitted THEN THE SYSTEM SHALL mark the fields touched, show each message and send nothing.
- **REQ-1.4** WHEN a form is valid THE SYSTEM SHALL send the values (auth forms after the CSRF cookie request, done by `AuthApi`).
- **REQ-1.5** IF the server answers `422 validation.failed` THEN THE SYSTEM SHALL show each code on its field.
- **REQ-1.6** WHILE a request runs or the form is locked THE SYSTEM SHALL ignore further submits, and SHALL re-enable the button afterwards.
- **REQ-1.7** IF the terms box is unticked THEN THE SYSTEM SHALL NOT create an account.
- **REQ-1.8** WHEN a field is touched THE SYSTEM SHALL show its error, on reactive and Signal Forms fields alike.
- **REQ-1.9** WHEN a book is created THE SYSTEM SHALL send `currency` and `timezone` only if the user chose them (spec 006 REQ-3.5).

Unhappy paths: unauthenticated (spec 005), duplicate email (field error and sign-in link), network failure (error presenter, button re-enabled), length limits (REQ-1.3).

## Non-goals
- Migrating other forms to Signal Forms.
- Showing a `422` on `locale` or `terms_version` at sign-up (not shown before the migration either).
- The language switch finding (audit C2) and audit X1 to X3.

## Open questions
- [x] Keep the migration? Yes, fix forward.
- [x] Empty sign-in fields show errors? Yes, all validation on all forms.
