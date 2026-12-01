# 010 — Recurring reminders and budget line delete: Requirements

> Status: Approved (2026-11-26); amendment D11 (REQ-3.2) approved (2026-11-26)
> Scope: `apps/expenses-management` (shell, new `reminders/`, `budget/`, `recurring/`, routes, translations). Toolbox only if the design finds a missing presentational piece.
> **No new endpoint, no notification service, no new dependency.** The one backend change: creating a rule adds it to the plans (D11, backend spec 009, [`contract.md`](../../../personal-accountings-backend/specs/009-recurring-rule-budget/contract.md)).
>
> Design source: [`design-reference/`](design-reference/) (`Reminders`, `TopBar`, `MobBudget`; reference markup, see the [spec 009 notes](../009-mobile-first-redesign/design-reference/README.md)). Where it differs from this file, this file wins.

## Context

The app never reminds the user about recurring operations, a recurring rule does not appear in the plan, and a budget line is hard to remove. This spec adds a reminder bell with a confirmation list, keeps the plan in step with recurring rules, and adds a delete button on each budget line.

## Backend check (done before writing)

**The backend already records every due occurrence as an entry.** Source: `personal-accountings-backend`, spec 006.

- Creating a rule records, in the same transaction, one entry per due date from `starts_on` to today (REQ-4.4, `CreateRecurringRule` → `CatchUpRecurringRule`).
- An hourly job records the later ones in the book's timezone (REQ-4.5, `ledger:record-due-entries`, `scheduler` service in `docker-compose.yml`).
- `POST transactions` does not accept `recurring_rule_id` (`RecordTransactionRequest`; spec 006 REQ-0.4).
- A deleted rule-made entry is never recreated (REQ-4.6).

So « Oui → `POST transactions` » would count the expense twice. The owner chose to **confirm the entry that already exists** (D1).

## User stories

- **US-1** — As a member, I want a bell that counts what I have not confirmed, so that I notice it from any screen.
- **US-2** — As a member, I want to answer « Oui » or « Pas encore » for each recurring operation, so that I check the month's recorded operations.
- **US-3** — As a member, I want my plan to follow my recurring rules, so that it includes what is already committed.
- **US-4** — As a member, I want to delete a budget line in one tap, with a way to undo.

## Acceptance criteria (EARS)

### US-1 — Bell
- **REQ-1.1** WHILE the top bar is shown and a book is selected THE SYSTEM SHALL show a bell button before the avatar (order: menu, book or title, bell, avatar), with a touch target of at least 44 × 44 px.
- **REQ-1.2** THE SYSTEM SHALL show on the bell a red badge with the number of operations to confirm, hidden at 0 and « 9+ » above 9, with the accessible name « Rappels : n à confirmer » or « Rappels : rien à confirmer ».
- **REQ-1.3** WHEN the bell is tapped on `/budget` THE SYSTEM SHALL open the reminder list in a bottom sheet over the page (`role="dialog"`, `aria-modal`). WHEN it is tapped elsewhere THE SYSTEM SHALL open the reminders route, which has a back button. Both use the same list component.
- **REQ-1.4** WHEN the sheet opens THE SYSTEM SHALL focus its title; WHEN it closes THE SYSTEM SHALL return focus to the bell.
- **REQ-1.5** THE SYSTEM SHALL show the same count on every screen and recompute it at app start, on return to the foreground, on book change, after a confirmation and after an entry or rule write.
- **REQ-1.6** At and above the medium breakpoint, where there is no top bar, THE SYSTEM SHALL show a « Rappels » entry with the same badge in the side rail.

### US-2 — Operations to confirm and list
- **REQ-2.1** THE SYSTEM SHALL treat as « to confirm » each entry of the selected book that has a `recurring_rule_id`, is dated from the first day of the current month to today (book timezone), and has not been confirmed on this device.
- **REQ-2.2** THE SYSTEM SHALL show a header « <date> · opérations récurrentes », the title « Nous sommes le <jour> du mois » (« le 1er » on the first) and a sentence giving the number of operations.
- **REQ-2.3** THE SYSTEM SHALL show one card per operation: income or expense icon, name (other name, else category label), category, the rule's frequency, signed amount, the question (« Cette dépense a-t-elle été faite ? » or « Avez-vous reçu <montant> ? »; a saving operation is treated as an expense), a primary button « Oui, payé » / « Oui, reçu » and a secondary « Pas encore ». IF the rule no longer exists THEN the frequency is left out.
- **REQ-2.4** WHEN « Oui » is chosen THE SYSTEM SHALL mark the operation confirmed on this device, remove the card and lower the badge. No entry is created or changed.
- **REQ-2.5** WHEN « Pas encore » is chosen THE SYSTEM SHALL remove the card from the open list only; it stays in the badge and comes back the next time the list opens. The entry stays in the book.
- **REQ-2.6** WHEN no card is left THE SYSTEM SHALL show « Tout est à jour », the number of postponed operations if any, and « Fermer » (sheet) or « Voir le budget » (route).
- **REQ-2.7** THE SYSTEM SHALL keep confirmed identifiers per book and month in `localStorage` (`reminders:{bookId}:{YYYY-MM}`), identified by entry id. IF reading or writing fails or the content is invalid THEN it behaves as empty, without an error message.
- **REQ-2.8** WHILE the list loads THE SYSTEM SHALL show a loading state. IF the load fails (offline or server) THEN the list shows an error with retry and the badge keeps its last value, or is hidden when there is none.
- **REQ-2.9** The list SHALL end with « Ces opérations sont déjà dans le réel du budget. « Pas encore » vous la redemande à la prochaine ouverture. » (This replaces the design's sentence about confirmed-only amounts, see D1.)

### US-3 — The plan follows recurring rules

A rule's **contribution** to a month is its amount times the number of its due dates in that month. It goes to a **plan line** for an expense rule, to **planned saving** for a saving rule and to **expected income** for an income rule. The line is the one that already covers the rule's category, else a new line for its group.

- **REQ-3.1** WHEN a current or future month without a plan is opened on `/budget` and at least one rule is due in it THE SYSTEM SHALL at once save a plan made of the contributions of all rules, with `PUT budgets/{YYYY-MM}`. IF no rule is due THEN the empty state of spec 009 stays. Past months are never written.
- **REQ-3.2** WHEN a rule is created THE SYSTEM SHALL reload the budget; the backend adds the rule to the plans (backend spec 009, [`contract.md`](../../../personal-accountings-backend/specs/009-recurring-rule-budget/contract.md)).
- **REQ-3.3** WHEN a rule is edited THE SYSTEM SHALL replace its old contribution with the new one in the current and following months that have a plan, moving it to another line when the category changes. In the current month only due dates after today count.
- **REQ-3.4** WHEN a rule is stopped or deleted THE SYSTEM SHALL subtract its remaining contribution, with the same months and dates as REQ-3.3.
- **REQ-3.5** A subtraction SHALL never go below zero; a line it brings to zero is removed. IF the line no longer exists THEN nothing is subtracted.
- **REQ-3.6** IF a budget write fails THEN the rule change stays and THE SYSTEM SHALL say which months were not updated. It does not retry by itself. IF the automatic creation of REQ-3.1 fails THEN the empty state is shown with the error.
- **REQ-3.7** THE SYSTEM SHALL show ↻ beside the name of each budget line that covers at least one live recurring rule, with the accessible name « Inclut une récurrente ».
- **REQ-3.8** WHEN « Copier le budget de <mois> » is chosen on a month that has a plan THE SYSTEM SHALL offer « Écraser », « Fusionner » or cancel.
  - **Écraser:** the month becomes the previous month's plan (existing `POST …/copy` with `replace`).
  - **Fusionner:** the current month's amounts are kept; lines, expected income and planned saving that only the previous month has are added. A previous line that overlaps a current one (group and main category) is left out.
- **REQ-3.9** The « Déjà connu » card (spec 009, future months) SHALL be removed: those months now receive the lines themselves.

### US-4 — Delete a budget line
- **REQ-4.1** THE SYSTEM SHALL add a last column to the line table with a delete button per category line (44 px target, « Supprimer la ligne <nom> »). The saving, off-plan and total rows have an empty cell.
- **REQ-4.2** WHEN it is tapped THE SYSTEM SHALL remove the line from the draft at once, recompute totals, the forecast bar and the actual gauge from the remaining lines, and show for 5 s, above the tabs, « « <nom> » supprimée du budget · Annuler ».
- **REQ-4.3** THE SYSTEM SHALL save the removal only with « Enregistrer », like an added line: the save bar counts it, discarding the changes restores it and the unsaved-changes guard applies.
- **REQ-4.4** WHEN « Annuler » of the message is tapped THE SYSTEM SHALL restore the line with the amount it had, unless the draft was saved, discarded or replaced meanwhile.

### All
- **REQ-5.1** All new text SHALL be translated in fr, en and ar (Arabic a draft), laid out correctly in RTL, with real `<button>`s and a contrast of at least 4.5:1.
- **REQ-5.2** Tests SHALL cover the selection of operations to confirm (month boundary, timezone, today, future, confirmed, no rule, unreadable storage), the contributions and the merge (frequencies, interval, end date, month change, edit, stop, overlap) and the list component (Oui, Pas encore, empty state).

## Non-goals

- Server notifications, push, or sharing confirmations between devices or household members (each device confirms for itself).
- Opt-in confirmation before an entry is recorded (needs a backend spec).
- Reminders for months before the current one: unconfirmed operations leave the list at month change.

## Decisions (owner, 2026-11-26)

- **D1** The reminder confirms the entry the backend already recorded. It counts in the actual before confirmation, and « Pas encore » leaves it there.
- **D2** A rule feeds the line that covers its category, else a line for its group (a plan line cannot be a sub-category). A line already sized to include the expense counts it twice.
- **D3** The plan receives what actually falls due in each month, not a monthly average.
- **D4** Expense rules feed lines, saving rules planned saving (saving is treated as an expense), income rules expected income.
- **D5** A month without a plan receives the recurring lines when it is opened. Copying the previous month offers to overwrite or merge; a merge keeps the current month's amounts.
- **D6** Editing, stopping or deleting a rule changes the plan.
- **D7** Deleting a line is saved with « Enregistrer », like adding one (replaces the delayed `PUT` of the request).
- **D8** Desktop gets a « Rappels » entry in the side rail.
- **D9** The design screens are copied into `design-reference/`.
- **D10** This spec takes number 010; the roadmap items after it move down by one.
- **D11** (2026-11-26) Creation is handled by the backend, in the same transaction as the rule. Edit, stop and delete (REQ-3.3, 3.4) stay in `PlanSync`. Both changes ship in the same release, else a new rule is counted twice.

## Consequences to accept

- A plan emptied and saved on a current or future month is filled again with the recurring lines the next time it is opened.
- « Écraser » gives exactly the previous month's plan, so a rule created since then is not in it.

## Open questions

None.
