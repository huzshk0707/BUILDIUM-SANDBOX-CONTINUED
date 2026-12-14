# Chunk 6 — Manual Acceptance Script

Follow this click-through script at `1440x900` in Chrome/Edge/Safari with `http://localhost:3000` running. Start from a clean state by navigating to `/__dev/reset`.

## 1. Global Shell

- [ ] Navigating to `/` redirects automatically to `/rentals/rent-roll`.
- [ ] Left navy sidebar (`#1b2d42`) renders Buildium wordmark, all primary icons (`Dashboard`, `Rentals`, `Accounting`, `Reports`), and collapse toggle; collapsing narrows the rail and expanding restores labels cleanly.
- [ ] Hovering `Rentals` opens the Rentals flyout (`Properties`, `Rent roll`, `Tenants`); hovering `Accounting` opens the Accounting flyout (`Banking`, `Bills`).
- [ ] Top bar displays global search input, activity badge, and trial banner (`days remaining` + `Buy now`).
- [ ] Floating `+ Compose email` button sits bottom-right and does not overlap primary table rows or pagination.
- [ ] Bottom-left floating `Live Mode | Practice Mode` toggle bar stays visible across all routes without shifting Buildium layout geometry.
- [ ] Navigating to unbuilt placeholder routes (`/dashboard`, `/rentals/properties`, `/rentals/tenants`) renders a clean `<PlaceholderPage>` with zero console errors.

## 2. Rentals — Live Mode

- [ ] On `/rentals/rent-roll`, confirm 2 active working leases render (`Sample property - A` `$1,100.00`, `Sample property - B` `$1,150.00`) matching the reference screenshot, with `2 matches` and clickable lease/rent links.
- [ ] Navigate to `/rentals/leases/lease-training-05/financials/ledger` (the training lease ledger).
- [ ] Verify Balance card displays `$450.00`, ledger shows `11/1/2026` `$1,200.00` Rent charge and `11/5/2026` `$750.00` Check payment, and footer shows `PRIOR BALANCE $0.00`.
- [ ] Click `Enter charge`, verify `"Save and prepare Invoice"` button casing, enter `$900.00` on `11/2/2026` (`Rent Income`, memo `"Manual QA charge"`), click `Save`, and confirm balance rises to `$1,350.00`.
- [ ] Click `Receive payment`, enter `$1,350.00` on `11/6/2026` (`Check`, check `#5002`, memo `"Manual QA payoff"`), click `Save`, and confirm balance drops to `$0.00`.
- [ ] Click the newly added `$1,350.00` payment row to open the split Transaction detail overlay; confirm amount (`$1,350.00`), method (`Check`), received from (`Practice tenant`), memo, and allocation total all match.
- [ ] Reload the browser page and verify state persists via `localStorage` (`buildium-tutorial:state:v1`).

## 3. Accounting — Live Mode

- [ ] Open `Accounting` → `Banking` (`/accounting/banking`) and verify `Rent account` and `Trust account` appear in the Bank accounts table.
- [ ] Click `Rent account` → inspect Transactions register (`Rent account` header, filter notice, running balances) and switch to `Reconciliations` tab to verify reconciliation history and 4 action buttons.
- [ ] Return to `Banking` → click `Trust account` → click green `Record deposit`.
- [ ] Confirm `Record deposit` modal header has title on the left and `[X]` close button on the right, and lists both undeposited payments (`$750.00` and `$1,350.00`).
- [ ] With both payments checked (`Total $2,100.00`), click `Save`; confirm green success toast appears and a `DEPS` row for `$2,100.00` is added to the register.
- [ ] Click the new `DEPS` row to open `Edit deposit` modal; verify header has `Edit deposit` on the left and `[X]` on the right, and deposited payment items match. Close modal.
- [ ] Open `Accounting` → `Bills` (`/accounting/bills/unpaid`) and confirm `MC-102` (`Sample vendor`, `$75.00`, red `OVERDUE` badge) renders.
- [ ] Click `Record bill`; verify modal header (`Record bill` left, `[X]` right), `PAY TO` placeholder (`"Select a Vendor..."`), `Item details` heading above `Apply bill markups`, and solid blue (`#2c7fb8`) Total bill amount bar.
- [ ] Enter bill `MC-103` (`Sample vendor`, `11/10/2026`, due `11/25/2026`, `Sample property`, `Repairs`, `$75.00`) and click `Save`; verify table shows `2 matches` (`MC-102` and `MC-103`, both `OVERDUE`).

## 4. Reports — Live Mode

- [ ] Click `Reports` in sidebar (`/reports`), verify all report categories load, and confirm the preserved `"by for"` typo in `Cash flow statement consolidated` description.
- [ ] Search `"Rent roll"`, open `Rent roll`, click `Run report`, verify Details tab lists `Unit A` (`$1,100.00`) and `Unit B` (`$1,150.00`), and switch to Summary tab to verify `Market rent $2,500.00` and `Rent $2,250.00`.
- [ ] Open `Cash flow statement`, keep defaults (`Sample property`, `Last Month` → `11/1/2026–11/30/2026`, `Cash`), click `Run report`, and verify `Net Income $1,495.95`, `Cash start $6,650.00`, `Cash end $8,145.95`.
- [ ] Open `Unpaid bills by property`, run with `Sample vendor` as of `11/30/2026` → confirm 2 rows (`MC-102` `$75.00`, `MC-103` `$75.00`) and Grand total `$150.00`.
- [ ] Switch `VENDOR` to `Buildium` and run → confirm empty-result alert banner appears and `Export` options are disabled.
- [ ] Switch `VENDOR` back to `Sample vendor` and run → click `Export` → `PDF - Portrait (.pdf)` → confirm Export dialog renders live white preview page with both bills and `$150.00` total → click `Export` (triggers browser print dialog) → cancel print and click `Cancel` to close modal.
- [ ] Open `Delinquent tenants`, click `Run report`, and verify `TRAINING-05` no longer appears (`No delinquent tenants match the selected criteria.`) because its balance was paid to `$0.00`.

## 5. Practice Mode — Full Walkthrough

- [ ] Navigate to `/__dev/reset`, then toggle `Practice Mode` in the bottom-left bar to open the Lesson Catalog modal.
- [ ] Verify all **13 lessons** are listed across **Rentals (4)**, **Accounting (4)**, and **Reports (5)** with progress counters.
- [ ] Start **Lesson 1 (`Navigate to Rent roll and open a lease`)**: verify green pulsing spotlight targets `Rentals`, `Show me` displays 3-second pointer arrow, and completing all steps awards lesson completion.
- [ ] Spot-check **Lesson 6 (`Record a bank deposit`)**: verify preset loads with undeposited payment unchecked, spotlight guides user through selecting row + saving, and lesson completes cleanly.
- [ ] Spot-check **Lesson 12 (`Export Unpaid bills report to PDF`)**: verify spotlight walks through `Sample vendor` filter, `Run report`, `Export` → `PDF - Portrait (.pdf)`, and modal preview.
- [ ] Switch back to `Live Mode` mid-lesson: confirm spotlight and drawer hide while active lesson progress is preserved upon toggling back to `Practice Mode`.
- [ ] Navigate to `/__dev/reset` and verify Practice Mode completion progress (`buildium-tutorial:practice-progress:v1`) survives the sandbox data reset.

## 6. Regression Checks

- [ ] Open DevTools Console across every built route (`/rentals/rent-roll`, `/rentals/leases/lease-training-05/financials/ledger`, `/accounting/banking`, `/accounting/banking/acct-rent/transactions`, `/accounting/banking/acct-rent/reconciliations`, `/accounting/banking/acct-trust/transactions`, `/accounting/bills/unpaid`, `/reports`, `/reports/rent-roll`, `/reports/cash-flow-statement`, `/reports/unpaid-bills-by-property`, `/reports/delinquent-tenants`) and confirm **0 errors**.
- [ ] Confirm `/__dev/reset` resets `buildium-tutorial:state:v1` back to exact seed state (`$450.00` on `TRAINING-05`, 1 unpaid bill `MC-102`, 1 undeposited payment `$750.00`).
- [ ] Confirm automated suite passes cleanly:
  - `npm test` (28 unit tests)
  - `npm run test:e2e` (2 golden-path Playwright E2E specs)
  - `npm run build` and `npx tsc --noEmit` (0 errors)
