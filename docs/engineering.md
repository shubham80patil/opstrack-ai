# How OpsTrack handles an incident

## A request from the form to MongoDB

React gathers the values in the incident dialog. The API helper sends JSON to Express. Authentication middleware verifies the signed session cookie and loads the user. The incident router validates the fields, checks that any assignee exists, allocates an incident number and writes the document with the first activity event. React opens the detail page using the MongoDB ID.

The public INC number is for humans. The database ID identifies a record in API calls. The counter can have gaps if a write fails after allocating a number.

## Two engineers edit the same incident

Both clients may read version 0. Each sends that version with its patch. If one write already finished, the route rejects the outdated version. If both requests passed that check, Mongoose optimistic concurrency checks the version again when saving. The fields and activity history are part of a single MongoDB document, so the losing request cannot append a misleading event.

The concurrency test uses two independently authenticated sessions and expects one HTTP 200 and one 409. It identifies the winner from the responses, then checks MongoDB for version 1, two timeline entries including creation, and a matching author and severity on the final event.

## When the AI service fails

The analysis endpoint requests structured output. A missing key returns 503, provider throttling returns 429 and an invalid model response returns 502. An unfinished incident cannot have a postmortem. On success, the analysis is transient and a postmortem is saved. A teammate's update during generation makes the save fail with a version conflict.

A live test used a fictional checkout delay. The generated explanation treated slow requests as failures. The sample only measured latency and included a timeout example. This illustrates why the responder should check error rates and traces independently before accepting a severity recommendation.

## Dashboard dates

The status cards count records in each state. The reported line groups creation timestamps by the viewer's local day. The resolved line uses the current resolution timestamp. Reopening removes that timestamp while retaining history. Tests cover a resolution across midnight and a ticket resolved twice on different days. Earlier points on the trend can change after a ticket reopens. To measure the number of recovery actions instead, count the transitions to Resolved in the timeline.

## Bugs caught during development

- A Windows build resolved imports for the queue component and its helper to the same file. Renaming the helper to `metrics.js` removed the ambiguity.
- A restart immediately after seeding initially preserved 37 of 48 records. Enabling journal acknowledgement for local MongoDB preserved all 48 on the repeat check.
- A browser assertion matched the words “troubleshooting steps” in introductory text while Gemini was still loading. The test now waits for the specific results heading. It also reloads a resolved incident to verify that its postmortem was saved.

## Reproduce the checks

Run `npm run check` and then `npm run test:browser`. Review `tests/api.test.js` for HTTP and database assertions, `tests/metrics.test.js` for filtering and dates, and `tests/browser.spec.js` for the desktop and mobile flow.
