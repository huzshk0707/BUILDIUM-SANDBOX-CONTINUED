# Phase 3 Accounting & Reconciliation Verification Report

> **Phase 3.1 Integrity Update:** Partial vendor bill payment history (`$150 -> $50 -> $100`), true double-entry Balance Sheet postings without any balancing plug (`src/utils/doubleEntryLedger.ts`), IndexedDB immutable generated PDF/ZIP artifacts (SHA-256 verified), genuine `pdf-lib`/`jszip` PDF attachment merging, and strict two-owner document isolation are documented in [`docs/phase-03-1-integrity-corrections.md`](phase-03-1-integrity-corrections.md), [`docs/phase-03-1-accounting-tests.md`](phase-03-1-accounting-tests.md), and [`docs/phase-03-1-owner-document-isolation.md`](phase-03-1-owner-document-isolation.md).

All numbers below are computed **dynamically** by pure functions in `src/utils/trainingAccounting.ts`, `src/utils/billPayments.ts`, `src/utils/doubleEntryLedger.ts`, and `src/utils/pdfZipGenerator.ts` from live Zustand store state (verified by 64 automated unit tests in `src/utils/*.test.ts` and 9 Playwright E2E tests across 5 spec files).

---

## 1. Distinction Between Isolated 4-Entry Training Contribution vs. Whole-Property Totals

Buildium's trial account for `Sample property` includes seeded pre-training November 2026 operating activity (Unit A & Unit B rent receipts/charges and seeded legal/repairs/supplies expenses). To prevent confusion during staff training, `Income statement detailed` explicitly displays **both**:

1. **Whole `Sample property` totals (November 1–30, 2026)** — baseline seeded activity + live training entries, matching the Buildium trial Lesson 7 & Lesson 8 screenshots.
2. **Isolated live training-entry summary (`trainingOnlySummary`)** — the net contribution of the 4 live training entries alone (`TRAINING-05` `$1,200` charge on `11/1`, `$750` partial payment on `11/5`, `MC-101` `$150` bill on `11/8` paid `11/12`, `MC-102` `$75` unpaid bill on `11/18`).

| Metric (November 1–30, 2026) | Isolated 4 Training Entries Only | Seeded Pre-Training Baseline | Whole `Sample property` Total |
|---|---:|---:|---:|
| **Cash Basis — Income** | `$750.00` | `$2,200.00` | **`$2,950.00`** |
| **Cash Basis — Expenses** | `$150.00` | `$704.05` | **`$854.05`** |
| **Cash Basis — Net Income** | **`$600.00`** | `$1,495.95` | **`$2,095.95`** |
| **Accrual Basis — Income** | `$1,200.00` | `$2,290.00` | **`$3,490.00`** |
| **Accrual Basis — Expenses** | `$225.00` | `$0.00` | **`$225.00`** |
| **Accrual Basis — Net Income** | **`$975.00`** | `$2,290.00` | **`$3,265.00`** |
| **Live Open Tenant AR (`TRAINING-05`)** | **`$450.00`** | `$13,690.00` | **`$14,140.00`** |
| **Live Unpaid Vendor AP (`MC-102`)** | **`$75.00`** | `$0.00` | **`$75.00`** |

---

## 2. Verified Multi-Report Tie-Outs

### 2.1 No Double-Counting on Deposit (Lesson 5 -> Lesson 7)
- Receiving the `$750.00` tenant check on `11/5/2026` recognizes `$750.00` Cash Rent Income.
- Recording the `11/6/2026` `DEPS` bank deposit in `Trust account` moves `$750.00` from Undeposited Funds to the bank register without double-counting income (`totalIncome` stays exactly `$2,950.00` before and after deposit).

### 2.2 Cash Flow Statement Tie-Out (`Sample property`, `Last Month`, `Month`, `Cash`)
- Cash as of period start (`11/1/2026`): **`$6,650.00`**
- Net Income / Net Cash Operating: **`+$2,095.95`** (`$750.00` receipt - `$150.00` MC-101 check + `$1,495.95` baseline)
- Cash as of period end (`11/30/2026`): **`$8,745.95`** (`$6,650.00 + $2,095.95`)

### 2.3 Balance Sheet Strict Balancing (`Assets === Liabilities + Equity`)
- **Accrual Basis (`Sample property`, as of `11/30/2026`)**:
  - Assets: Accounts Receivable `$14,140.00` + Security deposit bank account `$2,250.00` + Trust account `$6,495.95` = **`$22,885.95`**
  - Liabilities: Accounts Payable `$75.00` + Security Deposit Liability `$2,250.00` = **`$2,325.00`**
  - Equity: Net Income `$20,560.95` + Retained Earnings `$0.00` = **`$20,560.95`**
  - Total Liabilities + Equity = **`$22,885.95`** (`isBalanced: true`)
- **Cash Basis (`Sample property`, as of `11/30/2026`)**:
  - Assets: Security deposit bank account `$2,250.00` + Trust account `$6,495.95` = **`$8,745.95`**
  - Liabilities: Security Deposit Liability `$2,250.00`
  - Equity: Net Income `$6,495.95`
  - Total Liabilities + Equity = **`$8,745.95`** (`isBalanced: true`)

### 2.4 Income Statement by Unit (`Sample property`, `Property Level`, `Repairs`, Nov 1–30, 2026)
- **Accrual Basis**: `MC-101` (`$150.00`) + `MC-102` (`$75.00`) = **`$225.00`**
- **Cash Basis**: `MC-101` paid check (`$150.00`) + seeded November cash repairs (`$604.05`) = **`$754.05`**

### 2.5 Rental Owner Statement (`11/1/2026 – 11/30/2026`, Cash Basis)
- **`Sample property`**: Beginning Cash `$6,650.00` + Additions `$2,950.00` - Subtractions `$854.05` = Ending Cash **`$8,745.95`**; less Security Deposits Held `$2,250.00`, Property Reserve `$400.00`, Unpaid Bills `$75.00` = Available for Payment **`$6,020.95`**.
- **`Cedar Court [TRAINING]`**: Beginning Cash `$0.00`, Ending Cash `$0.00`, Unpaid Bills `CC-201` `$90.00`, Available for Payment **`-$90.00`**.

### 2.6 Multi-Property AP Aging, Private Property Groups & Historical As-Of Cutoff
- Private group `November Aging [TRAINING]` (`Sample property` + `Cedar Court [TRAINING]`) as of `11/30/2026`:
  - `Sample property`: `MC-102` (due `11/25`) = **`$75.00`** in `1-30 Days` (`MC-101` paid `11/12` excluded)
  - `Cedar Court [TRAINING]`: `CC-201` (dated `10/10`, due `10/20`) = **`$90.00`** in `31-60 Days`
  - **Grand Total**: **`$165.00`**
- Historical as-of cutoff check (`asOfDate = 11/10/2026`, before `MC-101` was paid on `11/12` and before `MC-102` existed on `11/18`):
  - Includes `MC-101` (`$150.00`) + `CC-201` (`$90.00`) = **`$240.00`**; excludes `MC-102`.

### 2.7 Manual Bank Reconciliation (`Reconciliation Practice [TRAINING]`, Lesson 9)
- `12/1/2026`: `$1,000.00` Opening Balance Equity deposit -> reconciled opening statement (`$1,000.00`).
- `12/3/2026`: `$750.00` Other Income deposit; `12/4/2026`: Check `9001` (`$150.00`); `12/7/2026`: Check `9002` (`$50.00`) -> Register balance **`$1,550.00`**.
- `12/8/2026` Manual Reconciliation (`$1,000.00` beginning, `$150.00` checks, `$750.00` deposits, `$1,600.00` ending):
  - Clearing `$750.00` deposit + Check `9001` (`$150.00`) yields Difference **`$0.00`** (`"You did it!"`).
  - Completed Reconciliation strip: Ending Balance **`$1,600.00`**, Uncleared Checks **`$50.00`** (Check `9002`), Uncleared Deposits **`$0.00`**, Book Balance **`$1,550.00`**.

### 2.8 Real Binary PDF & ZIP Generation + Strict Owner Isolation
- `buildBatchedReportPdfBytes` outputs verified `%PDF-1.4` bytes containing live report totals and watermarked `TRAINING SAMPLE / NOT PAYABLE` attachments (`MC-101-TRAINING-INVOICE.pdf`).
- `buildBatchedReportZipBytes` outputs verified `PK\x03\x04` archives with standard IEEE CRC-32 (`0xcbf43926` test vector verified).
- `getOwnerScopedProperties` and `getOwnerScopedSharedFiles` strictly isolate `Packet Test Owner [TRAINING]` to `Cedar Court [TRAINING]` (verified by unit test + Playwright E2E).
