# SkillSwap

SkillSwap is a student skill exchange website with an Express API and PostgreSQL database.

## Project layout

- [`backend/`](backend/) — Express routes, controllers, models, database setup, scripts, and API tests.
- [`frontend/`](frontend/) — Vite website, page rendering, styles, and API client.
- [`docs/`](docs/) — setup guide, ERD, and project plan.

## Quick start

1. Run `npm install` from this folder.
2. Copy `backend/.env.example` to `backend/.env` and set the database password and JWT secret.
3. Run `npm run dev` to start the API and website together.

For the Vercel site's fixed API tunnel, keep the API running and use `npm run tunnel:api`.

See the [full setup guide](docs/README.md) for PostgreSQL setup, test commands, and remote testing.

Import the [Postman collection and local environment](docs/postman/README.md) to test the API.

New team members can use the [detailed role cheat sheets](docs/roles/README.md) for Frontend Dev, Backend Dev, Tester, and Documentation. The [API cheat sheet](docs/API.md) lists every endpoint.
