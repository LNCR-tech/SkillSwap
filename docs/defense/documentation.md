# Documentation role: hard defense questions and answers

## 1. The old project plan and current code disagree. Which one should the team present?

**Model answer:** Present the observed and implemented system as current behavior. The original project plan records intent and earlier proposals, so it is useful history but is not a live API or deployment specification. I would mark the difference explicitly, trace the relevant route/UI/schema, and update current guides without silently rewriting the historical plan.

**Show:** `docs/SkillSwap_Project_Plan.md`, `docs/architecture.md`, and the actual source files.

## 2. How do you verify an API description before publishing it?

**Model answer:** Start at the route for the exact method and path, read the controller for fields, validation, authorization, status, and response key, then read the model and schema for limits and constraints. Run a success and a failure request where practical. Update the API guide and Postman example together, and do not invent fixed IDs or timestamps.

**Show:** One complete trace such as `POST /api/exchanges` across route, controller, model, schema, and smoke test.

## 3. Why is “all protected endpoints require a JWT” insufficient documentation?

**Model answer:** A JWT establishes an authenticated account, but access also depends on role, ownership, exchange participation, circle membership, and current workflow state. A student token can still receive `403` when trying to edit another listing or read an unrelated chat. Each endpoint needs its own access rule and relevant failure status, not just a generic bearer-token note.

**Show:** The access column in `docs/API.md` and the controller's role/ownership checks.

## 4. How do you keep the documented route count accurate?

**Model answer:** Count the registered method/path pairs in `backend/src/routes/auth.cjs`, `core.cjs`, and `expansion.cjs`, rather than counting Postman examples or headings. The current API has 45 distinct routes; one route can have multiple example requests. After a route change, update the count, the route table, Postman requests, and the smoke flow.

**Show:** The three route files and `docs/API.md`.

## 5. How should a documentation writer explain automatic refresh without overstating it?

**Model answer:** Say that the browser checks a database-backed change version every two seconds while the tab is visible, then reloads data when it changes. Notifications are persisted by database triggers; they are not delivered by a WebSocket or push service. “Automatic refresh” is accurate, while “instant notifications” would overpromise timing and delivery.

**Show:** `pollChanges()` in `frontend/src/main.js` and the sync/notification triggers in `backend/database/database.sql`.

## 6. Why does the ERD not draw `sync_state` as a normal business relationship?

**Model answer:** `sync_state` is an infrastructure table with a single version row, changed by triggers after writes. It has no foreign key to a student, skill, exchange, or circle. The ERD should describe it in a note instead of inventing a relationship; the application entity links should come from actual foreign keys in the SQL schema.

**Show:** `docs/ERD.md` and `backend/database/database.sql`.

## 7. A student says “the Vercel site is deployed, so the backend is always online.” How do you correct the guide?

**Model answer:** Explain that Vercel serves the frontend and rewrites `/api/*` to the fixed ngrok domain, which forwards to Express on the host computer. The API still needs local PostgreSQL, the backend process, the host computer, and ngrok running. The URL can remain fixed while availability changes. The setup guide should state this dependency beside the test URL.

**Show:** `vercel.json`, `backend/scripts/start-ngrok.cjs`, and `docs/README.md`.

## 8. What makes a Postman exercise reproducible for another student?

**Model answer:** Give the base URL, method, path, required role/token, content type, exact sample JSON, expected status and response keys, and the IDs to save for later steps. Use unique synthetic emails and explain the prerequisite state, such as an accepted exchange before sending chat. Avoid hard-coded generated IDs and never place working credentials or JWTs in a tracked document.

**Show:** `docs/API.md` and the manual test flow in `docs/roles/tester.md`.

## 9. How would you document a bug found in the guide itself?

**Model answer:** Reproduce the command or request from the repository root, record the exact output and the code version, and determine whether the text or implementation is wrong. If behavior is unclear, ask the owner or run a focused test before changing the claim. Then fix all linked locations, check Markdown paths, and run `git diff --check`; a docs-only edit need not rerun unrelated app tests.

**Show:** `README.md`, `docs/README.md`, and the relevant role guide.

## 10. What is the difference between evidence and a claim in a defense document?

**Model answer:** “The API is secure” is an unbounded claim. “The API hashes passwords with bcrypt, verifies signed one-hour JWTs, reloads the account, and checks roles in controllers” is specific and can be shown in code and tests. The document should also name limitations, such as sessionStorage exposure to XSS and the absence of a dedicated rate limiter in the current Express app, so readers know what has and has not been demonstrated.

**Show:** `backend/src/controllers/auth.cjs`, `backend/src/middleware/auth.cjs`, `backend/src/app.cjs`, and `frontend/src/api.js`.
