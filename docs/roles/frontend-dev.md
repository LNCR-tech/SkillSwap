# Frontend Dev study guide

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

## Live updates and mobile behavior

`pollChanges()` asks `GET /api/sync/version` every two seconds while the tab is visible. When the version changes, it reloads data. It postpones a full rerender while someone is typing and preserves a conversation draft during chat refresh. Check this behavior when changing forms or messages.

The mobile bottom navigation shows five destinations. Other destinations are in **More**, and Notifications uses a floating button outside its own page. Check narrow screens after changing `shell()`, `navItems()`, or navigation CSS.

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
