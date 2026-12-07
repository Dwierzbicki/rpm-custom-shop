# RPM Custom — P0 release gate

Status: draft for owner review. Do not remove SITE_LOCK_ENABLED until acceptance.

## Business model used in this implementation
- Store forms are non-binding requests, not contracts or payment demands.
- The owner confirms exact specification, total including delivery, deadline and all sales terms, then obtains the customer's separate acceptance.
- A new request never exposes bank details. For confirmed orders the admin communication preview can include valid transfer data. Manual delivery of the accepted terms and payment instructions remains required.
- FMIC quote submission is opt-in in public mode: FMIC_PUBLIC_CATALOG_ENABLED=1 and FMIC_PUBLIC_QUOTE_ENABLED=1. Keep both off until supplier data and public terms are verified.
- A switch to binding paid checkout is a separate release decision; update button wording, disclosure, contract confirmation and acceptance records first.

## Owner actions before public release
1. Confirm real PLN NRB/IBAN and recipient in Settings → Payments. Remove test instructions. Check actual ownership; checksum is not verification of ownership.
2. Complete seller contact information (company settings), in particular the email. Verify phone, registered address and NIP.
3. Verify sending domain in Resend, configure EMAIL_FROM and ORDER_NOTIFY_EMAIL, run controlled test-mode delivery, then deliberately enable EMAIL_PRODUCTION_VERIFIED=1 and EMAIL_MODE=production. Check delivery and failure handling.
4. Review full terms of sale: contract formation, prices/tax/delivery, payment and fulfilment, complaints, returns, individual custom products, withdrawal form, and consumer rights. Verify final draft with qualified legal review.
5. Approve privacy notice: controller and contact, purposes and actual legal bases for each activity, recipients/processors (including hosting, payment, email, OAuth, analytics as applicable), transfers and safeguards, retention schedule, rights, UODO complaint, necessity of fields, automated decision-making, cookies/storage. Do not invent retention or contractual safeguards. Confirm actual processing and provider agreements. The information page contains only basic form-data information, not a final GDPR notice.
6. Run acceptance regression in an isolated database: BMW and 2JZ, all physical flange types, 0/1/7/8 EGT, over-limit rejection, notes, thermal insulation, price changes, concurrent duplicate submission, mobile Safari and desktop, both shipping/payment paths, FMIC public quote flags, notification delivery, and admin status.
7. Confirm proxy/IP headers on Render, abuse protection, backups/restore, error alerts, and dependency checks.
8. Remove test records only after explicit approval and backup. Do not disable site gate or enable search indexing until acceptance.

References:
- https://prawakonsumenta.uokik.gov.pl/prawo-do-informacji/sprzedaz-poza-lokalem-i-na-odleglosc/
- https://prawakonsumenta.uokik.gov.pl/pytania-i-odpowiedzi/zagadnienia-ogolne/
- https://prawakonsumenta.uokik.gov.pl/prawo-odstapienia-od-umowy/wylaczenia-prawa-do-odstapienia/
