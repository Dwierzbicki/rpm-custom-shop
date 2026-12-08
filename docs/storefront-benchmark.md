# Storefront browser benchmark (A11.7)

Run against a local production build or an approved RPM Custom host:
```sh
npx playwright install chromium
RPM_BASE_URL=http://127.0.0.1:3000 RPM_BENCH_OUTPUT=baseline.json node scripts/storefront-benchmark.mjs
```
For a protected production site, use an existing authorized Playwright storage state via RPM_STORAGE_STATE. Never commit storage state or credentials. For production set RPM_BASE_URL=https://rpmcustom.pl. A login redirect or missing page is a failure, not a valid sample. The benchmark blocks non-read HTTP methods and does not submit orders.

Default: 3 serial samples per route and profile (24 page visits), new browser context per sample. RPM_BENCH_REPEATS accepts 1–5. Profiles emulate viewport and touch settings, not physical phones. Optional RPM_BENCH_COMMIT records the actual deployed Git SHA provided by the operator.

Compare the JSON reports from the same runner, browser version, network, authorization and deployed configuration, before and after the change. Track median result readiness, TTFB, DOMContentLoaded, load, observed LCP and CLS, same-origin JS/CSS/image transfer and decoded bytes. Asset transfer includes response headers when reported by Resource Timing. Cross-origin assets are excluded; zero transfer can indicate a cache hit. New contexts do not guarantee cold server caches. The 2-second post-readiness observation window is a laboratory snapshot, not field Core Web Vitals. INP is not measured; a separate representative interaction test is needed. No claim of performance improvement without measured comparable reports.

CSS cleanup should follow measurement and visual regression, not remove selectors based solely on a single page sample. This script does not change application CSS or deployment settings.

## Public production smoke (A14.3)

`RPM_BASE_URL=https://rpmcustom.pl RPM_HTTP_PROBE_OUTPUT=http-probe.json node scripts/storefront-public-probe.mjs` measures three serial GETs on six fixed routes. Reports HTTP status, header latency, full response time and decoded body bytes, never response bodies or credentials. Redirects are not followed. A protected or failed response is not a storefront timing. The optional GitHub Actions workflow `Public storefront benchmark` runs for its own PR changes and on manual dispatch, not periodically. It runs one browser sample per route/profile only when all public probes pass; do not compare one-sample reports to the default three-sample baseline. No storage state or production secrets are supplied in CI. For a locked site use an authorized existing storage state locally, not a bypass. No INP or real-user field data. Catalog and search readiness now waits for the rendered result grid, not just its heading.

CI currently uses `npm install --no-audit --no-fund`, matching Validate, because the repository has no tracked root lockfile. Switch both to `npm ci` after the reviewed dependency-lock change. The gated probe does not exercise browser installation; record the first successful eligible browser run separately.
