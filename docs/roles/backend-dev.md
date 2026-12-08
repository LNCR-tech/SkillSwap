# Backend Dev study guide

## What you own

Maintain the Express API and PostgreSQL data rules. The backend uses a practical MVC split: routes bind URLs, controllers validate requests and enforce workflow rules, and models own SQL. The frontend is a separate Vite workspace.

## Run and inspect

Configure `backend/.env` from [`backend/.env.example`](../../backend/.env.example). Keep local credentials and `JWT_SECRET` out of Git. Apply the [database script](../../backend/database/database.sql) as described in the [setup guide](../README.md), then run:

```bash
npm install
npm run dev:api
```

`GET http://127.0.0.1:3000/api/health` checks both Express and PostgreSQL. With the API running, `npm run test:api` exercises the main workflow and removes its test records.

## Read these files in order

1. [`backend/src/index.cjs`](../../backend/src/index.cjs) and [`backend/src/app.cjs`](../../backend/src/app.cjs) — startup, composition, JSON parsing, and error responses.
2. [`backend/src/routes/`](../../backend/src/routes/) — public auth routes and protected feature URLs.
3. [`backend/src/middleware/auth.cjs`](../../backend/src/middleware/auth.cjs) and [`backend/src/http.cjs`](../../backend/src/http.cjs) — JWT validation, current user, input helpers, and role checks.
4. [`backend/src/controllers/`](../../backend/src/controllers/) — request validation, ownership, status transitions, and response shapes.
5. [`backend/src/models/`](../../backend/src/models/) — SQL queries, the connection pool, and transactions.
6. [`backend/database/database.sql`](../../backend/database/database.sql) and the [ERD](../ERD.md) — tables, keys, constraints, triggers, and indexes.

## Follow a request

```text
POST /api/exchanges
→ auth middleware verifies JWT and loads req.user
→ core route calls postExchanges controller
→ controller checks student role, target listing, ownership, and offered listing
→ model queries run in a PostgreSQL transaction
→ Express returns JSON or a mapped HTTP error
```

Public registration creates a student account. Login checks a bcrypt password hash and issues a one-hour JWT. Protected requests load the user again from PostgreSQL, so deactivated accounts lose access. `student()`, `staff()`, and `admin()` in `http.cjs` enforce role permissions; controllers also enforce record ownership.

The database has accounts and profiles, categories and skill posts, exchange requests, reports, groups and members, messages, reviews, sessions, notifications, and a `sync_state` table. Triggers create activity notifications and advance the sync version. The website polls that version for updates.

## Rules worth memorizing

| Area | Rule to trace in code |
|---|---|
| Exchange | A sender requests someone else's active listing; the receiver can accept or reject a pending request. |
| Exchange status | An accepted exchange can be completed or cancelled by a participant; invalid transitions return `409`. |
| Chat and reviews | Exchange chat opens after acceptance; a review requires completion. |
| Study circle | The host manages an open circle; members can join up to capacity and use group chat. |
| Session | A proposal belongs to one exchange or circle and has an end time after its start time. |
| Moderation | Staff review reports and moderate listings; only admins manage roles and account status. |

## Study exercises

1. Trace `GET /api/users` from route to controller to model. Identify where name, year, and course are validated and where they become SQL parameters.
2. Trace `PATCH /api/exchanges/:id/status`. Write down allowed transitions for sender and receiver.
3. Trace a message insert to the database notification trigger and `sync_state`, then explain how the browser sees the change.
4. Find a transaction that touches multiple tables. Explain what is rolled back if a later query fails.

## Before handing off a change

- Keep SQL and dynamic query construction in models; keep request validation and authorization in controllers.
- Use query parameters for untrusted values and transactions for multi-step writes.
- Check role, ownership, missing-record, duplicate, and invalid-transition responses.
- Update the [Postman collection](../postman/README.md), API tests, schema, and docs when a contract changes.
- Run `npm run test:api` with a configured test database, then tell the tester the affected endpoints and expected status codes.
