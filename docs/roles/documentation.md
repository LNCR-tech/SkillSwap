# Documentation cheat sheet

## At a glance

| If someone asks... | Open... |
|---|---|
| How do I start the app? | [Root README](../../README.md), then [setup guide](../README.md) |
| How is it organized? | [Architecture](../architecture.md) and the routes/controllers/models |
| What API endpoints exist? | [API cheat sheet](../API.md), route files, and [Postman](../postman/README.md) |
| What data is stored? | [ERD](../ERD.md) and `backend/database/database.sql` |
| What was originally proposed? | [Project plan](../SkillSwap_Project_Plan.md), clearly marked historical where needed |
| What can a teammate test? | [Tester cheat sheet](tester.md) and smoke tests |

Keep the **current implementation** clear: Express API, PostgreSQL, Vite, plain JavaScript frontend, chat, reviews, calendar, circles, notifications, and two-second version polling. The older plan includes technology and scope statements from an earlier stage; verify each claim before reusing it.

## What you own

Make the project understandable and runnable for a new teammate. Keep setup steps, architecture, API examples, database diagrams, and test instructions aligned with the current code. Distinguish implemented behavior from ideas in the older project plan.

## Read these sources in order

1. [Repository README](../../README.md) — entry point and quick start.
2. [Setup guide](../README.md) and [architecture](../architecture.md) — current commands and folder layout.
3. [Routes](../../backend/src/routes/) and [Postman collection](../postman/SkillSwap.postman_collection.json) — current API paths, methods, and examples.
4. [Controllers](../../backend/src/controllers/) and [HTTP helpers](../../backend/src/http.cjs) — body fields, permissions, response shapes, and errors.
5. [Database script](../../backend/database/database.sql) and [ERD](../ERD.md) — implemented tables and relationships.
6. [Frontend pages](../../frontend/src/main.js) and [tests](../../backend/tests/) — visible behavior and checked workflows.
7. [Project plan](../SkillSwap_Project_Plan.md) — historical requirements and proposed ideas. Its original folder tree and MVP scope are not the current implementation.

The application's `student`, `moderator`, and `admin` roles are different from the four development assignments in these guides.

### Documentation map

| File | Audience | Keep current with |
|---|---|---|
| `README.md` | First-time visitor | Workspace layout, three-step quick start, guide links |
| `docs/README.md` | Local operator | PostgreSQL, environment, run/test commands, LAN/ngrok |
| `docs/architecture.md` | Developer | Frontend/backend split and MVC responsibilities |
| `docs/API.md` | API user, tester, backend dev | Every method/path, role, body, response, status rules |
| `docs/ERD.md` | Database learner | Tables, keys, optional relationships, notes |
| `docs/postman/*` | Manual API tester | Importable requests, variables, login script |
| `docs/roles/*` | Team members | Current code paths, commands, checklists |
| `docs/SkillSwap_Project_Plan.md` | Project history | Original proposal; do not treat as live API specification |

## Establish the source of truth

For an endpoint, verify its route, controller, model query, and test before describing it. For a page, verify its rendering function, event handler, API call, and CSS. For a database fact, verify the SQL script. The ERD is a teaching view; `sync_state` is an infrastructure table used for refresh and is described in its notes.

Example evidence trail for People search:

```text
frontend/src/main.js: peoplePath() and refreshPeople()
→ backend/src/routes/core.cjs: GET /users
→ backend/src/controllers/core.cjs: getUsers
→ backend/src/models/core.cjs: parameterized query
→ backend/tests/api-smoke.cjs: name/year/course checks
```

### Source priority when prose disagrees

1. **Observed behavior and tests:** run the endpoint/UI flow to see what actually happens.
2. **Executable implementation:** route registration, controller validation, model SQL, schema constraints, frontend event code.
3. **Current guides:** setup, API, architecture, ERD, Postman.
4. **Historical plan:** intent and earlier proposal. Mark differences instead of silently copying them.

If a live test differs from code expectations, report it rather than changing documentation to guess at the cause.

## Keep these documents together

| If this changes | Update |
|---|---|
| Setup command, port, environment variable | Root README, setup guide, relevant role guide |
| API path, body, response, role rule | Postman collection, setup/API text, backend and tester guides |
| Table, key, trigger, or index | ERD and database notes |
| Page or navigation | Frontend guide and user-facing setup text |
| Test behavior | Tester guide and any documented acceptance steps |

Write API examples with the method, path, required role, sample request, success response, and likely `400`/`401`/`403`/`404`/`409` outcomes. Use sample IDs and accounts; never copy live database passwords or tokens into tracked files.

### API change checklist

For each added or changed route:

1. Read the route file for the exact method and path. `app.get('/api/...')` is public only when registered before authentication; other `api.*` routes use the protected router.
2. Read the controller for required/optional fields, type and length rules, role/ownership checks, success status, and top-level response key.
3. Read the model and schema for unique constraints, foreign keys, defaults, result limits, and transaction effects.
4. Update exactly one row or section in [API.md](../API.md), keeping its route count accurate.
5. Update the matching [Postman request](../postman/SkillSwap.postman_collection.json) and environment variable when needed.
6. Verify a success case and a failure case with the tester; link to a smoke test if it covers the route.
7. Update the relevant role guide and user-facing setup guide if behavior or commands changed.

### Database and ERD checklist

| Schema change | Documentation action |
|---|---|
| New table or FK | Add entity and cardinality to ERD; link from API feature description. |
| Changed enum/check | Update valid values and boundary examples in API and tester sheets. |
| Trigger | Explain when it fires and its user-visible effect; distinguish polling from push. |
| New index | Note performance purpose if it matters to a developer. |
| Migration/setup change | Update the copyable command and prerequisite in setup guide. |

`sync_state` is an infrastructure table without a foreign-key link to the 12 application tables. The ERD explains it in notes rather than forcing an unrelated edge into the diagram.

### Copyable example pattern

```text
POST /api/skills
Access: student bearer token
Body: {"title":"Arduino basics","description":"I can teach sensor wiring.","category":"Engineering","type":"offer"}
Success: 201 {"skill": {...}}
Errors to check: 400 invalid fields, 401 no token, 403 wrong role, 404 unknown category
Source: backend/src/routes/core.cjs → controllers/core.cjs → models/core.cjs
```

Keep example values synthetic and make clear which fields are required. Do not promise a particular generated ID or timestamp.

### Verification commands

```bash
npm run build
npm run test:api
npm run test:ui
git diff --check
```

The tests require the API and database; `test:ui` also builds the frontend. Check relative Markdown links after moving files, review the rendered tables and Mermaid diagram, and compare route counts against the three route files. A docs-only edit does not require rerunning app tests unless it changes a script or the documented behavior is uncertain.

### Common documentation drift

| Drift | Correct approach |
|---|---|
| Calling v1.1 features “future” | Check current routes and UI; chat, reviews, calendar, and circles are implemented. |
| Treating the original folder tree as current | Link to `backend/`, `frontend/`, and `docs/`. |
| Listing a database field as an API field | Check the controller's response projection and frontend mapping. |
| Saying updates are instant push | Describe two-second `/sync/version` polling in visible tabs. |
| Posting real credentials | Use `.env.example` placeholders; keep `backend/.env` ignored. |

## Study exercises

1. Pick `POST /api/exchanges` and build a one-page API reference from the route, controller, model, and API smoke test.
2. Compare the project plan's original folder tree with [architecture.md](../architecture.md). Explain which is current and which is historical.
3. Verify every command in the setup guide from the repository root, including `npm run build`, `npm run test:api`, and `npm run test:ui` with the required services running.
4. Follow the database notification and sync triggers. Explain them in plain language without promising instant push updates; the browser checks for changes every two seconds.

## Before handing off a change

- Check links and paths after moving files.
- Make commands copyable from the repository root and state prerequisites.
- Mark planned features clearly; do not describe them as implemented.
- Ask the developer or tester to confirm behavior when the code and prose disagree.
- Include the commit or branch used to verify screenshots and examples.
