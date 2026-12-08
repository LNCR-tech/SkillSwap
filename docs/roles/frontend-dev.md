# Frontend Dev cheat sheet

## At a glance

| Question | Answer |
|---|---|
| Framework? | Plain JavaScript modules bundled by Vite; no React or client router. |
| Entry point? | `frontend/index.html` loads `frontend/src/main.js` into `#app`. |
| API caller? | `frontend/src/api.js` prefixes paths with `/api` and attaches the JWT. |
| Where is UI state? | One `state` object near the top of `main.js`. |
| How do pages change? | `state.page` selects a page function; `render()` replaces app markup. |
| How are events handled? | Document-level click/input/change/submit listeners and `data-action` attributes. |
| How do new records appear? | `pollChanges()` checks `/sync/version` every two seconds while visible. |
| Main checks? | `npm run build` and `npm run test:ui` with the API running. |

## What you own

Build and maintain the browser experience: login and registration, student pages, staff pages, responsive navigation, forms, notifications, messages, and automatic refresh. The frontend is plain JavaScript with Vite, HTML, and CSS. It does not use a client-side MVC framework.

## Run and inspect

From the repository root:

```bash
npm install
npm run dev
```

The website opens at `http://localhost:5173`; Vite proxies `/api` to the Express server on port `3000`. PostgreSQL and `backend/.env` must be configured for the API to start. Run `npm run build` to check that the frontend bundles. Run `npm run test:ui` while the API is running to exercise the browser flow with jsdom.

## Read these files in order

1. [`frontend/index.html`](../../frontend/index.html) — the `#app` mount point.
2. [`frontend/src/api.js`](../../frontend/src/api.js) — `fetch`, JSON errors, bearer token, and tab-scoped `sessionStorage`.
3. [`frontend/src/main.js`](../../frontend/src/main.js) — application state, data loading, page markup, event handlers, and polling.
4. [`frontend/src/styles.css`](../../frontend/src/styles.css) — visual rules and mobile layout.
5. [`frontend/vite.config.js`](../../frontend/vite.config.js) — dev server, proxy, and allowed hosts.
6. [UI smoke flow](../../backend/tests/ui-smoke.cjs) — examples of DOM interactions and expected behavior.

## How a page works

`loadState()` calls `/auth/me` and the relevant API endpoints, then maps database field names into UI objects. The `state` object holds the active page, search filters, modal, messages, notifications, and fetched records. Page functions such as `peoplePage()`, `messagesPage()`, and `groupsPage()` return HTML. `render()` puts the selected page into `#app`. Document-level click, input, change, and submit handlers respond to `data-action` attributes and form IDs.

For example, People search follows this path:

```text
Search input or filter → state.peopleQuery / peopleYear / peopleCourse
→ peoplePath() → GET /api/users?name=...&year=...&course=...
→ state.people → peopleResults() → #people-results
```

The `safe()` helper escapes data inserted into HTML strings. Use it when displaying user-provided text. Keep API calls in `api.js` or through its `api()` helper so token and error behavior stay consistent.

### Page lookup

| UI area | Render function(s) in `main.js` | Main API data |
|---|---|---|
| Login/register | `authPage()` | `/auth/login`, `/auth/register`, `/auth/me` |
| Dashboard | `dashboardPage()`, `staffDashboard()` | Skills, exchanges, stats |
| Discover/My Skills | `discoverPage()`, `mySkillsPage()`, `skillCard()` | `/skills`, `/categories` |
| Exchanges | `exchangesPage()`, `staffExchangesPage()` | `/exchanges` |
| People | `peoplePage()`, `peopleResults()` | `/users?name=&year=&course=` |
| Messages | `messagesPage()`, `conversations()`, `messageBubble()` | `/messages`, exchange messages |
| Notifications | `notificationsPage()` and floating bell in `shell()` | `/notifications` |
| Calendar | `calendarPage()`, `sessionCard()` | `/calendar`, session actions |
| Study circles | `groupsPage()`, `groupDetailPage()`, `groupCard()` | `/groups`, members, messages |
| Staff/Admin | `moderationPage()`, `adminPage()` | Reports, stats, admin users |

### State lookup

| State fields | Meaning | Check when changing |
|---|---|---|
| `authenticated`, `userId`, `role`, `authMode` | Session and active account | Login, registration, logout, expired token |
| `page`, `modal`, `mobileMenuOpen` | Navigation and overlays | Back actions, focus, mobile layout |
| `skills`, `exchanges`, `groups`, `sessions` | Mapped API records | Field names and empty lists |
| `peopleQuery`, `peopleYear`, `peopleCourse` | Server-side People filters | Combined filters and stale requests |
| `selectedConversationId`, `chatDrafts` | Inbox selection and unsent text | Automatic refresh during typing |
| `notifications`, `syncVersion` | New activity and polling | Read state, badges, refresh timing |

### Common change recipe

1. Find the page function and its markup. Keep all untrusted strings escaped with `safe()`.
2. Find the relevant `data-action` case or form ID in the delegated event handlers.
3. Confirm the endpoint, field names, role rule, and response in the [API cheat sheet](../API.md).
4. Update `loadState()` mapping if the API returns new data. Keep frontend display objects separate from raw database names.
5. Update `styles.css` at desktop and mobile breakpoints. The mobile navigation rules are near the end of the file.
6. Build, run the UI smoke test, then check the actual browser at narrow and wide widths.

## Live updates and mobile behavior

`pollChanges()` asks `GET /api/sync/version` every two seconds while the tab is visible. When the version changes, it reloads data. It postpones a full rerender while someone is typing and preserves a conversation draft during chat refresh. Check this behavior when changing forms or messages.

The mobile bottom navigation shows five destinations. Other destinations are in **More**, and Notifications uses a floating button outside its own page. Check narrow screens after changing `shell()`, `navItems()`, or navigation CSS.

### API calls made by common interactions

| Interaction | Request | What to expect |
|---|---|---|
| Sign in | `POST /api/auth/login` | Store `token` in tab `sessionStorage`, then `loadState()`. |
| Save profile | `PUT /api/profile` | `save()` closes modal, reloads state, shows toast. |
| Create/edit listing | `POST /api/skills` or `PUT /api/skills/:id` | Full title, description, category, type body. |
| Request an exchange | `POST /api/exchanges` | Student cannot request own listing. |
| Search People | `GET /api/users` | 180 ms input debounce; year/course changes refresh immediately. |
| Send chat message | `POST /api/exchanges/:id/messages` | Clears the saved draft only after a successful response. |
| Mark notifications read | `PATCH /api/notifications/:id/read` or `POST /api/notifications/read-all` | Read state refreshes from API. |
| Create circle/session | `POST /api/groups`, then optional session endpoint | New ID selects the created circle. |

### Debug checklist

| Symptom | First place to look |
|---|---|
| `Cannot reach SkillSwap` | API process, PostgreSQL, Vite proxy, `GET /api/health`. |
| Page reloads to login | Missing/expired JWT in `sessionStorage`; inspect `/auth/me` response. |
| UI has stale data | `/sync/version`, active tab visibility, `pollChanges()`, `loadState()`. |
| Search result looks old | Debounced `refreshPeople()` checks the original query before updating the DOM. |
| A form loses input | Check whether a full `render()` runs while focused; preserve drafts or delay rerender. |
| Mobile bar overflows | `.bottom-nav`, `.mobile-link`, safe-area padding, 700 px media rules. |

## Study exercises

1. Trace login from the auth form submit handler to `api('/auth/login')`, `setToken()`, `loadState()`, and `render()`. Explain what happens after a `401`.
2. Find the markup and event handler for a skill listing. Identify the request body sent when a student creates one.
3. Trace a new chat message through `/sync/version`, `pollChanges()`, `loadState()`, and the Messages page. Explain why an unsent draft survives.
4. Open the website at desktop and mobile widths. Check the five-tab bottom bar, More menu, and floating Notifications button.

## Before handing off a change

- Confirm the backend endpoint and JSON fields with the backend developer.
- Check loading, empty, error, and expired-session states.
- Check keyboard use, labels, focus, and mobile width.
- Run `npm run build` and `npm run test:ui`; report any test setup problem separately from a code failure.
- Tell the tester which page, role, and data state changed. Tell Documentation if user-facing steps or screenshots need updating.
