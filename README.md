# Group financials dashboard — Version 1 (v6, 22 Dec 2026)

Rules: *Finance Control – Version 1 rules* (claude.ai doc; copy in the project as `claude/finance-control-part-a.md`).

## Layout
- `index.html` — shell, CSS, four pages: Overview, Profit & Loss, Cashflow, Finance Control.
- `js/core.js` — CONFIG, CSV parsing, formatters, fetch layer, P&L/cash anchors, chart helpers (from v5).
- `js/engine.js` — **one cash chain per company** (2026 live sheet → 2027 lock/working sheet), Paid %, runway, burn, floors, balance owed, the eight checks. DOM-free.
- `js/pnl.js` — P&L pages (from v5; forecast months = Realistic plan, no AI computed on the page).
- `js/pages.js` — Overview, Cashflow, Finance Control, boot, nav.
- `data/lock_2027.json` — the 2027 lock (v2.2, full lines). `data/lock_2027.sha256` — its hash (check "Lock untouched"). `data/lock_2027_summary.json` — P&L-page shape, built by `tools/build_lock_summary.py`.
- `data/lock_2026.json` — 2026 lock (Sept 2026) with Moontech's cash under `realistic` (was only under `noFunding`).
- `data/config.json` — floors, Paid % (saved value, who, when), balance owed to Moontech, year sources.
- `data/loans.json` — loan schedule. `data/ai.json` — AI numbers saved by Claude (runway, burn, net result, date). `data/predictions.json` — monthly snapshots.
- `test/fixtures/*.csv` — 21 Dec 2026 snapshot of the live tabs (Nov closed). `?fixture=1` on the URL loads them instead of Google Sheets.
- `tools/check.js` — runs the engine + checks on the fixtures; `tools/install-hooks.sh` installs it as the pre-push hook. `tools/serve_test.py` — renders every page in headless Chrome to `test/shots/`.
- `legacy/index_v5.html` — the previous single-file dashboard, kept for reference.

## Month-end routine
1. Finance closes the month on the live sheet (Status row: Actual). The engine detects it.
2. On the 7th working day the scheduled task writes `intercompany-balance.json`; copy its value into `data/config.json` → `balanceOwed` (until the engine reads the file directly).
3. Claude runs the AI forecast and writes `data/ai.json` with the date.
4. `node tools/check.js` must pass; push.

## Relock
Replace `data/lock_2027.json`, run `python3 tools/build_lock_summary.py` (rewrites the summary and the hash), bump the version note in `js/pages.js`.
