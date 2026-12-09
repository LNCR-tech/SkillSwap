# SkillSwap

A responsive student skill exchange website backed by Express and PostgreSQL. Accounts, listings, exchanges, reporting, chat, reviews, sessions, study circles, and notifications are saved in the database.

## Run locally

```bash
npm install
npm run dev
```

Run the commands from the repository root. `npm run dev` starts the Express API (if port `3000` is not already running) and the Vite dev server together. You can also run `npm run dev:api` and `npm run dev:web` in separate terminals. Open the local URL printed by Vite, register a student account, and start sharing skills. New accounts begin with empty data. `npm run build` creates a static production bundle in `frontend/dist/`. See [the architecture guide](architecture.md) for the MVC folder structure.

The [team cheat sheets](roles/README.md) explain the Frontend Dev, Backend Dev, Tester, and Documentation assignments. The [API cheat sheet](API.md) lists all current endpoints.

The [sample defense question bank](defense/README.md) has role-specific and whole-system questions with model answers.

## PostgreSQL database

The [database setup](../backend/database/database.sql) creates `skillswap_db` and its `skillswap_schema`, including tables for exchange chat, reviews, sessions, study circles, memberships, notifications, and change tracking. PostgreSQL 18 is installed locally; connect in pgAdmin 4 with host `127.0.0.1`, port `5432`, maintenance database `skillswap_db`, and username `postgres`. Enter the local PostgreSQL password when prompted.

To create or update the tables from a terminal, run:

```powershell
npm run db:apply
```

The command reads `backend/.env` and applies the schema without displaying the database password.

To verify the expansion without leaving test data behind:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -h 127.0.0.1 -U postgres -d skillswap_db -v ON_ERROR_STOP=1 -f backend/database/verify_expansion.sql
```

## Backend API

The Express API stores accounts, profiles, listings, exchanges, reports, chat messages, reviews, sessions, and study circles in PostgreSQL. Copy [backend/.env.example](../backend/.env.example) to `backend/.env`, set the local PostgreSQL password, and generate a random `JWT_SECRET` of at least 32 characters. The `.env` file is ignored by Git.

Start the API in a separate terminal:

```bash
npm run dev:api
```

`GET http://127.0.0.1:3000/api/health` checks both the server and database. Register with `POST /api/auth/register` or sign in with `POST /api/auth/login`; send the returned JWT as `Authorization: Bearer <token>` on protected requests. Registration always creates a student. To create the first administrator, set `ADMIN_EMAIL`, `ADMIN_NAME`, and `ADMIN_PASSWORD` in your terminal environment and run `node backend/scripts/bootstrap-admin.cjs`.

The API includes exchange chat and reviews, calendar sessions, group memberships and chat, notifications, student name search, and a bulk message endpoint. `GET /api/sync/version` gives the website a cheap way to detect database changes. `npm run test:api` runs an end-to-end API smoke flow against the configured database and removes its test records afterward. API requests enforce role, ownership, and status rules server-side.

For manual API testing, import the [Postman collection and local environment](postman/README.md).

The Vite dev server proxies `/api` to the backend. The website loads its records from PostgreSQL and sends form and status changes through that proxy. The People page searches by name, year, and course and shows each student's rating and a Message button. Students can add a profile photo. Messages combines direct conversations and exchange chats in a searchable inbox with All, Unread, and Favorites filters. On mobile, the chat list opens a separate conversation view. Settings offers font size, reduced motion, and higher contrast. The top bar shows only search, notifications, and the profile avatar; desktop Settings and Sign out are at the bottom of the sidebar. On mobile, the bottom bar has five destinations and Settings and Sign out sit under More. An open tab checks for changes every two seconds and refreshes new data automatically; it preserves text being typed. Sign in persists for the browser tab; signing out clears the session token. Run `npm run test:api` for the API flow and `npm run test:ui` for the website persistence and live refresh flow. Both tests remove their own records afterward.

## Local network (LAN) testing

Keep PostgreSQL and `npm run dev` running (or `npm run dev:api` + `npm run dev:web`). Vite binds to `0.0.0.0:5173` and proxies `/api` to the local Express server, so other devices on the same Wi-Fi/network only need access to port `5173` (or `4173` when using `npm run build` and `npm run preview`).

On the host PC, find the Wi-Fi/Ethernet IPv4 address with `ipconfig` (or use the `Network:` URL printed by Vite), then open `http://<host-lan-ip>:5173/` or `http://<hostname>.local:5173/` from another device on the same network. If devices cannot connect, ensure Windows Defender Firewall allows inbound TCP connections for Node.js / port `5173` on your current network profile (`Public` or `Private`).

## Vercel frontend with ngrok API

The repository's [Vercel configuration](../vercel.json) builds `frontend/dist` and rewrites `/api/*` to `https://handprint-reload-ungodly.ngrok-free.dev/api/*`. The browser stays on the Vercel website URL while Vercel forwards API requests to the fixed ngrok domain. The frontend code still uses relative `/api` calls.

To serve that API, keep PostgreSQL and `npm run dev:api` running, then start the tunnel under the same ngrok account with its assigned domain:

```bash
npm run tunnel:api
```

The script checks API health, detects an already running tunnel, and starts `ngrok http 3000 --url https://handprint-reload-ungodly.ngrok-free.dev` when needed. Keep its terminal open. Verify `https://handprint-reload-ungodly.ngrok-free.dev/api/health` before testing Vercel. Keep this ngrok domain pointed at port `3000`; running `ngrok http 5173` on the same dev domain would send Vercel's API requests to the website instead. The domain remains the same on restart, but the API is unavailable whenever the local backend, database, computer, or tunnel stops.
