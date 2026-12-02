# 012 — Signal Forms submission: Tasks

> Status: Done
> Design: [design.md](./design.md)

- [x] **T1** — `ui-form-field` and `ui-code-input` show touched state (REQ-1.8)
- [x] **T2** — Sign-in (REQ-1.1 to 1.6)
- [x] **T3** — Sign-up (REQ-1.1 to 1.7)
- [x] **T4** — Email code (REQ-1.1 to 1.6)
- [x] **T5** — Invite and rename household (REQ-1.1 to 1.6)
- [x] **T6** — New household and new book (REQ-1.1 to 1.6, 1.9)
- [x] **T7** — Unused code, lint and tests

Baseline on `main` before any change: tests of the migrated forms fail (26 in `identity-feature-auth`, more in `expenses-management`).

## Deviations from spec
- The `ui-form-field` task runs first: on `main` the migrated pages did not render without it.

## Verification report
| Check | Result |
|---|---|
| `nx affected -t lint --base=main` | pass |
| `tsc --noEmit` on app, identity and molecules | pass |
| `nx affected -t test --base=main` | pass (after pinning the date in one `budget-page.spec.ts` test, outside this spec) |
| Build, browser | not run |

REQ-1.2 is verified by asserting the native submit is prevented; nothing was reproduced in a browser.
