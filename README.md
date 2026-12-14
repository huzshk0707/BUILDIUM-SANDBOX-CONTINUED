# Buildium Training Sandbox

An interactive, screen-for-screen independent staff training simulator recreating our documented Buildium trial workflows with fictional data only. Features **Live Mode** (free-form sandbox persisted in `localStorage` + IndexedDB), **Practice Mode** (33 guided, spotlighted lessons across Rentals, Leasing & Files, Maintenance & Tasks, Communication & Role Views, Accounting, and Reports in an isolated namespace), **Task Mode** (Phases 8A, 8A.1 & 8B — Pam's Accounting Task Inbox with 96 syllabus briefs indexed, **32 executable transaction assignments** across `INC`, `EXP`, `AR`, and `AP` + **64 planned** reporting/owner-packet assignments, 27 SHA-256-verified source PDFs including untouched original `CC-318.pdf`, isolated `task-attempt:*` namespaces, canonical state-delta + structured findings + PDF content grading, `Instructor review required` routing, and honest 12-skill progress tracking), and **Buildium Portfolio Snapshot — December 2026** (52 sanitized trial tables / 3,810 rows in a resettable isolated workspace).

**Live URL:** `<DEPLOY_URL_HERE>`

## Local Development

This repository standardizes on **Bun** (`bun.lock`) with Node.js 22 for Vite, TypeScript, unit tests, and Playwright E2E tests.

```bash
bun install --frozen-lockfile
bun run dev
```

Open `http://localhost:3000` in your browser. Visit `/__dev/reset` at any time to restore clean seed data.

## Build & Preview

```bash
bun run build
bun run preview
```

## Verification & Tests

```bash
bun run lint          # TypeScript typecheck (tsc --noEmit)
bun run test          # Pure accounting, double-entry ledger, scenario isolation, PDF/ZIP/export parsers, leasing lifecycle, Phase 4.1–8B integrity, historical AR & 32-task grading unit tests (162 tests)
bun run build         # Production Vite bundle
bun run test:e2e      # Playwright E2E flows (37 tests across 13 specs: Golden Paths + Phases 2–8B including Pam's Accounting Task Mode across INC, EXP, AR & AP)
```

## Deployment (Vercel)

This repository includes `vercel.json` with SPA fallback rewrites so deep links (such as `/dashboard`, `/reports/rent-roll`, `/reports/batched`, or `/owner-portal/financials`) resolve cleanly on refresh.

1. Push the repository to GitHub (CI runs automatically via `.github/workflows/ci.yml`).
2. Import the repository in [Vercel](https://vercel.com/new) with framework preset **Vite** (`bun install --frozen-lockfile`, `bun run build`, output directory `dist`).
3. Deploy and replace `<DEPLOY_URL_HERE>` above with your live URL.

## Included Modules (Phases 6.1, 7, 7.1, 8A, 8A.1 & 8B Complete)

- **Phase 8A.1 Assessment Integrity Gate & Phase 8B 31 Additional Transaction Assignments (`docs/phase-08a-1-assessment-integrity.md`, `docs/phase-08b-implementation.md`)**: Hardened Task Mode assessment integrity (canonical record-level state comparison in `stateDelta.ts`, real `useAppStore` action-evidence subscription, zero prose keyword/length grading, explicit `instructor_review_required` routing without auto-approval, prior-assistance disclosure & first-try vs retry solo breakdown, duplicate-submission lock, and cross-attempt artifact provenance); expanded Pam's Accounting Task Mode from 1 to **32 executable assignments** (`INC-01..08`, `EXP-01..08`, `AR-01..08`, `AP-01..08`) while keeping all **64 remaining assignments** (`PL`, `BS`, `CF`, `RR`, `ARA`, `APR`, `PEX`, `OWN`) strictly **Planned**; shipped **27 verified source PDFs** (1 untouched original `CC-318.pdf` [`65,819` bytes, SHA-256 `b40ff4af...`] + 26 deterministically generated fictional training PDFs clearly labeled `FICTIONAL TRAINING DOCUMENT`); upgraded `RecordDepositModal` (equal-value receipt ID disambiguation for `INC-05`), `PayBillsByCheckPage` (`Save proposal for approval (no payment)` review-only capture for `AP-04`), `TaskModeDrawer` (dynamic structured findings, payment proposal card, conditional PDF deliverables), and `TaskModeHubPage` (status filter, 7 KPI cards including `Inst. Review`, verified downloads). *(Phase 8C–8D's remaining 64 assignments remain Planned and unstarted.)*
- **Phase 8A Pam's Accounting Task Mode & `EXP-01` Vertical Slice (`docs/phase-08a-architecture-and-verification.md`)**: Imported and SHA-256-verified `Pam-Phase-8-planning-kit.zip` (`166,841` bytes) and original unmodified `CC-318.pdf` (`65,819` bytes, SHA-256 `b40ff4af1fab67b9...`); built `/task-mode` Assignment Inbox & Progress Dashboard clearly separated from Buildium's staff `/tasks/*` module; isolated `task-attempt:<id>` namespaces with reload persistence, automatic report PDF capture, and `EXP-01` vertical slice with 14-check state + binary attachment + `parseFinancialReportPdfBytes` grading.
- **Phase 7.1 Accounting Readiness Gate (`docs/phase-07-1-accounting-readiness-gate.md`)**: Corrected Cash Flow Statement (`CashFlowReportPage.tsx`, `CashFlowConsolidatedReportPage.tsx`, `trainingAccounting.ts`, `doubleEntryLedger.ts`) with editable custom dates & strict validation, dynamic property/unit & `Property Level` selectors, real all-property aggregation, independently derived opening cash, Accrual-to-Cash working-capital adjustments, Financing/Investing separation, Undeposited Funds without duplicate deposit income, consecutive-period reconciliation, preserved November tie-outs, and `Sandbox-only extended view` indicator; introduced explicit `ScenarioAccountingContext` (`src/utils/scenarioAccounting.ts`) isolating opening balances/reserves across independent scenarios; hardened historical AR allocation (`src/utils/arAllocation.ts`) across all 7 required edge cases (future-charge blocking, backdated conflict rejection, explicit `[]` unapplied prepayments, non-cash credit isolation, invalid cutoff rejection, duplicate guards); upgraded PDF/CSV exports (`src/utils/reportExport.ts`) with zero-truncation multi-line PDF wrapping, independent `parseFinancialReportPdfBytes` verification, accurate `Excel (.xls)` labeling, and frozen run-time filter snapshots; and updated visual & 33-exercise verification records honestly.
- **Phase 6.1 Integrity Corrections & Phase 7 Verification + Accounting Foundations (Phase 6.1 & Phase 7)**: Durable property file upload completion before success/navigation (repairing CI run `49204878925` and aligning Lesson 18 to Juniper Workshop), strict resident request isolation & separated active vs historical resident audience eligibility (`roleIsolation.ts`), explicit Owner Portal role-switch authorization checks, clean multi-property Community Calendar event validation, and Phase 7 accounting foundations: **Foundation A** durable IndexedDB + SHA-256 vendor bill attachments (`RecordBillModal`, `BillsTable`, `BillsPage` for Unpaid & Paid bills without mutating financial fields), **Foundation B** real client-side PDF & CSV/Excel report exports across all 11 live reports + General Ledger & Chart of Accounts (`reportExport.ts`), and **Foundation C** charge-level Accounts Receivable allocation (`arAllocation.ts`, FIFO auto-allocation, manual per-charge overrides, unapplied credit handling, open-charge receivable strip, and open-charge-dated delinquency aging). Also resolves all 10 remaining Accounting & Report submenus cleanly with explicit `Sandbox-only`, `Read-only preview`, and `Offline boundary` classifications.
- **Communication, File Details Viewer, eSignature Documents, Resident Center, Rental Owner Portal, Community Calendar & Settings (Phase 6 — PR #7, PR #8, PR #9, PR #10 & PR #15)**: `Communication → Emails` (`Threads`, `Sent`, `Scheduled (0)`, `Drafts`) + docked `EmailComposerModal` (`Individual`/`Property` recipient picker with `Send` strictly disabled on 0 individuals, `Attach from Buildium` `Account → Rental` filtering, durable auto-save & reload readback) + 7 offline Communication submenus; full-screen `FileDetailsViewer` (verified binary preview, exact 7 Buildium categories, `Cancel` preservation, default-Off `Rental owners`/`Tenants` sharing switches, metadata-only guards); 5-tab `Files → eSignature documents` (`Powered by Dropbox Sign`, read-only disabled settings); independent white-sidebar `Resident Center` (`Home`, `Payments` live `$450.00` ledger balance, isolated `Documents`/`Requests`/`Calendar`) + `Rental Owner` role-switch modal & Owner Portal `Documents`; expanded `Community calendar` (`ADD PROPERTIES (UP TO 15)` chips, `Today`/`<`/`>` month navigation, `Day|Week|Month`, cancelable `Create event` preview, 0 staff tasks); offline `Settings`, `Users` (verified staff vs imported aliases), `User roles` (10 roles), `Import data` (52 tables / 3,810 rows / 40 coupons), and `Add-on services`; +3 Practice Mode exercises (33 total).
- **Application Shell, Navigation, Global Search & Dashboard (Phases 2, 2.1, 5 & 6)**: Exact Buildium navy rail (`#14364d`), collapsible sidebar, all 13 primary modules, 3 footer modules, all 12 flyouts (78 submenu/action items including scrollable 19-item `Shortcuts`), orange `BUY NOW` non-transactional boundary, `BP` avatar, TopBar Activity Feed + compact `Owner Portal` role switcher + split `N Drafts | + Compose email` dock, live shared-store `Global Search` overlay (including Tasks, Work Orders, Projects, Vendors, Files, Email Drafts), live 6-card `Dashboard`, and updated `Analytics Hub` trial upgrade gate.
- **Maintenance, Tasks, Vendors, Work Orders, Projects & Open Tasks Report (Phases 5 & 5.1 — PR #6, PR #7, PR #11 & PR #15)**: Store-level atomic operational relationship validation (`src/utils/operationalValidation.ts`), preserved `Unknown` imported operational observations, `Tasks → Incoming requests`, `All tasks`, `My tasks`, `Add task` (`To do` TASK-016, vacant-unit `Resident request` blocker, `Contact request` MAINT-015 routed out of `Incoming requests` into `All tasks`), Task Detail (`Summary` & `Work orders` tabs), `All projects` (`Create project` & non-duplicating task association), shared `Maintenance → Vendors` (+ inline `Add new` vendor & exact missing-insurance warning), `Work orders` (+ standalone blocker & task-linked `Add work order`), and live dynamic `Reports → Open tasks`.
- **Rentals, Properties, Units, Tenants, Owners & Durable Files (Phases 4 & 4.1)**: Complete `Properties` directory, Lesson 14 Multi-Family `Add property` flow, 9-tab `Property Summary` + required `Year built` `Edit listing information` modal + Notes + IndexedDB-persisted SHA-256-verified `Upload File` modal (`TRAINING-FILES-014.txt`), `Files → All files` directory with `Location: Rental` filtering and fail-closed integrity verification, `Add unit` with auto-appended `- <unitNumber>` street address, Vacant/Occupied `Unit Detail`, 8-tab `Lease Summary` + `Tenants` tab, `Rent roll`, `Lease Ledger`, `Tenants`, `Rental owners`, and `Outstanding balances`.
- **Leasing & Lease Lifecycle (Phases 4 & 4.1 — PR #12, PR #13 & PR #14)**: `Listings` & unpublished `Listing details`, `Leasing pipeline`, `Prospects`, contact-free `Applicants`, `Draft leases` & `Add lease` / `Add draft lease` (ID-based participant isolation with zero name-matching, atomic validation with zero orphan records, unsigned `Not sent` / `Not executed` drafts excluded from Rent Roll), and `Lease management` across all 6 queues with exact 5 Buildium renewal offer statuses (`Not sent` default), exact 8 `Days left` buckets, status-only `Accepted` persistence, and scheduled Move-Out / Move-In workflows.
- **Sanitized Portfolio Dataset Integrity & Complete Promotion (Phases 4.1, 4.2, 5, 5.1 & 6 — PR #15)**: Isolated `Live Mode`, `Practice Mode`, `Portfolio 2026` (`Buildium Portfolio Snapshot — December 2026`: all 52 tables / 3,810 rows reconciled with zero fabrication across accounting, operational, communication, role, coupon, configuration, and 13 deeply frozen `Captured trial snapshots`), plus future `task-attempt:*` storage/IndexedDB namespaces with monotonic switch-token concurrency guards.
- **Accounting, Banking, Partial Bill Payments, Financial Reports, Document Integrity Gate & Isolated Owner Portal (Phases 3, 3.1, 3.2, 4.1 & 7)**: Banking index + unlinked registers, Bills with partial payments, check payments & durable invoice attachments, Lesson 9 Manual Bank Reconciliation, all 11 live dynamic financial/operational reports + double-entry Balance Sheet + General Ledger + Chart of Accounts with real PDF/CSV exports, 6-step `Batched reports` wizard with real `pdf-lib` merging & SHA-256 IndexedDB immutability, and strictly owner-scoped `Rental Owner Portal`.

## Phase 7 Resolution of Uncaptured Accounting & Report Submenus

None of the 10 previously uncaptured `Accounting` & `Reports` screens remain generic placeholders. Per strict trial fidelity rules, live sandbox-backed views are explicitly labeled **`Sandbox-only`** while unverified or external transactional workflows remain honest **`Read-only preview`** or **`Offline boundary`** surfaces until Buildium trial screenshots are captured in `BUILDIUM-TUTORIAL`:

| Route | Phase 7 Classification | Behavior |
|---|---|---|
| `/accounting/general-ledger` | `Sandbox-only` | Live balanced double-entry General Ledger register with property/account/basis filters and PDF/CSV export |
| `/accounting/chart-of-accounts` | `Sandbox-only` | Live grouped Chart of Accounts directory with live balances and PDF/CSV export |
| `/reports/cash-flow-statement-consolidated` | `Sandbox-only` | Live multi-property Consolidated Cash Flow report with PDF/CSV/Excel export |
| `/reports/unpaid-bills-by-vendor` | `Sandbox-only` | Live vendor-grouped Unpaid Bills aging report with PDF/CSV/Excel export |
| `/accounting/financials` | `Read-only preview` | Live summary metrics with direct links to verified Financials reports (`Income statement`, `Balance sheet`, `Cash flow`, `General ledger`) |
| `/accounting/company-financials` | `Read-only preview` | Honest read-only boundary separating management-company books from rental property books |
| `/accounting/recurring-transactions` | `Read-only preview` | Honest read-only boundary until trial schedule screenshots are captured |
| `/accounting/budgets` | `Read-only preview` | Honest read-only boundary until trial budget grid screenshots are captured |
| `/accounting/eft-approvals` | `Offline boundary` | Safe non-transactional training boundary (no external EFT/ACH dispatch) |
| `/accounting/1099-efiling` | `Offline boundary` | Safe non-filing training boundary (no IRS/tax e-filing transmission) |

## Audit & Multi-Phase Documentation

- [Phase 1 Audit & Visual Comparison Standard](docs/phase-01-audit.md)
- [Phase 2 Implementation Report](docs/phase-02-implementation.md)
- [Phase 2 Visual Comparison & Fidelity Report](docs/phase-02-visual-comparison.md)
- [Phase 2.1 Independent Visual Review Corrections](docs/phase-02-1-visual-corrections.md)
- [Phase 2 Acceptance Test Results](docs/phase-02-acceptance-tests.md)
- [Phase 3 Implementation Report](docs/phase-03-implementation.md)
- [Phase 3 Accounting & Reconciliation Verification](docs/phase-03-accounting-verification.md)
- [Phase 3 Visual Comparison & Fidelity Report](docs/phase-03-visual-comparison.md)
- [Phase 3 Acceptance Test Results](docs/phase-03-acceptance-tests.md)
- [Phase 3.1 Integrity, Immutability & Real PDF Corrections](docs/phase-03-1-integrity-corrections.md)
- [Phase 3.1 Accounting & E2E Test Verification](docs/phase-03-1-accounting-tests.md)
- [Phase 3.1 Owner Document Isolation & Security Scope](docs/phase-03-1-owner-document-isolation.md)
- [Phase 3.1 Matched-Viewport Visual Comparison](docs/phase-03-1-visual-comparison.md)
- [Phase 3.2 Final Document Integrity Gate](docs/phase-03-2-document-integrity-gate.md)
- [Phase 4 Implementation Report](docs/phase-04-implementation.md)
- [Phase 4 Visual Comparison & Fidelity Report](docs/phase-04-visual-comparison.md)
- [Phase 4 Acceptance & Regression Test Results](docs/phase-04-acceptance-tests.md)
- [Phase 4.1 Rental Corrections, CI Repair & Visual Alignment](docs/phase-04-1-corrections.md)
- [Phase 4.1 Sanitized Dataset Integration Architecture](docs/phase-04-1-dataset-integration.md)
- [Phase 4.1 Sanitized Dataset Validation Report](docs/phase-04-1-dataset-validation.md)
- [Phase 4.1 Practice Mode Verification](docs/phase-04-1-practice-verification.md)
- [Phase 4.1 Acceptance & Regression Test Results](docs/phase-04-1-acceptance-tests.md)
- [Phase 4.2 Dataset Integrity Gate](docs/phase-04-2-dataset-integrity-gate.md)
- [Phase 5 Implementation Report](docs/phase-05-implementation.md)
- [Phase 5 Maintenance & Work Order Verification (Lesson 15)](docs/phase-05-maintenance-verification.md)
- [Phase 5 Tasks, Projects, Calendar Separation & Open Tasks Report Verification (Lessons 16 & 20)](docs/phase-05-task-project-verification.md)
- [Phase 5 Sanitized Dataset Operational Integration](docs/phase-05-dataset-integration.md)
- [Phase 5 Matched-Viewport Visual Comparison](docs/phase-05-visual-comparison.md)
- [Phase 5 Acceptance & Regression Test Results](docs/phase-05-acceptance-tests.md)
- [Phase 5.1 Operational Integrity, Imported Accuracy & Visual Verification](docs/phase-05-1-operational-integrity.md)
- [Phase 6 Implementation Report](docs/phase-06-implementation.md)
- [Phase 6 Communication Verification (`COMM-017`)](docs/phase-06-communication-verification.md)
- [Phase 6 Files, Permissions & eSignatures Verification (Lesson 18)](docs/phase-06-files-permissions-verification.md)
- [Phase 6 Role Views & Portal Isolation (Lesson 19)](docs/phase-06-role-isolation.md)
- [Phase 6 Dataset Reconciliation Report](docs/phase-06-dataset-reconciliation.md)
- [Phase 6 Matched-Viewport Visual Comparison](docs/phase-06-visual-comparison.md)
- [Phase 6 Acceptance & Regression Test Results](docs/phase-06-acceptance-tests.md)
- [Phase 6.1 Integrity Corrections & CI Repair](docs/phase-06-1-integrity-corrections.md)
- [Phase 7 Readiness Inventory & Deferred Phase 8 Notes](docs/phase-07-readiness-inventory.md)
- [Phase 7 Complete 296-Screenshot Visual Coverage Register](docs/phase-07-visual-coverage-register.md)
- [Phase 7 Navigation & Action Audit](docs/phase-07-navigation-action-audit.md)
- [Phase 7 Accounting Foundations & Phase 8 Readiness](docs/phase-07-accounting-foundations.md)
- [Phase 7 Complete Verification Report](docs/phase-07-verification-report.md)
- [Phase 7.1 Accounting Readiness Gate Verification Report](docs/phase-07-1-accounting-readiness-gate.md)
- [Phase 8A Pam's Accounting Task Mode Architecture & Verification Report](docs/phase-08a-architecture-and-verification.md)
- [Phase 8A.1 Assessment Integrity Corrections](docs/phase-08a-1-assessment-integrity.md)
- [Phase 8B Implementation Report (32 Executable / 64 Planned)](docs/phase-08b-implementation.md)
- [Phase 8B Income Verification (`INC-01`–`INC-08`)](docs/phase-08b-income-verification.md)
- [Phase 8B Expense Verification (`EXP-01`–`EXP-08`)](docs/phase-08b-expense-verification.md)
- [Phase 8B Accounts Receivable Verification (`AR-01`–`AR-08`)](docs/phase-08b-ar-verification.md)
- [Phase 8B Accounts Payable Verification (`AP-01`–`AP-08`)](docs/phase-08b-ap-verification.md)
- [Phase 8B Source Artifact Manifest (27 Verified PDFs)](docs/phase-08b-source-artifact-manifest.csv)
- [Phase 8B Acceptance & Regression Tests](docs/phase-08b-acceptance-tests.md)
- [Phase 8B Complete 96-Task Coverage Register](docs/phase-08b-task-coverage-register.csv)
- [Buildium Reference Map (`BUILDIUM-TUTORIAL` main + PRs 1–15)](docs/buildium-reference-map.md)
- [Complete Screen Coverage Matrix](docs/screen-coverage-matrix.md)
- [Previous-Commit Regression Inventory](docs/regression-inventory.md)
- [Eight-Phase Implementation Roadmap](docs/implementation-roadmap.md)
