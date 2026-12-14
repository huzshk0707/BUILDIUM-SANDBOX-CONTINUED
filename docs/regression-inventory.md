# Regression Inventory — Commit `56f4e74` vs Baseline `d738627`

**Target comparison:**
- **Previous commit (under investigation):** `56f4e74750e4f0e78641e8f37882598e997ee5f2`
- **Restored baseline commit (current workspace):** `d738627a3c6d0dc7a90c3cc5d475b282d800d98e`

---

## 1. Access Scope & Verification Honesty Note

During Phase 1 verification inside this workspace container:
- Querying `https://api.github.com/repos/huzshk0707/BUILD-GIT-SANDBOX` and archive downloads for commit `56f4e74750e4f0e78641e8f37882598e997ee5f2` returned **HTTP 404** because `BUILD-GIT-SANDBOX` is a **private repository** and no GitHub credentials or local `.git` object store exist inside `/app/applet`.
- Consequently, this inventory does **not** fabricate or guess unverified line-by-line source code from commit `56f4e74`. Instead, every entry below is grounded strictly in:
  1. The authoritative snapshot-awareness diff manifest captured when commit `56f4e74` was replaced by the restored baseline `d738627` (listing every created and modified file).
  2. Direct inspection of the current baseline (`d738627`) codebase (`src/screens/registry.ts`, `src/pages/**`, `src/components/**`, `src/utils/**`, `src/store/**`).
  3. Direct comparison against the actual Buildium trial reference corpus in `huzshk0707/BUILDIUM-TUTORIAL` (`main` + PRs 1–6).
- **Phase 3 Clean Reconstruction (Confirmed Boundary):** Re-verified inside `/app/applet` during Phase 3 that no `.git` directory exists and `https://github.com/huzshk0707/BUILD-GIT-SANDBOX` remains private (unauthenticated HTTP 404), so `56f4e74` source files remain inaccessible from this container. All Phase 3 pure accounting, bill payment, two-property aging, financial close, manual bank reconciliation, CSV/Excel export, and valid PDF/ZIP owner-packet engines (`src/utils/trainingAccounting.ts`, `src/utils/reportExport.ts`, `src/utils/pdfZipGenerator.ts`) were therefore reconstructed cleanly from scratch against verified `BUILDIUM-TUTORIAL` Lessons 1–9, 19, and 20 and covered by comprehensive unit and E2E tests, while keeping the generic `TrainingWorkspacePage.tsx` and `WorkspaceUI.tsx` permanently retired.

---

## 2. Executive Summary of What Changed Between `56f4e74` and `d738627`

Commit `56f4e74` introduced **13 new files** and modified **20+ existing files** in an attempt to expand coverage across accounting, reports, owner packets, lease editing, and non-accounting tabs. However, that pass deviated from the actual Buildium trial appearance by introducing a generic **Training Workspace** shell (`TrainingWorkspacePage.tsx`, `WorkspaceUI.tsx`, `BankWorkspaceTab.tsx`, `LeaseWorkspaceTab.tsx`, `workspaceRecords.ts`) that altered Buildium's layout, styling, and workflows.

Restoring `d738627` cleanly recovered the authentic Buildium navy/green/blue visual baseline, all 13 Practice Mode lessons, 28 unit tests, and 2 Playwright E2E flows — **at the cost of removing real functional capabilities** (manual bill payment, manual bank reconciliation, multi-report financial statements, owner packets, CSV/report export helpers, lease editing, and accounting unit tests) and reverting those routes back to `PlaceholderPage`.

**Key takeaway:** Do **not** restore the generic `TrainingWorkspacePage` / `WorkspaceUI` visual layer. Instead, recover each lost **functional workflow and pure accounting calculation** inside exact, screenshot-verified Buildium UI screens in Phases 2–6.

---

## 3. File-by-File Regression Classification (All 13 Removed Files)

| Removed File (in `56f4e74`) | Category | Assessment | Reusable Logic / Tests to Recover | Why Removed in `d738627` | Target Recovery Phase |
|---|---|---|---|---|---|
| `src/utils/trainingAccounting.ts` | Pure business logic | **Functional & high-value regression** | Pure accounting math for Lesson 6 (manual bill payment & operating account register deduction), Lesson 7 (Cash vs Accrual P&L Detailed, Accrual Balance Sheet tie-out, Property-Level Repairs by unit), Lesson 8 (Owner Statement cash available calculation), and Lesson 9 (manual bank reconciliation cleared/uncleared & book-vs-bank balance math). | Removed alongside UI revert; no UI dependency required if kept pure. | **Phase 3** (Accounting, Banking, Financial Reports & Reconciliation) |
| `src/utils/trainingAccounting.test.ts` | Automated unit tests | **Functional & high-value regression** | Deterministic `node:test` assertions verifying Lesson 6–9 financial tie-outs (`$600` cash profit, `$975` accrual profit, `$450` AR, `$75` AP, `$1,600` cleared bank vs `$1,550` book with `$50` outstanding Check 9002). | Removed because `trainingAccounting.ts` was removed. | **Phase 3** (extend `npm test` suite) |
| `src/utils/reportExport.ts` | Utility logic | **Functional regression (verify exact format)** | Client-side CSV / structured report export helpers (supporting Buildium's `Export` dropdown formats: CSV, Excel-compatible export, printable PDF data shaping). | Removed during revert of `ExportReportDialog` & `FinancialReportPage`. | **Phase 3** (Financial Reports & Export) |
| `src/components/domain/accounting/ManualBillPayment.tsx` | Accounting workflow UI | **Functional regression (needs screenshot-exact Buildium UI)** | Lesson 6 workflow: selecting MC-101 (`$150`) only while keeping MC-102 (`$75`) unchecked, `Prepare payment` modal, leaving `Queue check(s) for printing` unchecked, confirming payment → moving MC-101 to `Paid bills` and posting `$150` check to operating bank register. Must match `screenshots/paid-bill/04`–`08` (yellow missing-insurance banner, blue selection bar, dark navy footer total bar, modal layout). | Removed during revert to baseline `BillsPage` (which currently only has `Unpaid bills` + `Record bill`). | **Phase 3** (Accounting: Bills & Pay by Check) |
| `src/components/domain/accounting/ManualReconciliation.tsx` | Accounting workflow UI | **Functional regression (needs screenshot-exact Buildium UI)** | Lesson 9 workflow: statement setup (`12/8/2026`, `$1,000` opening, `$150` checks, `$750` deposits, `$1,600` ending), side-by-side clearing tables (`Checks and other withdrawals` + `Deposits and other additions`), `"You did it!"` zero-difference banner, Finish → Completed reconciliation view with `$50` uncleared Check 9002 and `$1,550` book balance. Must match `screenshots/manual-reconciliation/01`–`04`. | Removed during revert to baseline `BankAccountReconciliationsPage` (read-only history table). | **Phase 3** (Accounting: Manual Reconciliation) |
| `src/pages/reports/FinancialReportPage.tsx` | Reports UI | **Functional regression (must split/style per actual Buildium report cards)** | Lesson 7 workflows: `Income statement detailed` (Cash & Accrual), `Balance sheet` (Accrual), `Income statement by unit` (Property Level Repairs), `Rental owner statement`. Must use Buildium's exact green-accent filter card and report-specific table layouts (`screenshots/november-close/01`–`12`, `owner-packet/01`). | Consolidated generic financial report page diverged visually from individual Buildium report screens. | **Phase 3** (Reports: Financial Close Suite) |
| `src/pages/reports/OwnerPackets.tsx` | Batched Reports UI | **Functional regression (needs exact 6-step Buildium wizard UI)** | Lesson 8 workflows: `Reports → Batched reports`, 6-step full-screen wizard (single property selection, 2 reports, Nov filters, MC-101 PDF attachment, 3-item reorderable review, Consolidated PDF), Ready/Preview/Download state, and controlled 2-step `Share batched reports` modal writing `Shared Reports` to Owner Files. Must match `screenshots/owner-packet/03`–`14` and `owner-delivery/*`. | Removed during revert to baseline 5-screen Reports suite. | **Phase 3** (Reports: Batched Reports & Owner Packets) |
| `src/components/domain/rentals/LeaseEditor.tsx` | Rentals UI | **Partially reusable / visually inaccurate** | Core lease editing data flow (dates, type, status, unit/tenant linkage). Must be replaced with actual Buildium `Add lease` / `Add draft lease` (`Signed` vs `Unsigned`, Approved applicant picker, Applicant Center warning) and `Lease Summary` (`screenshots/leasing-vacancy-to-draft/18`–`21`, `rentals-records/08`). | Invented custom lease editor UI did not match actual Buildium `Lease Summary` or `Add lease` forms. | **Phase 4** (Rentals Lease Summary & Leasing Add/Draft Lease) |
| `src/pages/TrainingWorkspacePage.tsx` | Generic catch-all UI | **Generic / deliberately excluded** | None for UI. Placeholder-replacement catch-all page invented non-Buildium generic CRUD cards for unbuilt modules. | Violated core rule: no generic property management interfaces or invented workflows. | **Do not restore** — replace per-module with screenshot-faithful screens in Phases 2–6 |
| `src/components/training/WorkspaceUI.tsx` | Generic UI kit | **Generic / deliberately excluded** | None. Generic non-Buildium card/table/form primitives. | Replaced Buildium's exact visual language with generic UI widgets. | **Do not restore** — use authentic Buildium primitives |
| `src/components/domain/rentals/LeaseWorkspaceTab.tsx` | Generic sub-tab UI | **Generic / visually inaccurate** | Conceptual mapping of non-ledger lease tabs (`Summary`, `Tenants (1)`, `Communications`, `Tasks`, `Files`, `Notes`, `Event history`). | Built on generic `WorkspaceUI` rather than Buildium's actual Lease Summary / Tenants card layouts (`screenshots/rentals-records/08`–`09`). | **Phase 4** (authentic Lease tabs) |
| `src/components/domain/accounting/BankWorkspaceTab.tsx` | Generic sub-tab UI | **Generic / visually inaccurate** | Conceptual mapping of non-transaction bank tabs (`Bank Feed`, `Balance breakdown`, `Payment settings`, `Check settings`, `Properties`). | Built on generic `WorkspaceUI` rather than Buildium's actual Banking tab structure. | **Phase 3** (authentic Bank subtabs / boundaries) |
| `src/data/workspaceRecords.ts` | Extended seed records | **Partially reusable data concepts** | Fictional seed records for additional entities (`Cedar Court [TRAINING]`, `Packet Test Owner [TRAINING]`, `Juniper Workshop [TRAINING]`, `Reconciliation Practice [TRAINING]`, `MC-101`, `CC-201`, etc.). Must be re-authored cleanly to match the exact `BUILDIUM-TUTORIAL` fictional fixtures with zero private/real data. | Removed alongside `TrainingWorkspacePage.tsx`. | **Phases 2–6** (incremental fixture seeding per module) |

---

## 4. Routes Reverted to `PlaceholderPage` in Current Baseline (`d738627`)

Comparing `src/screens/registry.ts` in `d738627` against the workflows covered in `56f4e74` and `BUILDIUM-TUTORIAL`:

| Route Area | Current Status in `d738627` | Lost / Missing Functionality | Recovery Phase |
|---|---|---|---|
| `/dashboard` | `PlaceholderPage` | Staff Dashboard cards, `Customize dashboard`, Tasks card navigation | **Phase 2** |
| `/accounting/bills` (`Paid bills`, `Pay bills by check`) | Only `Unpaid bills` + `Record bill` built | `Paid bills` tab, `Pay bills → by check` flow & `Prepare payment` modal, `MC-101` & `CC-201` flows | **Phase 3** |
| `/accounting/banking/:accountId/reconciliations` (`Reconcile manually`) | Read-only history table only | `Add bank account`, `Record check`, `Record other transaction`, `Reconcile manually` setup → clearing → completed reconciliation | **Phase 3** |
| `/reports/income-statement-detailed`, `/reports/balance-sheet`, `/reports/income-statement-by-unit`, `/reports/rental-owner-statement`, `/reports/batched` | Not registered / `PlaceholderPage` | Lesson 7 financial close reports + property groups (`November Aging [TRAINING]`) + Lesson 8 6-step Batched Reports wizard & controlled sharing | **Phase 3** |
| `/rentals/properties` (+ detail/units/add) | `PlaceholderPage` | Properties directory, Property Summary, Listing edit modal, Unit list/detail/edit, Add property, Add unit | **Phase 4** |
| `/rentals/leases/:leaseId` (Summary, Tenants, etc.) | `PlaceholderPage` (only `/financials/ledger`, `/charges/new`, `/payments/new` built) | Lease Summary, Tenants (1) tab, Tenant profile, related navigation | **Phase 4** |
| `/rentals/tenants`, `/rentals/rental-owners`, `/rentals/outstanding-balances` | `PlaceholderPage` | Tenants directory, Rental owners directory/profile/Properties (1)/Files, Outstanding balances list | **Phase 4** |
| `/leasing` (and all 7 Leasing submenu routes) | `PlaceholderPage` (submenu routes registered in Phase 2) | Listings (Unlisted units, Listing details), Prospects (+ Add prospect & request link), Applicants (+ Screening gate), Draft leases / Add lease, Lease management (Renewals & Leasing 6 queues) | **Phase 4** |
| `/maintenance/*`, `/tasks/*` | `PlaceholderPage` (submenu routes registered in Phase 2) | Incoming requests, All tasks, My tasks, Contact/Resident requests, Task detail, Recurring tasks, All projects, Vendors, Work orders, Inspections, Inventory | **Phase 5** |
| `/files/*`, `/communication/*`, `/calendars/*`, `/add-on-services`, `/settings/*` | `PlaceholderPage` (submenu routes registered in Phase 2) | Property Files upload, All files download readback, eSignature documents, Communication surfaces, Community calendar, Settings pages, Add-on services | **Phase 6** |
| `/analytics-hub`, `/shortcuts`, `/help-support`, `/account`, `/billing` | `PlaceholderPage` | Shortcuts 19-link flyout, Analytics Hub trial upgrade gate, Help & Support / Account flyouts, non-transactional `BUY NOW` notice | **Phase 2** |

---

## 5. Regression Prevention Rules Going Forward

To ensure future phases never repeat the `56f4e74` visual-drift regression or the `d738627` feature-loss revert:

1. **Zero generic catch-all workspaces:** Every route moved from `PlaceholderPage` to `built` MUST match its corresponding `BUILDIUM-TUTORIAL` screenshot(s) directly. If no screenshot exists for a screen, keep it cleanly classified (`Trial preview only`, `Trial permission restriction`, or `Not yet captured`) rather than inventing a generic UI.
2. **Decouple pure logic first:** All accounting calculations, report aggregations, reconciliation math, and export formatters live in pure TypeScript modules under `src/utils/` with deterministic `node:test` coverage (`bun run test`), completely independent of UI components.
3. **Preserve all existing baseline invariants:** Never break existing `data-testid` contracts, the 13 existing Practice Mode lessons, the 28 existing baseline unit tests, or the 2 Playwright Golden Path E2E flows.
4. **Screenshot-gated merges:** Every phase requires Playwright visual verification against the corresponding `BUILDIUM-TUTORIAL` screenshots using the standard defined in `docs/phase-01-audit.md`.

---

## 6. Phase 4.1 Regression Repair Log (GitHub CI Run `49111732780`)

- **Incident:** After Phase 4 merge (`7eb9beae`), GitHub CI run `49111732780` reported 12/13 Playwright specs passing and 1 failure in `tests/e2e/phase-03-accounting-reports-packets-reconciliation.spec.ts:270` (`Owner Portal Documents` showed empty state).
- **Root cause:** Asynchronous `BatchedReportWizard` PDF/IndexedDB completion raced with the test clicking `Preview` on row 0 without waiting for wizard dismissal or targeting `prop-cedar-court`, while `rentals.owner-detail.files-table` was attached to the `<section>` heading (`Shared Reports (0)`) instead of the `<table>`, masking the wrong target batch until Owner Portal verification.
- **Resolution:** Moved `rentals.owner-detail.files-table` onto the `<table>` with lowercase empty copy (`RentalOwnerDetailPage.tsx`), added `data-property-ids` on batch rows (`BatchedReportsSection.tsx`), and made the Phase 3 E2E test deterministically await wizard closure and target `tr[data-property-ids="prop-cedar-court"]`. Owner authorization and immutable SHA-256 verification remain untouched and strictly enforced.
- **Additional Phase 4.1 safeguard:** Isolated `live`, `practice`, `portfolio-2026-12`, and `task-attempt:*` storage and IndexedDB artifact namespaces with a monotonic `environmentSwitchToken` guard so switching environments or running Practice presets can never regress Live Mode data or accounting tie-outs.

---

## 7. Phase 4.2, Phase 5, Phase 5.1 & Phase 6 Regression Status

- **Phase 4.2 Data Integrity Gate (`docs/phase-04-2-dataset-integrity-gate.md`):** Corrected fabricated vendor bill date, `properties[0]`, and `units[0]` defaults in `src/utils/portfolioDatasetImporter.ts`, verified with 5 new unit tests (`src/utils/phase42.test.ts`, bringing total to 89/89) and 17/17 passing Playwright E2E regression tests before starting Phase 5.
- **Phase 5 Full Regression Verification (`docs/phase-05-acceptance-tests.md`):** Added Maintenance, Tasks, Vendors, Work Orders, Projects, Community Calendar separation, live Open Tasks Report, December 2026 operational dataset promotion, and 4 guided Practice Mode lessons (30 total). Verified **95/95 unit tests** and **20/20 Playwright E2E tests** with `0` console errors.
- **Phase 5.1 Operational Integrity Corrections (`docs/phase-05-1-operational-integrity.md`):** Added independent store-level atomic validation (`src/utils/operationalValidation.ts`) across all task, work-order, and project mutations, preserved unknown imported task/work-order states and staff aliases honestly, reconciled `docs/phase-05-dataset-integration.md`, and re-captured matched `1348×926` Phase 5 screenshots. Verified **100/100 unit tests** (`src/utils/phase51.test.ts`) and **20/20 E2E tests**.
- **Phase 6 Full Regression Verification (`docs/phase-06-acceptance-tests.md`):** Added Communication (`Emails`, docked `EmailComposerModal`, 7 submenus), `FileDetailsViewer` (7 categories, default-Off sharing switches, metadata-only guards), 5-tab `eSignature documents`, white-sidebar `Resident Center` (`$450.00` live ledger balance, strict isolation), Rental Owner role-switch modal & Owner `Documents`, expanded `Community calendar`, offline `Settings`/`Users`/`User roles`/`Import data`/`Add-on services`, full 52-table / 3,810-row reconciliation, and +3 Practice Mode exercises (33 total). Caught and fixed 5 real visual/regression issues during Playwright + visual inspection (`EmailComposerModal` z-index above mode bar, `+ Compose email` dock label, instant tab underlines, `ResidentPortalShell` exact `Home` NavLink match, and verbatim `configuration-observations`/`payment_amount` column mapping). Verified **109/109 unit tests** (24 suites), **24/24 Playwright E2E tests** (9 specs), `0` TypeScript errors, and `0` console errors.

---

## 8. Phase 6.1 CI Repair & Phase 7 Complete Verification Status

- **Phase 6.1 CI Repair (`49204878925`) & Integrity Corrections (`docs/phase-06-1-integrity-corrections.md`):**
  - **Incident:** GitHub CI run `49204878925` failed 1 of 24 Playwright tests (`tests/e2e/phase-06-comm-files-roles-calendar-settings.spec.ts:168`, expected `TRAINING-FILES-014.txt`, received `No files match the current filter.`) because `UploadFileModal` and the test raced ahead of asynchronous IndexedDB binary persistence + metadata registration.
  - **Resolution:** Hardened `UploadFileModal` to complete durable IndexedDB binary storage and store metadata registration before signaling success or dismissing, preserved visible retryable error handling, updated the test to await durable upload completion, verify the file in the Property Files tab before navigating to `All files`, and confirm original bytes and SHA-256 across reload, and aligned the Lesson 18 exercise to the documented `Juniper Workshop [TRAINING]` fixture.
  - **Security & Isolation Hardening:** Tightened `getResidentVisibleRequests` and separated resident audience eligibility (`historical payment history` vs `active property-wide documents`, `Community calendar`, and `active resident requests`) in `src/utils/roleIsolation.ts`, enforced explicit authorized Owner Portal role-switch gating, hardened multi-property `Community calendar` event validation, and added unit tests in `src/utils/phase61.test.ts`.
- **Phase 7 Complete Application Verification & Accounting Foundations (`docs/phase-07-verification-report.md`, `docs/phase-07-accounting-foundations.md`):**
  - Implemented **Foundation A** (durable SHA-256 IndexedDB bill attachments without mutating bill financial fields), **Foundation B** (real client-side PDF & CSV/Excel report exports across all 11 live reports + General Ledger & Chart of Accounts), and **Foundation C** (charge-level Accounts Receivable allocation with auto-FIFO, manual per-charge overrides, unapplied credit handling, and open-charge-dated delinquency aging).
  - Resolved all 10 remaining Accounting & Report submenus cleanly (`Sandbox-only`: General Ledger, Chart of Accounts, Consolidated Cash Flow, Unpaid Bills by Vendor; `Read-only preview`: Financials, Company Financials, Recurring Transactions, Budgets; `Offline boundary`: EFT Approvals, 1099 Tax Filings) and indexed all **296** reference screenshots in `docs/phase-07-visual-coverage-register.md` plus all navigation/actions in `docs/phase-07-navigation-action-audit.md`.
  - Visual critique of `docs/screenshots/phase-07/01`–`06` caught header button wrapping and Property filter truncation on `GeneralLedgerPage.tsx`; fixed via responsive filter grid and verified cleanly on re-capture.
  - Verified **127/127 unit tests** (30 suites, `0` fail, `0` skipped), **28/28 Playwright E2E tests** (10 specs, `0` fail, `0` skipped), `0` TypeScript errors, and `0` console/page errors. Phase 8 remains strictly unstarted.

---

## 9. Phase 7.1 Accounting Readiness Gate Status

- **Phase 7.1 Accounting Readiness Gate (`docs/phase-07-1-accounting-readiness-gate.md`):**
  - Corrected Cash Flow calculations (`trainingAccounting.ts`, `doubleEntryLedger.ts`, `CashFlowReportPage.tsx`, `CashFlowConsolidatedReportPage.tsx`) for custom date validation, real multi-property `'all'` aggregation, dynamic unit & `Property Level` filtering, independently derived opening cash, Accrual-to-Cash working-capital adjustments, Financing/Investing separation, Undeposited Funds deposit reclassification without duplicate income, consecutive-period reconciliation, and preserved November tie-outs (`$6,650.00 -> $8,745.95`).
  - Decoupled accounting calculations from hardcoded `prop-sample` assumptions via `ScenarioAccountingContext` (`src/utils/scenarioAccounting.ts`), verified with dual clean scenarios sharing `prop-sample` and zero legacy baseline contamination.
  - Hardened historical Accounts Receivable allocation (`src/utils/arAllocation.ts`) across all 7 required edge cases (future-charge blocking, backdated payment conflict rejection, explicit `[]` unapplied prepayments, multiple partially paid charges, non-cash credit isolation from cash/P&L/Undeposited Funds, strict invalid-cutoff rejection, and duplicate-payment guards).
  - Upgraded PDF & CSV report exports (`src/utils/reportExport.ts`, `ReportFilterCard.tsx`, and all financial report pages) with zero-truncation multi-line PDF wrapping, independent `parseFinancialReportPdfBytes` stream verification, frozen run-time filter/message snapshots, and accurate `Excel (.xls)` labeling.
  - Reconciled `docs/phase-07-visual-coverage-register.md` honestly (296 rows with accurate routes: 74 directly visually compared PNGs vs 222 functional/E2E-only rows) and published the individual 33-exercise Practice Mode matrix.
  - Verified **141/141 unit tests** (34 suites, `0` fail, `0` skipped), **30/30 Playwright E2E tests** (11 specs, `0` fail, `0` skipped), `0` TypeScript errors, and `0` console/page errors.

---

## 10. Phase 8A Pam's Accounting Task Mode & `EXP-01` Verification Status

- **Phase 8A Implementation & Verification (`docs/phase-08a-architecture-and-verification.md`):**
  - Imported and verified `Pam-Phase-8-planning-kit.zip` (`166,841` bytes, SHA-256 `037471a6...`) and original unmodified `CC-318.pdf` (`65,819` bytes, SHA-256 `b40ff4af...`) from pinned commit `e6ed25de0977277b45a716809f9910a95d35573f`.
  - Delivered Pam's Accounting Task Mode (`/task-mode`, separate from Buildium staff `/tasks/*`), 96-assignment syllabus index (`1` executable `EXP-01`, `95` marked Planned for Phases 8B–8D), isolated `task-attempt:*` storage + IndexedDB namespaces, automatic report PDF capture, 14-check state + binary attachment + `parseFinancialReportPdfBytes` grading (`Passed independently` vs `Completed with help` vs `Retry needed`), and honest 12-skill Progress Dashboard + reviewable Draft Update for Pam.
  - Caught and fixed 3 real runtime/regression defects during verification: (1) narrow portrait PDF date-cell wrapping in `exp01Grader.ts`, (2) Zustand `merge()` reload persistence for clean-scenario `task-attempt:*` states with empty `cashFlowRecords` in `useAppStore.ts`, and (3) bottom `PracticeModeBar` z-index overlap over `RecordBillModal`'s `Cancel` button at 1280px width (`z-[35]` outside active Practice lessons).
  - Verified **146/146 unit tests** (34 suites, `0` fail, `0` skipped), **32/32 Playwright E2E tests** (12 specs, `0` fail, `0` skipped), 4 verified `1440×900` screenshots in `docs/screenshots/phase-08a/`, `0` TypeScript errors, and `0` console/page errors.

---

## 11. Phase 8A.1 Assessment Integrity & Phase 8B Transaction Assignments Verification Status

- **Phase 8A.1 & Phase 8B Implementation & Verification (`docs/phase-08a-1-assessment-integrity.md`, `docs/phase-08b-implementation.md`, `docs/phase-08b-acceptance-tests.md`):**
  - Completed Phase 8A.1 assessment integrity gate (canonical ID-keyed state-delta comparison in `src/taskMode/engine/stateDelta.ts`, real `useAppStore` action-evidence subscription in `useTaskModeStore.ts`, removal of all prose keyword/length grading, `instructor_review_required` routing without auto-approval, prior-assistance disclosure & first-try vs retry tracking, duplicate-submit guard, and cross-attempt provenance).
  - Delivered all **31 additional transaction assignments** across `INC-01..08`, `EXP-02..08`, `AR-01..08`, and `AP-01..08` (**32 executable · 64 planned · 96 total**), backed by **27 verified source PDFs** (untouched original `CC-318.pdf` [`65,819` bytes, SHA-256 `b40ff4af...`] + 26 deterministically generated fictional training PDFs), equal-value receipt ID disambiguation in `RecordDepositModal.tsx`, zero-payment `Save proposal for approval` evidence capture in `PayBillsByCheckPage.tsx`, and dynamic structured findings / status filter UI in `TaskModeDrawer.tsx` & `TaskModeHubPage.tsx`.
  - Caught and fixed 3 real runtime/visual defects during verification: (1) nullable `depositAmount` check on real UI check outflows in `apTasks.ts`, (2) reload hydration normalization false positives on untouched bills in `stateDelta.ts` (`migrateVendorBill` applied symmetrically to initial and current bills), and (3) `1st-try: X · Retry: Y` spacing on the Progress Dashboard `Passed Solo` card.
  - Verified **162/162 unit tests** (34 suites, `0` fail, `0` skipped), **37/37 Playwright E2E tests** (13 specs, `0` fail, `0` skipped), 5 verified `1440×900` screenshots in `docs/screenshots/phase-08b/`, `0` TypeScript errors, and `0` console/page errors. Phase 8C and Phase 8D remain strictly unstarted.




