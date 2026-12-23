import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { authRouter } from "./auth.js";
import { incidents } from "./incidents.js";
import { handleError } from "./errors.js";

export function createApp({ secret, demo = false, dev = false }) {
  if (!secret || secret.length < 32)
    throw Error("Set JWT_SECRET to at least 32 random characters.");
  const app = express();
  app.use(
    helmet({
      contentSecurityPolicy: dev
        ? false
        : { directives: { "upgrade-insecure-requests": null } },
      strictTransportSecurity: process.env.NODE_ENV === "production",
    }),
  );
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      if (
        req.method !== "GET" &&
        (!req.is("application/json") ||
          req.get("Sec-Fetch-Site") === "cross-site")
      )
        return res.status(403).json({ error: "Use a same-site JSON request." });
      next();
    },
    express.json({ limit: "64kb" }),
    cookieParser(),
  );
  app.get("/api/config", (req, res) =>
    res.json({ demo, ai: Boolean(process.env.GEMINI_API_KEY) }),
  );
  app.use("/api", authRouter(secret, demo));
  app.use("/api/incidents", incidents);
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Route not found." }),
  );
  app.use(handleError);
  return app;
}
