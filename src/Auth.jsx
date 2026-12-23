import React, { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Activity,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import { api } from "./api";
import { Logo, Spinner, ErrorBox } from "./ui";
export default function Auth({ demo, onLogin }) {
  const [signup, toggle] = useState(false),
    [busy, pending] = useState(false),
    [error, setError] = useState(""),
    [show, reveal] = useState(false);
  async function send(path, body) {
    pending(true);
    setError("");
    try {
      onLogin(await api(path, "POST", body));
    } catch (e) {
      setError(e.message);
    } finally {
      pending(false);
    }
  }
  return (
    <div className="auth">
      <section className="pitch">
        <Logo />
        <div>
          <div className="intro">
            <span /> INCIDENT MANAGEMENT
          </div>
          <h1>
            From first alert
            <br />
            to <em>resolution.</em>
          </h1>
          <p>
            Track incidents, coordinate your team, and investigate failures with
            Gemini.
          </p>
          <div className="art">
            <div className="artlabel">
              <Activity size={17} /> Service latency <small>ms</small>
            </div>
            <svg viewBox="0 0 440 130" aria-hidden="true">
              <defs>
                <linearGradient id="pulse" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#568dff" stopOpacity=".55" />
                  <stop offset="1" stopColor="#568dff" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[30, 65, 100].map((y) => (
                <path
                  key={y}
                  d={"M0 " + y + "H440"}
                  stroke="#ffffff24"
                  strokeDasharray="4 5"
                />
              ))}
              <path
                d="M0 100 L36 98 L51 103 L65 95 L85 98 L101 94 L118 98 L138 32 L150 61 L163 15 L180 39 L205 26 L219 48 L240 28 L255 53 L270 44 L287 83 L298 73 L309 92 L342 94 L356 90 L370 96 L398 92 L420 95 L440 91 V130 H0Z"
                fill="url(#pulse)"
              />{" "}
              <path
                d="M0 100 L36 98 L51 103 L65 95 L85 98 L101 94 L118 98 L138 32 L150 61 L163 15 L180 39 L205 26 L219 48 L240 28 L255 53 L270 44 L287 83 L298 73 L309 92 L342 94 L356 90 L370 96 L398 92 L420 95 L440 91"
                fill="none"
                stroke="#7faaff"
                strokeWidth="2.7"
                strokeLinejoin="round"
              />
              <circle cx="163" cy="15" r="10" fill="#fd677544" />
              <circle cx="163" cy="15" r="5" fill="#ff8390" />
            </svg>
            <div className="recover">
              <CheckCircle2 size={16} /> Incident resolved
            </div>
          </div>
        </div>
        <small>OpsTrack AI · Engineering workspace</small>
      </section>
      <main className="login">
        <div>
          <Logo />
          <h1>{signup ? "Create your account" : "Welcome back"}</h1>
          <p>
            {signup
              ? "Join your team’s incident workspace."
              : "Sign in to your OpsTrack AI workspace."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(
                signup ? "register" : "login",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
          >
            {signup && (
              <label>
                Full name
                <div className="input">
                  <UserRound />
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={60}
                    placeholder="Your name"
                    autoComplete="name"
                  />
                </div>
              </label>
            )}
            <label>
              Email address
              <div className="input">
                <Mail />
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="you@company.com"
                  autoComplete="email"
                />
              </div>
            </label>
            <label>
              Password
              <div className="input">
                <LockKeyhole />
                <input
                  name="password"
                  type={show ? "text" : "password"}
                  required
                  minLength={8}
                  placeholder={
                    signup ? "At least 8 characters" : "Enter your password"
                  }
                  autoComplete={signup ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  className="icon"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => reveal(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
            <ErrorBox error={error} />
            <button className="primary" disabled={busy}>
              {busy ? <Spinner /> : signup ? "Create account" : "Sign in"}
              <ArrowRight />
            </button>
          </form>
          {demo && (
            <>
              <div className="or">or</div>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => send("demo", {})}
              >
                Explore demo workspace
                <ArrowUpRight />
              </button>
            </>
          )}
          <div className="switch">
            {signup ? "Already have an account?" : "New to OpsTrack?"}{" "}
            <button
              className="link"
              onClick={() => {
                toggle(!signup);
                setError("");
              }}
            >
              {signup ? "Sign in" : "Create account"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
