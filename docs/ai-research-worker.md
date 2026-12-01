# Standalone AI Research worker (Render)

The storefront and the worker share the existing PostgreSQL database. No new database or Redis is required. The queue's PostgreSQL advisory lock remains active. Existing runs, drafts and usage are preserved.

## Safe migration
1. Pause the production queue and confirm there is no current SKU. Do not resume until the migration is complete.
2. Merge this change and deploy the web service. Open AI Research once to initialize its database schema.
3. In the existing **web service** set `RPM_AI_WORKER_MODE=external` and deploy. Keep its existing database and API credentials; manual research and queue controls still require them.
4. Create a separate Render **Background Worker** linked to the same repository and a commit containing this change. Disable automatic deployments for this worker to avoid restarting it for storefront-only changes.
   - Name: rpm-ai-research-worker
   - Runtime: Node
   - Build: `npm ci --include=dev`
   - Start: `npm run ai:worker`
   - Instances: 1
   - Environment: `RPM_AI_WORKER_MODE=external`, same `DATABASE_URL`, same `RPM_CATALOG_AI_KEY`; match `DATABASE_SSL` if used. Set credentials in Render, never commit them.
   - Use the database's internal connection URL if available to both services in the same region.
   - Configure shutdown delay 300 seconds via Render service API or Blueprint if supported (no persistent disk needed). Default 30 seconds may interrupt a long request.
5. Check worker logs for `[AI worker] standalone queue ready`. Confirm no overlapping embedded process remains, then resume the existing queue explicitly. Verify heartbeat and progress in the shop.

A worker is a separately billed Render service. API billing is unchanged. The worker does not automatically publish any drafts, expand a batch, or repeat uncertain paid calls. Hard termination or API failure can still pause the queue; check the diagnostic and resume explicitly. No auto-deploy means intentional worker deployments are needed for future worker code changes. A paused queue is not an authorization to start a new one.

## Rollback
Pause and drain, stop/suspend the standalone worker, remove `RPM_AI_WORKER_MODE=external` from the web service, redeploy the web service, then resume explicitly. Never run two intentionally active workers, even though the shared advisory lock protects against duplicate claims.
