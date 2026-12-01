# 010 — Recurring reminders and budget line delete: Design

> Status: Approved by the owner with the authorization to implement (2026-11-26); amendment D11 approved (2026-11-26)
> Requirements: [requirements.md](./requirements.md)

## Overview

All app code. A new `reminders/` feature reads the month's entries made by rules and keeps confirmations in `localStorage`. A new `PlanSync` service writes the changes of edited, stopped and deleted rules into the plans with the existing budget endpoints; the backend adds new rules (D11). The line table gets a delete column.

One toolbox change: `UiDialogConfig.ariaModal` (the CDK default is `false`, REQ-1.3 needs `aria-modal`).

## Placement (paths under `apps/expenses-management/src/app/`)

| Piece | Location |
|---|---|
| Selection of operations, header texts, storage | `reminders/support/` |
| `RemindersStore`, `provideReminders` | `reminders/data/` |
| `ReminderList`, `ReminderBell`, `ReminderSheet` | `reminders/parts/` |
| `RemindersPage`, route `/rappels` | `reminders/pages/` |
| Pure plan rules | `budget/support/recurring-plan.ts` |
| `PlanSync` | `budget/data/plan-sync.ts` |
| `CopyChoice` dialog | `budget/parts/copy-choice/` |

## Reuse

`EntriesApi.collect`, `RecurringApi.list`, `BudgetApi`, `dueDatesIn`, `overlaps`, `frequencyText`, `quietReads`, `LedgerChanges`, `UiDialog`, `UiToast` (its action serves « Annuler »), `ui-page`, `uiButton`, `ui-icon`, `ui-alert`, `ui-skeleton`. New icons in `shell-icons.ts`: `bell`, `arrow-up-right`, `arrow-down-left`.

## Reminders (REQ-1, REQ-2)

**State** (`RemindersStore`, root): `bookId`, `today` (book timezone), `entries` (rule-made, month to date), `rules`, `confirmed`, `postponed`, `status`, `loaded`.
Computed: `pending` (entries not confirmed), `visible` (pending, not postponed), `count` (`pending.length`, `null` until the first load).
Methods: `open(bookId)`, `refresh()` (quiet), `retry()`, `openList()` (clears `postponed`, refreshes), `confirm(id)`, `postpone(id)`, `clear()`, `reset()`.

- Entries: `collect` over `[first of month, today]`, at most 40 pages, quiet read. A failure sets `status: 'error'` and keeps the last values (REQ-2.8). A failed rules read only leaves frequencies out.
- Answers of an older request are dropped (generation counter).
- Confirmations are read when a load is applied, so one given during a load is kept. Key `reminders:{bookId}:{YYYY-MM}`; every access is in `try` (REQ-2.7).
- Recompute (REQ-1.5): selected book change, `LedgerChanges` of kind `ledger`, `visibilitychange` to visible, account change (reset).

**Bell** (`app-reminder-bell`, `variant: 'bar' | 'rail'`): bar variant is a `<button aria-haspopup="dialog">` on `/budget` that opens `ReminderSheet`, and an `<a routerLink="/rappels">` elsewhere. The rail variant (REQ-1.6) is always a link to the route, since a bottom sheet is a phone pattern. Badge: `--ui-color-danger` with `--ui-color-surface` text.

**Sheet:** `UiDialog` with `presentation: 'sheet'`, `ariaModal: true`, `autoFocus` on the list title (the CDK makes it focusable); `restoreFocus` returns to the bell (REQ-1.4). The title carries the dialog `titleId`.

**List** (`app-reminder-list`, `context: 'sheet' | 'page'`, `titleId`, output `closed`): header, cards, loading, error with retry, « Tout est à jour », footer note. Header texts come from `today`, so the title exists while loading.

**Route** `/rappels` (shell child, `workspaceGuard`, book bound): back button (`Location.back()`, or `/` when the app was opened there).

## Plan follows rules (REQ-3)

`recurring-plan.ts` (pure):

- `contribution(rule, month, after?)` → `{ type, category, amount } | null`.
- `planFromRules(rules, month)` → `BudgetInput | null` (`null` when nothing is due). New lines use the group code (first two segments).
- `monthChange(before, after, month, today)` → `{ removed, added }`; dates after today only for the current month, and only when `before` exists (edit, stop).
- `applyChange(plan, change)`: subtract (never below zero), add to the covering line or a new group line, then drop lines that a subtraction left at zero. Income and saving brought to zero become `null`.
- `mergePlans(current, previous)` (REQ-3.8).

`PlanSync.ruleChanged(bookId, before, after)` (`before` is never `null`) runs one change at a time (promise chain) over the current month and the 12 following ones, one request at a time. A month with no difference is not read. Each month: quiet `get`, skip without a plan, `save`. It never throws: failed months go in one danger toast (REQ-3.6). Written months are published with `ledger.changed`, so budget, dashboard and reminders reload.

`RecurringStore` calls it after a successful `update` or `remove` without waiting, with the rule as it was before.

**Creation** (REQ-3.2): no call to `PlanSync`. The backend writes the plans in the transaction of `POST recurring-rules` ([contract](../../../personal-accountings-backend/specs/009-recurring-rule-budget/contract.md); response unchanged). `ledger.changed(bookId, 'all')` reloads budget, dashboard and reminders. `planFromRules` stays for the auto creation of REQ-3.1.

**Budget page**

- Auto creation (REQ-3.1): the first answer of a visit to a current or future month without a plan loads the rules, saves `planFromRules` with `BudgetStore.save`, and shows the skeleton meanwhile. Failure: empty state with the message. Later answers of the same visit never refill.
- ↻ (REQ-3.7): the page loads the rules on every book and ledger change; `LinesTable` receives the set of covered lines of live rules.
- Copy (REQ-3.8): on a month with a plan, `CopyChoice` returns `replace`, `merge` or nothing. Merge reads the previous month, then `save`. A month without a plan keeps the current behaviour.
- `KnownRulesCard` and its keys are removed (REQ-3.9).

## Delete a line (REQ-4)

`PlanLineRow` gets `removable` and `remove`; its last cell is empty otherwise, and the button stops the row's click. `BudgetDraft` gets `restoreLine(line)` and `revision` (bumped by `reset` and `discard`). The page removes the line, shows the toast (5 s default, above the tabs) and restores only if the draft instance and revision are unchanged.

## Errors

| Where | Handling |
|---|---|
| Reminders load | list error with retry; badge keeps its value |
| Auto creation | empty state and danger alert |
| Rule sync | toast naming the months |
| Merge | existing budget error handling |

## i18n keys

`reminders.*`, `budget.copy.choice.*`, `budget.copy.merged`, `budget.recurring.*`, `budget.lines.remove|removed|undo|removeColumn|recurring` in fr, en, ar (Arabic draft).

## Requirement coverage

| REQ | Covered by |
|---|---|
| 1.1–1.4, 1.6 | `ReminderBell`, shell, sheet, route |
| 1.5, 2.1, 2.4, 2.5, 2.7 | `RemindersStore`, `reminders/support` |
| 2.2, 2.3, 2.6, 2.8, 2.9 | `ReminderList` |
| 3.1, 3.7–3.9 | budget page |
| 3.2 | backend spec 009, `RecurringStore` |
| 3.3–3.6 | `recurring-plan`, `PlanSync` |
| 4.1–4.4 | table, row, draft, page |
| 5.1, 5.2 | i18n, specs |

## Risks

- An unsaved budget draft saved after a rule change overwrites that rule's contribution: the draft is never replaced while dirty.
- A rule write reads up to 13 months.
