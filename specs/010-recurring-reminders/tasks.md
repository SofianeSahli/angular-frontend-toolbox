# 010 — Recurring reminders and budget line delete: Tasks

> Status: Done, T9 (amendment D11) included (2026-11-26), awaiting owner review
> Design: [design.md](./design.md)

- [x] **T1** — Pure plan rules (`budget/support/recurring-plan.ts`). REQ-3.1–3.5, 3.8, 5.2. Verify: `recurring-plan.spec.ts`.
- [x] **T2** — `PlanSync` and its call from `RecurringStore`. REQ-3.2–3.4, 3.6. Verify: `plan-sync.spec.ts`, `recurring.store.spec.ts`.
- [x] **T3** — Reminders selection, storage, store and provider. REQ-1.5, 2.1, 2.4, 2.5, 2.7, 2.8. Verify: `reminders` support and store specs.
- [x] **T4** — Reminder list, sheet, page, route, `ariaModal`. REQ-1.3, 1.4, 2.2, 2.3, 2.6, 2.8, 2.9. Verify: `reminder-list.spec.ts`.
- [x] **T5** — Bell in the top bar and the rail. REQ-1.1–1.3, 1.6. Verify: `reminder-bell.spec.ts`, shell spec.
- [x] **T6** — Budget page: auto creation, ↻, copy choice, remove the « Déjà connu » card. REQ-3.1, 3.7–3.9. Verify: budget page and table specs.
- [x] **T7** — Delete a budget line with undo. REQ-4.1–4.4. Verify: table, row, draft and page specs.
- [x] **T8** — fr, en, ar texts; ROADMAP and specs index. REQ-5.1. Verify: lint and tests.
- [x] **T9** — Creation left to the backend (D11): `RecurringStore` calls `PlanSync` only on edit, stop and delete; remove the creation branch of `PlanSync` (`planFromRules` stays for the budget page); ROADMAP and specs index. REQ-3.2. Verify: `recurring.store.spec.ts`, `plan-sync.spec.ts`.

## Deviations from spec

- The tasks were implemented in one pass; lint and tests were run on the whole result, not after each task.
- The bell in the side rail is a link to `/rappels` on every page, `/budget` included (design).
- Merge also leaves out previous lines whose category is retired, which a plan save would refuse.
- Choosing « Écraser » or « Fusionner » with unsaved changes warns in the same dialog that they will be lost.
- Toolbox: `UiDialogConfig.ariaModal` added.
- Amendment D11: the app first added a new rule to the plans itself (T2); backend spec 009 now does it, so the app no longer does. Same release required.

## Verification report

`npx nx affected -t lint test --base=main`: passed (6 projects; app: 111 test files, 833 tests; no lint error). No build, browser or e2e run.

| REQ | Verified how | Result |
|---|---|---|
| 1.1, 1.6 | shell spec | pass |
| 1.2, 1.3 | `reminder-bell.spec` | pass |
| 1.4 | options passed to the dialog only (`autoFocus`, `restoreFocus`) | **not verified in a browser** |
| 1.5, 2.4, 2.5, 2.8 | `reminders.store.spec` | pass |
| 2.1, 2.7 | `reminders.spec` | pass |
| 2.2, 2.3, 2.6, 2.9 | `reminder-list.spec` | pass |
| 3.1, 3.7, 3.8 | `budget-page.spec` | pass |
| 3.2 | `recurring.store.spec` (no `PlanSync` call on creation, ledger reload); the plan itself is the backend's (spec 009), **not verified here** | pass (app side) |
| 3.3–3.6 | `recurring-plan.spec`, `plan-sync.spec`, `recurring.store.spec` | pass |
| 3.9 | component and keys removed | pass |
| 4.1–4.4 | `lines-table.spec`, `budget-page.spec` | pass |
| 5.1 | fr, en, ar keys; layout, RTL and contrast | **not verified visually** (Arabic is a draft) |
| 5.2 | the specs above | pass |

After T9: `npx nx affected -t lint test --base=main` passed (6 projects; app: 111 test files, 832 tests; no lint error).
