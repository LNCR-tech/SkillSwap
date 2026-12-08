# Tester study guide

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
