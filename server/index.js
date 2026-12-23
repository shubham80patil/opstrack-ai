import express from "express";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { connect, disconnect, local } from "./db.js";
import { createApp } from "./app.js";
import { seed } from "./seed.js";

const dev = process.argv.includes("--dev");
const port = Number(process.env.PORT || 4000);
const secret =
  process.env.JWT_SECRET || (local ? randomBytes(48).toString("hex") : null);
const app = createApp({ secret, demo: local, dev });
try {
  await connect();
  if (local) await seed();
  let vite;
  const server = app.listen(port, "127.0.0.1");
  if (dev) {
    const { createServer } = await import("vite");
    vite = await createServer({
      server: { middlewareMode: true, hmr: { server } },
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("/{*path}", (req, res) => res.sendFile(resolve("dist/index.html")));
  }
  console.log("OpsTrack AI running at http://127.0.0.1:" + port);
  async function shutdown() {
    server.close();
    await vite?.close();
    await disconnect();
    process.exit(0);
  }
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  console.error(
    "Startup failed. Check MongoDB availability, .env settings and the selected port.",
    error.name,
  );
  await disconnect();
  process.exit(1);
}
