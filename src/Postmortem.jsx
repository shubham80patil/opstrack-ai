import React from "react";
import { Download } from "lucide-react";
import { incidentId } from "../shared/domain";

// Stored reports can contain Markdown or plain section titles. Only interpret
// report formatting, keeping all generated content as escaped React text.
const section =
  /^(?:impact|timeline|likely cause|root cause|recovery|resolution|follow[- ]up actions|action items|unknowns|summary):?$/i;
const inline = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`)/g;

function formatLine(line, plain = false) {
  const parts = line.split(inline).map((part, i) => {
    if (i % 2 === 0) return part;
    const code = part.startsWith("`");
    const text = code ? part.slice(1, -1) : part.slice(2, -2);
    if (plain) return text;
    return code ? <code key={i}>{text}</code> : <strong key={i}>{text}</strong>;
  });
  return plain ? parts.join("") : parts;
}

function parseReport(report) {
  const blocks = [];
  let current;
  for (const raw of report.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^(?:---+|\*\*\*+|```(?:markdown|md)?)$/i.test(line)) {
      current = null;
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.+?)(?:\s+#+)?$/);
    const label = formatLine(heading?.[1] ?? line, true);
    if (heading || section.test(label) || /^\*\*[^*]+\*\*:?$/.test(line)) {
      blocks.push({ type: "h4", text: label.replace(/:$/, "") });
      current = null;
      continue;
    }
    const item = line.match(/^(?:[-*+•]|(\d+)[.)])\s+(.+)$/);
    const type = !item ? "p" : item[1] ? "ol" : "ul";
    if (current?.type !== type) {
      current = {
        type,
        lines: [],
        start: item?.[1] ? Number(item[1]) : undefined,
      };
      blocks.push(current);
    }
    current.lines.push(item ? item[2] : line);
  }
  return blocks;
}

function textBlock({ type, text, lines, start }) {
  if (type === "h4") return text + "\n" + "─".repeat(text.length);
  return lines
    .map((line, i) => {
      const prefix =
        type === "ul" ? "• " : type === "ol" ? start + i + ". " : "";
      return prefix + formatLine(line, true);
    })
    .join("\n");
}

export default function Postmortem({ incident }) {
  const blocks = parseReport(incident.report);
  const id = incidentId(incident.number);
  const download = [
    "Postmortem · " + id,
    incident.title,
    ...blocks.map(textBlock),
  ].join("\n\n");

  return (
    <section className="result postmortem" aria-label="Postmortem">
      <div className="report-header">
        <h3>Postmortem</h3>
        <a
          className="link"
          download={id + "-postmortem.txt"}
          href={"data:text/plain;charset=utf-8," + encodeURIComponent(download)}
        >
          <Download /> Download report
        </a>
      </div>
      {blocks.map(({ type: Tag, text, lines, start }, i) => {
        if (Tag === "h4") return <h4 key={i}>{text}</h4>;
        if (Tag === "p") return <p key={i}>{formatLine(lines.join("\n"))}</p>;
        return (
          <Tag key={i} start={start}>
            {lines.map((line, j) => (
              <li key={j}>{formatLine(line)}</li>
            ))}
          </Tag>
        );
      })}
    </section>
  );
}
