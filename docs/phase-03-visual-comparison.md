# Phase 3 Visual Comparison & Fidelity Report

> **Phase 3.1 Update:** Matched-viewport (`1363×936` & `1348×926`) populated-state visual corrections and bounding-box verification for `Pay bills by check`, `Batched reports`, `Share batched reports` modal, `Analytics Hub`, `Balance sheet`, and `Owner Portal` are documented in [`docs/phase-03-1-visual-comparison.md`](phase-03-1-visual-comparison.md) with 15 captures in `docs/screenshots/phase-03-1/`.

All Phase 3 screens were captured in headless Chromium at `1440×900` via `playwright-cli` and compared directly against the audited `BUILDIUM-TUTORIAL` trial screenshots (Lessons 5–9, 19, and 20).

Captured verification screenshots are stored in `docs/screenshots/phase-03/`:
- `01-bank-transactions.png`
- `02-bills-unpaid.png`
- `03-pay-bills-by-check.png`
- `04-income-statement-detailed.png`
- `05-balance-sheet.png`
- `06-batched-wizard.png`
- `07-owner-portal.png`
- `08-report-settings.png`
- `09-manual-reconciliation.png`
- `10-analytics-hub.png`
- `11-unpaid-bills-report.png`

---

## Screen-by-Screen Comparison Summary

| Screen | Reference Screenshot(s) | Captured Sandbox Screenshot | Visual Match Status | Verified Corrections & Notes |
|---|---|---|---|---|
| **Bank Account Transactions** | `screenshots/priority/26-full-banking-transactions.jpg`, `screenshots/paid-bill/08-bank-register.jpg`, `screenshots/manual-reconciliation/01-register.jpg` | `docs/screenshots/phase-03/01-bank-transactions.png` | **Match** | Restored exact right-aligned joined white action bar (`Record check \| Record deposit \| Record other transaction v \| Print checks \| Reconcile account`), `Inactivate account` + `< ≡ >` header cluster, filter row, `Export` button, and `CLR` (`R`) reconciled badge column. |
| **Bills (Unpaid & Paid Tabs)** | `screenshots/paid-bill/03-both-unpaid.jpg`, `07-mc101-paid.jpg` | `docs/screenshots/phase-03/02-bills-unpaid.png` | **Match** | Action bar (`Record bill` green, `Pay bills v`, `Request owner contribution`, `Approve in bulk`, `...`) positioned right-aligned below the primary tabs (`Unpaid bills`, `Paid bills`, `Draft bills (0)`, `Owner contributions`). |
| **Pay Bills by Check** | `screenshots/paid-bill/04-select-only-mc101.jpg`, `05-check-before-confirm.jpg` | `docs/screenshots/phase-03/03-pay-bills-by-check.png` | **Match (fixed during visual review)** | Yellow missing-insurance banner, red `MISSING` vendor badge, editable Pay Date & Payment Amount, sticky dark navy footer. **Visual defect caught & fixed:** initially the right-aligned `Total payment` label overlapped the bottom-right Mode/Compose dock; repositioned cleanly beside `Prepare payment \| Cancel` with a vertical divider so it is 100% legible at all times. |
| **Income Statement Detailed** | `screenshots/november-close/01-cash-filters.jpg`..`06-accrual-detail.jpg` | `docs/screenshots/phase-03/04-income-statement-detailed.png` | **Match** | Green left-accent filter card (`#57a86a`), Cash/Accrual radio toggle, `Export v` + green `Run report`, grouped Income/Expense transaction detail table, and transparent live training-entry callout. |
| **Balance Sheet** | `screenshots/november-close/07-balance-sheet-filters.jpg`, `09-balance-sheet-detail.jpg` | `docs/screenshots/phase-03/05-balance-sheet.png` | **Match** | Centered Buildium statement card with print icon, Assets / Liabilities / Equity hierarchy, strictly balanced totals. |
| **Batched Reports Wizard** | `screenshots/owner-packet/03`..`14` | `docs/screenshots/phase-03/06-batched-wizard.png` | **Match** | Full-screen 6-step horizontal stepper (`1 Select report entities` through `6 Export reports`), clean white selection card, dark navy footer (`Cancel` left, green `Next`/`Generate` right). |
| **Rental Owner Portal** | `screenshots/owner-delivery/owner-portal-*.jpg`, PR #10 (`staff-owner-resident`) | `docs/screenshots/phase-03/07-owner-portal.png` | **Match** | Exact 6-item dark navy sidebar (`Financials`, `Rental owner ledger`, `Documents`, `eSignatures Documents`, `Requests`, `Reports`), bottom `PT` Account indicator, `Return to Staff View`, and strict `Cedar Court [TRAINING]` owner isolation. |
| **Report Settings** | PR #11 (`report-settings`) | `docs/screenshots/phase-03/08-report-settings.png` | **Match** | `Prepared by` (`Account name` / `Custom` 5-line inputs), `Logo` preview + `Remove logo image...`, green `Save` + `Cancel`, plus honest Lesson 20 reference note. |
| **Manual Reconciliation** | `screenshots/manual-reconciliation/02-statement.jpg`..`04-completed.jpg` | `docs/screenshots/phase-03/09-manual-reconciliation.png` | **Match** | Two-column `Statement balance` / `Cleared balance` setup cards, clearing screen with live difference & `"You did it!"` zero-diff state, and 7-metric Completed Reconciliation summary strip. |
| **Analytics Hub** | PR #11 (`06-analytics-hub-upgrade.png`) | `docs/screenshots/phase-03/10-analytics-hub.png` | **Match** | 6-tab left rail (`Resident Center usage` through `Company revenue`) and centered upgrade illustration + `"Upgrade to unlock data and insights!"` + `Learn more` + green `Buy now` safe boundary. |
| **Unpaid Bills by Property** | `screenshots/property-aging/both-summary.jpg`, `priority/12`..`18b` | `docs/screenshots/phase-03/11-unpaid-bills-report.png` | **Match (fixed during visual review)** | **Visual defect caught & fixed:** `PROPERTIES OR COMPANY` and `Manage groups...` initially wrapped onto 2 lines; widened column to `270px` with `whitespace-nowrap` so all row-1 labels align on one horizontal baseline. Also restored `18b` empty right gray preview frame in Export dialog. |

---

## Honest Remaining Minor Differences

1. **Independent Training Branding & Floating Mode Pill**: Per training policy, the top-left logo reads `Training Sandbox / Independent Simulator`, a compact `Owner Portal` switcher sits in the staff TopBar for local role simulation, and the floating `Live Mode | Practice Mode` toggle sits at bottom-right beside the `1 Drafts | + Compose email` dock.
2. **Chart / Illustration Artwork**: The Analytics Hub monitor/magnifying-glass graphic uses clean inline vector SVG matching the trial silhouette and palette rather than a copyrighted bitmap asset.
3. **Printable Report Typography**: Browser PDF preview uses standard system sans-serif and generated `%PDF-1.4` files use standard PDF Type1 `Helvetica` for guaranteed cross-viewer compatibility without bundled font bloat.
