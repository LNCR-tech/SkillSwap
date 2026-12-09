# SkillSwap sample defense: hard questions and model answers

These are practice questions for the four **development assignments** and for the system as a whole. The application's student, moderator, and admin accounts are separate roles. Use the answers as a guide to reasoning, not a script to memorize. During a defense, show the relevant code, an API response, or a test result when making a claim.

For an instructor-led panel, use the [100-question easy and hard question bank](panel-question-bank.md) and its [matching answer key](panel-answer-key.md): 10 easy and 10 hard questions for each development assignment and the whole system.

| Area | Question bank | Best evidence to prepare |
|---|---|---|
| Frontend developer | [Frontend questions](frontend.md) | Browser flow, API client, responsive layout, refresh behavior |
| Backend developer | [Backend questions](backend.md) | Route → controller → model, PostgreSQL constraints, authorization |
| Tester | [Tester questions](tester.md) | Reproducible Postman requests, smoke tests, failure cases |
| Documentation | [Documentation questions](documentation.md) | Current code and docs alignment, API contract, setup steps |
| Whole system | [System questions](system.md) | Architecture, end-to-end demo, tradeoffs, limitations |

## Sample 90-second opening

“SkillSwap is a student skill-exchange website. Students can publish skills, search for people and listings, request an exchange, chat after acceptance, schedule sessions, and leave reviews. The frontend is plain JavaScript built with Vite; it calls an Express API that enforces authentication, roles, ownership, and exchange state. PostgreSQL stores the shared records and uses constraints and triggers for data integrity, notifications, and change tracking. The browser checks for new data every two seconds while visible, so updates appear automatically without a WebSocket connection. The API defines 50 routes; we verified key workflows with an API smoke test and a separate UI smoke test. The public frontend is on Vercel, while the current API demonstration depends on a fixed ngrok tunnel to a local backend and database. I will show the complete two-student exchange flow, then a rejected request to demonstrate the permission rules.”

## Suggested defense demonstration

1. Show `GET /api/health` returning `{"status":"ok","database":"connected"}`.
2. Sign in as two different students. Create a skill as one, then request it as the other.
3. Accept the exchange, send a chat message, and retrieve it from the second account.
4. Show the recipient's notification and explain the database trigger and two-second browser polling.
5. Demonstrate one rejected request, such as a missing token (`401`), nonparticipant chat access (`403`), or chat before acceptance (`409`).
6. Explain the deployment path: Vercel frontend → fixed ngrok URL → local Express API → PostgreSQL.

The [API contract](../API.md), [architecture](../architecture.md), [ERD](../ERD.md), and [role cheat sheets](../roles/README.md) contain the supporting detail. Live service availability depends on PostgreSQL, the backend, and ngrok running on the host computer.
