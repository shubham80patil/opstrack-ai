# OpsTrack AI

A MERN incident tracker for an on-call engineering team. Report a service failure, assign an owner, collect evidence and record how service was restored. Gemini can analyze the evidence and draft a postmortem for review.

![OpsTrack dashboard with status counts, incident trends and recent incidents](docs/dashboard.png)

[Sign-in screen](docs/sign-in.png) · [Incident timeline](docs/incident.png) · [Live Gemini analysis](docs/analysis.png) · [Mobile dashboard](docs/mobile.png)

## Run locally

Use Node.js 22.13 or newer and npm. Tested with Node.js 24 on Windows.

```sh
git clone https://github.com/shubham80patil/opstrack-ai.git
cd opstrack-ai
npm ci
npm run dev
```

Open [http://127.0.0.1:4000](http://127.0.0.1:4000). Choose **Explore demo workspace** to see 48 fictional incidents across five responders, or create an account in the same workspace.

The first local start downloads a MongoDB 8.2.11 server binary, which can take several minutes. The local runner starts a real MongoDB process on loopback and keeps its WiredTiger data in `.data/db`. Wait for the server URL to appear. Stop with Ctrl+C before starting another instance.

For the compiled frontend, run `npm run build` followed by `npm start`. Express serves both the UI and the API on the same port.

### Configuration

Copy `.env.example` to `.env` in the project root if you want to configure the server. Restart the server after changing it.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Leave blank for local demo mode. Supply a MongoDB URI with a database name to use your own database. This disables sample data and demo sign-in. |
| `JWT_SECRET` | Use a random secret of at least 32 characters. Required with an external database. Local mode generates a temporary secret when omitted, so restarting signs users out. |
| `GEMINI_API_KEY` | Optional server-side key from [Google AI Studio](https://aistudio.google.com/apikey). Core workflows work without it. |
| `GEMINI_MODEL` | Defaults to `gemini-3.1-flash-lite`. |
| `PORT` | Defaults to 4000. |

To generate a JWT secret locally, run `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Keep credentials in the ignored `.env` file. Never put them in a frontend variable or screenshot.

## Two-minute walkthrough

1. **Triage.** Choose **Open** on the dashboard, filter by **Critical** and open an incident. Review severity, owner, affected service, logs and timeline.
2. **Report.** Choose **New incident**, enter a title and impact, choose a service and assign a teammate. Find the ticket by its INC number or service. Sort by severity or last update.
3. **Respond.** Edit its status to **In Progress**. Add a progress note and review who changed the record. Use **Team** to see each responder's workload.
4. **Investigate.** Choose **Analyze incident** and confirm the data transfer. Review the summary, evidence, suggested severity, possible causes and troubleshooting steps. Severity only changes after user action.
5. **Close.** Mark the incident **Resolved**, enter recovery notes and generate a postmortem. The report is stored on the incident and can be downloaded. Further edits or notes clear the outdated report. Reopening clears the current resolution timestamp and retains the event history.

Remove sensitive information before recording logs. The server masks some common credential patterns before sending data to Gemini, but cannot detect every secret. A postmortem also includes timeline text. Validate recommendations against monitoring data before acting.

## Architecture

| Layer | Responsibilities |
| --- | --- |
| React, Vite, Recharts, Lucide | `src/main.jsx` controls session and navigation. `Dashboard.jsx`, `Queue.jsx` and `Incident.jsx` render the workflows. Pure filter and chart logic lives in `src/metrics.js`. |
| Node.js and Express | `server/app.js` composes middleware and routes. `auth.js` hashes passwords with bcrypt and issues eight-hour JWTs in HttpOnly cookies. `incidents.js` validates requests with Zod. |
| MongoDB and Mongoose | `server/models.js` defines users, incidents and an atomic counter for readable ticket numbers. Each incident embeds its timeline. |
| Google Gemini | `server/gemini.js` sends a limited set of fields to Google's generateContent endpoint. Zod validates the structured response before it reaches React. |

[Development plan](docs/plan.md) · [Design decisions and verification](docs/engineering.md)

### HTTP API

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

## Verification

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

## AI development experience with Code0

The [CodeZero VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) connected to OpenRouter for three reviews of OpsTrack. Codex assisted with implementation, test changes and documentation. The application's Gemini integration is separate from these development tools.

### 1. Identify the author of a concurrent edit

The original test sent two edits through the same account. Code0 suggested signing in as two responders, allowing either to win and checking the author of the saved event. The revised [API test](tests/api.test.js) sends both requests with version 0 against a real MongoDB process. One request succeeded and one returned 409. MongoDB stored version 1 and exactly one edit event with the winning responder's ID and severity.

### 2. Protect existing reports when Gemini fails

Code0 suggested checking the report and history after a failed generation. Its suggested error codes confused malformed client input with upstream failures. The [integration tests](tests/api.test.js) distinguish invalid client JSON (400), malformed or incomplete Gemini output (502) and provider throttling (429). Comparing the whole MongoDB document before and after each failed postmortem request confirmed that the previous report, history and version stayed intact.

### 3. Avoid double counting reopened incidents

Code0 suggested testing one ticket across three days. The [chart test](tests/metrics.test.js) resolves it on Monday, reopens it on Tuesday and resolves it again on Wednesday. The final trend counts one report on Monday and one resolution on Wednesday. A separate API check confirmed that the timeline retained both resolution events while the dashboard received one record with the latest resolution date.

Run `npm test` to reproduce all three checks without an AI key.

## Scope and limitations

- This assessment models one trusted team. All registered users can edit and delete any incident. Public deployment would require membership controls, roles and a registration policy.
- The list is filtered and paginated in the browser. Use the refresh control for teammates' changes. Large deployments would benefit from database pagination and separate history storage.
- Dashboard counts reflect current records. The trend uses local calendar dates and each incident's latest active resolution. Deletion removes the incident and its timeline.
- Local demo access is for development. Production mode requires an external database, a persistent JWT secret and HTTPS for secure cookies. The server binds to loopback.
- AI results may be incomplete or inaccurate. The UI reports configuration, quota and provider errors, and manual incident tracking remains available.
