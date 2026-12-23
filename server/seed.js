import { randomBytes } from "node:crypto";
import { Incident, User, nextNumber } from "./models.js";

const samples = [
  [
    "Elevated latency on checkout API",
    "Payments",
    "Checkout requests exceed 4 seconds for 40% of customers. The spike began after the latest deployment.",
    "upstream timed out · POST /checkout · 504",
  ],
  [
    "Database connection pool exhausted",
    "PostgreSQL",
    "Workers are waiting for connections during a traffic spike. Background jobs are delayed.",
    "Timeout acquiring a connection after 30000ms",
  ],
  [
    "Delayed order confirmation emails",
    "Notifications",
    "Email queue depth is rising and confirmation messages are arriving late.",
    "queue age > 300s",
  ],
  [
    "Intermittent token refresh failures",
    "Auth service",
    "Some returning users are signed out during session renewal.",
    "invalid_grant · refresh failed",
  ],
  [
    "High CPU on production cluster",
    "Kubernetes",
    "Worker nodes are reporting CPU utilization above 90% for ten minutes.",
    "kubelet · CPUThrottlingHigh",
  ],
  [
    "Cache eviction rate above threshold",
    "Redis",
    "More keys than expected were evicted during the last sampling interval.",
    "evicted_keys: 1248",
  ],
  [
    "Webhook delivery retries increasing",
    "Integrations",
    "Outbound callbacks are timing out for several merchants.",
    "retry limit approaching",
  ],
  [
    "Search index falling behind",
    "Search",
    "New products are missing from search results for several minutes.",
    "replication lag 180s",
  ],
  [
    "Object storage upload failures",
    "Storage",
    "Large file uploads fail during multipart transfer.",
    "upload part error 503",
  ],
  [
    "Metrics ingestion gaps",
    "Observability",
    "Two regions stopped sending service metrics.",
    "collector connection reset",
  ],
  [
    "Inventory sync backlog",
    "Fulfillment",
    "Stock counts are inconsistent between regions.",
    "pending messages 4700",
  ],
  [
    "Slow dashboard queries",
    "Analytics",
    "Reporting views load slowly for large accounts.",
    "statement timeout",
  ],
  [
    "Certificate renewal delayed",
    "Edge network",
    "The automated renewal process did not finish.",
    "DNS challenge pending",
  ],
  [
    "Build runners unavailable",
    "CI pipeline",
    "Queued releases are waiting for a free runner.",
    "runner heartbeat lost",
  ],
  [
    "Rate limit triggered on catalog API",
    "API gateway",
    "Normal catalog traffic returns rate limit errors.",
    "GET /catalog 429",
  ],
];

export async function seed() {
  if (await User.exists({})) return;
  const team = await User.insertMany(
    ["Alex Morgan", "Priya Shah", "Noah Chen", "Maya Patel", "Sam Rivera"].map(
      (name) => ({
        name,
        email: name.split(" ")[0].toLowerCase() + "@example.test",
        passwordHash: randomBytes(32).toString("hex"),
      }),
    ),
  );
  const now = Date.now();
  const ages = [
    12, 38, 76, 104, 146, 250, 340, 410, 520, 720, 910, 1100, 1310, 1580, 1800,
    2200, 2440, 2690, 2840, 3020, 3200, 3500, 3900, 4150, 4360, 4790, 5340,
    5900, 6100, 6400, 6610, 6890, 7100, 7750, 8060, 8450, 8700, 9700, 10200,
    11900, 12600, 15000, 18200, 19800, 20400, 24100, 28200, 31000,
  ];
  for (let i = ages.length - 1; i >= 0; i--) {
    const [title, service, description, logs] = samples[i % samples.length];
    const reporter = team[(i + 3) % 5]._id;
    const assignee = team[i % 5]._id;
    const status = [0, 2, 5, 9, 13, 18].includes(i)
      ? "Open"
      : [1, 4, 7, 8, 12, 14, 16, 23].includes(i)
        ? "In Progress"
        : "Resolved";
    const severity = [
      "Critical",
      "High",
      "Medium",
      "High",
      "Medium",
      "Low",
      "Medium",
      "High",
      "Low",
      "Medium",
      "Low",
      "High",
      "Medium",
      "Low",
      "Medium",
    ][i % 15];
    const createdAt = new Date(now - ages[i] * 60000);
    const resolvedAt =
      status === "Resolved"
        ? new Date(
            +createdAt +
              (30 + ((i * 11) % Math.min(350, ages[i] - 30))) * 60000,
          )
        : null;
    const history = [
      {
        actor: reporter,
        message: "Reported incident · " + severity,
        at: createdAt,
      },
      {
        actor: reporter,
        message: "Assigned to " + team[i % 5].name,
        at: new Date(+createdAt + 120000),
      },
    ];
    if (status !== "Open")
      history.push({
        actor: assignee,
        message: "Open → In Progress",
        at: new Date(+createdAt + 300000),
      });
    if (resolvedAt)
      history.push({
        actor: assignee,
        message: "In Progress → Resolved",
        at: resolvedAt,
      });
    await Incident.create({
      title,
      description,
      logs,
      service,
      severity,
      assignee,
      reporter,
      status,
      number: await nextNumber(),
      history,
      createdAt,
      updatedAt: history.at(-1).at,
      resolvedAt,
      resolution: resolvedAt
        ? "Restored the previous configuration and confirmed metrics returned to baseline."
        : "",
    });
  }
}
