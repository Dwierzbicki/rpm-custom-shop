# MotoLab membership pilot

Phase 1: manual, server-owned Free / PRO / Business assignments. Existing native account authentication and beta tool access are intentionally unchanged. No paid offer, charge, recurring billing, export quota, commercial terms or cloud project storage is enabled.

- No record means Free. A paid-tier assignment expires after 1–366 days (24-hour periods from the database clock); the effective plan returns to Free at expiry. Manual grants replace the previous expiry rather than stacking it. Free is a manual revocation.
- Append-only per-customer grant records serve as the audit trail and authoritative latest assignment. The customer row lock and expected-version check prevent stale concurrent administrator updates. Blocked accounts cannot receive a paid-tier assignment. Customer read APIs use the validated session, not a supplied account ID; customer APIs cannot mutate grants.
- Grant events are included in the My RPM data export and administrative privacy inventory; FK cascade removes them if the owning account is eventually deleted according to the existing manual closure workflow. Admin UI shows the last 25 events; full account export includes all.
- Actual launch requires approved plan benefits and prices, terms/privacy review, payment provider integration with verified and idempotent webhooks, cancellation/refund/expiry workflows, server-enforced entitlements, and end-to-end production acceptance. Browser-generated CAD exports cannot be reliably metered by a client-only counter.
