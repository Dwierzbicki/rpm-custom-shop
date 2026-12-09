# MotoLab Access commercial preparation

Admin-only configuration: one product, two prepaid periods, gross PLN integer minor amounts. Defaults 3999 / 30 days, 29999 / 365 days. Codes are case-normalized, unique, 3–32 ASCII characters, 1–90% discount, optionally scoped to 30/365 days and valid through a UTC date. Max 50. Codes start disabled in the editor. Simulation uses draft data and rounds to the nearest grosz. Save is revision-guarded; does not activate a public offer. No customer-facing coupon listing, usage accounting, purchase, or payment endpoint.

Before launch: immutable price quotes, server-side discount validation, atomic redemption and usage limits, revocation/refunds, provider-confirmed idempotent fulfillment, VAT and legal review. Do not treat saved draft configuration as a live offer or apply the simulation result from a browser to a payment.
