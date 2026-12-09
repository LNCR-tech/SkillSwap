# Whole system: hard defense questions and model answers

## 1. What problem does SkillSwap solve, and what is the smallest complete user journey?

**Model answer:** SkillSwap lets students publish skills they can offer or request, find other students, propose an exchange, communicate, schedule a session, and review the experience. A complete demonstration uses two accounts: Student B publishes a skill; Student A requests it; B accepts; they exchange a message and set a session; after completion, A leaves a review. Notifications and People search support that journey, while staff roles handle reports and moderation.

## 2. Trace one browser action across every major layer.

**Model answer:** When a student sends a message, the frontend calls `api()` with a relative `/api/exchanges/:id/messages` path and bearer token. Vite proxies it locally, while Vercel rewrites it through ngrok when deployed. Express authenticates the JWT, the route invokes the controller, the controller checks participation and accepted status, and the model inserts the row in PostgreSQL. A trigger creates the recipient notification and bumps the sync version; the other browser later polls and reloads messages.

**Show:** `frontend/src/api.js`, `vercel.json`, `backend/src/routes/expansion.cjs`, `controllers/expansion.cjs`, `models/expansion.cjs`, and `backend/database/database.sql`.

## 3. Why use PostgreSQL instead of storing app data in the browser?

**Model answer:** Exchanges, messages, sessions, reviews, and moderation involve multiple users and need a shared authoritative state. PostgreSQL supplies foreign keys, checks, transactions, indexes, and triggers that keep those relationships consistent even under concurrent requests. Browser storage holds only the tab's JWT and transient UI state; it cannot enforce cross-user integrity or serve as the shared database.

## 4. What prevents an ordinary student from becoming an admin by editing a request?

**Model answer:** Public registration always creates a student account. The server reloads role from PostgreSQL for each protected request, and admin routes check that current role. Changing a client-side role picker, JSON body, or token payload without a valid server signature cannot grant admin rights. An authorized admin may change another account through the protected admin endpoint, but cannot demote or deactivate their own admin account.

**Show:** `backend/src/controllers/auth.cjs`, `middleware/auth.cjs`, and `controllers/core.cjs`.

## 5. Why is the exchange a state machine rather than a simple boolean “accepted” field?

**Model answer:** The system must distinguish pending, accepted, rejected, cancelled, and completed outcomes because each permits different actions. Only the receiver may accept or reject a pending request, only the sender may cancel it while pending, and either participant may complete or cancel after acceptance. Chat sending requires accepted status, and reviews require completed status. Explicit transitions prevent impossible histories and make errors testable.

**Show:** `docs/API.md` and `patchExchangesByIdStatus` in `backend/src/controllers/core.cjs`.

## 6. Are notifications and “live chat” truly pushed to users?

**Model answer:** No. Database triggers persist notifications and bump a global version, and visible browser tabs poll `/api/sync/version` every two seconds. This is simpler to run than WebSockets, and it keeps new data visible without a manual refresh. It also introduces polling delay and extra reloads, so it should be described as automatic, near-live refresh rather than guaranteed instant delivery.

## 7. What is the strongest evidence that the APIs work, and what does it not cover?

**Model answer:** The API smoke flow exercises all 45 registered routes with temporary users, including authorization failures, exchange chat send/receive, notifications, sessions, reviews, circles, and cleanup. The same flow has passed through both the local API and the public ngrok URL; the UI smoke test covers important browser interactions. Those results do not prove load capacity, every invalid input, a real mobile layout, or permanent public availability.

**Show:** `backend/tests/api-smoke.cjs`, `backend/tests/ui-smoke.cjs`, and a fresh run in the defense environment.

## 8. Why is the Vercel URL not enough to guarantee a working demonstration?

**Model answer:** Vercel hosts the static frontend but forwards API requests to a fixed ngrok domain. ngrok forwards to the local Express process, which needs PostgreSQL. If the host computer sleeps or any of those processes stops, the page may load while login and data requests fail. Before a demo, check local, ngrok, and Vercel `/api/health` in that order.

**Show:** `vercel.json` and the ngrok setup in `docs/README.md`.

## 9. Which data-integrity rules are enforced in the database rather than only in JavaScript?

**Model answer:** Examples include foreign keys between users, skills, exchanges, messages, and sessions; a check that a session belongs to exactly one exchange or circle; rating and message-length checks; a unique review per participant per exchange; and partial unique indexes for open exchange requests and active exchange sessions. Controllers provide clearer business errors, while database constraints remain the final guard under races or direct SQL writes.

**Show:** `backend/database/database.sql` and `docs/ERD.md`.

## 10. What is the biggest scaling limitation in the current refresh design?

**Model answer:** Every write can increment one global sync version. A visible client that detects any version change calls `loadState()`, which requests many data sets in parallel, even when most are unrelated to that user. The two-second interval is fine for a classroom prototype, but more users and writes would increase backend and database reads. A next step would be user-scoped change tracking or targeted refresh, measured before changing the design.

**Show:** `sync_state` triggers and `loadState()` in `frontend/src/main.js`.

## 11. What security claims can you defend, and what remains future work?

**Model answer:** The current code hashes passwords, signs short-lived JWTs, reloads account status, checks roles and participation server-side, parameterizes SQL values, limits JSON bodies, and escapes displayed text. It does not establish production-grade protection against every abuse case: the app has no dedicated rate limiter, the token is accessible to JavaScript in sessionStorage, and a local ngrok-backed API is an operational dependency. These are specific improvement areas, not reasons to ignore the controls already present.

**Show:** `backend/src/app.cjs`, auth and controller code, `frontend/src/api.js`, and `safe()` in `frontend/src/main.js`.

## 12. If you had one development cycle after the defense, what would you prioritize?

**Model answer:** First make the backend and PostgreSQL independently hosted so the public site does not depend on a laptop and ngrok. Next add measured security and reliability work: rate limiting on auth endpoints, monitoring and backup procedures, and tests for concurrent writes and real browser layouts. After that, optimize refresh only where metrics show load problems. This order addresses the most visible availability and abuse risks before adding more features.

## Rapid-fire follow-ups

| Panel question | Short answer |
|---|---|
| “Does the browser call PostgreSQL directly?” | No. It calls Express JSON endpoints. |
| “Does every user see every chat?” | No. Exchange participants or active circle members are checked server-side. |
| “Can a JWT override a deactivated account?” | No. Middleware reloads and checks the current account. |
| “Is the fixed ngrok URL permanent hosting?” | No. Its address is stable, but the local tunnel and backend must run. |
| “Why does a duplicate open request fail?” | A partial unique PostgreSQL index enforces it; the API returns `409`. |
| “Are generated IDs predictable test values?” | No. Tests save returned IDs and use unique temporary accounts. |
