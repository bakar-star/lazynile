# Front-end prototype notes

Open `index.html` for the customer/runner experience and `admin.html` for the admin demo. In the default local mode, accounts, orders, chats, reports, support messages and settings stay in the same browser and origin. The existing optional shared data adapter is unchanged; the new admin reports, support, announcements, blocks and runner preferences are local only.

## Before a real launch

- Password recovery, phone verification, runner ID verification and enforcement require a secure backend and an SMS/identity provider. The UI intentionally does not collect identity documents or pretend to verify a phone.
- PINs and payment confirmations are prototype interactions, not security or proof of payment. Handover codes must be generated and checked server-side, hidden from the runner until submitted, and rate-limited. Add proper authorization for all order transitions, cancellation, blocks, suspension, and admin actions.
- Group order details and multi-stop errands are entered by the requester; there is no multi-user invitation, contribution or automatic fee splitting. A preferred runner is a request, not an exclusive assignment. Scheduled times are informational; no scheduler is running. Runner availability is device-local.
- Chat messages that fail against the optional shared adapter are queued in local storage and retried while the page is open and online. Local-mode messages are saved locally, not transmitted to other devices. Foreground browser notifications require permission; background push requires a server and service worker. Photos sent in chat can serve as optional transfer receipts but are not verified.
- The terms and privacy pages are placeholders, not legal advice. Publish reviewed policies and implement retention, consent and data protection before handling real personal data or money.
