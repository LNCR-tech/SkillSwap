# Tester: hard defense questions and answers

## 1. Your API smoke test passes. Why is that not proof the whole system is bug-free?

**Model answer:** The smoke flow calls all 45 registered API routes and checks key success and failure paths, but it uses a small temporary data set and sequential requests. It does not exhaust every invalid field, concurrent race, browser difference, accessibility issue, or performance limit. I would describe exactly what passed, then maintain a risk-based manual matrix for the gaps.

**Show:** `backend/tests/api-smoke.cjs` and the route list in `docs/API.md`.

## 2. How would you demonstrate that a message is both sent and received, not merely accepted by the POST endpoint?

**Model answer:** Use two independent student tokens. Create a skill, request and accept an exchange, then send `POST /api/exchanges/:id/messages` as one student. Save the returned `message_id` and body, and issue `GET /api/exchanges/:id/messages` as the other student. Match the message ID and body in the GET result, then check `GET /api/messages` and the recipient's notification. A `201` alone proves only that the send request was accepted.

**Show:** The exchange/chat steps in `backend/tests/api-smoke.cjs` or repeat them manually in Postman.

## 3. What is the difference among `401`, `403`, `404`, and `409` in this API?

**Model answer:** `401` means authentication is missing, invalid, expired, or the account is unavailable. `403` means an authenticated user lacks the needed role, ownership, or participation. `404` means the record is absent or intentionally hidden by a visibility rule. `409` means a conflict or invalid workflow state, such as sending chat before acceptance or duplicating an open exchange. I would test both status and JSON error body.

**Show:** `backend/src/app.cjs`, `backend/src/http.cjs`, and controller branches.

## 4. How do you prevent one student's Postman work from corrupting another student's test?

**Model answer:** Each person should use unique account emails and save their own IDs and tokens in a private Postman environment. For automated runs, the smoke test creates random temporary accounts and removes records in a `finally` block; it should be run against a dedicated test database when existing data matters. Manual Postman writes persist, so a classroom session needs a cleanup/reset plan and should not use real user data.

**Show:** `backend/tests/api-smoke.cjs` cleanup logic and the Postman environment variables.

## 5. A POST returns `201` but the website still shows old data. What do you inspect first?

**Model answer:** Confirm the POST response and database record, then check `GET /api/sync/version`, the next frontend poll, and the follow-up list GET. The browser polls only while visible, and it may postpone a full render while an input is focused. I would also inspect the console and Network panel for a failed `loadState()` request. This separates persistence, API read, and UI refresh defects.

**Show:** `pollChanges()` in `frontend/src/main.js` and `sync_state` in the schema.

## 6. What can the jsdom UI smoke test prove, and what can it not prove?

**Model answer:** It can exercise DOM events, auth flow, persistence across a recreated tab session, People filters, message refresh, draft preservation, and presence of mobile navigation elements. It cannot reliably prove pixel layout, touch behavior, safe-area placement, or cross-browser rendering. I would run it as a fast regression check, then inspect a real narrow browser viewport and keyboard flow manually.

**Show:** `backend/tests/ui-smoke.cjs` and `frontend/src/styles.css`.

## 7. How would you test a concurrency risk around duplicate exchange requests?

**Model answer:** First verify the partial unique index exists in PostgreSQL. Then send two near-simultaneous `POST /api/exchanges` requests from the same student for the same active listing. Exactly one should create an open request and the other should return `409`; the database should contain one pending or accepted row for that sender and skill. A sequential Postman test is useful but does not fully exercise the race.

**Show:** `uq_exchange_requests_open` in `backend/database/database.sql`.

## 8. How would you prove the role boundary works after an admin changes a user's role or deactivates them?

**Model answer:** Save the user's JWT first, then have an admin change the account. Reuse the original token against a protected route. The middleware reloads the account every request, so a deactivated account should get `401`; a role change should alter what the same token can access, giving `403` on a newly forbidden route. This tests current authorization rather than trusting the token's original issuance.

**Show:** `backend/src/middleware/auth.cjs` and admin user update route.

## 9. What should a strong bug report contain for a failing API request?

**Model answer:** Include the branch or commit, base URL, account role, sanitized request method/path/body, relevant prior state, exact status and response JSON, expected result, and whether it reproduces locally and through ngrok. Do not include a real JWT, password, or database secret. For a stateful workflow, record the sequence that produced the current exchange or session status.

**Show:** The bug report template in `docs/roles/tester.md`.

## 10. How would you verify the public site without confusing a tunnel failure with an application failure?

**Model answer:** Check in layers: local `/api/health` on port 3000, ngrok's fixed URL, then Vercel's `/api/health` rewrite. If local succeeds but ngrok fails, inspect the tunnel; if ngrok succeeds but Vercel fails, inspect the rewrite/deployment. If health passes but a protected request fails, examine credentials and role. This narrows the fault before changing code.

**Show:** `vercel.json`, `backend/scripts/start-ngrok.cjs`, and `docs/README.md`.
