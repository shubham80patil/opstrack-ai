import { test } from "node:test";
import assert from "node:assert/strict";
import { filterRows, series } from "../src/metrics.js";

const rows = [
  {
    number: 1002,
    title: "Slow queue",
    service: "Orders",
    severity: "Medium",
    assignee: null,
    status: "Open",
  },
  {
    number: 1001,
    title: "Bad gateway",
    service: "Orders",
    severity: "Critical",
    assignee: "ops",
    status: "In Progress",
  },
];
test("search combines with ownership, status and severity filters", () => {
  assert.deepEqual(
    filterRows(rows, { query: "  orders ", status: "Open", assignee: "none" }),
    [rows[0]],
  );
  assert.deepEqual(
    filterRows(rows, { query: "Inc-1001", severity: "Critical" }),
    [rows[1]],
  );
  assert.deepEqual(filterRows(rows, { sort: "Severity" }), [rows[1], rows[0]]);
  assert.equal(rows[0].number, 1002);
});
test("chart uses local calendar days and counts only the latest active resolution", () => {
  const now = new Date(2026, 11, 24, 1);
  const sample = { createdAt: new Date(2026, 11, 23, 23, 59), resolvedAt: now };
  const counts = (data) =>
    series(data, 2, now).map(({ Reported, Resolved }) => [Reported, Resolved]);
  assert.deepEqual(counts([sample]), [
    [1, 0],
    [0, 1],
  ]);
  assert.deepEqual(counts([{ ...sample, resolvedAt: null }]), [
    [1, 0],
    [0, 0],
  ]);
});

test("resolving a reopened incident moves its single resolution to the latest day", () => {
  const monday = new Date(2026, 11, 21, 15);
  const tuesday = new Date(2026, 11, 22, 10);
  const wednesday = new Date(2026, 11, 23, 12);
  const incident = {
    createdAt: new Date(2026, 11, 21, 8).toISOString(),
    status: "Resolved",
    resolvedAt: monday.toISOString(),
  };
  const trend = (now, days) =>
    series([incident], days, now).map(({ Reported, Resolved }) => [
      Reported,
      Resolved,
    ]);

  assert.deepEqual(trend(monday, 1), [[1, 1]]);
  incident.status = "In Progress";
  incident.resolvedAt = null;
  assert.deepEqual(trend(tuesday, 2), [
    [1, 0],
    [0, 0],
  ]);
  incident.status = "Resolved";
  incident.resolvedAt = wednesday.toISOString();
  assert.deepEqual(trend(wednesday, 3), [
    [1, 0],
    [0, 0],
    [0, 1],
  ]);
});
