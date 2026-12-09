# SkillSwap API cheat sheet

This is the current Express API contract in this repository. It covers **all 50 distinct routes** registered in [auth](../backend/src/routes/auth.cjs), [core](../backend/src/routes/core.cjs), and [expansion](../backend/src/routes/expansion.cjs). Existing Postman files may need the five new profile photo and direct message requests added manually.

## Connection and conventions

| Item | Value |
|---|---|
| Local API base | `http://127.0.0.1:3000` |
| Website dev server | `http://localhost:5173`, which proxies `/api` |
| Request body | JSON with `Content-Type: application/json` |
| Protected request | `Authorization: Bearer <JWT>` |
| Token | Issued on register/login; expires after one hour |
| Error body | `{"error":"Human-readable message"}` |
| Path IDs | Positive safe integers; an invalid ID returns `400` |

**Access key:** **Public** = no token; **Auth** = any active signed-in user; **Student** = student only; **Staff** = moderator or admin; **Admin** = admin only; **Participant** = an exchange sender or receiver; **Member** = an active circle member. A participant or member endpoint may have an additional Student restriction shown in its row.

Registration always creates a student. The JWT middleware reloads the account for every protected request, so a deactivated account receives `401` even with an unexpired token. Staff can see all exchanges and calendar sessions; student list results are limited to their own relevant records.

| Code | General meaning | Typical example |
|---|---|---|
| `200` | Successful read or update | `GET /api/profile` |
| `201` | Created | `POST /api/skills` |
| `400` | Invalid body, query, date, or ID | `year=99` |
| `401` | Missing/expired token or invalid login | Missing bearer header |
| `403` | Role, ownership, or membership denied | Editing another student's listing |
| `404` | Missing or deliberately hidden record | Unknown ID |
| `409` | Conflict or invalid workflow transition | Duplicate open exchange |
| `413` | Image upload exceeds the 512 KB limit | Oversized profile photo |
| `500` | Unhandled server/database error | Database unavailable |

An endpoint can have additional database constraint failures. The server maps unique constraint `23505` to `409`, foreign-key `23503` to `409`, and selected invalid-data codes to `400`.

## Auth and synchronization — 5 routes

| Method and path | Access | Input | Success | Important rule |
|---|---|---|---|---|
| `GET /api/health` | Public | None | `200 {status:"ok",database:"connected"}` | Runs a database query. |
| `POST /api/auth/register` | Public | `name`, `email`, `password` | `201 {user,token}` | Name 1–100 chars; email 1–150 chars and valid format; password at least 8 chars and at most 72 UTF-8 bytes; duplicate email `409`. |
| `POST /api/auth/login` | Public | `email`, `password` | `200 {user,token}` | Invalid credentials or inactive account `401`. |
| `GET /api/auth/me` | Auth | None | `200 {user}` | Returns the current account without a password hash. |
| `GET /api/sync/version` | Auth | None | `200 {version}` | Browser polls this to detect data changes. |

Register or login first, then copy `token` into the bearer header. Postman does this automatically when you run **Log in** with the supplied local environment.

## People, profile, and categories — 7 routes

| Method and path | Access | Input | Success | Important rule |
|---|---|---|---|---|
| `GET /api/users` | Student | Optional `name`, `year`, `course` query | `200 {users,courses,years}` | Name and course are capped at 100 chars; year must be 1–10; excludes the caller; returns up to 30 active students. Each user includes `average_rating`, `review_count`, and `has_avatar`. |
| `GET /api/users/:id/avatar` | Public | User ID | `200` image bytes | Returns an active student's photo with its saved PNG, JPEG, or WebP content type; missing photo returns `404`. |
| `GET /api/profile` | Student | None | `200 {profile}` | Profile includes account name/email, optional course, year, bio, and `has_avatar`. |
| `PUT /api/profile` | Student | `name`, `course`, `yearLevel`, optional `bio` | `200 {profile}` | Name/course 1–100 chars; year 1–10; bio at most 350 chars; name and profile update in one transaction. |
| `PUT /api/profile/avatar` | Student | Raw PNG, JPEG, or WebP bytes with matching `Content-Type` | `200 {hasAvatar:true}` | Maximum 512 KB; invalid signatures return `400`. The body is binary, not JSON. |
| `DELETE /api/profile/avatar` | Student | None | `200 {hasAvatar:false}` | Removes the current student's photo. |
| `GET /api/categories` | Auth | None | `200 {categories}` | Returns category IDs and names in alphabetical order. |

People filters combine: `GET /api/users?name=Alex&year=2&course=BS%20Computer%20Science`. Empty filter values mean no filter. `courses` and `years` populate the frontend dropdowns.

## Skills — 6 routes

| Method and path | Access | Input | Success | Important rule |
|---|---|---|---|---|
| `GET /api/skills` | Auth | Optional `mine=1`, `category`, `type=offer\|request`, `q` | `200 {skills}` | Students see active public posts; `mine=1` is student-only and includes their own statuses; staff see nonarchived posts; max 100. |
| `GET /api/skills/:id` | Auth | Skill ID | `200 {skill}` | A student can read an active post or their own post; hidden posts from others return `404`. |
| `POST /api/skills` | Student | `title`, `description`, `category`, `type` | `201 {skill}` | Title 1–100 chars; description 1–300; category must exist; type is `offer` or `request`. |
| `PUT /api/skills/:id` | Student | Same full body as create | `200 {skill}` | Only owner can update a nonarchived post; missing/not-owned result is `404`. |
| `DELETE /api/skills/:id` | Student | Skill ID | `200 {status:"deleted"\|"archived"}` | Owner only. Referenced posts are archived to preserve history; unreferenced posts are deleted. |
| `PATCH /api/skills/:id/moderation` | Staff | `status:"active"\|"hidden"` | `200 {skill}` | Archived posts are not moderated; missing result `404`. |

Example create body:

```json
{"title":"Arduino basics","description":"I can teach sensor wiring.","category":"Engineering","type":"offer"}
```

## Exchanges — 3 routes

| Method and path | Access | Input | Success | Important rule |
|---|---|---|---|---|
| `GET /api/exchanges` | Auth | None | `200 {exchanges}` | Students see exchanges they sent or received; staff see all; newest first, max 100. Includes names, skill titles, and `reviewed_by_me`. |
| `POST /api/exchanges` | Student | `skillId`, optional `offeredSkillId`, optional `message` | `201 {exchange}` | Target must be active and owned by another user. Offered skill must be the sender's active `offer`. Message max 300 chars. |
| `PATCH /api/exchanges/:id/status` | Student participant | `status` | `200 {exchange}` | Status transition table below; invalid transition `409`. Completion/cancellation also updates pending sessions. |

| Current status | Actor | Allowed next status |
|---|---|---|
| `pending` | Receiver | `accepted`, `rejected` |
| `pending` | Sender | `cancelled` |
| `accepted` | Sender or receiver | `completed`, `cancelled` |
| `rejected`, `cancelled`, `completed` | Anyone | No further transition |

Example: `{"skillId":42,"message":"Can you teach me?"}`; accept with `{"status":"accepted"}`.

## Messages and reviews — 7 routes

| Method and path | Access | Input | Success | Important rule |
|---|---|---|---|---|
| `GET /api/messages` | Student | None | `200 {messages}` | Combined exchange, circle, and direct messages visible to the student; latest 1,000 returned in chronological order. Direct rows include `recipient_id` and `recipient_name`. |
| `GET /api/users/:id/messages` | Student | Other active student ID | `200 {messages}` | Direct conversation with that student, oldest first; max 500. Messaging yourself returns `400`. |
| `POST /api/users/:id/messages` | Student | JSON `{"body":"Hello!"}` | `201 {message}` | Sends a direct message to another active student without requiring an exchange; body 1–500 chars. The recipient gets a notification. |
| `GET /api/exchanges/:id/messages` | Participant | Exchange ID | `200 {messages}` | Readable when status is `accepted`, `completed`, or `cancelled`; a cancelled pending exchange may have an empty history; max 500. |
| `POST /api/exchanges/:id/messages` | Student participant | `body` | `201 {message}` | Sending requires an `accepted` exchange; body 1–500 chars. |
| `POST /api/exchanges/:id/review` | Student participant | `rating`, optional `comment` | `201 {review}` | Exchange must be `completed`; rating integer 1–5, comment max 300 chars; one review per participant per exchange. |
| `GET /api/users/:id/reviews` | Auth | User ID | `200 {reviews,count,average}` | User must exist; max 100 recent reviews; `average` can be `null` when there are none. |

Example message: `{"body":"Let's meet at the library."}`. Example review: `{"rating":5,"comment":"Helpful session"}`.

## Notifications — 3 routes

| Method and path | Access | Input | Success | Important rule |
|---|---|---|---|---|
| `GET /api/notifications` | Auth | None | `200 {notifications}` | Own latest 100 notifications, newest first. Rows include `kind`, `body`, `reference_type`, `reference_id`, and `read_at`. |
| `PATCH /api/notifications/:id/read` | Auth | Notification ID | `200 {notification}` | Own notification only; unknown/other user's ID returns `404`. |
| `POST /api/notifications/read-all` | Auth | No required fields | `200 {ok:true}` | Marks the caller's unread notifications read. |

Notifications are created by database activity triggers. They are stored records; the browser checks `/sync/version` for updates rather than receiving a push connection.

## Calendar sessions — 4 routes

| Method and path | Access | Input | Success | Important rule |
|---|---|---|---|---|
| `GET /api/calendar` | Auth | None | `200 {sessions}` | Students see sessions for their exchanges or circles where they are active members; staff see all; max 200. |
| `POST /api/exchanges/:id/sessions` | Student participant | `startAt`, `endAt`, `mode`, optional `location` | `201 {session}` | Exchange must be accepted; creates a proposed session. |
| `POST /api/groups/:id/sessions` | Student member | Same session body | `201 {session}` | Circle must be open; a host-created session starts `confirmed`, others start `proposed`. |
| `PATCH /api/sessions/:id` | Student participant/member | `action`; for `counter`, also session body | `200 {session}` | Action and actor rules below. |

Session body example:

```json
{"startAt":"2030-01-15T09:00:00.000Z","endAt":"2030-01-15T10:00:00.000Z","mode":"online","location":"Video call"}
```

`startAt` must be in the future and `endAt` later than `startAt`. `mode` is `in_person` or `online`; location is optional, max 150 chars. A session belongs to exactly one exchange or circle.

| `action` | Required state | Who can do it | Result |
|---|---|---|---|
| `confirm` | Proposed | Other exchange participant or circle host | Confirmed |
| `decline` | Proposed | Other exchange participant or circle host | Cancelled |
| `counter` | Proposed | Other exchange participant or circle host | New proposed time, proposer becomes actor |
| `cancel` | Proposed | Proposer | Cancelled |
| `cancel` | Confirmed | Either exchange participant or circle host | Cancelled |
| `complete` | Confirmed and end time has passed | Either exchange participant or circle host | Completed |

The exchange must still be accepted or the circle still open when changing a session. Invalid actions return `409`. Database constraints also prevent multiple proposed/confirmed sessions for one exchange.

## Study circles — 9 routes

| Method and path | Access | Input | Success | Important rule |
|---|---|---|---|---|
| `GET /api/groups` | Auth | None | `200 {groups}` | Students do not see archived circles; staff can; newest first, max 100. Includes member count and active members. |
| `POST /api/groups` | Student | `title`, `description`, `category`, `capacity` | `201 {group}` | Title 1–100; description 1–300; existing category; capacity 2–20. Creator becomes host member. |
| `GET /api/groups/:id` | Auth | Group ID | `200 {group,members}` | Students get `404` for archived circles; members list includes active members. |
| `POST /api/groups/:id/join` | Student | Group ID | `201 {membership}` | Circle must be open and below capacity; active duplicate membership `409`. A former member may rejoin. |
| `POST /api/groups/:id/leave` | Student member | Group ID | `200 {membership}` | Host cannot leave; host must close the circle. |
| `PATCH /api/groups/:id` | Student host or Staff | Host: optional `title`, `description`, `status:"closed"`; staff: `status:"open"\|"archived"` | `200 {group}` | Student host may edit/close only an open circle. Closing cancels proposed/confirmed circle sessions. |
| `DELETE /api/groups/:id/members/:userId` | Student host | Group and user IDs | `200 {membership}` | Open circle only; cannot remove host; target must be an active member. |
| `GET /api/groups/:id/messages` | Member | Group ID | `200 {messages}` | Active members can read up to 500 messages. |
| `POST /api/groups/:id/messages` | Student member | `body` | `201 {message}` | Circle must be open; body 1–500 chars. |

## Reports and administration — 6 routes

| Method and path | Access | Input | Success | Important rule |
|---|---|---|---|---|
| `POST /api/reports` | Student | `skillId`, `reason` | `201 {report}` | Listing must be active and belong to someone else; reason 1–300 chars. |
| `GET /api/reports` | Staff | None | `200 {reports}` | Latest 100 reports with listing and reporter names. |
| `PATCH /api/reports/:id/status` | Staff | `status:"resolved"\|"dismissed"` | `200 {report}` | Only pending reports can change; otherwise `404`. |
| `GET /api/admin/users` | Admin | None | `200 {users}` | User ID, name, email, role, active state, creation time; no password hash. |
| `GET /api/stats` | Staff | None | `200 {stats}` | Counts: `users`, active `skills`, `exchanges`, `pending_reports`. |
| `PATCH /api/admin/users/:id` | Admin | Optional `role`, optional `isActive`; at least one | `200 {user}` | Role is `student`, `moderator`, or `admin`; `isActive` is boolean. Admin cannot deactivate or demote self. |

## Fast end-to-end path

1. Register or log in two students; keep two tokens.
2. Student A creates a skill with `POST /api/skills`; record `skill.skill_id`.
3. Student B sends `POST /api/exchanges` using that ID; record `exchange.request_id`.
4. Student A accepts with `PATCH /api/exchanges/:id/status`.
5. Either participant sends a message and proposes a future session; the other confirms.
6. Either participant completes the exchange, then each may post one review.
7. Check `GET /api/notifications`, `GET /api/calendar`, and `GET /api/users/:id/reviews`.

For a runnable example with temporary accounts and automatic cleanup, read [the API smoke test](../backend/tests/api-smoke.cjs). For manual requests, import the [Postman files](postman/README.md). Do not put a real password or JWT in tracked documents.

## Verify the live API

With PostgreSQL and the backend running, run the complete smoke flow from the repository root:

```powershell
npm run test:api
```

To print example request and response JSON from temporary test accounts:

```powershell
$env:API_SAMPLE_JSON='1'; npm run test:api
```

To run the same flow through the public ngrok tunnel, start `npm run tunnel:api` in another terminal and run:

```powershell
$env:API_URL='https://handprint-reload-ungodly.ngrok-free.dev'; npm run test:api
```

The test exercises the API flows and expected error responses, including direct message send/receive and photo upload/read/delete. It removes its temporary accounts and records afterward. The printed IDs and timestamps change on every run.
