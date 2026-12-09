# Backend developer: hard defense questions and answers

## 1. In what sense does the backend follow MVC? Trace one request.

**Model answer:** The backend uses a practical MVC split: route files map HTTP methods and paths, controllers validate input and enforce permissions and workflow rules, and models own SQL. For `POST /api/exchanges`, `routes/core.cjs` binds the URL, `controllers/core.cjs` checks the target and offered skill, and `models/core.cjs` performs parameterized queries. The browser is a separate Vite frontend; the Express app returns JSON rather than server-rendered views.

**Show:** `backend/src/app.cjs` and the three `backend/src/routes/`, `controllers/`, and `models/` directories.

## 2. Why is a valid JWT insufficient to grant access?

**Model answer:** JWT verification checks the HS256 signature, issuer, and one-hour expiry, but the middleware then reloads the user by token subject and rejects missing or inactive accounts. Authorization uses that current database row, so an admin's role change or deactivation affects the next request without waiting for token expiry. Controllers still enforce role, ownership, membership, and workflow state.

**Show:** `backend/src/middleware/auth.cjs` and `backend/src/controllers/core.cjs`.

## 3. How are passwords handled, and what edge case explains the 72-byte limit?

**Model answer:** Registration hashes passwords with bcrypt at cost 12; login compares the supplied password with the stored hash. The API requires at least eight characters and caps the UTF-8 byte length at 72 because bcrypt's input limit is byte-based. A password with multibyte characters can reach 72 bytes before it reaches 72 characters. The JWT secret is separate from password hashes and must have at least 32 characters in the environment.

**Show:** `backend/src/controllers/auth.cjs` and `backend/.env.example`.

## 4. Does dynamic skill searching allow SQL injection?

**Model answer:** `listSkills()` builds the SQL predicate structure based on approved options, but user values are added to a parameters array and referenced as `$1`, `$2`, and so on. The query text never concatenates a user's search term as SQL code. The same pattern is used for People name, year, and course filters. I would still review any future dynamic column or sort names because identifiers cannot be secured by value parameters alone.

**Show:** `backend/src/models/core.cjs`.

## 5. Why are both application checks and a unique database index needed for exchange requests?

**Model answer:** The controller checks that the listing is active, belongs to another user, and that an offered skill is valid, inside a transaction. Those checks express business rules, but concurrent clients can both pass a read check. The partial unique index on `(sender_id, skill_id)` for pending or accepted requests prevents duplicate open requests even under a race; the API maps a unique-constraint failure to `409`.

**Show:** `postExchanges` in `backend/src/controllers/core.cjs`, `uq_exchange_requests_open` in `backend/database/database.sql`, and the error handler in `backend/src/app.cjs`.

## 6. Who may change an exchange status, and why is the status transition table important?

**Model answer:** A pending request can be accepted or rejected by its receiver, or cancelled by its sender. Once accepted, either participant may complete or cancel it. Terminal states cannot transition again. The controller checks participant identity and the current status before updating, returning `403` for a stranger and `409` for an invalid transition; cancellation or completion also updates related sessions in the same transaction.

**Show:** `patchExchangesByIdStatus` in `backend/src/controllers/core.cjs`.

## 7. What actually creates notifications, and what is the limit of that design?

**Model answer:** PostgreSQL triggers create notification rows for exchange changes, messages, memberships, sessions, and reviews. Separate statement-level triggers increment a shared `sync_state.version` after writes. The frontend polls that version and reloads its data; there is no push socket. A single global version is simple, but one user's change can cause another active tab to reload even when its own visible data did not change.

**Show:** `notify_activity()` and `bump_sync_version()` in `backend/database/database.sql`.

## 8. Why can deleting a skill return “archived” instead of physically deleting it?

**Model answer:** A listing referenced by an exchange or report is part of history, so the delete controller checks for those references and marks it archived. An unreferenced listing can be deleted. This preserves referential integrity and keeps earlier exchange/report records interpretable. The operation uses a transaction and locks the skill row before deciding.

**Show:** `deleteSkillsById` in `backend/src/controllers/core.cjs` and the related model queries.

## 9. What prevents two active sessions for the same exchange?

**Model answer:** The API validates future start time, later end time, mode, and participant permissions. A partial unique index allows only one session per exchange while its status is proposed or confirmed, so concurrent proposals cannot both become active. The database also checks that each session belongs to exactly one scope: an exchange or a circle.

**Show:** `createSession()` in `backend/src/controllers/expansion.cjs` and `uq_sessions_active_exchange` plus `chk_sessions_one_scope` in `backend/database/database.sql`.

## 10. How does the API distinguish bad input, forbidden access, missing records, and conflicts?

**Model answer:** Controllers throw typed HTTP errors for validation, role, ownership, and state rules. The central Express error handler returns JSON with an `error` key and maps PostgreSQL unique and foreign-key violations to `409`, selected invalid data to `400`, and unexpected errors to `500`. This gives clients predictable status codes, although test cases must still verify the exact branch for each endpoint.

**Show:** `backend/src/http.cjs` and `backend/src/app.cjs`.
