# AssetManager

AssetManager is a Next.js + TypeScript web app for tracking investments, cash flow, and personal money accounts in one workspace.

## Features

- Dark, purpose-led workspace with Overview, Money, Invest, and Funding
- Money Activity, Accounts, and Auto-debits tabs with monthly cash flow and card balances
- Spending by category in Overview and Money, with purchase and payment dates
- Portfolio dashboard with holdings, allocation, and P/L insights
- Cash flow tracking for MYR deposits and USD conversions
- Money manager for account balances and transactions
- Command palette (`Ctrl/Cmd + K`) for fast navigation and actions
- PWA support with service worker registration

The same dark theme is used for entry forms, card settlement, search, and account
details. MYR money and USD investments remain separate; privacy hides amounts,
rates, and chart proportions. The read-only `/demo` route previews every screen
without modifying Google Sheets.

## Spending by category

Overview shows the four largest categories for the current month. Select **Show all** to see the rest. Each percentage uses the total across all categories. In Money, choose a month or filter by account and date range. The transaction type filter only affects Activity.

- **Purchases** counts expenses on their purchase dates through today, including unpaid card charges.
- **Paid** follows cash flow. It counts a card charge when settled and other expenses on their recorded dates. It uses the full selected period, including any future-dated expenses in that period.
- Both views exclude income and transfers, including card repayments. **Net cash flow by category** in Money includes income.
- Select a row to see the transactions behind the amount. Hiding values removes the ranking and chart as well as the amounts.

The read-only demo uses the existing sample purchases dated to the current month, capped at today's date.

## Stack

- Next.js (App Router)
- React 18
- TypeScript
- Tailwind CSS
- Recharts
- Google Sheets integration via server actions

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Verification

Use Node.js 20.11 or later for the regression tests.

```bash
npm ci
npm test
npm run typecheck
npm run lint
npm run build
```

Tests replace Google Sheets and Yahoo with local substitutes. They do not read or
modify live records. The build downloads the existing Google Fonts if not cached.

For viewport and touch regressions:

```bash
npx playwright install chromium
npm run test:browser
```

The browser suite renders real UI components with fake data and rejects all
financial writes. It checks phone, short-screen, landscape and desktop layouts
with and without reduced motion. Screenshots go to the system temporary folder
unless `UI_SCREENSHOT_DIR` is set. To use an installed Chromium-based browser,
set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable path.

With a local Next.js server running, `npm run test:offline -- http://127.0.0.1:3000`
verifies service-worker activation, offline navigation and reconnection using
only the read-only `/demo` route.

Offline navigation shows a dedicated disconnected page. The service worker
caches only that page, the manifest and the favicon, never financial responses
or workspace HTML. An online visit is required to install offline support.

## Data Integrity

- Investment reads match the `Investment.xlsx` source layout without importing
  the download. Active holdings use `Portfolio!A:J`; USD summary values are
  found by their `Total Invested`, `Total Cash`, and `Net Asset` labels (currently
  `H22`, `H28`, and `H31`). Missing values or formula errors fail the refresh
  instead of being silently displayed as zero.
- Funding uses `Cash Flow!A:D` for deposits/withdrawals and `F:J` for currency
  exchanges, with headers on row 2. Withdrawals and USD-to-MYR exchanges are
  negative in the app's net funding totals and history. New deposits include
  `Deposit` in column C; conversions include `MYR to USD` in column J. The older
  single-header `A:C`/`E:H` layout remains supported through header detection.
- `/demo` and the no-credentials workspace are read-only. Forms and server-side
  mutation guards both enforce this for normal app requests.
- Credit-card settlement updates the charges and appends the payment in one
  atomic Sheets batch. A persisted operation ID makes retries of that payment
  idempotent. Generic edits/deletes of settled charges and payment records are
  blocked; a linked reversal workflow is not implemented.
- Recurring debits are deduplicated by rule and calendar month. Deleting one
  occurrence retains a non-financial cancellation marker in its row. Do not
  manually clear these markers if the rule should remain cancelled for that month.
- Schedule edits finish already-due occurrences using the old rule, then apply
  the new schedule prospectively from the edit date. Existing months are not
  charged a second time.
- The transaction schema adds `Settlement ID` in `MM_Transactions!O`; recurring
  rules add `Schedule Effective From` in `MM_AutoDebits!P`. These columns must be
  available for app metadata. The normal live initialization/refresh updates the
  headers; existing rows remain compatible. No live schema migration is run by tests.
- Mutation/recurrence serialization is per spreadsheet within **one Node.js
  process**. Multiple server processes or instances require a distributed lock or
  transactional database before sharing this spreadsheet. Manual sheet changes
  are outside this lock.
- Calendar dates use the local runtime timezone. Run the server in the same
  timezone as the user, for example `TZ=Asia/Kuala_Lumpur npm run dev`.
- Failed refreshes keep the last successful datasets and show an incomplete-sync
  state. Card expenses are recognized on their payment date; activity retains the
  original purchase date.

This remains a local single-user app. `NEXT_PUBLIC_APP_PASSWORD` is a client-side
screen lock, not server authentication. Its existing `admin` fallback is accepted
when unset. Do not expose the app publicly without server-side authentication and
appropriate dependency/security updates.

These fixes prevent new inconsistencies. They do not reconcile duplicate,
deleted, or partially settled records already present in a live spreadsheet.

## Automatic auto-debits on Vercel

`vercel.json` schedules `/api/cron/auto-debits` daily at 00:05 UTC (08:05
Malaysia time). The job runs the same catch-up and month-deduplication logic
as a live workspace refresh, so the browser can be closed. It records due
transactions in the sheet; it does not initiate bank payments. The daily check
posts each rule only on or after its own scheduled day, once per month.

Set a strong `CRON_SECRET` in the Vercel project's Production environment.
Vercel sends it as `Authorization: Bearer <CRON_SECRET>` on cron requests.
Keep `GOOGLE_SERVICE_ACCOUNT_KEY` configured in Production as well. Deploy the
code, then check the Vercel Cron Jobs and function logs for a successful run.
If a run fails, the next daily run catches up due months. The scheduled time
assumes the Vercel runtime uses UTC; keep the cron time aligned with the
runtime timezone so the local calendar date is correct.

The existing in-process lock does not serialize requests across Vercel
instances. A cron run that overlaps a workspace refresh can still race and
create duplicate rows. A distributed lock or transactional store is needed
before treating this as exactly-once posting under concurrent requests.

## Project Structure

```text
app/                 Next.js routes and server actions
components/          Reusable UI and feature components
components/layout/   Shared app shell (sidebar, topbar, content)
lib/                 External service integrations
public/              Static assets
types.ts             Domain models
types/ui.ts          UI shell and command palette models
```
