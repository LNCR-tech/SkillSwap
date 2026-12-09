# Architecture

SkillSwap uses a Vite frontend and an Express API with PostgreSQL. The API follows a practical MVC separation: routes bind URLs, controllers validate requests and enforce business rules, and models own SQL and database access. The frontend renders the browser views.

```text
SkillSwap/
├── backend/
│   ├── database/          PostgreSQL schema and verification
│   ├── scripts/           local launcher, admin bootstrap, test seed
│   ├── src/
│   │   ├── routes/        URL and HTTP method bindings
│   │   ├── controllers/   request validation and business flow
│   │   ├── models/        SQL queries and connection pool
│   │   ├── middleware/    JWT authentication
│   │   ├── app.cjs        Express composition and error responses
│   │   └── index.cjs      server startup
│   └── tests/             API and browser-flow smoke tests
├── frontend/
│   ├── src/               API client, page rendering, styles
│   ├── index.html
│   └── vite.config.js
├── docs/                   setup guide, ERD, and project plan
└── package.json            npm workspace commands
```

The browser calls `/api` through Vite's development proxy. Express authenticates protected requests, passes them to route handlers, and returns JSON. Controllers call model methods; model SQL is parameterized and uses PostgreSQL transactions where a workflow changes multiple records. Vite builds static frontend files into `frontend/dist/`.

The [API cheat sheet](API.md) lists every current route, request field, access rule, and response key. The [team cheat sheets](roles/README.md) trace each role's day-to-day work through this layout.

The frontend is plain JavaScript, split into modules: `state.js` owns page state, `api.js` makes HTTP requests, `data.js` maps API responses, `events.js` handles interactions, `sync.js` refreshes changed data, and `views/` renders pages. `main.js` composes these modules. Display preferences live in `preferences.js` and `features.css`. MVC refers to the backend organization rather than a separate client-side framework.
