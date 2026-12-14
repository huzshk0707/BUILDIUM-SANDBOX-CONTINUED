# Phase 7 — Accounting Foundations & Phase 8 Readiness

This document details the three Phase 7 accounting foundations implemented and verified prior to Phase 8, along with the Phase 8 readiness boundary.

## 1. Foundation A — Durable Bill-Level Attachments

- **Domain Model (`src/types/domain.ts`)**: Added `BillAttachment` (`id`, `billId`, `artifactId`, `environmentId`, `fileName`, `title`, `mimeType`, `sizeBytes`, `sizeLabel`, `sha256`, `propertyId`, `unitId`, `uploadedAt`, `uploadedBy`) and `attachments?: BillAttachment[]` on `VendorBill`.
- **Persistence & Verification (`src/utils/billAttachments.ts`)**:
  - Enforces up to **10 attachments per bill** and **20 MB per file**, rejecting empty (0-byte) or unnamed files.
  - `persistBillAttachmentBytes` writes raw bytes to IndexedDB (`documentBlobStore`) namespaced by `environmentId` and performs an immediate readback + SHA-256 verification before returning metadata.
  - `loadVerifiedBillAttachmentBytes` fails closed on environment mismatch, missing binary artifact, or SHA-256 corruption.
  - `attachFilesToBillRecord` and `removeAttachmentFromBillRecord` strictly preserve `totalAmount`, `lineItems`, `payments`, `status`, and all accounting fields.
- **UI & Store Integration**:
  - `RecordBillModal.tsx` supports staging multiple files via browse or drag-and-drop, persists bytes durably with rollback on failure or environment switch, and disables save buttons during in-flight persistence.
  - `BillsTable.tsx` displays per-bill attachment counts and clickable reference numbers.
  - `BillsPage.tsx` provides a live Bill Details & Attachments panel accessible on both **Unpaid** and **Paid** bills (attach, verify SHA-256/size, download original bytes, remove without altering bill accounting).

## 2. Foundation B — Real Financial Report Exports (PDF & CSV)

- **Export Engine (`src/utils/reportExport.ts`)**:
  - `buildFinancialReportPdfBytes`: Generates real, independently parseable multi-page `pdf-lib` PDFs (portrait & landscape) including company header (respecting `reportSettings`), generated timestamp, active filter summary, report message, tabular detail rows, shaded totals rows, and page numbers (`Page X of Y`).
  - `buildFinancialReportCsv`: Generates RFC-4180 escaped CSVs with metadata header block (Report, Company, Generated, active filters, Report Message), column headers, detail rows, and totals rows.
  - `parseCsvContent`: Independent RFC-4180 parser used in unit tests to verify CSV structure and cell escaping.
- **Wired Across All 11 Live Reports + GL & COA**:
  - Rent Roll, Delinquent Tenants, Cash Flow Statement, Cash Flow Statement Consolidated, Balance Sheet, Income Statement Detailed, Income Statement by Unit, Rental Owner Statement, Unpaid Bills by Property (including `ExportReportDialog` real PDF download + `window.print()` compatibility), Unpaid Bills by Vendor, Open Tasks Report, General Ledger, and Chart of Accounts.

## 3. Foundation C — Charge-Level Accounts Receivable Allocation

- **AR Allocation Engine (`src/utils/arAllocation.ts`)**:
  - `computeLeaseChargeBalances(entries, asOfDate?)`: Tracks each charge's `originalAmount`, `allocatedPayments`, `allocatedCredits`, `remainingBalance`, and status (`Unpaid`, `Partially paid`, `Paid`) as of any historical date without future-dated leakage, plus explicit `totalUnappliedAmount` when payments/credits exceed open charges.
  - `buildDefaultFifoChargeAllocations`: Deterministic oldest-charge-first (FIFO) allocation preserving Lesson 5's exact `$1,200.00 - $750.00 = $450.00` tie-out.
  - `validateAndBuildTenantPayment`: Atomically rejects missing leases, wrong tenants (`tenantId` not on lease), invalid dates/amounts, invalid charge targets, duplicate charge targets, per-charge over-allocation, and duplicate postings (`idempotencyKey` or `preventExactDuplicate`).
- **Store & UI Integration**:
  - `receiveTenantPayment` action in `useAppStore.ts` validates and posts ledger entry + undeposited payment atomically.
  - `computeDelinquentTenants` in `reportComputations.ts` ages each remaining open charge by its own charge date across `0–30`, `31–60`, `61–90`, and `91+` day buckets.
  - `ReceivePaymentPage.tsx` displays the Charge-Level AR Allocation table (auto-FIFO with optional manual override and unapplied credit preview), and `LeaseLedgerPage.tsx` displays the Open Charges receivable breakdown strip.

## 4. Phase 8 Readiness Boundary (STOPPED BEFORE PHASE 8)

- **Private Reference PR Boundary**: `https://github.com/huzshk0707/BUILD-GIT-SANDBOX/pull/2` resides in a private repository and returned HTTP 404 when checked unauthenticated. Its contents were **not** guessed, fabricated, or made public.
- **Phase 8 Scope Status**: **Not started.** Phase 8 (Pam's Accounting Task Mode) will build cleanly on top of Foundations A, B, and C, the balanced double-entry General Ledger, Chart of Accounts, and verified multi-environment isolation once explicitly authorized.
- **Repository Safety**: All changes remain strictly in `BUILDIUM-SANDBOX-CONTINUED`; no pushes, merges, or migrations were made to `BUILD-GIT-SANDBOX`, and `BUILDIUM-TUTORIAL` was inspected read-only.
