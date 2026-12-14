# Phase 3.1 — Accounting Integrity, Immutability & Real PDF Attachment Corrections

**Baseline commit:** `9960e7f5fc19c22b389310b803329f870b630cfe` (`main`)  
**Reference authority:** `huzshk0707/BUILDIUM-TUTORIAL` (`16d0c312061e990e91e67e0562bbcc6bd4119b6b`, PR #1–#13: 20 numbered lessons + `13-renewal-offer-save-and-readback.md`, 282 screenshots, 4 videos)

---

## 1. Partial Vendor Bill Payments (`src/utils/billPayments.ts`, `src/store/useAppStore.ts`, `src/pages/accounting/PayBillsByCheckPage.tsx`, `src/components/domain/accounting/BillsTable.tsx`)

### Defect Identified in Phase 3 Baseline
In `src/store/useAppStore.ts`, `payBillsByCheck` previously marked every processed bill as `'Paid'` and assigned a single `paidTransactionId` regardless of whether the check amount covered the entire remaining balance. Downstream reports then excluded the entire bill from Accounts Payable even when only part of the bill had been paid.

### Corrections Implemented
- **Explicit Payment Ledger on `VendorBill`**: Added `originalAmount`, `payments: VendorBillPayment[]` (with `id`, `date`, `amount`, `bankAccountId`, `checkNumber`, `bankTransactionId`, `memo`, `lineAllocations`), `status: 'Unpaid' | 'Partially paid' | 'Paid'`, and `remainingBalance` derivation via pure helpers in `src/utils/billPayments.ts`.
- **Multiple Payments & Historical Cutoff**:
  - `getBillPaidAmountAsOf(bill, asOfDate)` sums only payments dated `<= asOfDate`.
  - `getBillRemainingBalanceAsOf(bill, asOfDate)` computes `round2(originalAmount - paidAsOf)`.
  - `Unpaid bills by property` and `Balance Sheet` (Accrual AP) include every bill with `remainingAsOf > 0` for the exact unpaid portion (`$100.00` remaining after a `$50.00` partial payment on a `$150.00` bill).
  - Cash-basis `Income statement detailed`, `Income statement by unit`, `Cash flow statement`, and `Rental owner statement` recognize **only** the cash check payments dated inside the selected period (e.g., `$50.00` on `11/12` before the final `$100.00` check on `11/20`), proportionally allocated across multi-line expense splits via `allocatePaymentAcrossLines`.
- **Validation, Overpayment & Duplicate-Submission Guards**:
  - Rejects `amount <= 0`, `amount > remainingBalance`, and duplicate check-submission tokens (`submissionIdempotencyKey`).
  - Persists payment history cleanly in `localStorage` and migrates legacy single-`paidTransactionId` persisted bills via `migrateVendorBill`.
- **Honest UI Disclosure**: Because the `BUILDIUM-TUTORIAL` corpus did not capture a dedicated Buildium trial screenshot of a partially paid vendor bill row, the `PARTIALLY PAID` amber badge and `"Paid $50.00 of $150.00"` helper subtitle on `Unpaid bills` are explicitly documented as sandbox accounting state indicators.

---

## 2. True Double-Entry Balance Sheet Without Balancing Plug (`src/utils/doubleEntryLedger.ts`, `src/pages/reports/BalanceSheetReportPage.tsx`)

### Defect Identified in Phase 3 Baseline
Previously, `computeBalanceSheet` computed Equity as a derived residual (`totalAssets - totalLiabilities`), which acts as a hidden balancing plug and would silently mask unbalanced or incomplete journal entries.

### Corrections Implemented
- **Explicit Double-Entry Journal Posting (`buildDoubleEntryJournal`)**:
  - Every financial event posts balanced debit/credit entries to explicit Asset, Liability, Equity, Income, and Expense accounts (e.g., Bank Deposit -> Dr Bank / Cr Undeposited Funds; Tenant Charge -> Dr Accounts Receivable / Cr Rental Income; Tenant Receipt -> Dr Undeposited Funds / Cr Accounts Receivable; Vendor Bill -> Dr Expense / Cr Accounts Payable; Bill Check Payment -> Dr Accounts Payable / Cr Bank).
- **Zero Balancing Plug (`computeDoubleEntryBalanceSheet`)**:
  - Assets, Liabilities, and Equity (`Opening Balance Equity`, `Retained Earnings`, `Net Income`) are summed independently from trial balance postings — never forced to match via subtraction.
  - Exposes `trialBalanceDiscrepancy`, `balanceSheetDiscrepancy`, `isBalanced`, and `unbalancedEntryIds` so any unbalanced journal entry is explicitly detected and surfaced instead of hidden.
- **Transparent Opening Balance Disclosure**:
  - Reconstructed fictional opening balances used to establish clean double-entry continuity (`Sample property` pre-November Trust cash, Security Deposit bank/liability, historical AR, and `Opening Balance Equity`) are explicitly flagged as reconstructed fictional sandbox baselines (`openingBalanceDisclosure`) rather than observed Buildium trial general-ledger exports.

---

## 3. Immutable Generated Batched Reports (`src/utils/documentBlobStore.ts`, `src/utils/pdfZipGenerator.ts`)

### Defect Identified in Phase 3 Baseline
Previously, downloading a previously generated Batched Report regenerated PDF/ZIP bytes dynamically from current store state, meaning subsequent transactions or `Report settings` changes mutated already-generated `Ready` batches.

### Corrections Implemented
- **IndexedDB Binary Artifact Store (`src/utils/documentBlobStore.ts`)**: Persists immutable `Uint8Array` PDF and ZIP bytes in IndexedDB (with in-memory test fallback under Node.js `node:test`) keyed by artifact ID alongside SHA-256 hashes (`crypto.subtle.digest` with pure JS SHA-256 fallback).
- **Generate-Once Persistence (`generateAndPersistImmutableBatch`)**: At generation time, writes immutable bytes for each property PDF, the combined batch PDF, and the `.zip` archive, plus frozen text `previewPages` snapshots.
- **Verified Bit-Identical Immutability**: Subsequent transactions, `Report settings` mutations, and full page reloads do **not** alter the SHA-256 hash or page contents of any existing `Ready` batch (verified by Playwright E2E SHA-256 comparison before and after mutating `Report settings` + reload).

---

## 4. Real Uploaded PDF Attachment Parsing & Merging (`pdf-lib` & `jszip`)

### Defect Identified in Phase 3 Baseline
Previously, uploaded PDF attachments were not read or parsed; only synthetic placeholder text pages were emitted.

### Corrections Implemented
- **Genuine PDF Validation & Binary Persistence**:
  - `validateUploadedPdfBytes` verifies `%PDF-` signature, 12 MB max size, and parses actual document structure using `pdf-lib` (`PDFDocument.load`), cleanly rejecting non-PDF or corrupt files with inline errors.
  - Bundled the genuine 1-page sanitized `public/samples/MC-101-TRAINING-INVOICE.pdf` (2,333 bytes, `612×792` Letter page) and byte array module (`src/data/mc101InvoiceBytes.ts`).
- **True Page Merging via `PDFDocument.copyPages`**:
  - `BatchedReportWizard` persists uploaded attachment bytes in IndexedDB (`artifactId`), and `pdfZipGenerator.ts` copies the real attachment pages directly into the generated property PDF (at beginning or end according to user placement).
  - Single-property November packet with `Rental owner statement` + `Income statement detailed` + `MC-101-TRAINING-INVOICE.pdf` produces a real **6-page** PDF (`savePdf14Bytes` using `useObjectStreams: false` for `%PDF-1.4` header compatibility) and real `.zip` archive parsed independently by `pdf-lib` and `jszip` in both unit and E2E tests.
