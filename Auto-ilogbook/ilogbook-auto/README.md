# iLogbook headless automation

This service is started as a loopback-only child process by the main application in the Render Docker container. The main server proxies `/ilogbook-automation/` to this UI and `/api/ilogbook/*` to its API. It has no separate public service or application password.

The user types iLogbook credentials and solves CAPTCHA in the page. Chromium runs headless in Render; the CAPTCHA image is displayed in the page and is not bypassed. Credentials and session state remain in process memory. Workbook files are limited to 10 MB and also reside in memory.

The app uses the main service's `/api/ai/finance` endpoint for Gemini draft generation. `AI_FINANCE_URL` is provided by the parent server process. Keep `HEADLESS=true` in deployment.

Render Free has limited CPU and memory, may sleep or restart, and may lose in-memory workbook/session state. The selectors in `config/selectors.json` still require verification against the active iLogbook forms. Run a one-row dry run before any final submission.
