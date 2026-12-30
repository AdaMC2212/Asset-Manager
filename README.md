# AssetManager

AssetManager is a Next.js + TypeScript web app for tracking investments, cash flow, and personal money accounts in one workspace.

## Features

- **Cash Flow** opens first with monthly income, expenses, card balances and ranked spending. Activity, Accounts and Auto-debits sit below the ranking.
- **Invest** shows USD holdings, portfolio value, returns, allocation and available cash. Use **Add trade** to record a trade.
- Search with `Ctrl/Cmd + K`. Search for “money” or “cash flow” to open Cash Flow.
- Hide amounts and chart proportions independently on each tab.
- Preview both tabs with sample data on the read-only `/demo` route.

## Spending by category

Choose a month in Cash Flow. The chart shows the four largest categories first.
Select **Show all** for the rest or tap a category to inspect its transactions.
The percentages use spending across all categories. In Activity, account and
date filters also update the chart and cash flow. The transaction type filter
only affects Activity. **All dates** includes records from earlier months.

**Spending** counts expenses on the purchase date through today. Card purchases
appear immediately. **Money out** counts card charges on the recorded payment
date and other expenses on their recorded dates. The app excludes the card
payment transfer to avoid counting a charge twice. **Net cash flow** is
income minus money out.

For example, an RM 80 card purchase in December appears in December’s spending.
If you pay it in January, December shows RM 80 under card purchases paid later.
January adds RM 80 to money out for an earlier purchase. Unpaid purchases and
future-dated expenses in the selected cash-flow period have their own lines.

## Account balances

Tap **Net balance** at the top of Cash Flow or open **Accounts**. Both views
show current MYR balances across all accounts, even when viewing a past month.
Net balance adds the recorded balances once, including negative card balances,
overdrafts and positive credits. USD holdings stay in Invest.

**Cash and wallets** groups banks, debit cards, cash and wallets. Percentages
compare each account with this subtotal. They disappear if cash is overdrawn,
the subtotal is zero or only one cash account exists. Other account types and
credit cards have separate groups.

**Unpaid charges** tracks outstanding card purchases from transactions across
months. The net balance already includes the recorded card balances, so the app
does not subtract these charges again. Privacy mode masks amounts and removes
balance rankings, percentage bars and debt indicators.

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
- The app leaves the existing investment funding sheet (`Cash Flow`) in place.
  Neither tab requests deposits or conversions. The spreadsheet helpers still
  support the existing and legacy layouts. The Cash Flow tab reads account
  transactions, and Invest reads portfolio values independently.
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
