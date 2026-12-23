import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { createApp } from "../server/app.js";
import { User, Incident } from "../server/models.js";

const app = createApp({ secret: "x".repeat(48) });
const agent = request.agent(app);
const teammate = request.agent(app);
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
    await teammate
      .post("/api/register")
      .send({ ...account, name: "Second responder", email: "two@example.test" })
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
  await agent.post("/api/incidents").type("json").send("{broken").expect(400);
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
  const closedAgain = await agent
    .patch(path)
    .send({ version: 2, status: "Resolved" })
    .expect(200);
  assert.ok(closedAgain.body.resolvedAt);
  assert.equal(
    closedAgain.body.history.filter((event) =>
      event.message.includes("→ Resolved"),
    ).length,
    2,
  );
  const list = (await agent.get("/api/incidents").expect(200)).body;
  const matches = list.filter((r) => r._id === record._id);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].status, "Resolved");
  assert.equal(matches[0].resolvedAt, closedAgain.body.resolvedAt);
  await agent.delete(path).send({ version: 3 }).expect(204);
  assert.equal(await Incident.findById(record._id), null);
});
test("two responders saving version zero produce exactly one edit and one event", async () => {
  const record = await create(),
    path = "/api/incidents/" + record._id;
  const edits = [
    { client: agent, actor: record.reporter, severity: "Critical" },
    { client: teammate, actor: member._id, severity: "Low" },
  ];
  assert.notEqual(edits[0].actor, edits[1].actor);
  const results = await Promise.all(
    edits.map(({ client, severity }) =>
      client.patch(path).send({ version: 0, severity }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const winner = edits[results.findIndex((r) => r.status === 200)];
  const dbRecord = await Incident.findById(record._id);
  assert.equal(dbRecord.version, 1);
  assert.equal(dbRecord.severity, winner.severity);
  assert.equal(dbRecord.history.length, 2);
  assert.equal(String(dbRecord.history[1].actor), winner.actor);
  assert.equal(dbRecord.history[1].message, "High → " + winner.severity);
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
  const reply = (text) =>
    Response.json({
      candidates: [{ content: { parts: [{ text }] } }],
    });
  const analysis = {
    summary: "Timeout",
    severity: "Critical",
    reason: "High impact",
    analysis: "Overload",
    causes: ["Load"],
    steps: ["Check metrics"],
  };
  const fake = t.mock.method(globalThis, "fetch", async () =>
    reply(JSON.stringify(analysis)),
  );
  fake.mock.mockImplementationOnce(async () => reply("{}"));
  await ai("analysis").expect(502);
  await ai("analysis").expect(200);
  assert.equal((await Incident.findById(record._id)).severity, "High");
  await agent.patch(path).send({ version: 0, status: "Resolved" }).expect(200);
  const snapshot = () => Incident.findById(record._id).lean();
  const resolved = await snapshot();
  fake.mock.mockImplementation(async () => reply("{broken"));
  await ai("postmortem", 1).expect(502);
  assert.deepEqual(await snapshot(), resolved);

  const output = { report: "Recovered after rollback" };
  fake.mock.mockImplementation(async () => reply(JSON.stringify(output)));
  await ai("postmortem", 1).expect(200);
  const saved = await snapshot();
  assert.equal(saved.report, output.report);
  for (const [status, response] of [
    [429, () => new Response(null, { status: 429 })],
    [502, () => reply("{}")],
  ]) {
    fake.mock.mockImplementation(response);
    await ai("postmortem", 2).expect(status);
    assert.deepEqual(await snapshot(), saved);
  }
  await agent.patch(path).send({ version: 2, status: "Open" }).expect(200);
  assert.equal((await Incident.findById(record._id)).report, "");
});
