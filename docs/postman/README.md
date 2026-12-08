# Postman setup

See the [API cheat sheet](../API.md) for the access level, input fields, response key, and workflow rule for every request.

Import [SkillSwap.postman_collection.json](SkillSwap.postman_collection.json) and [SkillSwap.local.postman_environment.json](SkillSwap.local.postman_environment.json) into Postman. Select **SkillSwap Local** in the environment selector.

1. Start PostgreSQL and run `npm run dev:api` from the repository root. The **Health** request should return `200` and `{"status":"ok","database":"connected"}`.
2. Set the environment's `email` and `password` to an existing student account, then send **Health and auth → Log in**. The collection saves the returned JWT as `token` and the account ID as `userId`.
3. Send **Current user**, **Categories**, or **Browse skills** to verify authenticated requests.
4. To try write requests, use an account you can modify. Create requests save returned IDs into environment variables for later requests. Fill `otherUserId` and `notificationId` from relevant list responses. Staff and administrator endpoints require the matching role.

If you need sample accounts, run `npm run seed:test` and use a test account from its output. The collection and environment files contain no live credentials or tokens. The Postman app stores values you enter and any JWT saved by the login script in its selected environment.

Use `http://127.0.0.1:3000` as `baseUrl` when Postman is on the same computer. If Postman runs on another device, point `baseUrl` to a reachable API host and port. The website's ngrok URL exposes port 5173 and can proxy `/api` while that tunnel is running.
