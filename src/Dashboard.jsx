import React, { useState } from "react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
} from "recharts";
import { Layers3, CircleDot, Clock3, CheckCircle2 } from "lucide-react";
import { severities } from "../shared/domain";
import { series } from "./metrics.js";
import { colors } from "./ui";
import { Recent } from "./Queue";

const metrics = [
  ["All incidents", Layers3, "#376bf6"],
  ["Open", CircleDot, "#eb5266"],
  ["In Progress", Clock3, "#e89621"],
  ["Resolved", CheckCircle2, "#10ac84"],
];
function Metric({ metric, rows, index }) {
  const [name, Icon, color] = metric;
  const records = rows.filter((r) => !index || r.status === name);
  const values = series(records, 10).map((d) => d.Reported);
  return (
    <a
      className="panel metric"
      href={
        index ? "#incidents?status=" + encodeURIComponent(name) : "#incidents"
      }
      style={{ "--tone": color }}
    >
      <div>
        <span>
          <Icon size={18} />
        </span>
        {name}
      </div>
      <div>
        <strong>{records.length}</strong>
        <div className="bars" title="Daily reports over 10 days">
          {values.map((n, i) => (
            <i
              key={i}
              style={{
                height: Math.max(3, (32 * n) / Math.max(1, ...values)),
                opacity: n ? 0.42 + 0.05 * i : 0.15,
              }}
            />
          ))}
        </div>
      </div>
    </a>
  );
}
export default function Dashboard({ rows, team }) {
  const [days, set] = useState(7);
  const counts = severities.map((name, i) => ({
    name,
    value: rows.filter((r) => r.severity === name).length,
    fill: colors[i],
  }));
  return (
    <>
      <div className="metrics">
        {metrics.map((m, i) => (
          <Metric key={m[0]} metric={m} index={i} rows={rows} />
        ))}
      </div>
      <div className="charts">
        <section className="panel trend">
          <div className="panelhead">
            <h2>Incident trends</h2>
            <select
              aria-label="Trend period"
              value={days}
              onChange={(e) => set(+e.target.value)}
            >
              {[7, 14, 30].map((d) => (
                <option key={d} value={d}>
                  Last {d} days
                </option>
              ))}
            </select>
          </div>
          <div className="legend">
            <i />
            Reported
            <i />
            Resolved
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={series(rows, days)}
                margin={{ top: 10, right: 24, bottom: 0, left: 0 }}
              >
                <defs>
                  {["#356bfa", "#10b89b"].map((color, i) => (
                    <linearGradient
                      id={"area" + i}
                      key={color}
                      x1="0"
                      x2="0"
                      y1="0"
                      y2="1"
                    >
                      <stop stopColor={color} stopOpacity=".22" />
                      <stop offset="1" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="4 4"
                  stroke="#e6eaf1"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  minTickGap={12}
                  padding={{ left: 8, right: 6 }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                  tickMargin={8}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: "#e0e6ef" }}
                />
                {["Reported", "Resolved"].map((name, i) => (
                  <Area
                    key={name}
                    type="monotone"
                    dataKey={name}
                    stroke={i ? "#10b89b" : "#356bfa"}
                    strokeWidth={2.6}
                    fill={"url(#area" + i + ")"}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel distribution">
          <div className="panelhead">
            <h2>Incidents by severity</h2>
          </div>
          <div className="severitybody">
            <div className="donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      rows.length ? counts : [{ value: 1, fill: "#e8ebf0" }]
                    }
                    dataKey="value"
                    innerRadius="71%"
                    outerRadius="99%"
                    startAngle={90}
                    endAngle={-270}
                    paddingAngle={rows.length ? 2 : 0}
                    cornerRadius={3}
                    stroke="none"
                    isAnimationActive={false}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div>
                <strong>{rows.length}</strong>
                <small>Total</small>
              </div>
            </div>
            <div className="breakdown">
              {counts.map((c) => (
                <a href={"#incidents?severity=" + c.name} key={c.name}>
                  <i style={{ background: c.fill }} />
                  {c.name}
                  <b>{c.value}</b>
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>
      <Recent rows={rows} team={team} />
    </>
  );
}
