import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { createApp } from "../server/app.js";
import { User, Incident } from "../server/models.js";

const app = createApp({ secret: "x".repeat(48) });
const agent = request.agent(app);
const account = {
  name: "On Call",
  email: "oncall@example.test",
  password: "localtest123",
};
const input = {
  title: "Payment timeout",
  description: "Checkout service is timing out.",
  severity: "High",
  service: "Checkout",
};
let db, member;
before(async () => {
  db = await MongoMemoryServer.create({ binary: { version: "8.2.11" } });
  await mongoose.connect(db.getUri());
  await Promise.all([User.init(), Incident.init()]);
  member = (
    await request(app)
      .post("/api/register")
      .send({ ...account, email: "two@example.test" })
      .expect(201)
  ).body;
  await agent.post("/api/register").send(account).expect(201);
});
after(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
async function create() {
  return (await agent.post("/api/incidents").send(input).expect(201)).body;
}
test("sessions, unique email, hashes and logout", async () => {
  await request(app).get("/api/incidents").expect(401);
  await request(app)
    .post("/api/register")
    .send({ ...account, email: account.email.toUpperCase() })
    .expect(409);
  assert.notEqual(
    (await User.findOne().select("+passwordHash")).passwordHash,
    account.password,
  );
  const client = request.agent(app);
  await client
    .post("/api/login")
    .send({ email: account.email, password: "invalid1234" })
    .expect(401);
  const res = await client
    .post("/api/login")
    .send({ email: account.email, password: account.password })
    .expect(200);
  assert.match(res.headers["set-cookie"][0], /HttpOnly/);
  assert.ok(!("passwordHash" in res.body));
  await client.get("/api/me").expect(200);
  await client.post("/api/logout").send({}).expect(204);
  await client.get("/api/me").expect(401);
});
test("rejects invalid input, missing owners, cross-site writes and bad IDs", async () => {
  for (const change of [
    { severity: "urgent" },
    { assignee: "f".repeat(24) },
    { title: "" },
    { report: "fake" },
  ])
    await agent
      .post("/api/incidents")
      .send({ ...input, ...change })
      .expect(400);
  await agent
    .post("/api/incidents")
    .set("Sec-Fetch-Site", "cross-site")
    .send(input)
    .expect(403);
  await agent.get("/api/incidents/bad").expect(400);
  await agent.get("/api/incidents/" + "f".repeat(24)).expect(404);
});
test("assign, resolve, reopen and delete with an audit trail", async () => {
  const record = await create(),
    path = "/api/incidents/" + record._id;
  const { body } = await agent
    .patch(path)
    .send({
      version: 0,
      assignee: member._id,
      status: "Resolved",
      note: "Fixed",
    })
    .expect(200);
  assert.equal(body.assignee, member._id);
  assert.ok(body.resolvedAt);
  assert.equal(body.history.at(-1).message, "Fixed");
  await agent.delete(path).send({ version: 0 }).expect(409);
  const reopened = await agent
    .patch(path)
    .send({ version: 1, status: "In Progress", assignee: null })
    .expect(200);
  assert.equal(reopened.body.resolvedAt, null);
  assert.equal(reopened.body.assignee, null);
  await agent.delete(path).send({ version: 2 }).expect(204);
  assert.equal(await Incident.findById(record._id), null);
});
test("two responders saving version zero produce exactly one edit and one event", async () => {
  const record = await create(),
    path = "/api/incidents/" + record._id;
  const results = await Promise.all(
    ["Critical", "Low"].map((severity) =>
      agent.patch(path).send({ version: 0, severity }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const dbRecord = await Incident.findById(record._id);
  assert.equal(dbRecord.version, 1);
  assert.equal(dbRecord.history.length, 2);
  assert.ok(dbRecord.history[1].message.endsWith(dbRecord.severity));
});
test("AI guardrails and saved report invalidation", async (t) => {
  const record = await create(),
    path = "/api/incidents/" + record._id;
  const ai = (mode, version = 0) =>
    agent.post(path + "/ai").send({ version, mode });
  await ai("postmortem").expect(409);
  delete process.env.GEMINI_API_KEY;
  await ai("analysis").expect(503);
  process.env.GEMINI_API_KEY = "test-only";
  let output = {};
  const fake = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(output) }] } }],
    }),
  );
  await ai("analysis").expect(502);
  output = {
    summary: "Timeout",
    severity: "Critical",
    reason: "High impact",
    analysis: "Overload",
    causes: ["Load"],
    steps: ["Check metrics"],
  };
  await ai("analysis").expect(200);
  assert.equal((await Incident.findById(record._id)).severity, "High");
  await agent.patch(path).send({ version: 0, status: "Resolved" }).expect(200);
  output = { report: "Recovered after rollback" };
  await ai("postmortem", 1).expect(200);
  assert.equal((await Incident.findById(record._id)).report, output.report);
  await agent.patch(path).send({ version: 2, status: "Open" }).expect(200);
  assert.equal((await Incident.findById(record._id)).report, "");
  fake.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  await ai("analysis", 3).expect(429);
  fake.mock.mockImplementation(async () =>
    Response.json({
      candidates: [{ content: { parts: [{ text: "{broken" }] } }],
    }),
  );
  await ai("analysis", 3).expect(502);
});
