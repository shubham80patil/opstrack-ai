import React, { useState } from "react";
import {
  Pencil,
  Trash2,
  Sparkles,
  Send,
  ArrowLeft,
  Download,
  History,
  FileText,
} from "lucide-react";
import {
  Avatar,
  Severity,
  Status,
  ErrorBox,
  Spinner,
  Modal,
  dateTime,
} from "./ui";
import { api } from "./api";
import { incidentId, statuses, severities } from "../shared/domain";

export function IncidentForm({ record, team, close, saved }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [status, setStatus] = useState(record?.status || "Open");
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!data.assignee) data.assignee = null;
    setBusy(true);
    try {
      const next = record
        ? await api("incidents/" + record._id, "PATCH", {
            ...data,
            version: record.version,
          })
        : await api("incidents", "POST", data);
      saved(next);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <Modal title={record ? "Edit incident" : "New incident"} close={close}>
      <form className="editor" onSubmit={submit}>
        <label>
          Incident title
          <input
            name="title"
            placeholder="e.g. Elevated checkout latency"
            required
            minLength={3}
            maxLength={120}
            defaultValue={record?.title}
          />
        </label>
        <div className="pair">
          <label>
            Affected service
            <input
              name="service"
              required
              minLength={2}
              maxLength={60}
              placeholder="e.g. Payments"
              defaultValue={record?.service}
            />
          </label>
          <label>
            Assignee
            <select name="assignee" defaultValue={record?.assignee || ""}>
              <option value="">Unassigned</option>
              {team.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="pair">
          <label>
            Severity
            <select name="severity" defaultValue={record?.severity || "Medium"}>
              {severities.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Description
          <textarea
            name="description"
            required
            minLength={5}
            maxLength={4000}
            rows={3}
            placeholder="Describe the symptoms and customer impact"
            defaultValue={record?.description}
          />
        </label>
        <label>
          Error logs (optional)
          <textarea
            name="logs"
            rows={2}
            maxLength={8000}
            placeholder="Remove secrets and personal data before pasting"
            defaultValue={record?.logs}
          />
        </label>
        {(status === "Resolved" || record?.resolution) && (
          <label>
            Resolution notes
            <textarea
              name="resolution"
              rows={2}
              maxLength={2000}
              defaultValue={record?.resolution}
              placeholder="What restored service?"
            />
          </label>
        )}
        {record?.report && (
          <small>
            Changes clear the saved postmortem. Download a copy first if needed.
          </small>
        )}
        <ErrorBox error={error} />
        <div className="actions">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy && <Spinner />}
            {record ? "Save changes" : "Create incident"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Incident({ record: r, team, edit, saved, ai }) {
  const [busy, work] = useState(""),
    [error, fail] = useState(""),
    [analysis, set] = useState(null),
    [confirm, ask] = useState("");
  const path = "incidents/" + r._id;
  const member = (id) => team.find((m) => m._id === id)?.name || "Unassigned";
  async function run(mode, data = {}) {
    work(mode);
    fail("");
    ask("");
    const body = { version: r.version, ...data };
    try {
      if (mode === "delete") {
        await api(path, "DELETE", body);
        saved(null);
      } else if (mode === "edit") saved(await api(path, "PATCH", body));
      else {
        const result = await api(path + "/ai", "POST", { ...body, mode });
        if (mode === "analysis") set(result);
        else saved(result);
      }
    } catch (e) {
      fail(e.message);
    } finally {
      work("");
    }
  }
  const deleting = confirm === "delete";
  const resolved = r.status === "Resolved";
  return (
    <>
      <a className="link" href="#incidents">
        <ArrowLeft />
        All incidents
      </a>
      <div className="detailhead">
        <div>
          <div className="row">
            <small>{incidentId(r.number)}</small>
            <Severity value={r.severity} />
            <Status value={r.status} />
          </div>
          <h1>{r.title}</h1>
        </div>
        <div className="row">
          <button className="secondary" disabled={!!busy} onClick={edit}>
            <Pencil /> Edit incident
          </button>
          <button
            className="secondary danger"
            aria-label="Delete incident"
            disabled={!!busy}
            onClick={() => ask("delete")}
          >
            <Trash2 />
          </button>
        </div>
      </div>
      <ErrorBox error={error} />
      <div className="details">
        <div className="stack">
          <section className="panel content">
            <div className="facts">
              <div>
                <small>Service</small>
                {r.service}
              </div>
              <div>
                <small>Assignee</small>
                <div className="person">
                  <Avatar name={member(r.assignee)} />
                  {member(r.assignee)}
                </div>
              </div>
              <div>
                <small>Reported by {member(r.reporter)}</small>
                {dateTime(r.createdAt)}
              </div>
            </div>
            <h3>Description</h3>
            <p>{r.description}</p>
            {r.logs && (
              <>
                <h3>Error logs</h3>
                <pre>{r.logs}</pre>
              </>
            )}
            {r.resolution && (
              <>
                <h3>Resolution notes</h3>
                <p>{r.resolution}</p>
              </>
            )}
          </section>
          <section className="panel content assistant">
            <h2>
              <Sparkles /> Gemini assistant
            </h2>
            <p>
              {ai
                ? "Analyze this incident for likely causes and troubleshooting steps. Review suggestions before acting."
                : "Set GEMINI_API_KEY on the server to enable analysis and reports."}
            </p>
            <div className="row">
              <button
                className="primary"
                disabled={!ai || !!busy}
                onClick={() => ask("analysis")}
              >
                {busy === "analysis" ? <Spinner /> : <Sparkles />}Analyze
                incident
              </button>
              {resolved && (
                <button
                  disabled={!ai || !!busy}
                  className="secondary"
                  onClick={() => ask("postmortem")}
                >
                  {busy === "postmortem" ? <Spinner /> : <FileText />}
                  {r.report ? "Regenerate" : "Generate"} postmortem
                </button>
              )}
            </div>
            {analysis && (
              <div className="result">
                <h3>Summary</h3>
                <p>{analysis.summary}</p>
                <h3>Analysis</h3>
                <p>{analysis.analysis}</p>
                <h3>
                  Suggested severity · <Severity value={analysis.severity} />
                </h3>
                <p>{analysis.reason}</p>
                {r.severity !== analysis.severity && (
                  <button
                    disabled={!!busy}
                    className="link"
                    onClick={() => run("edit", { severity: analysis.severity })}
                  >
                    Apply {analysis.severity} severity
                  </button>
                )}
                <h3>Possible causes</h3>
                <ul>
                  {analysis.causes.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
                <h3>Troubleshooting steps</h3>
                <ol>
                  {analysis.steps.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ol>
              </div>
            )}
            {r.report && (
              <div className="result">
                <h3>Postmortem</h3>
                <p>{r.report}</p>
                <a
                  className="link"
                  download={incidentId(r.number) + "-postmortem.txt"}
                  href={
                    "data:text/plain;charset=utf-8," +
                    encodeURIComponent(r.title + "\n\n" + r.report)
                  }
                >
                  <Download /> Download report
                </a>
              </div>
            )}
          </section>
        </div>
        <section className="panel content history">
          <h2>
            <History /> Activity history
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run("edit", { note: e.currentTarget.elements.note.value });
            }}
          >
            <textarea
              rows={3}
              name="note"
              aria-label="Activity note"
              placeholder="Add a progress update…"
              required
              maxLength={1000}
            />
            {r.report && <small>Adding a note clears the saved report.</small>}
            <button className="secondary" disabled={!!busy}>
              <Send />
              Add note
            </button>
          </form>
          {[...r.history].reverse().map((item, i) => (
            <div className="entry" key={i}>
              <Avatar name={member(item.actor)} />
              <div>
                <b>{member(item.actor)}</b>
                <p>{item.message}</p>
                <small>{dateTime(item.at)}</small>
              </div>
            </div>
          ))}
        </section>
      </div>
      {confirm && (
        <Modal
          title={deleting ? "Delete incident?" : "Send incident to Gemini?"}
          close={() => ask("")}
        >
          <div className="content">
            <p>
              {deleting
                ? "This permanently removes " +
                  incidentId(r.number) +
                  " and all its activity."
                : "Gemini will receive the incident details, logs and resolution notes" +
                  (confirm === "postmortem" ? " plus the timeline" : "") +
                  ". Check for secrets or personal data first."}
            </p>
            <div className="actions">
              <button className="secondary" onClick={() => ask("")}>
                Cancel
              </button>
              <button
                className={"primary " + (deleting ? "red" : "")}
                onClick={() => run(confirm)}
              >
                {deleting ? "Delete permanently" : "Continue"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
