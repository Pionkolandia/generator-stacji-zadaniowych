# Rental availability sync

Production `/api/rentals` reads the private calendar with the dedicated
`rental-calendar-reader@stacje-zadaniowe.iam.gserviceaccount.com` account.
It has Viewer access to the calendar, no project IAM roles, and uses the
Google Sheets read-only OAuth scope. The credential is stored only in the
production Vercel secret `GOOGLE_SERVICE_ACCOUNT_JSON`, not in public assets.

The source is fixed to spreadsheet `1Hmtd1qbQ_smlE08Qxa7NFTDI7946z5XMSDs3v7jklJI`,
sheet ID 0, range A1:D200. Other tabs and contact details are not requested.
Twelve non-overlapping terms and counts from 0 to 7 per package are required.
Only dates, counts and read timestamps are returned. Source rows and Google
authorization/error objects must never be logged or sent to clients.

Visible pages poll every 60 seconds and recheck when returning to the tab.
The server has a 20-second process cache and 30-second CDN cache; changes
normally appear within two minutes. No page needs to remain open to keep a
server running: a new visitor requests the current calendar immediately.
On source errors, clients retain the last valid data with a warning and retry.
Firestore and the bundled snapshot remain fallbacks, never overriding newer
data. The existing admin import is also retained as an emergency fallback.

For a new season, update the fixed source/range, capacity validation, and
snapshot together. Test with `node --test tests/*.test.cjs` and verify the
live endpoint. To rotate the key, create a new key for the same service
account, replace the Vercel secret, redeploy, verify, then revoke the old key.
Never commit or expose a downloaded credential file.

The schools map uses `/poland-provinces.json` (PRG/GIOS boundaries) and the
same grouped records as the schools list. A/B class variants count as one
institution. No geocoding of contacts or disclosure of extra fields occurs.
