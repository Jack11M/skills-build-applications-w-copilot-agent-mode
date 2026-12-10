# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Implement React route components in `octofit-tracker/frontend/src/components` and keep API construction and fetch behavior in `src/api/client.ts`. Each capability will render accessible loading, success, empty, and error states with Bootstrap classes.
- Logic tier decision: Keep Express routes thin in `src/routes/api.ts` and put validation and data aggregation in explicit functions in `src/services/octofitService.ts`. Return deliberate 4xx responses for invalid request data and 404 responses for missing users.
- Data tier decision: Add Mongoose required-field validation and ObjectId references in `src/models`. Preserve existing records by using stable upserts in `src/scripts/seed.ts`, reconcile demo user team memberships, and never clear collections during seeding.
- Activity tracking approach: Validate `userId` and `teamId` with `mongoose.isValidObjectId`, verify that both referenced records exist, and return 400 for missing or malformed input and 404 for missing references. Store the submitted references, type, and minutes plus `minutes` as `points` and the current UTC timestamp as `occurredAt`.
- Team management approach: Require `name` and `mascot` at both the API and Mongoose layers. Accept an optional `members` array, default it to an empty array, and preserve submitted team fields in list and create responses.
- Leaderboard approach: Aggregate activities by team, sum `points`, sort totals from highest to lowest, and assign 1-based ranks. Include teams with no activities where appropriate with a zero total rather than returning only teams that have records.
- Workout suggestions approach: Look up the user by the decoded email parameter, then select workouts whose `focus` matches the user's recent activity or `fitnessGoal`. Prefer the recent activity focus for a matching workout; otherwise fall back to the user's goal, then return ordered suggestions with a human-readable `reason`.

## Test plan

- Start with the data tier and run `npm run test:data --prefix octofit-tracker/backend`. A failure here means Mongoose validation or seed behavior is incomplete. Current result: 4 failures and 1 pass; required validation is missing for `User`, `Team`, `Activity`, and `Workout`.
- Next run `npm run test:api --prefix octofit-tracker/backend`. Failures mean Express routes or service behavior does not satisfy the API contract. Current result: 4 failures; activity/team creation is unimplemented, leaderboard aggregation is empty, and workout suggestions lack a reason.
- Add presentation behavior and run `npm test --prefix octofit-tracker/frontend`. Failures mean route components or their loading, empty, success, or error states do not match the frontend contract. Current result: 15 failures; all route success and state-rendering cases are pending.
- Run `npm run build --prefix octofit-tracker/backend` to verify TypeScript and catch service or model type regressions after the backend tests pass.
- Run `npm run build --prefix octofit-tracker/frontend` to verify TypeScript and the Vite production bundle after the presentation tests pass.
- Implementation order: data models and seed -> data tests -> API services/routes -> API tests -> React API client/components -> frontend tests -> backend and frontend builds.
