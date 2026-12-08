# Production configuration review — A14.6

Read-only review on 2026-12-08 (UTC). No secrets retrieved or recorded, no environment values changed, no deployment triggered manually.

## Verified baseline

- Render storefront service is active, Frankfurt, Node runtime, 1 CPU / 2 GiB, one instance. Repository `Dwierzbicki/rpm-custom-shop`, branch `main`, automatic deployment on commit.
- Live deployment `dep-dcc1pfojo6nc73cu2f70` at commit `fffd3311a1e41e92d2b6326e5afb81767ab24357` (merge #161); finished 15:08 UTC.
- Build command `npm install && npm run build`; start command `npm run start`. CI uses Node 22 and `npm install --no-audit --no-fund`.
- Render HTTP health check path is empty. Source `app/api/health/route.ts` returns only liveness JSON, no-store and noindex; GET/HEAD bypass the site gate in middleware. Public GET evidence below supports configuring this path in a separately approved operational change.
- Environment key names for database, admin and customer session, OAuth, mail, media and research integrations exist. Presence does not validate values, strength, separation or third-party configuration. Linked environment groups were not inspected.

## Production probe evidence

GitHub Actions run [48089237033](https://github.com/Dwierzbicki/rpm-custom-shop/actions/runs/48089237033), 15:05 UTC: 18 sequential credential-free GET samples, redirects disabled, three per route. Results predate the latest deployment going live and must be repeated after release.

| Route | Statuses | Median total response ms |
| --- | --- | ---: |
| Health | 200 × 3 | 501 |
| Home | 200 × 3 | 189 |
| Catalog | 307 × 3 | 178 |
| Cart | 307 × 3 | 175 |
| Catalog API | 401 × 3 | 187 |
| Suggest API | 401 × 3 | 175 |

Home can be a rewritten access page returning 200; it is not evidence that the actual homepage was rendered. Catalog/cart/API are gated. Browser step was skipped, so no page rendering, LCP, INP, checkout or catalog performance claim is supported. Runner response times are not browser TTFB or an SLO.

## Release gate and follow-up

| Check | State / required evidence |
| --- | --- |
| HTTP health check | Configure `/api/health` during a controlled operational change; verify the new deployment and rollback path. It is liveness, not database readiness. |
| Reproducible dependencies | Root package-lock.json was not retrievable via the contents API. Confirm repository tracking; generate a genuine lockfile with the approved Node/npm version if absent, review advisory/peer dependency results, and switch CI/Render together to npm ci in a dedicated change. Do not invent a lockfile. |
| Runtime | Confirm actual Node version matches CI 22; presence of NODE_VERSION key is insufficient. |
| Gate and indexing | Keep existing pilot access unchanged. Confirm actual SITE_LOCK_ENABLED and SEO_INDEXING_ENABLED values in dashboard; SEO/public access changes require separate release approval. |
| Catalog/quote | Confirm actual FMIC_PUBLIC_CATALOG_ENABLED and FMIC_PUBLIC_QUOTE_ENABLED behavior before enabling either; names were not returned in direct service keys, not proof of effective defaults. |
| Customer auth | Validate HTTPS canonical APP_URL and OAuth redirect registration; verify distinct strong session secrets without copying them into tickets or logs. |
| Transactional mail | Confirm EMAIL_MODE, verified sender/domain and test-recipient behavior; do not send real customer messages as a smoke test. |
| Database | Verify current recovery evidence, backup policy and restoration drill; do not export or restore production data for this review. |
| Regression queue | Require fresh CI on current main, avoid merging superseded source PRs, and check deployed SHA after each release. #163 and #164 both touch scripts/test-seo-http.mjs; preserve both regression sets when integrating. |
| Final acceptance | Run authenticated E2E on isolated fixtures or an approved test environment and collect public-read-only smoke evidence. No production writes, gate bypass, real checkout, quota or paid plan change. |

This review is not a launch authorization. Unverified dashboard values, gated E2E and legal/SEO readiness remain separate release blockers.
