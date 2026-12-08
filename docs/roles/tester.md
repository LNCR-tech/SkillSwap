# Tester cheat sheet

## At a glance

| Need | Use |
|---|---|
| Start full app | `npm run dev` after PostgreSQL and `backend/.env` are ready |
| Check API/database | `GET http://127.0.0.1:3000/api/health` |
| Check website | `http://localhost:5173` |
| Automated API flow | `npm run test:api` |
| Automated browser flow | `npm run test:ui` (builds first) |
| Manual API calls | [Postman collection](../postman/README.md) and [all routes](../API.md) |
| Sample accounts/circles | `npm run seed:test`; command prints local test credentials |
| Current data model | [ERD](../ERD.md) |

## What you own

Check that SkillSwap behaves correctly for students, moderators, and admins, including failures and permission boundaries. Record reproducible bugs and confirm fixes. The application has an Express API, a Vite website, and PostgreSQL; all three matter to an end-to-end result.

## Prepare a repeatable test run

1. Follow the [local setup](../README.md) and start PostgreSQL plus `npm run dev`.
2. Check `GET http://127.0.0.1:3000/api/health` and open `http://localhost:5173`.
3. Run `npm run seed:test` only when you want sample records. It creates or updates local test accounts and circles; the command prints the account credentials. Use a separate test database if existing data must be preserved.
4. Import the [Postman collection and environment](../postman/README.md). Set the account credentials in Postman, run **Log in**, and select the saved token.

The automated API smoke test creates temporary accounts and deletes its records afterward. The UI smoke test builds the frontend, drives it through jsdom, and also cleans up. Both require the API and database to be running.

```bash
npm run test:api
npm run test:ui
```

Read [`backend/tests/api-smoke.cjs`](../../backend/tests/api-smoke.cjs) and [`backend/tests/ui-smoke.cjs`](../../backend/tests/ui-smoke.cjs) to see the exact covered paths. The UI test checks registration, persisted listings, messages, people filters, notifications, mobile navigation markup, and live refresh. It is a DOM test, so also inspect the real site on a phone-sized browser.

### Test data and isolation

The seed script creates one admin, one moderator, ten students, listings, and circles using `@skillswap.test` accounts. It updates records with matching sample emails when run again. Use its printed credentials for manual tests. The smoke tests generate temporary `@example.invalid` accounts and remove their data in `finally` blocks. Run smoke tests one at a time. Manual Postman and browser writes remain until you remove them; use a dedicated local database when clean results matter.

### What automation covers

| Test | Covered behavior | Still inspect manually |
|---|---|---|
| API smoke | Registration/login, JWT, People filters, role boundary, profile, listing, report, exchange, notifications, chat, session, review, circle, cleanup | Visual layout, keyboard behavior, many invalid fields, large data sets |
| UI smoke | Registration, saved listing, restored tab session, chat, inbox, notification read state, People name/year/course, circle, live updates, mobile nav markup | Real rendering at device widths, network throttling, browser differences |
| SQL verification script | Expansion tables and key constraints in a rollback transaction | Full end-to-end UI behavior |

The SQL verification command is in the [setup guide](../README.md). Do not treat a green smoke test as proof that every authorization or layout case is covered.

## Manual test matrix

| Area | Happy path | Boundary or failure |
|---|---|---|
| Auth | Register, log in, refresh tab, sign out | Wrong password, missing or expired token, deactivated account |
| People | Search by name, year, course; combine filters | No matches, invalid year, own account absent from results |
| Skills | Create, edit, browse, remove a listing | Missing fields, invalid category, another user's listing |
| Exchanges | Request, accept, complete | Own listing, duplicate request, wrong participant, invalid status change |
| Messages | Chat after acceptance; see new reply automatically | Chat before acceptance, nonparticipant access, preserve draft during refresh |
| Notifications | New activity appears; mark one or all read | Another user's notification ID, floating bell on mobile |
| Circles | Create, join, message, propose session | Full circle, duplicate join, nonmember chat, host-only actions |
| Staff | Moderate listing, resolve report, view statistics | Student gets `403`; moderator cannot manage user roles |
| Admin | Manage user role and active status | Cannot remove own administrator access |

For API checks, expect `400` for bad input, `401` for missing or invalid authentication, `403` for forbidden access, `404` for absent records, and `409` for conflicts or invalid transitions. Confirm the actual response body as well as the code.

### Role and permission checks

| Account | Should be able to | Should be denied |
|---|---|---|
| No token | Health, register, login | Any protected endpoint (`401`) |
| Student A | Own profile/listings, own exchanges, joined circles | Staff reports/stats, admin users, other student's private exchange |
| Student B | Request A's listing, respond to own incoming requests, review after completion | Edit A's listing, read A's unrelated messages |
| Moderator | View reports/stats, hide listings, archive circles | `/admin/users` and account role changes |
| Admin | Moderator abilities plus user role/active changes | Demote or deactivate own admin account |

### End-to-end manual script

1. Log in as Student A and B in separate browser profiles or use two Postman environments. Create an active skill as A.
2. B searches for the skill and sends an exchange request. A sees the request and a notification.
3. Before acceptance, try to send a chat message as B: expect `409`. As an unrelated student, try to read the thread: expect `403`.
4. A accepts. B sends a message. Leave A's reply draft unsent while B sends another message; A should see the new message without losing the draft.
5. Propose a future exchange session; the other participant confirms. Check the calendar for both students. Try an end time before the start: expect `400`.
6. Complete the exchange. Post one review as each participant; a second review by the same user returns `409`.
7. Create a circle, join it as B, send a group message, and verify capacity, duplicate join, and nonmember access rules.
8. Report an active skill as a different student. Moderator resolves it and hides the skill. Admin checks stats and user management.

Record IDs, role, exact request, response status/body, and expected UI state for each step. The [API cheat sheet](../API.md) has the full request contract.

### Boundary values to try

| Field | Valid | Invalid examples |
|---|---|---|
| User search `year` | Integer 1–10 | `0`, `11`, text |
| Skill `type` | `offer`, `request` | Other string |
| Review `rating` | Integer 1–5 | `0`, `6`, fraction |
| Circle `capacity` | Integer 2–20 | `1`, `21`, fraction |
| Chat `body` | Trimmed 1–500 chars | Empty or over 500 |
| Session `startAt`/`endAt` | Future start; later end | Past start, equal times, invalid date |
| Admin `isActive` | Boolean | String `"false"` |

### Failure triage

| Observed result | First check |
|---|---|
| Connection refused | API process and PostgreSQL service; then `/api/health`. |
| Unexpected `401` | Selected Postman environment, token age, account active state. |
| Unexpected `403` | Signed-in role and whether the account owns/participates/has joined. |
| Unexpected `404` | Resource ID, archived/hidden visibility, and test cleanup. |
| Unexpected `409` | Duplicate record, current workflow state, circle capacity, active session. |
| UI does not update | `/api/sync/version`, tab visibility, API response, browser console. |

## Study exercises

1. Follow the API smoke flow from two student registrations to an exchange, chat message, session, review, and group. Explain which records are cleaned up.
2. Use two students to check that a user cannot read or change another user's private exchange.
3. Leave a chat draft unsent while another user sends a reply. Check that the reply appears and the draft remains.
4. Test the website at a narrow mobile width: five bottom tabs, More menu, and floating Notifications button.

## Bug report template

```text
Title:
Environment: branch/commit, browser or Postman, API URL, database
Role and test data:
Steps to reproduce:
Expected:
Actual: status code, response body, screenshot or console error
Frequency:
```

Keep production credentials and JWTs out of screenshots and reports. Give the developer the smallest repeatable case, then rerun the failed case and the relevant smoke test after a fix.
