# Frontend developer: hard defense questions and answers

## 1. Why use plain JavaScript and Vite instead of a frontend framework? What does the team give up?

**Model answer:** Vite bundles and serves the plain JavaScript modules, while `frontend/src/main.js` owns page state, rendering, and delegated events. This keeps the current app small and avoids framework setup. The tradeoff is that we manage render timing, state consistency, and DOM updates ourselves; a large feature set would make this single file harder to maintain. The backend's MVC layout does not imply a client-side MVC framework.

**Show:** `frontend/index.html`, `frontend/src/main.js`, and `frontend/vite.config.js`.

## 2. Trace a login from the form to a protected API request. Where is the token stored?

**Model answer:** The login handler calls `POST /api/auth/login` through the `api()` helper. On success it stores the JWT in `sessionStorage` under `skillswap-token`, then `loadState()` calls `GET /api/auth/me` and the page data endpoints. The helper prefixes paths with `/api` and adds `Authorization: Bearer <token>`. The token is scoped to the browser tab's session rather than durable account storage; JavaScript access to it also means XSS prevention matters.

**Show:** `frontend/src/api.js` and the auth submit handler in `frontend/src/main.js`.

## 3. The panel says “your chat is real time.” Is that technically accurate?

**Model answer:** The UI is automatically refreshed, but it does not use WebSockets or server push. PostgreSQL writes bump a sync version; the visible browser tab checks `GET /api/sync/version` every two seconds. When the version changes, the frontend reloads data and updates the view. This has a delay of up to roughly a polling interval plus network time, so “near-live polling” is more precise than “instant real time.”

**Show:** `pollChanges()` in `frontend/src/main.js` and `sync_state` triggers in `backend/database/database.sql`.

## 4. Why does an incoming message not erase a half-written reply?

**Model answer:** The draft is saved in `state.chatDrafts` as the student types. When polling detects a change while the chat input is focused, the app reloads the data but updates the message list directly and postpones the full render. A later render restores the input value from the saved draft. The UI smoke test explicitly sends a reply from another account and checks that the draft remains.

**Show:** `pollChanges()`, the message input handler, and `backend/tests/ui-smoke.cjs`.

## 5. How do you stop an older search response from overwriting newer People filters?

**Model answer:** Text input is debounced for 180 ms. `refreshPeople()` records the requested `peoplePath()` and, after the response arrives, compares it with the current path and page before writing results. If the user changed the name, year, or course while the request was in flight, that old result is discarded. The backend still applies the combined filters and excludes the caller.

**Show:** `refreshPeople()` in `frontend/src/main.js` and `getUsers` in `backend/src/controllers/core.cjs`.

## 6. Why does `loadState()` combine public skills with “my skills”?

**Model answer:** A student browsing `GET /api/skills` sees active public listings, while `GET /api/skills?mine=1` also returns that student's hidden or archived own listings. The frontend merges both arrays by `skill_id` before mapping them into display objects, so an active own skill is not duplicated and management still shows its status. This is a presentation decision built on two different API visibility rules.

**Show:** `loadState()` and `listSkills()` in `backend/src/models/core.cjs`.

## 7. How do you prevent user-supplied text from becoming executable HTML?

**Model answer:** The frontend builds many pages with HTML strings, so untrusted names, titles, descriptions, and messages must pass through `safe()` before interpolation. JSON encoding from the API alone does not make inserted HTML safe. A reviewer should check every new interpolation, especially attributes and chat content; a missing escape could lead to cross-site scripting and token theft from `sessionStorage`.

**Show:** `safe()` and page render functions in `frontend/src/main.js`.

## 8. Explain the mobile navigation change and how you verified it.

**Model answer:** On narrow screens the bottom bar has five destinations, with remaining pages behind More, and Notifications is available through a floating bell. The layout rules use the mobile breakpoint and safe-area padding to avoid overflow near device edges. The UI smoke test checks the five links and floating button in the DOM, but a real phone-width browser check is still needed for visual overflow, touch targets, and safe areas.

**Show:** `shell()` and `navMarkup()` in `frontend/src/main.js`, mobile rules in `frontend/src/styles.css`, and `backend/tests/ui-smoke.cjs`.

## 9. Why can a successful API call still appear to “fail” in the interface?

**Model answer:** The frontend often calls `loadState()` after a mutation. The write may succeed while a later read fails, which can prevent the success toast or updated view from appearing. I would inspect the Network panel for the mutation status and subsequent GET requests, then compare database state before retrying a non-idempotent action. This is also why a UI symptom should not be diagnosed from the toast alone.

**Show:** `save()` and `loadState()` in `frontend/src/main.js`.

## 10. What happens when the API returns `401` during automatic refresh?

**Model answer:** `pollChanges()` clears the token, marks the session unauthenticated, and renders the auth view. The API helper preserves the HTTP status on its thrown error, allowing that branch to distinguish expiration or deactivation from a general network error. The server verifies the JWT and reloads the account on each protected request, so disabling an account takes effect even before the one-hour token expires.

**Show:** `frontend/src/api.js`, `pollChanges()`, and `backend/src/middleware/auth.cjs`.
