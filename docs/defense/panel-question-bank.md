# SkillSwap instructor panel question bank

This bank has **10 easy and 10 hard questions** for each development assignment and for the system as a whole. Easy questions check whether a presenter can explain the implemented feature. Hard questions ask for a trace, demonstration, failure analysis, or design decision. Ask presenters to show the relevant code, API response, database rule, or test result when answering.

The matching [instructor answer key](panel-answer-key.md) uses the same section headings and question numbers.

The four development assignments below are different from SkillSwap's account roles (`student`, `moderator`, and `admin`). The questions reflect the current Vite frontend, Express API, PostgreSQL database, and local API tunnel.

## Frontend developer

### Easy

1. What language and build tool does the frontend use?
2. Which file starts the frontend application, and which folder contains the page views?
3. What does `state.js` hold, and what does `data.js` do with API responses?
4. How does the frontend add a JWT to a protected API request?
5. Where is the sign-in token stored, and what happens to it when the user signs out?
6. What can a student filter by on the People page?
7. What controls are available in the Messages conversation list?
8. How does the navigation change on a phone-sized screen?
9. Which display preferences can a user change in Settings?
10. What command builds the frontend for deployment, and where is the output?

### Hard

1. Trace a login from the form submit event through token storage, `loadState()`, and the first authenticated render. Show the relevant functions.
2. Explain how `loadState()` combines public skills and the student's own skills without showing duplicate listings.
3. Show what happens when another student sends a message while the recipient is typing. How are the draft and scroll position preserved during the two-second refresh cycle?
4. The views build HTML strings. Identify two places where untrusted data enters the page and explain how you prevent an XSS attack there.
5. What happens in the browser when `/api/sync/version` returns `401`? How is that different from a temporary network failure?
6. Demonstrate the mobile Messages list and an open thread. Which state and CSS rules make the thread fill the screen and hide the app bars?
7. If the API renames `created_at` in message responses, what frontend files and tests must change? Trace the mapping to the rendered timestamp.
8. A user presses Enter twice while a message is being sent over a slow connection. What behavior does the current code allow, and how would you prevent duplicate sends?
9. Show how a keyboard user can search chats, select a conversation, write a multiline message, send it, and return to the list. Identify any accessibility gap you find.
10. If a student has thousands of messages, which parts of rendering and polling could become slow? Propose a measurable improvement that preserves chat behavior.

## Backend developer

### Easy

1. What responsibilities belong to routes, controllers, and models in this project?
2. Name two public API routes and two routes that require authentication.
3. What database does the API use, and where are its schema definitions stored?
4. What roles can an account have? Which role is assigned at public registration?
5. What is the purpose of the `Authorization: Bearer` header?
6. Which route creates a skill listing, and which route searches users?
7. What is the difference between a `401` and a `403` response?
8. What exchange steps occur between a request and a completed exchange?
9. Which API routes let students send direct and exchange messages?
10. Where are notifications stored, and which endpoint lists them?

### Hard

1. Trace one protected write request from route to middleware, controller, model, PostgreSQL, and JSON response. Point out every permission check.
2. A moderator's account is deactivated while its JWT is still valid. Explain why the next protected request is rejected.
3. Two clients submit the same exchange request at nearly the same time. Which controller checks and database constraint prevent duplicate open requests?
4. Why must an unrelated student be denied access to an exchange conversation even with a valid JWT? Demonstrate the relevant API response.
5. Explain how a multi-record exchange operation uses a transaction. What should remain in the database if the final statement fails?
6. What database action changes the sync version, and how does that change reach a user's browser?
7. Explain the profile photo upload's content type, size limit, storage, and retrieval path. What failure should invalid image data produce?
8. Trace how controller errors and PostgreSQL constraint errors become `400`, `401`, `403`, `404`, `409`, or `500` JSON responses.
9. Two participants propose an active session for the same exchange concurrently. Which database rule protects the workflow, and what response should the losing request receive?
10. Which queries or indexes would you inspect first if the inbox or People search became slow with a large database? How would you prove an index helps?

## Documentation developer

### Easy

1. Which document tells a new teammate how to run SkillSwap locally?
2. Which document lists the current API method, path, access rule, fields, and response keys?
3. What does the ERD explain that the API guide does not?
4. Where should a tester find the Postman setup steps?
5. What is the difference between the original project plan and the current implementation guides?
6. What is the difference between a development assignment and a system account role?
7. Which environment values must be configured before the backend can use PostgreSQL and sign JWTs?
8. How would you document a new API request so a student can run it manually in Postman?
9. What must the deployment guide say about Vercel, ngrok, Express, and PostgreSQL?
10. Which commands verify the API and UI after following the setup guide?

### Hard

1. The API catalog and an older role or defense note disagree on the number of routes. How would you establish the correct count, correct every affected reference, and prevent another mismatch?
2. The old project plan names a feature that is absent from current routes. How would you explain that difference without presenting a proposal as an implemented feature?
3. A backend developer adds a route with a new permission rule. Which code, API, Postman, role-guide, and test sources would you check before publishing its documentation?
4. A database migration changes a foreign key and allowed status values. How would you update the ERD, API examples, and failure cases consistently?
5. A draft guide says "the API is secure." Rewrite that claim as specific, verifiable statements and state what evidence is still missing.
6. Write the information a Postman example needs to demonstrate a `403` for a nonparticipant reading an exchange chat, including prerequisite accounts and records.
7. The fixed ngrok URL still resolves, but the host laptop is off. How would you explain the failed Vercel API call to a student using only the setup guide?
8. Ask a new teammate to follow the setup guide on a clean computer. What observations would show that the guide is complete or incomplete?
9. A response field changes from nullable to required. How would you identify and update every affected example without copying live private data into the repository?
10. Perform a consistency audit across the routes, API catalog, Postman collection, ERD, and role guides. What discrepancies would you prioritize, and why?

## Tester

### Easy

1. Which endpoint checks that both the API and database are available?
2. What do `npm run test:api` and `npm run test:ui` exercise?
3. How do you obtain and use a bearer token in Postman?
4. Describe a basic two-student skill exchange test.
5. Give one successful and one rejected test for student messaging.
6. What status codes do you expect for missing authentication, forbidden access, missing records, and conflicts?
7. Why should student, moderator, and admin accounts be tested separately?
8. What mobile layout behavior must be checked in a real browser rather than only in jsdom?
9. What information must a useful bug report contain?
10. What happens to the temporary records created by the automated smoke tests?

### Hard

1. Build a test matrix for Student A, Student B, an unrelated student, a moderator, and an admin across skills, chat, reports, and account management.
2. Design Postman requests that prove a valid JWT does not grant access to another student's private exchange or direct conversation.
3. How would you test duplicate exchange requests or session proposals made at nearly the same time? What database and API result would you expect?
4. Demonstrate an incoming message during an unsent multiline draft while the recipient is scrolled up. Which visible states must be preserved or updated?
5. Your Postman request passes on your machine but fails for a classmate. How would you isolate wrong environment variables, stale tokens, missing prerequisite records, and server failures?
6. The website displays a network error after a laptop restart. What sequence of checks distinguishes a stopped database, stopped API, stopped ngrok tunnel, and broken frontend rewrite?
7. Define a real-browser test for the Messages page at narrow and wide widths, including keyboard input, overflow, focus, and long messages.
8. Pick three boundary values for chat body, rating, and circle capacity. For each, state the request, expected status, and evidence needed to confirm the database did not store invalid data.
9. A smoke test is green. What important behavior could still be broken in production, and what additional focused test would detect it?
10. After a developer fixes a role-permission bug, how do you verify the original failure, nearby permissions, UI behavior, and absence of test-data contamination?

## Whole system

### Easy

1. What problem does SkillSwap solve for students?
2. What can students do that moderators and admins generally do not do in the student workflow?
3. What can a moderator do, and what extra control does an admin have?
4. Describe the main path from posting a skill to completing an exchange and leaving a review.
5. Which technologies serve the frontend, API, and database?
6. What information persists in PostgreSQL after a browser tab is closed?
7. How can a student find another student by name, year, or course?
8. What kinds of conversations does the Messages page combine?
9. How are sessions shown in the calendar?
10. How does a user learn about new activity in the app?

### Hard

1. Trace a completed exchange across browser events, HTTP requests, controller rules, database records, notifications, and UI refresh. Show one record or response at each step.
2. The Vercel page loads but sign-in fails after the host laptop is shut down. Trace the request path and identify every service that must be restarted.
3. Explain the system's actual update model. What delay can the two-second version polling introduce, and why is it inaccurate to call it instant server push?
4. If a student attempts to message someone before an exchange is accepted, which messaging route might still allow a direct message? Explain the difference between direct and exchange chat rules.
5. How do JWT authentication, current database role checks, ownership checks, and PostgreSQL constraints work together? Give one failure case each layer catches.
6. What happens to existing messages, reviews, and exchange history when a listing is hidden or an account is deactivated? Which records should remain for integrity?
7. If 1,000 students open the app at once, estimate the polling request rate. Which part of the current design would you change first, and how would you measure the improvement?
8. The system stores its token in `sessionStorage`. Explain the resulting security tradeoff and name concrete protections or tests that would reduce the risk of token theft.
9. Propose a deployment that keeps the API available when the developer laptop is off. What must move, and which connection, secret, and database concerns must be handled?
10. Give a live demonstration that separates implemented behavior from proposed future features. Which success and rejection cases would best prove the project works as claimed?
