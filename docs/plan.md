# OpsTrack AI development plan

An on-call engineer needs to know which services are affected, who owns recovery, and what changed. Keep the incident record authoritative even when Gemini is unavailable.

1. Model one team's users and incidents. Keep the timeline on the incident and use a version check so a stale save cannot silently replace a teammate's work.
2. Expose authenticated Express routes for triage, assignment, resolution and retrospective review. Validate inputs and isolate the Gemini request behind a server module.
3. Build the dashboard, searchable queue, incident detail, team directory and forms. Make AI actions explicit and separate suggested severity from the team's decision.
4. Verify database writes and API failures with an isolated MongoDB instance. Exercise the browser journey from sign-in through resolution and deletion. Review narrow screens and publish screenshots.

For each Code0 consultation, compare the suggestion to a reproducible check before documenting the outcome.
