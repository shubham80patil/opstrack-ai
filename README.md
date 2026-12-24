# OpsTrack AI

[GitHub repository](https://github.com/shubham80patil/opstrack-ai) · [Installation](#5-setup-and-installation-instructions) · [Screenshots and demo](#7-screenshots-and-short-demonstration) · [Code0 reviews](#9-three-development-tasks-reviewed-with-code0)

## 1. Project name and description

**OpsTrack AI** is a DevOps incident management application for an on-call engineering team. When a service fails, responders can see who owns the incident, what customers are experiencing and which recovery steps have already been tried. Gemini can analyze the evidence and draft a postmortem for review.

## 2. Features and functionality

| Workflow | What you can do |
| --- | --- |
| Sign in | Register, sign in and sign out. View incidents assigned to you. |
| Report and assign | Create, edit or delete an incident. Record the affected service, impact and error logs. Assign a teammate or leave it unassigned. |
| Prioritize | Choose Critical, High, Medium or Low severity. Track Open, In Progress and Resolved incidents. |
| Find incidents | Search by title, service or incident number. Filter by severity, status or assignee. Sort by age, severity or last update. |
| Monitor the team | Review status totals, severity distribution, daily trends and each responder's workload. |
| Investigate | Add timestamped notes and review changes. Ask Gemini for a summary, log analysis, severity recommendation, possible causes and troubleshooting steps. |
| Close and review | Record the resolution, generate a downloadable postmortem or reopen the incident while retaining its history. |

## 3. Technologies used

| Area | Technologies |
| --- | --- |
| Frontend | React 19, Vite, Recharts, Lucide React and CSS |
| Backend | Node.js and Express 5 |
| Database | MongoDB, Mongoose and `mongodb-memory-server-core` for local development and tests |
| Authentication and validation | JSON Web Tokens, HttpOnly cookies, bcryptjs, Zod, Helmet and Express Rate Limit |
| AI features | Google Gemini API with structured JSON responses |
| Testing | Node.js test runner, Supertest and Playwright |

## 4. Application architecture

The React client and Express API share one origin. Express handles authentication and validation, reads and writes MongoDB through Mongoose, and calls Gemini only when a responder requests an AI feature.

| Component | Responsibility |
| --- | --- |
| [React client](src/main.jsx) | Manages sessions and navigation. The dashboard and queue use [shared filtering and chart logic](src/metrics.js). |
| [Express API](server/app.js) | [Authentication](server/auth.js) hashes passwords and issues eight-hour JWTs. [Incident routes](server/incidents.js) validate edits and reject stale versions with HTTP 409. |
| [MongoDB models](server/models.js) | Store users, incidents and a counter for readable incident numbers. Each incident embeds its timeline so an edit and its history entry are saved together. |
| [Gemini integration](server/gemini.js) | Keeps the API key on the server and validates model output. A responder decides whether to apply a suggested severity. |

[Development plan](docs/plan.md) · [Design decisions and verification](docs/engineering.md)

<details>
<summary>HTTP API reference</summary>

All routes use the `/api` prefix. Send JSON for write requests and keep the session cookie. Errors use `{"error":"message"}`.

| Method and path | Behavior |
| --- | --- |
| GET /config | Demo and AI availability flags |
| POST /register, /login, /logout | Create a user, start or end a session |
| POST /demo | Enter the local sample workspace |
| GET /me, /team | Current user and available assignees |
| GET /incidents, /incidents/:id | Lightweight list or full detail with logs and history |
| POST /incidents | Create with title, service, description and severity |
| PATCH /incidents/:id | Send the current version and changed fields or a note |
| DELETE /incidents/:id | Delete with the current version after confirmation |
| POST /incidents/:id/ai | Send the version and mode `analysis` or `postmortem` |

</details>

### Known limitations

- This assessment models one trusted team. All registered users can edit and delete any incident. Public deployment would require membership controls, roles and a registration policy.
- The list is filtered and paginated in the browser. Use the refresh control for teammates' changes. Large deployments would benefit from database pagination and separate history storage.
- Dashboard counts reflect current records. The trend uses local calendar dates and each incident's latest active resolution. Deletion removes the incident and its timeline.
- Local demo access is for development. Production mode requires an external database, a persistent JWT secret and HTTPS for secure cookies. The server binds to loopback.
- AI results may be incomplete or inaccurate. The UI reports configuration, quota and provider errors, and manual incident tracking remains available.

## 5. Setup and installation instructions

Install Git and Node.js 22.13 or newer with npm. The application was tested with Node.js 24 on Windows.

```sh
git clone https://github.com/shubham80patil/opstrack-ai.git
cd opstrack-ai
npm ci
```

**Local demo mode** works without a separate MongoDB installation or Gemini key. The first start downloads the MongoDB 8.2.11 server binary, which can take several minutes. The local runner starts MongoDB on loopback and persists data in `.data/db` using WiredTiger.

### Optional configuration

Copy [`.env.example`](.env.example) to `.env` in the project root if you want to configure the server. Restart the server after changing it.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Leave blank for local demo mode. Supply a MongoDB URI with a database name to use your own database. This disables sample data and demo sign-in. |
| `JWT_SECRET` | Use a random secret of at least 32 characters. Required with an external database. Local mode generates a temporary secret when omitted, so restarting signs users out. |
| `GEMINI_API_KEY` | Optional server-side key from [Google AI Studio](https://aistudio.google.com/apikey). Core workflows work without it. |
| `GEMINI_MODEL` | Defaults to `gemini-3.1-flash-lite`. |
| `PORT` | Defaults to 4000. |

To generate a JWT secret locally, run `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Keep credentials in the ignored `.env` file. Never put them in a frontend variable or screenshot.

## 6. Instructions to run the application

From the project directory, start the development server.

```sh
npm run dev
```

Wait for the server URL, then open [http://127.0.0.1:4000](http://127.0.0.1:4000). Choose **Explore demo workspace** to try the sample data or **Create account** to register. With an external database, register or sign in with an existing account.

To run the compiled frontend, stop the development server with **Ctrl+C** and run the following commands.

```sh
npm run build
npm start
```

<details>
<summary>Run the automated tests</summary>

```sh
npm test
npm run build
npm run test:browser
```

The first command starts an isolated MongoDB instance and runs API and dashboard tests. The browser test uses installed Google Chrome and a separate temporary database. Set `BROWSER_CHANNEL=msedge` to use Microsoft Edge. Rebuild after frontend changes.

The default tests use simulated Gemini responses and make no paid AI requests. To exercise live analysis and postmortem creation on fictional records, configure the key in `.env` and run the following in PowerShell. The live test uses Gemini quota.

```powershell
$env:LIVE_AI = '1'
npm run test:browser
Remove-Item Env:LIVE_AI
```

</details>

## 7. Screenshots and short demonstration

![OpsTrack dashboard with status counts, incident trends and recent incidents](docs/dashboard.png)

[Sign-in screen](docs/sign-in.png) · [Mobile dashboard](docs/mobile.png) · [Team workload](docs/team.png) · [Incident details](docs/incident.png) · [Live Gemini analysis](docs/analysis.png) · [Resolution timeline and postmortem](docs/postmortem.png)

### Try the demo workspace

A fresh local workspace contains 48 fictional incidents and five responders. The screenshots show Shubham Patil as the sixth team member after adding and resolving a sample login incident.

1. Select **Open** on the dashboard, filter by **Critical** and open a ticket to inspect its logs and timeline.
2. Select **New incident**. Enter `Login failures after deployment` as the title, `Authentication Service` as the service and `40% of sign-in attempts return HTTP 500 after the latest deployment.` as the description. Choose **High**, assign a teammate and select **Create incident**.
3. Select **Edit incident**, change the status to **In Progress** and save. Add a note about what you checked. Verify that the activity history shows the update.
4. If Gemini is configured, select **Analyze incident** and confirm the transfer. Review the suggested severity and troubleshooting steps.
5. Mark the incident **Resolved** and enter recovery notes. With Gemini enabled, generate and download a postmortem. Further edits or notes clear the saved report so it can be regenerated.

Remove sensitive information before recording logs. The server masks some common credential patterns before sending data to Gemini, but cannot detect every secret. A postmortem also includes timeline text. Validate recommendations against monitoring data before acting.

<a name="ai-development-experience-with-code0"></a>

## 8. AI development experience with Code0

I used [Code0 (CodeZero) in VS Code](https://marketplace.visualstudio.com/items?itemName=frigga.code0) with OpenRouter to review three cases where the application could show misleading results. I asked for concrete test cases, checked the suggestions against the implementation and verified the outcomes with automated tests. One review produced incorrect HTTP status recommendations, so I kept the API's existing behavior and added tests to explain the distinction.

Codex assisted with implementation, test changes and documentation. Gemini powers the incident analysis and postmortem features inside OpsTrack.

## 9. Three development tasks reviewed with Code0

### Concurrent edits by two responders

- **Code0 suggestion.** Use two signed-in accounts and identify the winning request from the responses. The original test used one account for both edits.
- **Independent check.** The [API test](tests/api.test.js) sent two different severity changes for version 0 and read the saved incident directly from MongoDB.
- **Outcome.** One request succeeded and the other returned HTTP 409. The document advanced to version 1 and recorded exactly one edit with the winning responder's ID and severity.

### Failed Gemini postmortem generation

- **Code0 suggestion.** Check that failed generation leaves the report and timeline unchanged. Code0 also suggested HTTP 429 for incomplete output.
- **Independent check.** The [integration tests](tests/api.test.js) simulated malformed JSON, incomplete model output and throttling. They compared the entire MongoDB document before and after each failed postmortem request.
- **Outcome.** The report, history and version stayed intact. The tests confirmed HTTP 400 for malformed client JSON, 502 for invalid Gemini output and 429 for throttling.

### Reopened incidents on the dashboard

- **Code0 suggestion.** Follow a single ticket across three days to check for double counting.
- **Independent check.** The [chart test](tests/metrics.test.js) resolved the ticket on Monday, reopened it on Tuesday and resolved it again on Wednesday. The [API test](tests/api.test.js) checked the timeline and the list returned to the dashboard.
- **Outcome.** The final trend showed one report on Monday and one resolution on Wednesday. The timeline retained both resolution events, and the dashboard received one incident with its latest resolution date.

Run `npm test` to reproduce all three checks without an AI key.
