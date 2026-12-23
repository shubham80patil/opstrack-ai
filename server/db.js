import mongoose from "mongoose";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

export const local = !process.env.MONGODB_URI;
let mongo;

export async function connect() {
  let uri = process.env.MONGODB_URI;
  if (local) {
    if (process.env.NODE_ENV === "production")
      throw Error("Set MONGODB_URI in production.");
    const { MongoMemoryServer } = await import("mongodb-memory-server-core");
    const dbPath = resolve(".data", "db");
    await mkdir(dbPath, { recursive: true });
    mongo = await MongoMemoryServer.create({
      binary: { version: "8.2.11" },
      instance: { dbPath, storageEngine: "wiredTiger" },
    });
    uri = mongo.getUri("opstrack") + "?journal=true";
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 7000 });
}

export async function disconnect() {
  await mongoose.disconnect();
  await mongo?.stop({ doCleanup: false });
}
