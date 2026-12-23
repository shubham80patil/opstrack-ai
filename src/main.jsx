import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  TriangleAlert,
  UsersRound,
  LogOut,
  Menu,
  RefreshCw,
  Plus,
  ChevronRight,
  BookOpen,
  PanelLeft,
  CheckCircle2,
  UserRoundCheck,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import "./responsive.css";
import Auth from "./Auth";
import Dashboard from "./Dashboard";
import Queue, { Team } from "./Queue";
import Incident, { IncidentForm } from "./Incident";
import { Logo, Avatar, Spinner, ErrorBox, Modal } from "./ui";
import { api } from "./api";
import { incidentId } from "../shared/domain";

const pages = {
  dashboard: [
    "Dashboard",
    LayoutDashboard,
    "Monitor service incidents and team progress.",
  ],
  incidents: [
    "Incidents",
    TriangleAlert,
    "Triage, assign and track incidents across services.",
  ],
  team: ["Team", UsersRound, "Check workload and view incidents by assignee."],
};
function App() {
  const [user, login] = useState(),
    [config, configure] = useState({}),
    [error, fail] = useState("");
  useEffect(() => {
    const expired = () => login(null);
    window.addEventListener("expired", expired);
    api("config")
      .then((c) => {
        configure(c);
        return api("me");
      })
      .then(login)
      .catch((e) => {
        if (
          e.message === "Sign in to continue." ||
          e.message === "Please sign in again."
        )
          login(null);
        else fail(e.message);
      });
    return () => window.removeEventListener("expired", expired);
  }, []);
  if (error)
    return (
      <div className="loading">
        <ErrorBox error={error} />
        <button className="secondary" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    );
  if (user === undefined)
    return (
      <div className="loading">
        <Spinner />
      </div>
    );
  if (!user) return <Auth demo={config.demo} onLogin={login} />;
  return (
    <Workspace
      user={user}
      logout={() => {
        location.hash = "dashboard";
        login(null);
      }}
      config={config}
    />
  );
}
function Workspace({ user, logout, config }) {
  const [hash, setHash] = useState(location.hash),
    [data, update] = useState({ rows: [], team: [] }),
    [busy, setBusy] = useState(true),
    [version, refresh] = useState(0),
    [error, fail] = useState(""),
    [modal, show] = useState(""),
    [menu, toggle] = useState(false),
    [toast, notify] = useState("");
  const [route, params] = hash.slice(1).split("?");
  const id = /^incident\/[a-f0-9]{24}$/i.test(route) ? route.slice(9) : "";
  const page = id
    ? "incidents"
    : Object.hasOwn(pages, route)
      ? route
      : "dashboard";
  const filters = Object.fromEntries(new URLSearchParams(params));
  const mine = filters.assignee === user._id;
  const [title, , subtitle] = pages[page];
  useEffect(() => {
    const change = () => {
      setHash(location.hash);
      toggle(false);
      show("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    let active = true;
    setBusy(true);
    fail("");
    Promise.all([
      api("incidents"),
      api("team"),
      id ? api("incidents/" + id) : null,
    ])
      .then(([rows, team, record]) => {
        if (active) update({ rows, team, record });
      })
      .catch((e) => {
        if (active) fail(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [id, version]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notify(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  function saved(next) {
    show("");
    notify(
      next
        ? id
          ? "Incident updated"
          : "Incident created"
        : "Incident deleted",
    );
    if (next?._id === id) refresh((v) => v + 1);
    else location.hash = next ? "incident/" + next._id : "incidents";
  }
  const own = "#incidents?assignee=" + user._id;
  return (
    <div className={"workspace " + (menu ? "expanded" : "")}>
      {menu && (
        <button
          className="scrim"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside>
        <Logo />
        <div className="navtitle">Workspace</div>
        <nav>
          {Object.entries(pages).map(([key, [name, Icon]]) => (
            <a
              key={key}
              href={"#" + key}
              className={page === key && !mine ? "selected" : ""}
              onClick={() => toggle(false)}
            >
              <Icon />
              {name}
              {key === "incidents" && (
                <small>
                  {data.rows.filter((r) => r.status !== "Resolved").length}
                </small>
              )}
            </a>
          ))}
          <div className="navtitle">Personal</div>
          <a
            href={own}
            className={mine ? "selected" : ""}
            onClick={() => toggle(false)}
          >
            <UserRoundCheck />
            Assigned to me
          </a>
        </nav>
        <div className="sidebottom">
          <button
            onClick={() => {
              toggle(false);
              show("help");
            }}
          >
            <BookOpen /> Quick guide
          </button>
          <div className="profile">
            <Avatar name={user.name} />
            <div>
              <b>{user.name}</b>
              <small>{user.email}</small>
            </div>
            <button
              className="icon"
              title="Sign out"
              aria-label="Sign out"
              onClick={async () => {
                try {
                  await api("logout", "POST", {});
                  logout();
                } catch (e) {
                  fail(e.message);
                }
              }}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </aside>
      <main className="main">
        <header>
          <button
            className="icon mobile"
            aria-label="Menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <PanelLeft className="wide" />
          <span className="wide">Workspace</span>
          <ChevronRight className="wide" size={14} />
          <a href={"#" + page}>{title}</a>
          {data.record && id && (
            <>
              <ChevronRight size={14} />
              <span>{incidentId(data.record.number)}</span>
            </>
          )}
          <div className="right">
            <button
              className="icon"
              title="Refresh data"
              aria-label="Refresh data"
              onClick={() => refresh((v) => v + 1)}
            >
              <RefreshCw className={busy ? "spin" : ""} />
            </button>
            <button className="primary" onClick={() => show("new")}>
              <Plus /> New incident
            </button>
          </div>
        </header>
        <div className="body">
          {!id && (
            <div className="heading">
              <h1>{mine ? "Assigned to me" : title}</h1>
              <p>{subtitle}</p>
            </div>
          )}
          {error ? (
            <div className="stack">
              <ErrorBox error={error} />
              <button
                className="secondary"
                onClick={() => refresh((v) => v + 1)}
              >
                Retry
              </button>
            </div>
          ) : busy ? (
            <div className="loading">
              <Spinner />
            </div>
          ) : id ? (
            data.record ? (
              <Incident
                key={data.record._id + "-" + data.record.version}
                {...data}
                edit={() => show("edit")}
                saved={saved}
                ai={config.ai}
              />
            ) : null
          ) : page === "dashboard" ? (
            <Dashboard {...data} />
          ) : page === "team" ? (
            <Team {...data} user={user} />
          ) : (
            <Queue key={hash} {...data} initial={filters} />
          )}
        </div>
      </main>
      {["edit", "new"].includes(modal) && (
        <IncidentForm
          record={modal === "edit" ? data.record : null}
          team={data.team}
          saved={saved}
          close={() => show("")}
        />
      )}
      {modal === "help" && (
        <Modal title="Quick guide" close={() => show("")}>
          <div className="content guide">
            <h3>Report and assign</h3>
            <p>
              Choose New incident. Record the impact, affected service, severity
              and owner. Registered members appear in Team.
            </p>
            <h3>Investigate</h3>
            <p>
              Open an incident to add notes. Use Edit incident to move it to In
              Progress. Analyze incident sends details to Gemini after
              confirmation.
            </p>
            <h3>Resolve and review</h3>
            <p>
              Set the status to Resolved, save recovery notes and generate a
              downloadable postmortem. Further edits clear the report so you can
              regenerate it.
            </p>
            <h3>Stay current</h3>
            <p>
              The sidebar count includes open and in-progress incidents. Use the
              refresh icon for teammates’ changes.
            </p>
          </div>
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          <CheckCircle2 />
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
