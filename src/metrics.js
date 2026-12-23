import { incidentId, severities } from "../shared/domain.js";
export function filterRows(
  records,
  { query = "", severity, status, assignee, sort },
) {
  const search = query.trim().toLowerCase();
  const rows = records.filter(
    (r) =>
      (!severity || r.severity === severity) &&
      (!status || r.status === status) &&
      (!assignee || (r.assignee || "none") === assignee) &&
      [r.title, r.service, incidentId(r.number)].some((s) =>
        s.toLowerCase().includes(search),
      ),
  );
  if (sort === "Severity")
    rows.sort(
      (a, b) => severities.indexOf(a.severity) - severities.indexOf(b.severity),
    );
  else if (sort === "Oldest") rows.sort((a, b) => a.number - b.number);
  else if (sort === "Updated")
    rows.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  else rows.sort((a, b) => b.number - a.number);
  return rows;
}

export function series(records, days, now = new Date()) {
  const day = (date) => new Date(date).toDateString();
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(now);
    date.setDate(now.getDate() - days + i + 1);
    const count = (field) =>
      records.filter((r) => r[field] && day(r[field]) === day(date)).length;
    return {
      label: date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      Reported: count("createdAt"),
      Resolved: count("resolvedAt"),
    };
  });
}
