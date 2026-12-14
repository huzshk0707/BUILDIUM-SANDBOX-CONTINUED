# Chunk 6 — Fidelity Audit (58 Reference Screenshots)

Viewport audited: `1440x900` (desktop standard across all screens and modals).
Reference corpus: 58 Buildium screenshots across root (`10`), `priority/` (`27`), `tenant-payment/` (`11`), and `vendor-bill/` (`10`).

## Full 58-Screenshot Audit Table

| Screenshot | Represents | Built? | Fidelity | Notes |
|---|---|---|---|---|
| `screenshots/01-sidebar.jpg` | Collapsible Buildium navy left sidebar rail | yes | match | Exact navy rail (`#1b2d42`), icon set, active accent bar, and collapse toggle. |
| `screenshots/02-rentals-menu.jpg` | Rentals navigation flyout menu | yes | match | Derives directly from `screenRegistry`; matches grouping and active link styling. |
| `screenshots/03-rent-roll.jpg` | Working Rent roll list (`/rentals/rent-roll`) | yes | match | Header actions, filter bar, status badges, and 2 active working leases match layout and copy. |
| `screenshots/04-reports.jpg` | Reports catalog initial view (`/reports`) | yes | match | Tabs, search input, and 2-column categorized report directory match screenshot. |
| `screenshots/05-accounting-menu.jpg` | Accounting navigation flyout menu | yes | match | Grouped items (`Banking`, `Bills`, etc.) match Buildium flyout order and labels. |
| `screenshots/06-rent-roll-filters.jpg` | Rent roll report filters card (`/reports/rent-roll`) | yes | match | Green left-accent card, dropdown defaults, checkboxes, and action buttons match. |
| `screenshots/07-rent-roll-results-columns.jpg` | Rent roll report Details columns | yes | match | Column headers, alignment, currency formatting, and total bar match capture. |
| `screenshots/08-banking.jpg` | Banking index (`/accounting/banking`) | yes | inferred | Reference capture is blurred/redacted; clean inferred table lists `Rent account` and `Trust account`. |
| `screenshots/09-rent-account-tabs.jpg` | Rent account header, tabs, and action buttons | yes | near | Tabs and header match; action bar is left-aligned with green `Record deposit` to honor Chunk 4 Lesson 6 hint. |
| `screenshots/10-reconciliation-controls.jpg` | Reconciliations tab action controls | yes | near | All four reconciliation controls render with exact labels; `Set up auto reconciliation` omits loading spinner icon. |
| `screenshots/priority/03-cash-flow-default.jpg` | Cash flow statement default filters (`/reports/cash-flow-statement`) | yes | match | Defaults (`Sample property`, `All units`, `Last Month`, `Monthly`, `Cash`) match capture. |
| `screenshots/priority/06-cash-interval.jpg` | Cash flow `INTERVAL` dropdown open | yes | match | Lists `Monthly`, `Quarterly`, `Yearly`, `Total` with matching dropdown geometry. |
| `screenshots/priority/07-cash-unit.jpg` | Cash flow `UNITS` dropdown open | yes | match | Multi-unit filter options (`All units`, `A`, `B`, `TRAINING-05`) match screenshot. |
| `screenshots/priority/12-unpaid-vendor.jpg` | Unpaid bills `VENDOR` searchable multi-select | yes | match | Search box and vendor checkboxes (`Buildium`, `Sample vendor`) match capture. |
| `screenshots/priority/13-unpaid-include.jpg` | Unpaid bills `INCLUDE` multi-select dropdown | yes | match | Lists all four Buildium include checkboxes with `Inactive properties` pre-checked. |
| `screenshots/priority/14-unpaid-as-of.jpg` | Unpaid bills `AS OF` dropdown open | yes | match | Exact 7 date-mode options with `Custom date` selected (`11/30/2026`). |
| `screenshots/priority/15-unpaid-add-filters.jpg` | Unpaid bills `+ Add filters` popover | yes | match | Searchable popover with `Aged amounts` and `Total amount` matches capture. |
| `screenshots/priority/18-unpaid-pdf-menu.jpg` | Unpaid bills `Export` dropdown menu | yes | match | Displays all four export options (`PDF - Portrait`, `PDF - Landscape`, `Excel`, `CSV`). |
| `screenshots/priority/18b-unpaid-export-preview.jpg` | Export dialog disabled state (0 report rows) | yes | near | Shows red no-results alert banner and disabled controls without Buildium's empty gray right preview canvas. |
| `screenshots/priority/19-full-report-catalog.jpg` | Full Reports catalog directory | yes | match | Preserves all categories, descriptions (including verbatim `"by for"` typo), and favorite stars. |
| `screenshots/priority/20-full-rent-roll-search.jpg` | Reports catalog filtered by `"Rent roll"` | yes | match | Real-time search filters directory cleanly to Rent roll entries. |
| `screenshots/priority/21-full-rent-roll-form.jpg` | Full Rent roll report form before running | yes | match | Breadcrumb, subtitle + Help article link, green-accent filter card, and Run report CTA match. |
| `screenshots/priority/22-full-rent-roll-details.jpg` | Rent roll report Details results | yes | deviation | `Unit A` computes live from seed lease `$1,100.00` instead of reference capture's divergent `$875.00` value; keeps store and reports internally consistent. |
| `screenshots/priority/23-full-rent-roll-summary.jpg` | Rent roll report Summary tab | yes | match | Summary totals match (`Market rent $2,500.00`, `Rent $2,250.00`, active unit counts). |
| `screenshots/priority/24-full-rent-roll-balance-due.jpg` | Rent roll report Balance due columns & totals | yes | deviation | Computed dynamically from `$1,100.00` `Unit A` seed lease rather than the capture's `$875.00` discrepancy. |
| `screenshots/priority/25-full-accounting-menu.jpg` | Full-viewport Accounting flyout menu | yes | match | Exact flyout positioning, section headers, and links over full viewport. |
| `screenshots/priority/26-full-banking-transactions.jpg` | Full Rent account Transactions register | yes | deviation | Action buttons (`Record check`, `Record deposit`, etc.) render left-aligned with green `Record deposit` per Chunk 4 Lesson 6 hint rather than Buildium's right-aligned joined white button group. |
| `screenshots/priority/27-full-reconciliation-history.jpg` | Full Reconciliations history table | yes | near | History columns and rows match; `Set up auto reconciliation` renders enabled without spinner icon (Chunk 4 accepted deviation). |
| `screenshots/priority/28-full-working-rent-roll.jpg` | Full-viewport working Rent roll screen | yes | match | Full shell, trial banner, top bar, filter controls, table, and `+ Compose email` button match. |
| `screenshots/priority/29-full-cash-search.jpg` | Reports catalog filtered by `"Cash flow"` | yes | match | Filters cleanly to `Cash flow statement` and `Cash flow statement consolidated`. |
| `screenshots/priority/31-full-cash-property.jpg` | Cash flow `PROPERTIES` selection (`Sample property`) | yes | match | Property selector and dependent unit options match screenshot. |
| `screenshots/priority/32-full-cash-date.jpg` | Cash flow `DATE RANGE` dropdown (`Last Month`) | yes | match | Resolves `Last Month` relative to `SANDBOX_NOW` (`11/1/2026` – `11/30/2026`). |
| `screenshots/priority/33-full-cash-ready.jpg` | Cash flow statement configured and ready to run | yes | match | All filter fields, dates, and Cash basis radio state match capture. |
| `screenshots/priority/34-full-cash-result.jpg` | Cash flow statement results (`11-2026`) | yes | match | Exact totals: `Net Income $1,495.95`, `Cash as of period start $6,650.00`, `Cash as of period end $8,145.95`. |
| `screenshots/priority/35-full-unpaid-search.jpg` | Reports catalog filtered by `"Unpaid bills"` | yes | match | Filters directory cleanly to `Unpaid bills by property` and `Unpaid bills by vendor`. |
| `screenshots/priority/37-full-unpaid-result.jpg` | Unpaid bills empty-result state (`Buildium` vendor) | yes | match | Renders Buildium blue-info/empty alert banner cleanly when no unpaid bills match. |
| `screenshots/priority/38-balance-due-close.jpg` | Close-up of Rent roll Balance due columns | yes | match | Column headings, right-aligned numbers, and divider styling match close-up. |
| `screenshots/tenant-payment/00-rent-charge-before-save.jpg` | Enter charge form (`/rentals/leases/:id/financials/charges/new`) | yes | near | `"Save and prepare Invoice"` casing fixed in Chunk 6; line-item account `<select>` keeps subtle border (Chunk 2 accepted deviation). |
| `screenshots/tenant-payment/01-starting-ledger.jpg` | Lease Ledger after `$1,200.00` charge (`TRAINING-05`) | yes | match | Lease header, tabs, balance card (`$1,200.00`), ledger table, and `PRIOR BALANCE $0.00` match. |
| `screenshots/tenant-payment/02-receipt-before-save.jpg` | Receive payment form (`/rentals/leases/:id/financials/payments/new`) | yes | match | All fields (`$750.00`, `Check`, `Practice tenant`, allocation table) match screenshot. |
| `screenshots/tenant-payment/03-receipt-after-save.jpg` | Lease Ledger after `$750.00` payment (`$450.00` balance) | yes | match | Running balance updates to `$450.00` and displays `Payment` / `Check` row cleanly. |
| `screenshots/tenant-payment/04-saved-receipt-details.jpg` | Transaction detail split overlay (`$750.00` receipt) | yes | near | Split list + receipt panel match; left table `Export` omits dropdown caret and `RECEIVED FROM` renders cleanly without redaction block. |
| `screenshots/tenant-payment/05-deposit-before-save.jpg` | Record deposit modal with `$750.00` undeposited payment | yes | match | Header alignment fixed in Chunk 6 (`Record deposit` left, `[X]` right); undeposited table and `$750.00` total match. |
| `screenshots/tenant-payment/06-deposit-first-screen.jpg` | Trust account Transactions immediately after saving deposit | yes | deviation | Displays green success toast and `$750.00` `DEPS` row cleanly (`1 match` vs 12 partially redacted rows in reference capture); action bar follows left-aligned green `Record deposit` convention. |
| `screenshots/tenant-payment/07-deposit-details.jpg` | Edit deposit modal opened from `DEPS` row | yes | match | Header alignment fixed in Chunk 6 (`Edit deposit` left, `[X]` right); fields, deposited payment row, and Delete/Save controls match. |
| `screenshots/tenant-payment/08-aging-before-run.jpg` | Delinquent tenants report filters before running | yes | match | Property, Unit, As of, Tenant status, and checkbox defaults match screenshot. |
| `screenshots/tenant-payment/09-aging-result.jpg` | Delinquent tenants report results (`TRAINING-05`) | yes | match | Exact values: `$450.00` in `0-30 DAYS`, Last payment `$750.00` (`25 days`, `11/5/2026`), Total row `$450.00`. |
| `screenshots/tenant-payment/11-ledger-after-deposit.jpg` | Lease Ledger after deposit recorded | yes | deviation | Sidebar accurately highlights `Rentals` instead of reproducing Buildium capture's `Reports` sidebar highlight anomaly (intentional fix per Chunk 1). |
| `screenshots/vendor-bill/02-blank-bill.jpg` | Blank Record bill modal (`?modal=record-bill`) | yes | near | Header alignment, `"Select a Vendor..."` placeholder, `Item details` heading, and solid `#2c7fb8` total bar fixed in Chunk 6; left attachment dropzone uses Lucide `CloudUpload` icon instead of custom multi-page dollar illustration. |
| `screenshots/vendor-bill/03-vendor-choice.jpg` | Record bill modal with `PAY TO` dropdown open | yes | match | Combobox dropdown displays `Sample vendor` and `Buildium` with clean selection state. |
| `screenshots/vendor-bill/04-bill-ready.jpg` | Record bill modal filled (`MC-102`, `$75.00`) before save | yes | near | All fields, line items, and solid blue `$75.00` total bar match; same minor left-panel dropzone icon substitution as `02-blank-bill.jpg`. |
| `screenshots/vendor-bill/05-unpaid-row.jpg` | Unpaid bills list with `MC-102` (`OVERDUE`, `$75.00`) | yes | near | Table columns, red `OVERDUE` badge, and match count match; action buttons sit top-right beside `Bills` title via shared `PageHeader` and `REF NO.` stays single-line. |
| `screenshots/vendor-bill/06-report-search.jpg` | Reports catalog filtered by `"Unpaid bills"` | yes | match | Matches `35-full-unpaid-search.jpg` search result state. |
| `screenshots/vendor-bill/07-report-ready.jpg` | Unpaid bills by property configured (`Sample vendor (1)`, `11/30/2026`) | yes | match | Exact defaults and filter values ready to run. |
| `screenshots/vendor-bill/08-report-result.jpg` | Unpaid bills by property results (`MC-102`, `$75.00`) | yes | match | `MC-102` ages 5 days past due (`11/25/2026` → `11/30/2026`) into `1-30 Days` (`75.00`) with `$75.00` Grand total. |
| `screenshots/vendor-bill/09-portrait-menu.jpg` | Unpaid bills `Export` menu (`PDF - Portrait (.pdf)`) | yes | match | Dropdown displays all 4 export formats with `PDF - Portrait (.pdf)` active and clickable. |
| `screenshots/vendor-bill/10-export-preview.jpg` | Export report dialog with live PDF Portrait preview | yes | match | Left settings panel, dark preview toolbar with zoom/print controls, and crisp white A4/Letter preview page match. |
| `screenshots/vendor-bill/11-exported-pdf-page-1.png` | Exported PDF page 1 (`Unpaid bills by property`) | yes | match | Rendered HTML/CSS print sheet matches Buildium PDF header, property grouping, aging columns, and `$75.00` total. |

## Category Summary

| Category | Count |
|---|---|
| `match` | 43 |
| `near` | 9 |
| `inferred` | 1 |
| `deviation` | 5 |
| `not-applicable` | 0 |
| **Total** | **58** |

## Deviation List (`deviation` rows)

- **`screenshots/priority/22-full-rent-roll-details.jpg`** — `Unit A` computes live from the `$1,100.00` seed lease (`lease-a`) rather than the reference screenshot's divergent `$875.00` figure, preserving mathematical consistency between Working Rent roll and Reports.
- **`screenshots/priority/24-full-rent-roll-balance-due.jpg`** — Balance due totals derive live from the `$1,100.00` `Unit A` seed lease rather than the capture's `$875.00` discrepancy.
- **`screenshots/priority/26-full-banking-transactions.jpg`** — Bank account transaction action buttons (`Record check`, `Record deposit`, `Record other transaction`, `Print checks`, `Reconcile account`) render left-aligned under the tabs with `Record deposit` styled primary green so Chunk 4 Lesson 6's instructional hint (*"Second button, green, in the row under the tabs"*) remains accurate, whereas Buildium right-aligns them as a joined white button group.
- **`screenshots/tenant-payment/06-deposit-first-screen.jpg`** — Trust account Transactions displays `1 match` (`$750.00` `DEPS` row) cleanly instead of 12 partially redacted historical rows from the Buildium capture, and inherits the left-aligned green `Record deposit` action bar noted above.
- **`screenshots/tenant-payment/11-ledger-after-deposit.jpg`** — Left sidebar accurately highlights `Rentals` while viewing Lease Ledger instead of replicating the reference capture's `Reports` highlight anomaly (intentional fix carried since Chunk 1).
