import React, { useEffect, useRef } from "react";
import { X, Clock3, CircleDot, CheckCircle2, LoaderCircle } from "lucide-react";

export const colors = ["#ef5365", "#fd9346", "#efbd3c", "#4d86ef"];
export function Logo() {
  return (
    <div className="logo">
      <img src="/mark.svg" alt="" />
      OpsTrack <span>AI</span>
    </div>
  );
}
export function Avatar({ name = "Unassigned" }) {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
  return (
    <span className={"avatar a" + (name.charCodeAt(0) % 5)}>{letters}</span>
  );
}
export function Status({ value }) {
  const Icon =
    value === "Open" ? CircleDot : value === "Resolved" ? CheckCircle2 : Clock3;
  return (
    <span className={"badge " + value.split(" ")[0]}>
      <Icon size={13} />
      {value}
    </span>
  );
}
export function Severity({ value }) {
  return (
    <span className={"severity " + value}>
      <i />
      {value}
    </span>
  );
}
export function relative(date) {
  const m = Math.floor((Date.now() - new Date(date)) / 60000);
  return m < 1
    ? "Just now"
    : m < 60
      ? m + "m ago"
      : m < 1440
        ? Math.floor(m / 60) + "h ago"
        : Math.floor(m / 1440) + "d ago";
}
export const dateTime = (value) =>
  new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export function Spinner() {
  return <LoaderCircle className="spin" size={18} />;
}
export function Modal({ title, children, close }) {
  const ref = useRef();
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="modalhead">
        <h2>{title}</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function ErrorBox({ error }) {
  return (
    error && (
      <div className="error" role="alert">
        {error}
      </div>
    )
  );
}
