# Documentation study guide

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

## Keep these documents together

| If this changes | Update |
|---|---|
| Setup command, port, environment variable | Root README, setup guide, relevant role guide |
| API path, body, response, role rule | Postman collection, setup/API text, backend and tester guides |
| Table, key, trigger, or index | ERD and database notes |
| Page or navigation | Frontend guide and user-facing setup text |
| Test behavior | Tester guide and any documented acceptance steps |

Write API examples with the method, path, required role, sample request, success response, and likely `400`/`401`/`403`/`404`/`409` outcomes. Use sample IDs and accounts; never copy live database passwords or tokens into tracked files.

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
