# Chunk 6 — Consolidated Deviation Report

## A. Fidelity Audit Summary

All 58 reference screenshots across Chunks 1–5 were audited at `1440x900` against the live running application (see `docs/chunk-06-fidelity-audit.md` for the full row-by-row table):

| Fidelity Category | Count | Share |
|---|---|---|
| `match` | 43 | 74.1% |
| `near` | 9 | 15.5% |
| `inferred` | 1 | 1.7% |
| `deviation` | 5 | 8.6% |
| `not-applicable` | 0 | 0.0% |
| **Total** | **58** | **100.0%** |

No screenshots are unbuilt (`Built? = yes` for 58/58). No new `data-testid` attributes or seed-data mutations were required during the Chunk 6 audit.

## B. Polish Fixes Applied in Chunk 6

Four narrow, zero-regression visual polish fixes were applied without altering any component props, signatures, or layout structures:

1. **Enter Charge primary secondary-action button casing (`src/pages/rentals/EnterChargePage.tsx`)**
   - **Before**: Button label read `Save and prepare invoice` (lowercase `i`).
   - **After**: Button label reads `Save and prepare Invoice` (capital `I`), matching `screenshots/tenant-payment/00-rent-charge-before-save.jpg`.

2. **Edit Deposit modal header alignment (`src/components/domain/accounting/EditDepositModal.tsx`)**
   - **Before**: `[X]` close button rendered on the left and `Edit deposit` heading on the right.
   - **After**: `Edit deposit` heading renders on the left and `[X]` close button on the right, matching `screenshots/tenant-payment/07-deposit-details.jpg`.

3. **Record Deposit modal header alignment (`src/components/domain/accounting/RecordDepositModal.tsx`)**
   - **Before**: `[X]` close button rendered on the left and `Record deposit` heading on the right.
   - **After**: `Record deposit` heading renders on the left and `[X]` close button on the right, matching Buildium's modal header convention (`screenshots/tenant-payment/05-deposit-before-save.jpg`).

4. **Record Bill modal header, placeholder, section label, and total bar (`src/components/domain/accounting/RecordBillModal.tsx`)**
   - **Before**: `[X]` close button left / `Record bill` right; vendor placeholder `"Select a vendor"`; no `Item details` heading above `Apply bill markups`; pale blue total bar (`bg-[#edf5fb] text-[#1e3e57]`).
   - **After**: `Record bill` heading left / `[X]` right; vendor placeholder `"Select a Vendor..."`; added `Item details` section heading above `Apply bill markups`; solid Buildium blue total bar (`bg-[#2c7fb8] text-white`), matching `screenshots/vendor-bill/02-blank-bill.jpg`.

## C. Open Decisions for the Human

1. **Delinquent Tenants zero-balance behavior (`computeDelinquentTenants`)**
   - When a tenant's balance is paid down to `$0.00` (e.g., Golden Path 1 Step 6), `computeDelinquentTenants` filters out non-delinquent leases (`balance <= 0`), so `/reports/delinquent-tenants` displays `"No delinquent tenants match the selected criteria."` rather than a row with `$0.00` in `0-30 DAYS`. This matches real Buildium behavior and preserves Chunk 5's untouched `src/utils/reportComputations.ts`. Confirm whether you want to keep this real-Buildium exclusion behavior (recommended) or ever display zero-balance rows.

2. **Bank account transaction action bar alignment (`26-full-banking-transactions.jpg`)**
   - Currently left-aligned with green `Record deposit` so Chunk 4 Lesson 6's hint (*"Second button, green, in the row under the tabs"*) stays 100% accurate. If you prefer pixel parity with Buildium's right-aligned joined white button group in a future pass, Lesson 6's hint copy should be updated in lockstep.

3. **Custom SVG illustration in Record Bill left dropzone (`02-blank-bill.jpg`)**
   - Currently uses a clean Lucide `CloudUpload` circular emblem instead of Buildium's custom multi-page dollar illustration. Low learner impact; confirm if acceptable to leave as-is.

## D. Known Accepted Deviations (Chunks 1–5)

The following intentional or previously approved deviations remain documented and accepted:

- **Banking index (`screenshots/08-banking.jpg`)**: Reference screenshot was heavily redacted/blurred; clean inferred table lists `Rent account` and `Trust account` with account types and last reconciled dates (Chunk 1 & Chunk 4).
- **Lease Ledger sidebar active item (`screenshots/tenant-payment/11-ledger-after-deposit.jpg`)**: Sidebar highlights `Rentals` instead of reproducing the Buildium capture's `Reports` highlight anomaly (Chunk 1).
- **Enter charge line-item account dropdown (`screenshots/tenant-payment/00-rent-charge-before-save.jpg`)**: Renders with a subtle input border for clear affordance rather than borderless select styling (Chunk 2).
- **Reconciliations `Set up auto reconciliation` button (`screenshots/10-reconciliation-controls.jpg`, `screenshots/priority/27-full-reconciliation-history.jpg`)**: Renders enabled in default state without Buildium's transient spinner icon (Chunk 4).
- **Undeposited payment removal convention**: Recording a bank deposit removes deposited items from `undepositedPayments` rather than retaining them with a `depositId`; deleting a deposit restores them cleanly (Chunk 4).
- **Unit A rent consistency (`screenshots/priority/22-full-rent-roll-details.jpg`, `24-full-rent-roll-balance-due.jpg`)**: Reports compute live from the `$1,100.00` `lease-a` seed value rather than the capture's divergent `$875.00` figure, while `unit-a.marketRent = 1350` keeps the Summary `Market rent` total at `$2,500.00` (Chunk 5).
- **Preserved Buildium catalog typo**: `Cash flow statement consolidated` retains Buildium's verbatim `"by for"` wording in its description (Chunk 5).
- **PDF export via print stylesheet**: `ExportReportDialog` renders a faithful HTML/CSS printable sheet and invokes `window.print()` rather than binary server-side PDF generation (Chunk 5).
- **Disabled Export dialog preview (`screenshots/priority/18b-unpaid-export-preview.jpg`)**: Shows the red no-results alert banner and disabled controls without Buildium's empty right-hand gray preview frame (Chunk 5).
- **Redacted screenshot values**: All redacted regions from reference captures render as clean synthetic sandbox labels (`Sample property`, `Practice tenant`, `Sample vendor`) with zero black redaction bars (Chunks 1–5).

## E. Final Sign-Off

- **Audit Coverage**: 58 / 58 screenshots built (`43 match`, `9 near`, `1 inferred`, `5 deviation`, `0 not-applicable`; total = `58`).
- **Automated Verification**: TypeScript strict check (`npx tsc --noEmit`), production bundle (`npm run build`), ESLint (`npm run lint`), 28/28 pure-logic unit tests (`npm test`), and 2/2 Playwright golden-path E2E flows (`npm run test:e2e`) all pass with **0 console errors** across all routes.
- **Protected Contracts**: Zero changes to `Sidebar.tsx`, Practice Mode engine files, existing 13 lessons, primitive signatures, `src/utils/reportComputations.ts`, seed data, or `data-testid` conventions.

**The build is ready for learner use.**
