# MotoLab checkout preview

Disabled by default via MOTOLAB_CHECKOUT_PREVIEW_ENABLED. Do not enable on production until an explicit controlled preview is approved. The page requires an active native customer session; the account link only appears when the flag is enabled. No change to beta entitlement.

The page at /motolab/access selects one digital service period, separate from the physical cart. GET exposes only price and duration; POST calculates an estimate from persisted commercial settings and the server clock. Codes are never enumerated. The POST requires session, trusted origin, bounded JSON and per-account rate limiting. Neither endpoint creates orders, reserves a price/coupon, processes a charge, redeems a code, or grants access. The payment button is deliberately disabled.

Before commerce: immutable checkout order/quote identity, verified provider payment with idempotent fulfillment, transactional code limits, invoices/VAT and refund/cancellation process, approved consumer terms, entitlement enforcement and acceptance. Keep live sale off until those gates pass.
