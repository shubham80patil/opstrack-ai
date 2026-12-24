import { test, expect } from "@playwright/test";
import express from "express";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { createApp } from "../server/app.js";
import { seed } from "../server/seed.js";
import { Incident } from "../server/models.js";
import { readFile } from "node:fs/promises";

test.use({
  launchOptions: { channel: process.env.BROWSER_CHANNEL || "chrome" },
  viewport: { width: 1440, height: 1110 },
});
let server, db, url;
if (process.env.LIVE_AI === "1") process.loadEnvFile();
test.beforeAll(async () => {
  db = await MongoMemoryServer.create({ binary: { version: "8.2.11" } });
  await mongoose.connect(db.getUri());
  await seed();
  const app = createApp({ secret: "t".repeat(48), demo: true });
  app.use(express.static("dist"));
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  url = "http://127.0.0.1:" + server.address().port;
});
test.afterAll(async () => {
  server?.close();
  await mongoose.disconnect();
  await db?.stop();
});

test("desktop and mobile incident lifecycle", async ({ page }) => {
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path:
        (process.env.SCREENSHOTS === "1" ? "docs/" : "test-results/") +
        name +
        ".png",
      fullPage: true,
      animations: "disabled",
    });
  };
  await page.goto(url);
  await expect(page.getByText("Welcome back")).toBeVisible();
  await shot("sign-in");
  await click("Explore demo workspace");
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await expect(page.locator(".recharts-sector").first()).toBeVisible();
  await shot("dashboard");
  await page.getByLabel("Trend period").selectOption("14");
  await page.getByRole("link", { name: "View all" }).click();
  await page.getByLabel("Severity filter").selectOption("Critical");
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page.getByLabel("Status filter").selectOption("Open");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.locator("tbody a").first().click();
  await expect(page.getByText("Activity history")).toBeVisible();
  if (process.env.LIVE_AI === "1") {
    test.setTimeout(90000);
    await shot("incident");
    await click("Analyze incident");
    await click("Continue");
    await expect(
      page.getByRole("heading", { name: "Troubleshooting steps", exact: true }),
    ).toBeVisible({
      timeout: 35000,
    });
    await shot("analysis");
  } else await shot("incident");
  await click("New incident");
  await page.getByLabel("Incident title").fill("Test worker crash");
  await page.getByLabel("Affected service").fill("Background jobs");
  await page
    .getByLabel("Description")
    .fill("Workers fail while draining the queue");
  await page
    .getByRole("combobox", { name: "Assignee" })
    .selectOption({ label: "Priya Shah" });
  await click("Create incident");
  await expect(
    page.getByRole("heading", { name: "Test worker crash" }),
  ).toBeVisible();
  await page.getByLabel("Activity note").fill("Restarting worker");
  await click("Add note");
  await expect(page.getByText("Restarting worker")).toBeVisible();
  await click("Edit incident");
  await page
    .getByRole("combobox", { name: "Status", exact: true })
    .selectOption("Resolved");
  await page.getByLabel("Resolution notes").fill("Worker restarted");
  await click("Save changes");
  await expect(page.getByText("Worker restarted")).toBeVisible();
  if (process.env.LIVE_AI === "1") {
    await click("Generate postmortem");
    await click("Continue");
    await expect(page.getByText("Download report")).toBeVisible({
      timeout: 35000,
    });
    await page.reload();
    await expect(page.getByText("Download report")).toBeVisible();
  }
  await click("Delete incident");
  await click("Delete permanently");
  await page.getByLabel("Search incidents").fill("Test worker crash");
  await expect(page.getByText("No incidents found")).toBeVisible();
  await click("Sign out");
  await click("Create account");
  await page.getByLabel("Full name").fill("Test engineer");
  await page.getByLabel("Email address").fill("engineer@example.test");
  await page.locator("[name=password]").fill("testpassword");
  await page.locator("form button[type=submit], form button.primary").click();
  await expect(page.getByText("Test engineer")).toBeVisible();
  await click("Sign out");
  await page.getByLabel("Email address").fill("engineer@example.test");
  await page.locator("[name=password]").fill("testpassword");
  await click("Sign in");
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel("Menu", { exact: true })).toBeVisible();
  await page.mouse.move(1, 1);
  await shot("mobile");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await click("Menu");
  await page.getByRole("link", { name: "Team", exact: true }).click();
  await expect(page.getByText("Test engineer (you)")).toBeVisible();
  expect(errors).toEqual([]);
});

test("saved postmortem formats headings, lists and the text download", async ({
  page,
}, testInfo) => {
  const report = [
    "### Impact",
    "After deployment, **40% of customers** could not sign in. Existing sessions continued to work.",
    "",
    "### Timeline",
    "- **10:30 AM** Deployment completed.",
    "- **10:32 AM** The authentication service reported connection timeouts.",
    "- **10:33 AM** Sign-in failures reached 40%.",
    "",
    "### Likely Cause",
    "The new connection pool settings caused timeouts under load.",
    "",
    "Recovery:",
    "The team restored the previous settings and restarted the service.",
    "",
    "### Follow-up Actions",
    "1. Validate connection settings before deployment.",
    "2. Add a sign-in smoke test.",
    "",
    "**Unknowns**",
    "- Why did pre-production checks miss this change?",
  ].join("\r\n");
  const incident = await Incident.findOneAndUpdate(
    { status: "Resolved" },
    { report },
  );
  await page.request.post(url + "/api/demo", { data: {} });
  await page.goto(url + "/#incident/" + incident._id);
  const panel = page.getByRole("region", { name: "Postmortem" });
  await expect(panel.getByRole("heading", { level: 4 })).toHaveText([
    "Impact",
    "Timeline",
    "Likely Cause",
    "Recovery",
    "Follow-up Actions",
    "Unknowns",
  ]);
  await expect(panel.locator("ul li")).toHaveCount(4);
  await expect(panel.locator("ol li")).toHaveCount(2);
  await expect(panel.locator("p strong")).toHaveText("40% of customers");
  await expect(panel).not.toContainText(/###|\*\*/);
  await panel.screenshot({ path: testInfo.outputPath("postmortem.png") });
  const ready = page.waitForEvent("download");
  await panel.getByRole("link", { name: "Download report" }).click();
  const download = await ready;
  const text = await readFile(await download.path(), "utf8");
  expect(text).toContain("Impact\n──────");
  expect(text).toContain("• 10:30 AM Deployment completed.");
  expect(text).toContain("2. Add a sign-in smoke test.");
  expect(text).not.toMatch(/###|\*\*/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    panel.getByRole("link", { name: "Download report" }),
  ).toBeVisible();
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await panel.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("mobile-postmortem.png"),
  });
  expect((await Incident.findById(incident._id)).report).toBe(report);
});
