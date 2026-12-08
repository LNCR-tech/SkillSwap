# Backend Dev cheat sheet

## At a glance

| Question | Answer |
|---|---|
| Runtime | Node.js, CommonJS `.cjs`, Express 5 |
| Database | PostgreSQL `skillswap_db`, schema `skillswap_schema`, `pg` pool |
| Entry point | `backend/src/index.cjs` checks DB, then listens on `HOST:PORT` |
| App wiring | `backend/src/app.cjs` creates models, controllers, auth middleware, routes, and error handler |
| Public routes | Health, register, login |
| Protected routes | All others pass `api.use(authenticate)` |
| API catalog | [All 45 routes](../API.md) and the [Postman collection](../postman/README.md) |
| Main test | `npm run test:api` with API and PostgreSQL running |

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

### Layer ownership

| Layer | Put here | Example |
|---|---|---|
| Route | HTTP method and URL to handler binding | `api.post('/exchanges', controller.postExchanges)` |
| Middleware | Cross-cutting request checks | JWT verification and `req.user` loading |
| Controller | Parse input, authorize, decide workflow, shape JSON | Reject requesting your own listing |
| Model | SQL and database access | Parameterized `INSERT INTO exchange_requests` |
| Database schema | Persistent constraints, indexes, triggers | One thread per message; notifications |
| Test | Observable request flow and cleanup | Two users exchange, chat, review, group |

`core.cjs` holds profiles, skills, exchanges, reports, and administration. `expansion.cjs` holds chat, reviews, sessions, and circles. The names reflect the project's development history; use the [route catalog](../API.md) to find a feature quickly.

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

### Authentication and HTTP helpers

| Item | Exact behavior |
|---|---|
| Register | Lowercases email, validates format, hashes password with bcrypt cost 12, inserts role `student`, returns JWT. |
| Login | Finds user by email, compares hash, refuses inactive account, returns one-hour HS256 JWT with issuer `skillswap`. |
| Protected request | Reads `Bearer <token>`, verifies signature/issuer/algorithm, reloads active account, sets `req.user`. |
| `required()` / `optional()` | Trim text and enforce length; optional empty values become `null`. |
| `choice()` / `id()` / `date()` | Validate enum, positive integer ID, parseable date. |
| `one()` | Return first row or throw `404`. |
| `student()` / `staff()` / `admin()` | Throw `403` when role is not permitted. |
| Error middleware | Maps `HttpError`, invalid JSON, and selected PostgreSQL constraint codes to JSON errors. |

The controller must still check **ownership or membership** after a role check. A student role by itself does not grant access to another student's exchange or listing.

### Database lookup

| Table or group | Why it exists | Key relationship or constraint |
|---|---|---|
| `app_users`, `student_profiles` | Login identity and student details | Profile `user_id` is unique. |
| `categories`, `skill_posts` | Classify offers and requests | Posts reference author and category; status is active/hidden/archived. |
| `exchange_requests` | Two-person exchange workflow | Sender and receiver differ; references target and optional offered skill. |
| `reports` | Listing moderation | Reporter and skill references; pending/resolved/dismissed. |
| `study_groups`, `group_members` | Circles and membership | Composite membership key; capacity 2–20. |
| `messages` | Exchange or circle chat | Exactly one of `exchange_id` and `group_id` is set. |
| `exchange_reviews` | Ratings after exchange | One review per reviewer per exchange; rating 1–5. |
| `sessions` | Calendar proposals | Exactly one exchange or circle; end after start. |
| `notifications` | Stored activity for recipients | Optional actor; read time records read state. |
| `sync_state` | Cheap change detection | One row with incrementing version. |

The SQL script also defines indexes and triggers. `transaction(work)` in `models/db.cjs` uses one client, `BEGIN`, `COMMIT`, and `ROLLBACK`; pass that client to model methods inside multi-step workflows.

## Rules worth memorizing

| Area | Rule to trace in code |
|---|---|
| Exchange | A sender requests someone else's active listing; the receiver can accept or reject a pending request. |
| Exchange status | An accepted exchange can be completed or cancelled by a participant; invalid transitions return `409`. |
| Chat and reviews | Message sending requires an accepted exchange; history remains readable for completed/cancelled exchanges. A review requires completion. |
| Study circle | The host manages an open circle; members can join up to capacity and use group chat. |
| Session | A proposal belongs to one exchange or circle and has an end time after its start time. |
| Moderation | Staff review reports and moderate listings; only admins manage roles and account status. |

### Exchange transition matrix

| Current | Sender may | Receiver may | Everyone else |
|---|---|---|---|
| Pending | Cancel | Accept or reject | `403` |
| Accepted | Complete or cancel | Complete or cancel | `403` |
| Rejected/cancelled/completed | No further change (`409`) | No further change (`409`) | `403` |

### Session action matrix

| State | Action | Authorized actor |
|---|---|---|
| Proposed | Confirm, decline, counter | Other exchange participant or circle host |
| Proposed | Cancel | Proposer |
| Confirmed | Cancel | Either exchange participant or circle host |
| Confirmed after end time | Complete | Either exchange participant or circle host |

For `counter`, validate a new future `startAt`, later `endAt`, `mode`, and optional `location`. A host-created circle session is confirmed immediately. See [API cheat sheet](../API.md) for bodies and responses.

### Adding or changing an endpoint

1. Define the method and URL in the correct route module.
2. Add a controller handler for validation, role/ownership checks, workflow, and JSON response.
3. Add model methods for every SQL statement; pass values as `$1`, `$2`, etc. parameters.
4. Add or update schema constraints when the rule must hold for every writer, not just HTTP requests.
5. Add a meaningful API smoke assertion for a success case and a permission or conflict case.
6. Update [API.md](../API.md), [Postman](../postman/README.md), and any frontend mapping affected by the response.

### Debug checklist

| Symptom | Inspect |
|---|---|
| API will not start | PostgreSQL service, `backend/.env`, `models/db.cjs`, and startup `SELECT 1`. |
| `401` | Bearer header, token expiry, JWT secret, account `is_active`. |
| `403` | Role helper and ownership/membership branch in controller. |
| `404` | Path ID, `one()`, status visibility rules, update `RETURNING` result. |
| `409` | Workflow status, duplicate unique index, full circle, active session constraint. |
| Missing UI refresh | Database trigger and `sync_state.version`; then frontend polling. |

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
