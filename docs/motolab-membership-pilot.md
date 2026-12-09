# MotoLab Access pilot

One scope, two proposed prepaid periods: 30 days at PLN 39.99 gross and 365 days at PLN 299.99 gross. No subscription renewal, tiers or export quotas. These are configuration constants for the intended launch, not a live offer or purchase flow.

- Manual pilot grants are server-owned. Admin can grant 1–366 days, including 7, 30 and 365 day presets, extend remaining access without losing time, or revoke access. Expiry uses the database clock and 24-hour days.
- Append-only events, FK cascade, customer row locking and optimistic version checks. Blocked accounts cannot receive access. Customer endpoint uses the session identity and exposes only status and expiry.
- Existing beta authentication and tool access remain unchanged. No commercial paywall, payment, invoice, discount code or cloud project storage is enabled. Revocation affects the recorded future entitlement, not current beta access.
- Before launch: actual price administration with versioned quotes, provider-confirmed idempotent purchases, terms and withdrawal/refund review, VAT handling, server-enforced entitlements, project storage with documented retention and ownership checks, and production acceptance. No client-only paywall.
