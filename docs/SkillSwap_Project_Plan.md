# SkillSwap — Student Skill Exchange System

**Project Plan | Version 1.1 (MVP + expansion roadmap)**  
**Team:** Four members  
**Project type:** Web-based software application  
**Reference:** Complete Backend Development Tutorial — School Management Backend

## 1. Project overview

SkillSwap is a web-based platform where students publish skills they can teach, discover skills they want to learn, and arrange knowledge exchanges with other students without monetary transactions. The application manages accounts, skill listings, exchange requests, and exchange history. Learning sessions are arranged manually outside the system.

Example: Student A can teach Arduino programming and wants to learn AutoCAD. Student B can teach AutoCAD and wants to learn Arduino programming. Student A sends an exchange request; Student B accepts it; both arrange their session and record its completion.

## 2. Objectives

- Implement secure registration, login, and logout.
- Enable students to create, read, update, and delete their skill listings.
- Allow students to search for offered and requested skills.
- Manage exchange requests, acceptance, rejection, cancellation, and completion.
- Provide student, moderator, and administrator permissions.
- Apply MVC architecture, PostgreSQL, REST APIs, bcrypt password hashing, JWT authentication, role-based authorization, and Postman testing.

## 3. Group member roles

These are system demonstration roles, not separate development assignments.

| Member | System role | Responsibility during demonstration |
|---|---|---|
| Member 1 | Administrator (`admin`) | Manage users, roles, account status, and system records. |
| Member 2 | Moderator (`moderator`) | Review reports and moderate skill listings. |
| Member 3 | Student A (`student`) | Publish skills and initiate an exchange request. |
| Member 4 | Student B (`student`) | Publish skills and respond to an exchange request. |

There are three distinct system roles and four demonstration accounts. Student A and Student B have identical permissions: either can teach, learn, initiate requests, and respond to received requests. Public registration always creates a student account; privileged roles are assigned through a trusted administrator, with the first administrator provisioned manually in the local database.

## 4. Functional requirements

| Function | Admin | Moderator | Student |
|---|:---:|:---:|:---:|
| Log in and view own account | Yes | Yes | Yes |
| Browse active skill listings | Yes | Yes | Yes |
| Manage own student profile | No | No | Yes |
| Create, edit, and remove own skill listings | No | No | Yes |
| Send and respond to exchange requests | No | No | Yes |
| Cancel or complete eligible own exchanges | No | No | Yes |
| View own exchange history | No | No | Yes |
| Report inappropriate listings | No | No | Yes |
| Review and resolve reports | Yes | Yes | No |
| Hide inappropriate listings | Yes | Yes | No |
| Monitor all exchange records | Yes | Yes | No |
| Manage account status and roles | Yes | No | No |
| View system-wide statistics | Yes | No | No |

### 4.1 Administrator

View registered users, activate or deactivate accounts, assign roles, monitor listings and transactions, review reports, and view system statistics.

### 4.2 Moderator

Review reported listings, hide inappropriate listings, resolve reports, and monitor exchange activity. Moderators cannot assign roles or manage user accounts.

### 4.3 Student

Register, log in, manage personal profile, publish offered and wanted skills, search listings, manage own posts, send and respond to exchanges, report inappropriate listings, and view exchange history.

## 5. Scope and limitations

### Included in the first working version (MVP)

- User authentication and role-based access.
- Student profiles and skill categories.
- Skill listing CRUD and basic search/filtering.
- Manual exchange requests and status updates.
- Reporting and moderation.
- Basic dashboards backed by actual database records.

### Excluded from the MVP

- Hardware and sensors.
- AI recommendations or automatic skill matching.
- Video calls and learning-session hosting.
- Payment processing, file uploads, and email notifications.
- External service APIs.

Chat, optional ratings, a session calendar, and group study circles are **not** in the MVP but are planned as the v1.1 expansion (§21).

In the MVP, students arrange learning sessions manually; the v1.1 calendar (§21.3) moves scheduling into the system. The application records the exchange rather than conducting the session. Tailwind CDN styling, if used, requires an internet connection; core application functions do not require external APIs.

## 6. Technology stack

| Component | Technology |
|---|---|
| Code editor | Visual Studio Code |
| Frontend | HTML, CSS, JavaScript |
| Styling | Tailwind CSS |
| Runtime | Node.js |
| Backend | Express.js 5 |
| Database | PostgreSQL |
| Database administration | pgAdmin |
| Database driver | pg |
| Authentication | jsonwebtoken (JWT) |
| Password hashing | bcryptjs |
| Configuration | dotenv |
| Cross-origin middleware | cors |
| Development server | nodemon |
| API testing | Postman |
| Architecture | MVC-style REST API |
| Version control | Git / GitHub |

The technology choices follow the instructor's backend tutorial. Use CommonJS modules (`require`, `module.exports`).

## 7. System architecture

```mermaid
flowchart TD
    A[Administrator] --> F[Frontend: HTML / CSS / JavaScript]
    M[Moderator] --> F
    S[Students] --> F
    F <-->|HTTP / JSON| R[Express API Routes]
    R --> G[Authentication and Role Middleware]
    G --> C[Controllers: validation and business logic]
    C --> MD[Models: parameterized SQL queries]
    MD <--> DB[(PostgreSQL: skillswap_db)]
```

Public endpoints, such as registration and login, do not require a JWT. Protected endpoints verify the token and check role and record ownership before executing business logic.

## 8. Database design

- Database: `skillswap_db`
- Schema: `skillswap_schema`
- Six MVP tables (eleven with the v1.1 expansion, §21.4)
- PK = primary key; FK = foreign key
- All primary keys are integer identity columns.

### 8.1 `app_users`

| Column | Type | Constraint / purpose |
|---|---|---|
| user_id | INTEGER | PK, generated identity |
| full_name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(150) | UNIQUE, NOT NULL; normalized to lowercase |
| password_hash | TEXT | NOT NULL |
| role | VARCHAR(20) | NOT NULL, default `student`; admin/moderator/student |
| is_active | BOOLEAN | NOT NULL, default TRUE |
| created_at | TIMESTAMPTZ | NOT NULL, default CURRENT_TIMESTAMP |

### 8.2 `student_profiles`

| Column | Type | Constraint / purpose |
|---|---|---|
| profile_id | INTEGER | PK, generated identity |
| user_id | INTEGER | FK to app_users, UNIQUE, NOT NULL |
| course | VARCHAR(100) | NOT NULL |
| year_level | INTEGER | NOT NULL, positive |
| bio | TEXT | Optional |

### 8.3 `categories`

| Column | Type | Constraint / purpose |
|---|---|---|
| category_id | INTEGER | PK, generated identity |
| category_name | VARCHAR(100) | UNIQUE, NOT NULL |

Sample categories: Programming, Engineering, Design, Mathematics, Communication, Multimedia.

### 8.4 `skill_posts`

| Column | Type | Constraint / purpose |
|---|---|---|
| skill_id | INTEGER | PK, generated identity |
| user_id | INTEGER | FK to app_users, NOT NULL |
| category_id | INTEGER | FK to categories, NOT NULL |
| title | VARCHAR(100) | NOT NULL |
| description | TEXT | NOT NULL |
| post_type | VARCHAR(20) | NOT NULL; `offer` or `request` |
| status | VARCHAR(20) | NOT NULL, default `active`; active/hidden/archived |
| created_at | TIMESTAMPTZ | NOT NULL, default CURRENT_TIMESTAMP |

### 8.5 `exchange_requests`

| Column | Type | Constraint / purpose |
|---|---|---|
| request_id | INTEGER | PK, generated identity |
| sender_id | INTEGER | FK to app_users, NOT NULL |
| receiver_id | INTEGER | FK to app_users, NOT NULL |
| skill_id | INTEGER | FK to skill_posts, NOT NULL; target listing |
| offered_skill_id | INTEGER | FK to skill_posts, optional; sender's offered skill |
| message | TEXT | Optional |
| status | VARCHAR(20) | NOT NULL, default `pending`; pending/accepted/rejected/cancelled/completed |
| created_at | TIMESTAMPTZ | NOT NULL, default CURRENT_TIMESTAMP |

### 8.6 `reports`

| Column | Type | Constraint / purpose |
|---|---|---|
| report_id | INTEGER | PK, generated identity |
| reporter_id | INTEGER | FK to app_users, NOT NULL |
| skill_id | INTEGER | FK to skill_posts, NOT NULL |
| reason | TEXT | NOT NULL |
| status | VARCHAR(20) | NOT NULL, default `pending`; pending/resolved/dismissed |
| created_at | TIMESTAMPTZ | NOT NULL, default CURRENT_TIMESTAMP |

### 8.7 Entity relationship diagram

```mermaid
erDiagram
    APP_USERS ||--o| STUDENT_PROFILES : has
    APP_USERS ||--o{ SKILL_POSTS : publishes
    CATEGORIES ||--o{ SKILL_POSTS : classifies
    APP_USERS ||--o{ EXCHANGE_REQUESTS : sends
    APP_USERS ||--o{ EXCHANGE_REQUESTS : receives
    SKILL_POSTS ||--o{ EXCHANGE_REQUESTS : targets
    SKILL_POSTS o|--o{ EXCHANGE_REQUESTS : offered_in
    APP_USERS ||--o{ REPORTS : submits
    SKILL_POSTS ||--o{ REPORTS : receives
```

Preserve exchange history by archiving a removed listing rather than physically deleting it once referenced. Deactivate accounts instead of deleting accounts with historical transactions. These are proposed integrity rules for the MVP.

## 9. Exchange workflow and rules

```mermaid
flowchart TD
    A[Register or log in] --> B[Student dashboard]
    B --> C[Publish or discover a skill]
    C --> D[Send exchange request]
    D --> E[Pending]
    E -->|Receiver accepts| F[Accepted]
    E -->|Receiver rejects| G[Rejected]
    E -->|Sender cancels| H[Cancelled]
    F --> I[Manually arrange learning session]
    I -->|Participant records completion| J[Completed]
    F -->|Participant cancels| H
```

- Only students can create exchange requests.
- A student cannot send a request to themselves.
- The receiver is derived from the target listing owner, not trusted from a client-supplied ID.
- An optional offered skill must belong to the sender and be an active offer.
- Only the receiver can accept or reject a pending request.
- The sender can cancel a pending request. Either participant can cancel an accepted request or record completion after a session.
- Only pending or accepted requests may be cancelled; only accepted requests may be completed.
- Rejected, cancelled, and completed requests are terminal states.
- Prevent duplicate open requests from the same sender for the same listing.
- Hidden or archived listings cannot receive new exchanges.
- Students may read only their own sent or received exchanges.
- An offer listing means the owner can teach; a request listing means the owner wants to learn. The optional reciprocal offer is not required for a one-way learning session.

## 10. Proposed API endpoints

Base URL for local development: `http://127.0.0.1:3000`

| Method | Endpoint | Access / function |
|---|---|---|
| GET | `/api/health` | Public; server health |
| POST | `/api/auth/register` | Public; register as student |
| POST | `/api/auth/login` | Public; obtain JWT |
| GET | `/api/auth/me` | Authenticated; current account |
| GET | `/api/profile` | Student; view own profile |
| PUT | `/api/profile` | Student; create/update own profile |
| GET | `/api/categories` | Authenticated; list categories |
| GET | `/api/skills` | Authenticated; browse/search listings; staff can monitor hidden posts |
| GET | `/api/skills/:id` | Authenticated; view permitted listing |
| POST | `/api/skills` | Student; publish listing |
| PUT | `/api/skills/:id` | Student; update own listing |
| DELETE | `/api/skills/:id` | Student owner; remove/archive listing |
| PATCH | `/api/skills/:id/moderation` | Admin/moderator; hide or restore listing |
| GET | `/api/exchanges` | Student; own exchanges; admin/moderator; all exchanges |
| POST | `/api/exchanges` | Student; send request |
| PATCH | `/api/exchanges/:id/status` | Student participant; permitted transition |
| POST | `/api/reports` | Student; report listing |
| GET | `/api/reports` | Admin/moderator; review reports |
| PATCH | `/api/reports/:id/status` | Admin/moderator; resolve/dismiss report |
| GET | `/api/admin/users` | Admin; list accounts |
| PATCH | `/api/admin/users/:id` | Admin; update role or active status |

Total: 21 proposed endpoints. Dashboard counts can be derived from permitted API records for the MVP.

### HTTP status conventions

| Status | Meaning |
|---|---|
| 200 | Successful read or update |
| 201 | Record created |
| 400 | Invalid or missing input |
| 401 | Missing, invalid, expired token or invalid credentials |
| 403 | Authenticated but not authorized |
| 404 | Record or endpoint not found |
| 409 | Duplicate record or invalid/conflicting state transition |
| 500 | Unexpected server error |

## 11. Security requirements

- Hash passwords using bcryptjs before storing them; never return password hashes in responses.
- Validate inputs and email format; use the tutorial's minimum eight-character password and maximum 72 UTF-8 bytes for bcrypt.
- Store credentials and JWT secret in `.env`; exclude `.env` and `node_modules` from Git.
- Use a randomly generated JWT secret and token expiry (initially one hour).
- Verify JWT signature, expiry, and account activity; retrieve current role from the database for protected requests.
- Never let public registration assign an admin or moderator role.
- Derive the authenticated user ID from the verified token, not request body fields.
- Use server-side role and ownership checks; hiding frontend buttons alone is not authorization.
- Use parameterized PostgreSQL queries (`$1`, `$2`, etc.).
- For the classroom lab, run locally and clear the browser token on logout. This does not revoke an already issued JWT; production deployment would require additional security measures.

## 12. Frontend pages

| Page | Main features |
|---|---|
| `login.html` | Email/password sign-in |
| `register.html` | Student account creation |
| `dashboard.html` | Student summary, pending and completed exchanges |
| `skills.html` | Discover, filter, publish and manage own listings |
| `exchanges.html` | Incoming/outgoing requests and history |
| `profile.html` | Course, year level and bio |
| `moderator.html` | Report queue, listing moderation and monitoring |
| `admin.html` | Account management, system statistics and monitoring |

### Student dashboard wireframe

```text
+------------------------------------------------------------+
| SkillSwap                         Student profile / Logout |
+---------------+--------------------------------------------+
| Dashboard     | Welcome to SkillSwap                       |
| Discover      | My skills | Pending | Active | Completed   |
| My Skills     |                                            |
| Exchanges     | Search skills...             [Category v]  |
| Profile       |                                            |
|               | Arduino Programming     [Request exchange]|
|               | Graphic Design           [Request exchange]|
|               | Web Development         [Request exchange]|
+---------------+--------------------------------------------+
```

Interface direction: simple, responsive layout with readable forms, clear buttons, status labels, and role-appropriate navigation. Dashboard values should come from actual permitted records rather than hardcoded demonstration metrics.

## 13. Initial folder structure

This section records the original proposed layout. The implemented MVC layout is documented in [architecture.md](architecture.md).

```text
skillswap/
├── src/
│   ├── config/
│   │   └── db.js
│   ├── models/
│   │   ├── userModel.js
│   │   ├── profileModel.js
│   │   ├── categoryModel.js
│   │   ├── skillModel.js
│   │   ├── exchangeModel.js
│   │   └── reportModel.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── profileController.js
│   │   ├── categoryController.js
│   │   ├── skillController.js
│   │   ├── exchangeController.js
│   │   ├── reportController.js
│   │   └── adminController.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── profileRoutes.js
│   │   ├── categoryRoutes.js
│   │   ├── skillRoutes.js
│   │   ├── exchangeRoutes.js
│   │   ├── reportRoutes.js
│   │   └── adminRoutes.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── roleMiddleware.js
│   ├── views/
│   │   ├── login.html
│   │   ├── register.html
│   │   ├── dashboard.html
│   │   ├── skills.html
│   │   ├── exchanges.html
│   │   ├── profile.html
│   │   ├── moderator.html
│   │   └── admin.html
│   └── app.js
├── public/
│   ├── css/
│   └── js/
├── database.sql
├── .env.example
├── .env
├── .gitignore
├── server.js
├── package.json
├── package-lock.json
└── README.md
```

Create only the authentication files initially, then add the remaining modules after the authentication checkpoint. The tree describes the intended final structure, not existing code.

## 14. Development phases and checklist

### Phase 1 — Planning and design

- [ ] Confirm MVP features and roles.
- [ ] Finalize database relationships and constraints.
- [ ] Agree on API contracts and interface wireframes.

### Phase 2 — Setup and database

- [ ] Verify VS Code, Node.js/npm, PostgreSQL, pgAdmin, and Postman.
- [ ] Initialize a CommonJS Express project.
- [ ] Create `skillswap_db` and `skillswap_schema`.
- [ ] Create database tables and seed skill categories.
- [ ] Configure `.env`, `.gitignore`, and PostgreSQL connection.
- [ ] Start server and test `/api/health` (200 OK).

### Phase 3 — Authentication and authorization

- [ ] Implement user model and registration controller/route.
- [ ] Verify password hashing and duplicate email validation.
- [ ] Implement login and JWT generation.
- [ ] Implement token verification and `/api/auth/me`.
- [ ] Implement role middleware and provision test roles.
- [ ] Test valid, invalid, missing and expired tokens.
- [ ] Test role restrictions and deactivated accounts.
- [ ] Confirm all authentication tests pass before protected CRUD development.

### Phase 4 — Core system development

- [ ] Implement student profile and category endpoints.
- [ ] Implement skill CRUD and ownership checks.
- [ ] Implement search and filtering.
- [ ] Implement exchange requests and status transitions.
- [ ] Implement report management and moderation.
- [ ] Implement administrator account management.
- [ ] Test all core APIs in Postman.

### Phase 5 — Frontend

- [ ] Create registration and login pages.
- [ ] Implement token storage and logout.
- [ ] Build student dashboard, profile and skill pages.
- [ ] Build exchange requests and history page.
- [ ] Build moderator and administrator pages.
- [ ] Connect pages to APIs and show validation/error messages.

### Phase 6 — Final testing and demonstration

- [ ] Test all four demonstration accounts.
- [ ] Verify complete student-to-student exchange.
- [ ] Verify moderation and account management.
- [ ] Test cross-account ownership restrictions.
- [ ] Verify database constraints and persistent history.
- [ ] Export Postman collection and prepare documentation.
- [ ] Prepare live demonstration and defense.

## 15. Proposed timeline

| Development days | Phase | Deliverable |
|---|---|---|
| Day 1 | Planning | Approved scope and design |
| Days 2–3 | Setup and database | Working database and health API |
| Days 4–6 | Authentication | Tested registration, JWT and authorization |
| Days 7–9 | Core functions | Tested skills, exchanges and moderation APIs |
| Days 10–12 | Frontend | Connected dashboards and forms |
| Days 13–14 | Final testing | Demonstration-ready system and documentation |

The 14-day schedule is an estimate and can be adjusted to the actual submission deadline.

## 16. Postman acceptance testing

| Test | Expected result |
|---|---|
| Health request | 200 |
| Valid registration | 201; role student; no password hash returned |
| Duplicate email | 409 |
| Invalid registration input | 400 |
| Registration with injected admin role | 201; role remains student |
| Correct login | 200; JWT returned |
| Incorrect login | 401 |
| Missing, invalid or expired JWT | 401 |
| Valid JWT, current account | 200 |
| Deactivated account on protected endpoint | 401 |
| Student creates valid listing | 201 |
| Student reads active listing | 200 |
| Student edits own listing | 200 |
| Student edits/deletes another student's listing | 403 or 404; no change |
| Student requests own listing | 400 |
| Student sends valid exchange request | 201; pending |
| Duplicate open exchange request | 409 |
| Sender tries to accept own outgoing request | 403 |
| Receiver accepts pending request | 200; accepted |
| Unrelated student accesses exchange | 403 or 404; no disclosure |
| Participant completes accepted exchange | 200; completed |
| Invalid exchange state transition | 409 |
| Student submits valid report | 201 |
| Moderator resolves report or hides listing | 200 |
| Student accesses moderation or admin endpoints | 403 |
| Moderator attempts to assign user roles | 403 |
| Admin updates another user's role or status | 200 |
| Removed listing retains historical exchange | History remains readable |

## 17. Demonstration scenario

1. Administrator logs in and shows the registered accounts and roles.
2. Student A logs in and posts Arduino Programming as an offered skill.
3. Student B logs in and posts AutoCAD as an offered skill.
4. Student A discovers AutoCAD and sends an exchange request, optionally offering Arduino Programming in return.
5. Student B views the incoming request and accepts it.
6. After the simulated learning session, a participant marks the exchange completed.
7. Both students view the completed exchange in their history.
8. A student reports a separate sample listing; the moderator reviews it and hides the listing if appropriate.
9. Administrator demonstrates role permissions and account deactivation using a disposable test account.
10. Show negative Postman tests proving that students cannot perform administrator actions or modify another student's records.

## 18. Expected final deliverables

| Deliverable | Quantity |
|---|---:|
| Working web application | 1 |
| PostgreSQL database | 1 |
| Main database tables | 6 |
| System roles | 3 |
| Main demonstration accounts | 4 |
| Proposed REST API endpoints | 21 |
| Main frontend pages | 8 |
| Database ERD and system architecture | 2 diagrams |
| Postman test collection | 1 |
| Project source code and documentation | 1 set |

The v1.1 expansion (§21) adds 5 tables (`messages`, `exchange_reviews`, `sessions`, `study_groups`, `group_members`), 17 endpoints (38 total), and calendar + groups pages (10 total); chat lives inside the exchanges / group pages rather than separate pages.

## 19. Implementation instructions

The instructor's tutorial is the reference for the development method, not the business-specific SkillSwap schema. Follow its authentication-first sequence:

1. Work one step at a time.
2. Explain what each step does and why.
3. Provide the exact commands, code, or SQL for that step.
4. Show the expected output and test procedure.
5. Verify the step before proceeding.
6. Complete authentication and authorization before protected skill/exchange CRUD.
7. Keep the implementation simple; do not add features beyond the agreed MVP without team approval.

**First implementation milestone:** Initialize the project, establish the PostgreSQL connection, start the Express server, and verify the health endpoint.

## 20. Planning assumptions and revision notes

This document is a proposed project baseline, not an implemented or tested application. The original V1.0 plan has been preserved in scope and architecture. To make it internally consistent, this Markdown edition explicitly defines exchange status transitions and deletion behavior, adds a moderation endpoint and corresponding category route/controller files, and corrects the API count to 21. The rules are proposed defaults for team review. The first administrator is provisioned manually rather than allowing privileged public registration. No source code has been executed or database schema deployed as part of this plan. Version 1.1 adds the expansion roadmap (§21: chat, optional ratings, calendar, group study circles) and a suggested feature backlog (§22); the MVP baseline, six-table schema, and 21-endpoint API are unchanged.

## 21. Expansion roadmap (v1.1): chat, optional ratings, calendar

These four features extend the MVP without changing its core exchange loop. They are a second increment, started only after the MVP acceptance tests (§16) pass. Everything remains non-monetary. Each reuses the existing auth/role middleware and anchors on an `exchange_requests` record (1:1) or a `study_groups` record (many-to-many).

### 21.1 In-app chat (per exchange)

- A private message thread attached to each exchange, visible only to its two participants once the request is **accepted**.
- Messages persist in PostgreSQL. The client refreshes by polling (simplest); Socket.IO real-time delivery is an optional upgrade, not required.
- The thread becomes read-only when the exchange is completed or cancelled; history is retained for both participants.
- Endpoints: `GET /api/exchanges/:id/messages`, `POST /api/exchanges/:id/messages`.
- Rules: only the two participants may read or post; posting requires exchange status `accepted`; body is required and length-capped; no attachments in v1.1.

### 21.2 Optional ratings & reviews

- After an exchange is **completed**, each participant may *optionally* leave a 1–5 star rating and a short comment about the other participant. Skipping never blocks completion.
- One review per reviewer per exchange (`UNIQUE(exchange_id, reviewer_id)`); a student rates the partner, not themselves.
- Profiles show an aggregate average and review count derived from `exchange_reviews` (no duplicated stored average).
- Endpoints: `POST /api/exchanges/:id/review`, `GET /api/users/:id/reviews`.
- Rules: only participants, only after `completed`, reviewer ≠ reviewee, rating integer 1–5, comment optional and length-capped. Reviews are immutable once submitted.

### 21.3 Session calendar

- Moves scheduling into the system: either participant proposes a session slot (start, end, mode, location); the other confirms, declines, or counter-proposes.
- A calendar page lists the student's confirmed upcoming sessions and past sessions; admin/moderator can monitor all sessions.
- Completing a session may optionally mark the parent exchange completed, tying the §9 workflow to a concrete session.
- Endpoints: `GET /api/calendar`, `POST /api/exchanges/:id/sessions`, `PATCH /api/sessions/:id`.
- Rules: only participants; proposals require exchange `accepted`; `end_time` after `start_time`; at most one active (proposed/confirmed) session per exchange; cancelled/completed are terminal.

### 21.4 Expansion tables

Same conventions as §8: schema `skillswap_schema`, integer identity PKs, `TIMESTAMPTZ` defaults.

**`messages`**

| Column | Type | Constraint / purpose |
|---|---|---|
| message_id | INTEGER | PK, generated identity |
| exchange_id | INTEGER | FK to exchange_requests, nullable (1:1 threads) |
| group_id | INTEGER | FK to study_groups, nullable (group threads); CHECK exactly one of exchange_id/group_id set |
| sender_id | INTEGER | FK to app_users, NOT NULL |
| body | TEXT | NOT NULL; length-capped in API |
| read_at | TIMESTAMPTZ | Optional read receipt |
| created_at | TIMESTAMPTZ | NOT NULL, default CURRENT_TIMESTAMP |

**`exchange_reviews`**

| Column | Type | Constraint / purpose |
|---|---|---|
| review_id | INTEGER | PK, generated identity |
| exchange_id | INTEGER | FK to exchange_requests, NOT NULL |
| reviewer_id | INTEGER | FK to app_users, NOT NULL |
| reviewee_id | INTEGER | FK to app_users, NOT NULL |
| rating | INTEGER | NOT NULL, CHECK 1–5 |
| comment | TEXT | Optional |
| created_at | TIMESTAMPTZ | NOT NULL, default CURRENT_TIMESTAMP |
| — | — | UNIQUE(exchange_id, reviewer_id); CHECK reviewer_id <> reviewee_id |

**`sessions`**

| Column | Type | Constraint / purpose |
|---|---|---|
| session_id | INTEGER | PK, generated identity |
| exchange_id | INTEGER | FK to exchange_requests, nullable (1:1 sessions) |
| group_id | INTEGER | FK to study_groups, nullable (group sessions); CHECK exactly one of exchange_id/group_id set |
| proposed_by | INTEGER | FK to app_users, NOT NULL |
| start_time | TIMESTAMPTZ | NOT NULL |
| end_time | TIMESTAMPTZ | NOT NULL, CHECK end_time > start_time |
| mode | VARCHAR(20) | NOT NULL, default `in_person`; in_person/online |
| location | TEXT | Optional (room or meeting link) |
| status | VARCHAR(20) | NOT NULL, default `proposed`; proposed/confirmed/cancelled/completed |
| created_at | TIMESTAMPTZ | NOT NULL, default CURRENT_TIMESTAMP |

### 21.5 Expansion ERD delta

```mermaid
erDiagram
    EXCHANGE_REQUESTS ||--o{ MESSAGES : contains
    APP_USERS ||--o{ MESSAGES : sends
    EXCHANGE_REQUESTS ||--o{ EXCHANGE_REVIEWS : receives
    APP_USERS ||--o{ EXCHANGE_REVIEWS : writes
    APP_USERS ||--o{ EXCHANGE_REVIEWS : is_reviewed_in
    EXCHANGE_REQUESTS ||--o{ SESSIONS : schedules
    APP_USERS ||--o{ SESSIONS : proposes
    APP_USERS ||--o{ STUDY_GROUPS : hosts
    CATEGORIES ||--o{ STUDY_GROUPS : classifies
    STUDY_GROUPS ||--o{ GROUP_MEMBERS : has
    APP_USERS ||--o{ GROUP_MEMBERS : joins
    STUDY_GROUPS ||--o{ MESSAGES : contains
    STUDY_GROUPS ||--o{ SESSIONS : schedules

    MESSAGES {
        integer message_id PK
        integer exchange_id FK
        integer group_id FK
        integer sender_id FK
        text body
        timestamptz read_at
        timestamptz created_at
    }
    EXCHANGE_REVIEWS {
        integer review_id PK
        integer exchange_id FK
        integer reviewer_id FK
        integer reviewee_id FK
        integer rating
        text comment
        timestamptz created_at
    }
    SESSIONS {
        integer session_id PK
        integer exchange_id FK
        integer group_id FK
        integer proposed_by FK
        timestamptz start_time
        timestamptz end_time
        varchar mode
        text location
        varchar status
        timestamptz created_at
    }
    STUDY_GROUPS {
        integer group_id PK
        integer host_id FK
        integer category_id FK
        varchar title
        text description
        integer capacity
        varchar status
        timestamptz created_at
    }
    GROUP_MEMBERS {
        integer group_id PK,FK
        integer user_id PK,FK
        varchar member_role
        varchar status
        timestamptz joined_at
    }
```

### 21.6 Expansion endpoints — 1:1 features (7 new)

| Method | Endpoint | Access / function |
|---|---|---|
| GET | `/api/exchanges/:id/messages` | Participants; thread history |
| POST | `/api/exchanges/:id/messages` | Participants; post while accepted |
| POST | `/api/exchanges/:id/review` | Participant; optional post-completion rating |
| GET | `/api/users/:id/reviews` | Authenticated; aggregate + comments |
| GET | `/api/calendar` | Student own sessions; staff all |
| POST | `/api/exchanges/:id/sessions` | Participant; propose a slot |
| PATCH | `/api/sessions/:id` | Participant; confirm/decline/cancel/complete |

### 21.7 Expansion phases & timeline

| Phase | Deliverable | Est. days |
|---|---|---|
| 7 — Chat | messages table, thread UI in exchanges page, polling | 2 |
| 8 — Ratings | exchange_reviews table, review form, profile aggregate | 2 |
| 9 — Calendar | sessions table, propose/confirm flow, calendar page | 3 |
| 10 — Groups | study_groups + group_members, group page, shared chat/sessions | 3 |

Roughly +10 days on top of the 14-day MVP estimate. Security rules from §11 apply unchanged (ownership + role checks server-side, parameterized queries, no hash leakage); chat bodies and review comments are user input and must be escaped on render.

### 21.8 Group study circles (multi-participant)

Extends the strictly 1:1 exchange loop to many-to-many learning. A host opens a group around a skill/topic; other students join up to a capacity. Each group reuses the same `messages` (shared chat) and `sessions` (shared calendar) tables via a nullable `group_id`, so no parallel chat/scheduler code is needed.

- A group page shows details, the member roster, the shared chat thread, and upcoming sessions.
- The host manages membership and can close the group; staff can hide inappropriate groups (archive, never hard-delete — same integrity rule as §7).
- Ratings stay 1:1 only in this increment; group ratings are deferred to the backlog (§22).

**Rules**

- Only students create or join groups; staff moderate.
- `capacity >= 2`; the host counts as the first member.
- Joining is blocked when the group is full or closed; a student cannot join twice (PK on `group_id, user_id`).
- Members may leave anytime; the host cannot leave without closing the group (or transferring host — deferred).
- Posting chat / proposing sessions requires active membership; closed groups are read-only.
- A group session confirms once the host accepts (not per-member), keeping the calendar flow simple.

**`study_groups`**

| Column | Type | Constraints |
|---|---|---|
| group_id | INTEGER | PK, generated identity |
| host_id | INTEGER | FK to app_users, NOT NULL |
| category_id | INTEGER | FK to categories, NOT NULL |
| title | VARCHAR(100) | NOT NULL |
| description | TEXT | NOT NULL |
| capacity | INTEGER | NOT NULL, CHECK (capacity >= 2) |
| status | VARCHAR(20) | NOT NULL default 'open'; open/full/closed/archived |
| created_at | TIMESTAMPTZ | NOT NULL default CURRENT_TIMESTAMP |

**`group_members`**

| Column | Type | Constraints |
|---|---|---|
| group_id | INTEGER | FK to study_groups, NOT NULL |
| user_id | INTEGER | FK to app_users, NOT NULL |
| member_role | VARCHAR(20) | NOT NULL default 'member'; host/member |
| status | VARCHAR(20) | NOT NULL default 'active'; active/left/removed |
| joined_at | TIMESTAMPTZ | NOT NULL default CURRENT_TIMESTAMP |
| — | — | PRIMARY KEY (group_id, user_id) |

`messages` and `sessions` gain a nullable `group_id` FK with a CHECK that exactly one of `exchange_id` / `group_id` is set (§21.4), so a thread or slot belongs to either a 1:1 exchange or a group, never both.

**Group endpoints (10 new; 38 total with §21.6)**

| Method | Endpoint | Access / function |
|---|---|---|
| GET | `/api/groups` | Authenticated; browse open groups |
| POST | `/api/groups` | Student; create (becomes host) |
| GET | `/api/groups/:id` | Authenticated; details + roster |
| POST | `/api/groups/:id/join` | Student; join if open and not full |
| POST | `/api/groups/:id/leave` | Member; leave (host must close) |
| PATCH | `/api/groups/:id` | Host edit/close; staff hide |
| DELETE | `/api/groups/:id/members/:userId` | Host; remove a member |
| GET | `/api/groups/:id/messages` | Members; shared thread history |
| POST | `/api/groups/:id/messages` | Members; post while open/full |
| POST | `/api/groups/:id/sessions` | Members; propose a slot (host confirms) |

Group sessions appear in `GET /api/calendar` and are managed with the shared `PATCH /api/sessions/:id` (§21.6).

## 22. Suggested feature backlog (candidates, team approval required)

Prioritized candidates beyond v1.1. Per §19, none are added without team approval. "High" = strong value for modest effort.

| Feature | Priority | Why it helps |
|---|---|---|
| In-app notifications (requests, messages, session reminders) | High | Keeps the loop active without email infrastructure |
| Saved / bookmarked listings | High | Cheap discovery aid; pairs with search |
| Email verification + password reset | High | Security baseline before any real deployment |
| Public profile pages with rating showcase | Medium | Gives ratings (§21.2) a visible home |
| Skill tags + multi-category | Medium | Sharper search and manual matching |
| Profile photos / skill images (file uploads) | Medium | Richer listings; needs storage handling |
| Availability & timezone preferences | Medium | Feeds sensible calendar (§21.3) suggestions |
| Admin analytics + moderation audit log | Medium | Charts for the defense; accountability for staff actions |
| Exchange history export (CSV) | Low | Record-keeping for demonstration and reports |
| Group workshops / multi-participant sessions | Low | Promoted to the expansion roadmap as group study circles (§21.8) |
| Badges / completion milestones | Low | Light gamification to encourage finished exchanges |
| Dark mode + localization | Low | Polish and accessibility |
