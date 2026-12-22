# iLogbook web

## Connected dashboard

On desktop, replace the old **Isi iLogbook** bookmark from the web panel. Sign in on the official site and click the bookmark once on the participant dashboard. Keep the dashboard and connection popup open. Check the connection code, select your reviewed rows and click **Simpan otomatis** in Fatih Working Tools. Start with one draft. Subsequent batches reuse this connection. Check the last draft before retrying an interrupted batch. Disconnect before switching accounts.

The bookmark opens only the standalone /ilogbook-link page with a cross-origin opener. That page binds a MessagePort to the official opener and exchanges jobs with the app via BroadcastChannel. Linked drafts use a same-origin form inside the dashboard. No session or credentials are copied to the app. Closing the popup or navigating away ends the link. Session expiry requires normal sign-in and reconnection. The connection code identifies the window and is not authentication.

## Clipboard fallback

The web tool reads the workbook in the browser. On desktop, drag **Isi iLogbook** to the bookmarks bar once. After logging in on the official portal, open a new form for the matching sheet. Choose **Salin untuk isi otomatis** in the web panel, click the saved bookmark on the official form and paste the single row into the prompt. Review all fields and save manually. Per-field copy and the floating panel remain available.

For multiple rows, select the sheet and range, use **Salin antrean**, paste once into the updated bookmark and check the confirmation. Start with one row. This mode opens a second window on the official site and clicks the draft action for each row. It stops on missing fields or unconfirmed saves. Check the last draft before resuming to avoid duplicates. Keep both windows open. No final submission is performed.

The bookmark contains fixed form selectors only. It uses the official page for draft saves. Clipboard data contains sensitive fields and should be cleared after use. The 10-minute check limits acceptance by the bookmark and does not erase the clipboard. Replace the bookmark after changes to the form mappings.

Run `node tests/ilogbook-web-smoke.mjs`, `node tests/ilogbook-autofill-smoke.mjs` and `node tests/ilogbook-queue-smoke.mjs` with BASE_URL pointing to a running site. The latter intercepts all requests in a separate context to test form filling against synthetic forms without accessing an account.

## Optional laptop package

The website build no longer ships the laptop package. To test the standalone version separately, run `npm run package:ilogbook-laptop` from the repository root. Only the files listed in that script enter the package.

Extract the ZIP and run `Mulai.cmd` on Windows, `Mulai.command` on macOS, or `node start.cjs` from the extracted folder. Install Node.js 22+ and Chrome or Edge first. The launcher installs locked dependencies on first use. It opens a dedicated browser with an authenticated panel on a random loopback port. The user signs in directly on the official site. Closing the panel closes the browser session. Reports remain in the output directory.

Run `node tests/ilogbook-laptop-smoke.mjs` after packaging with the root and automation dependencies installed. It uses a simulated official page and synthetic workbook.

## Legacy hosted automation

This service is started as a loopback-only child process by the main application in the Render Docker container. The main server proxies `/ilogbook-automation/` to this UI and `/api/ilogbook/*` to its API. It has no separate public service or application password.

The user types iLogbook credentials and solves CAPTCHA in the page. Chromium runs headless in Render; the CAPTCHA image is displayed in the page and is not bypassed. Credentials and session state remain in process memory. Workbook files are limited to 10 MB and also reside in memory.

The app uses the main service's `/api/ai/finance` endpoint for Gemini draft generation. `AI_FINANCE_URL` is provided by the parent server process. Keep `HEADLESS=true` in deployment.

Render Free has limited CPU and memory, may sleep or restart, and may lose in-memory workbook/session state. The selectors in `config/selectors.json` still require verification against the active iLogbook forms. Run a one-row dry run before any final submission.
