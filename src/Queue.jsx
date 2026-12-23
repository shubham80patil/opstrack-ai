import React, { useState } from "react";
import {
  ChevronRight,
  ChevronLeft,
  Search,
  Inbox,
  ArrowUpDown,
  ArrowRight,
} from "lucide-react";
import { incidentId, statuses, severities } from "../shared/domain";
import { filterRows } from "./metrics.js";
import { Avatar, Severity, Status, relative, dateTime } from "./ui";

export function Table({ rows, team }) {
  return rows.length ? (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            {["Incident", "Severity", "Status", "Assignee", "Created", ""].map(
              (h) => (
                <th key={h}>{h}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const name = team.find((u) => u._id === r.assignee)?.name;
            const href = "#incident/" + r._id;
            return (
              <tr key={r._id} onClick={() => (location.hash = href)}>
                <td>
                  <a href={href}>{r.title}</a>
                  <small>
                    {incidentId(r.number)} <span>·</span> {r.service}
                  </small>
                </td>
                <td>
                  <Severity value={r.severity} />
                </td>
                <td>
                  <Status value={r.status} />
                </td>
                <td>
                  {name ? (
                    <div className="person">
                      <Avatar name={name} />
                      {name}
                    </div>
                  ) : (
                    "Unassigned"
                  )}
                </td>
                <td title={dateTime(r.createdAt)}>{relative(r.createdAt)}</td>
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="empty">
      <Inbox />
      <strong>No incidents found</strong>
      <small>Try another filter or report a new incident.</small>
    </div>
  );
}
export function Recent({ rows, team }) {
  return (
    <section className="panel">
      <div className="panelhead">
        <h2>Recent incidents</h2>
        <a className="link" href="#incidents">
          View all <ArrowRight size={15} />
        </a>
      </div>
      <Table rows={rows.slice(0, 5)} team={team} />
    </section>
  );
}
export default function Queue({ rows, team, initial }) {
  const [filters, set] = useState(initial),
    [page, move] = useState(0);
  const filtered = filterRows(rows, filters);
  const last = Math.max(0, Math.ceil(filtered.length / 10) - 1),
    current = Math.min(page, last);
  function bind(key) {
    return {
      value: filters[key] || "",
      onChange: (e) => {
        move(0);
        set({ ...filters, [key]: e.target.value });
      },
    };
  }
  return (
    <section className="panel">
      <div className="filters">
        <div className="input">
          <Search />
          <input
            type="search"
            aria-label="Search incidents"
            placeholder="Search title, service or ID"
            {...bind("query")}
          />
        </div>
        <select aria-label="Severity filter" {...bind("severity")}>
          <option value="">All severities</option>
          {severities.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Status filter" {...bind("status")}>
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Assignee filter" {...bind("assignee")}>
          <option value="">All assignees</option>
          <option value="none">Unassigned</option>
          {team.map((u) => (
            <option key={u._id} value={u._id}>
              {u.name}
            </option>
          ))}
        </select>
        <div className="input sort">
          <ArrowUpDown />
          <select aria-label="Sort by" {...bind("sort")}>
            {["Newest", "Oldest", "Severity", "Updated"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <button
          className="link"
          onClick={() => {
            set({});
            move(0);
          }}
        >
          Reset
        </button>
      </div>
      <Table
        rows={filtered.slice(current * 10, current * 10 + 10)}
        team={team}
      />
      <div className="pager">
        <small>{filtered.length} incidents</small>
        <button
          className="icon"
          disabled={!current}
          aria-label="Previous page"
          onClick={() => move(current - 1)}
        >
          <ChevronLeft />
        </button>{" "}
        {current + 1} / {last + 1}{" "}
        <button
          className="icon"
          disabled={current >= last}
          aria-label="Next page"
          onClick={() => move(current + 1)}
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
export function Team({ rows, team, user }) {
  return (
    <div className="teamgrid">
      {team.map((member) => {
        const owned = rows.filter((r) => r.assignee === member._id);
        return (
          <a
            className="panel member"
            key={member._id}
            href={"#incidents?assignee=" + member._id}
          >
            <div className="person">
              <Avatar name={member.name} />
              <h2>
                {member.name}
                {member._id === user._id ? " (you)" : ""}
              </h2>
              <ChevronRight />
            </div>
            <div>
              {statuses.map((status) => (
                <div key={status}>
                  <strong>
                    {owned.filter((r) => r.status === status).length}
                  </strong>
                  <small>{status}</small>
                </div>
              ))}
            </div>
          </a>
        );
      })}
    </div>
  );
}
