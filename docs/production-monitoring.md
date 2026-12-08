# Production monitoring — A14.2

Baseline: 2026-12-07 14:50 UTC to 2026-12-08 14:50 UTC, 300-second resolution. Read-only Render metrics and PostgreSQL aggregate query. No configuration or plan changes.

| Resource | Sample mean CPU | Sample max CPU | Peak sampled RAM |
|---|---:|---:|---:|
| Storefront (1 CPU, 2 GiB) | 0.094% | 2.91% | 267 MiB |
| PostgreSQL (1 CPU, 2 GiB) | 1.17% | 3.93% | 467 MiB |

Database logical size 763459263 bytes, allocated disk 5 GB; this is not physical disk usage (WAL and overhead excluded). Max sampled connections 9; configured max_connections 103. Point-in-time client connections 3, idle-in-transaction 0, lock waits 0. HTTP request metrics returned no 5xx series; HTTP latency series empty; do not infer availability or latency SLO from missing series.

Known issue: web research worker repeated expected monthly quota errors. Tavily usage 900/900 in December UTC. Stage quota, enabled true. Keep atomic reservation, skip expensive product selection at exhausted quota, preserve heartbeat and quota status, recheck every 60 s without additional paid calls. No budget change.

## Proposed monitoring thresholds (not configured alerts)
- CPU > 80% or RAM > 80% for 15 minutes; investigate before scaling.
- Disk physical usage > 70% warning, > 85% urgent (Render dashboard, not logical DB size).
- Connections > 70% of max for 15 minutes, persistent idle transactions/lock waits.
- HTTP 5xx > 1% with at least 100 requests in 15 minutes, or repeated health check failures. Track p95 latency after instrumentation/metrics become available.
- Distinguish quota/paused worker states from unexpected errors. Review import and email outbox health separately.

Public /api/health is liveness only; authenticated /api/admin/system-health exposes database and pool indicators. Render healthCheckPath currently empty: verify route bypasses site gate and responds 200 on live service before setting it in dashboard. Do not expose private diagnostics publicly. Render notifyOnFail default; actual workspace notification delivery unverified. No alert changes performed.

Database maintenance scheduled by Render: 2026-12-10 02:30 UTC (03:30 Europe/Warsaw). Avoid nonessential migrations/deployments around the window; verify current schedule and perform read-only smoke tests afterwards. HA and disk autoscaling disabled. No change authorized to paid capacity.
