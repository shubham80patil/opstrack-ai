import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { severities, statuses } from "../shared/domain.js";
import { Incident, User, nextNumber } from "./models.js";
import { fail } from "./errors.js";
import { generate } from "./gemini.js";

const id = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier.");
const version = z.number().int().nonnegative();
const fields = z.strictObject({
  title: z.string().trim().min(3).max(120),
  service: z.string().trim().min(2).max(60),
  description: z.string().trim().min(5).max(4000),
  severity: z.enum(severities),
  status: z.enum(statuses).optional(),
  assignee: id.nullable().optional(),
  logs: z.string().trim().max(8000).optional(),
  resolution: z.string().trim().max(2000).optional(),
});
const update = fields
  .partial()
  .extend({ version, note: z.string().trim().max(1000).optional() });
const conflict = "This incident changed. Refresh and try again.";
const event = (req, message) => ({ actor: req.user._id, message });

async function ownerName(id) {
  if (!id) return "Unassigned";
  const user = await User.findById(id);
  if (!user) fail(400, "Choose a current team member.");
  return user.name;
}

export const incidents = Router();
incidents.get("/", async (req, res) => {
  res.json(
    await Incident.find()
      .select("-history -description -logs -resolution -report")
      .sort("-createdAt"),
  );
});
incidents.post("/", async (req, res) => {
  const data = fields.parse(req.body);
  const owner = await ownerName(data.assignee);
  const record = await Incident.create({
    ...data,
    number: await nextNumber(),
    reporter: req.user._id,
    resolvedAt: data.status === "Resolved" ? new Date() : null,
    history: [
      event(
        req,
        "Reported incident · " +
          data.severity +
          " · " +
          (data.status || "Open") +
          " · " +
          owner,
      ),
    ],
  });
  res.status(201).json(record);
});
incidents.param("id", async (req, res, next, value) => {
  req.record = await Incident.findById(id.parse(value));
  if (!req.record) fail(404, "Incident not found.");
  if (
    req.method !== "GET" &&
    version.parse(req.body?.version) !== req.record.version
  )
    fail(409, conflict);
  next();
});
incidents.get("/:id", (req, res) => res.json(req.record));
incidents.patch("/:id", async (req, res) => {
  const { version: expected, note, ...data } = update.parse(req.body);
  const record = req.record;
  const changes = [];
  for (const [field, value] of Object.entries(data)) {
    const before = record[field];
    if (String(before) === String(value)) continue;
    if (field === "assignee")
      changes.push("Assigned to " + (await ownerName(value)));
    else if (field === "status" || field === "severity")
      changes.push(before + " → " + value);
    else changes.push("Updated " + field);
    if (field === "status")
      record.resolvedAt = value === "Resolved" ? new Date() : null;
    record[field] = value;
  }
  if (!changes.length && !note)
    fail(400, "Make a change or write an update first.");
  if (record.report) {
    record.report = "";
    changes.push("Cleared outdated postmortem");
  }
  if (changes.length) record.history.push(event(req, changes.join(" · ")));
  if (note) record.history.push(event(req, note));
  await record.save();
  res.json(record);
});
incidents.delete("/:id", async (req, res) => {
  const result = await Incident.deleteOne({
    _id: req.record._id,
    version: req.record.version,
  });
  if (!result.deletedCount) fail(409, conflict);
  res.sendStatus(204);
});
incidents.post(
  "/:id/ai",
  rateLimit({
    windowMs: 60000,
    limit: 8,
    message: { error: "Wait a minute before asking Gemini again." },
  }),
  async (req, res) => {
    const { mode } = z
      .strictObject({ mode: z.enum(["analysis", "postmortem"]), version })
      .parse(req.body);
    const record = req.record;
    if (mode === "postmortem" && record.status !== "Resolved")
      fail(409, "Resolve the incident before generating a postmortem.");
    const result = await generate(record, mode);
    if (mode === "analysis") return res.json(result);
    record.report = result.report;
    record.history.push(event(req, "Generated a postmortem with Gemini"));
    await record.save();
    res.json(record);
  },
);
