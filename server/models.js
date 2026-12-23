import mongoose from "mongoose";
import { severities, statuses } from "../shared/domain.js";

const { Schema, model } = mongoose;
const person = { type: Schema.Types.ObjectId, ref: "User" };
export const User = model(
  "User",
  new Schema(
    {
      name: { type: String, required: true, trim: true, maxlength: 60 },
      email: { type: String, required: true, unique: true, lowercase: true },
      passwordHash: { type: String, required: true, select: false },
    },
    { timestamps: true },
  ),
);

const event = new Schema(
  {
    actor: { ...person, required: true },
    message: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

export const Incident = model(
  "Incident",
  new Schema(
    {
      number: { type: Number, required: true, unique: true },
      title: { type: String, required: true, maxlength: 120 },
      service: { type: String, required: true, maxlength: 60 },
      description: { type: String, required: true, maxlength: 4000 },
      logs: { type: String, default: "", maxlength: 8000 },
      resolution: { type: String, default: "", maxlength: 2000 },
      severity: { type: String, required: true, enum: severities },
      status: { type: String, required: true, enum: statuses, default: "Open" },
      assignee: { ...person, default: null },
      reporter: { ...person, required: true },
      resolvedAt: { type: Date, default: null },
      history: [event],
      report: { type: String, default: "" },
    },
    { timestamps: true, versionKey: "version", optimisticConcurrency: true },
  ),
);

const Counter = model("Counter", new Schema({ _id: String, value: Number }));
export async function nextNumber() {
  const counter = await Counter.findByIdAndUpdate(
    "incident",
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return 1000 + counter.value;
}
