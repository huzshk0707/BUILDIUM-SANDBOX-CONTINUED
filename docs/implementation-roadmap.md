# Seven-Phase Implementation Roadmap — Buildium Training Sandbox

**Repository:** `huzshk0707/BUILD-GIT-SANDBOX` (`main`)  
**Reference authority:** `huzshk0707/BUILDIUM-TUTORIAL` (`main` @ `bf15d8b` + stacked PRs #1–#15 through `bdca17d64573f1508b191f07f7569633235d3468`: 20 numbered lessons + 2 additional lease-lifecycle walkthroughs = 22 lessons, 296 screenshots + 4 videos, plus PR #15 sanitized dataset)  
**Guiding rule:** Exact screen-for-screen visual and functional recreation of the actual Buildium trial using fictional data and clear independent training identification. No invented workflows, no generic CRUD workspaces, and zero regressions to existing Practice Mode lessons or automated tests.

---

## Roadmap Overview (Approved 7-Phase Order)

| Phase | Title | Reference Authority | Primary Deliverables | Exit Gate |
|---|---|---|---|---|
| **Phase 1** *(Complete)* | Foundation, Reference Audit & CI | `BUILDIUM-TUTORIAL` (`main` + PRs 1–6) + `56f4e74`/`d738627` inventory | 5 Phase 1 docs (`phase-01-audit.md`, `buildium-reference-map.md`, `screen-coverage-matrix.md`, `regression-inventory.md`, `implementation-roadmap.md`), fixed `.github/workflows/ci.yml` & Bun lockfile alignment | CI verified locally (`lint`, `test`, `build`, `test:e2e`), 0 regressions |
| **Phase 2 & 2.1** *(Complete)* | Exact Application Shell, Complete Navigation, Dashboard, Global Search & Quantitative Visual Alignment | PR #1 (`4be0f15` — Lesson 10, `staff-trial-navigation.json`) + `01-sidebar.jpg`, `02-rentals-menu.jpg`, `05-accounting-menu.jpg`, `25-full-accounting-menu.jpg`, `28-full-working-rent-roll.jpg` | Exact `228px` `#153d57` sidebar, `58px` topbar, orange `BUY NOW`, all 13 primary sidebar items + 3 footer entries + 78 submenu/action items across 12 flyouts, Global Search `790px` overlay, pixel-aligned Staff Dashboard (`391px` cards, `146px` donut, vertical-axis Expiring Leases), initial Analytics Hub gate | 40 unit tests + 6 E2E tests + Phase 2.1 measured overlay verification green |
| **Phase 3, 3.1 & 3.2** *(Complete)* | Complete Accounting, Banking, Financial Reports, Owner Packets, Reconciliation, Integrity, Document Immutability Gate, Owner Isolation & Visual Corrections | `main` Lessons 4b, 6, 7, 8, 9 + PR #10 (Lesson 19 Owner Financials/Documents/PDF preview) + PR #11 (Lesson 20 Report settings & Analytics Hub) | Clean accounting/reconciliation/export/PDF-ZIP engines (`trainingAccounting.ts`, `billPayments.ts`, `doubleEntryLedger.ts`, `documentBlobStore.ts`, `reportExport.ts`, `pdfZipGenerator.ts`); partial vendor bill payment history; true double-entry Balance Sheet with **zero balancing plug**; strict Phase 3.2 Document Integrity Gate removing all unsafe live-store historical PDF/ZIP fallback regeneration, enforcing SHA-256 verification on preview/download/share, atomic rollback on IndexedDB failure, fixed snapshot hydration for legacy fixtures, and clear `Document unavailable` error handling; real `pdf-lib`/`jszip` merging of `MC-101-TRAINING-INVOICE.pdf` (6-page packet); strict two-owner PDF isolation; matched-viewport visual corrections; +6 Practice Mode lessons | 69/69 unit tests + 9/9 Playwright E2E tests green (`docs/phase-03-2-document-integrity-gate.md`) |
| **Phase 4, 4.1 & 4.2** *(Complete)* | Rentals, Property Records, Units, Tenants, Owners, Leasing Lifecycle, Durable Files & Sanitized Dataset Integrity Gate | PR #1, PR #2 (Lesson 11), PR #3 (Lesson 12), PR #4 (Lesson 13), PR #5 (Lesson 14), PR #12 (`487949a`), PR #13 (`16d0c31`), PR #14 (`f6fdc4f`), PR #15 (`bdca17d`) | Complete Rentals & Leasing modules; repaired CI run `49111732780` Owner Portal regression; genuine IndexedDB SHA-256 property files + `Upload File` modal + `Files → All files` (`TRAINING-FILES-014.txt`); exact 5 renewal offer statuses (`Not sent` default) & exact 8 `Days left` buckets; ID-based applicant/tenant isolation + atomic lease validation (`0` orphans); 7 repeatable Phase 4 Practice exercises (26 total); isolated `live` / `practice` / `portfolio-2026-12` / `task-attempt:*` environments + Phase 4.2 Data Integrity Gate removing fabricated vendor bill dates/property/unit defaults (`docs/phase-04-2-dataset-integrity-gate.md`) | 89/89 unit tests + 17/17 Playwright E2E tests green + Phase 4.1/4.2 docs complete |
| **Phase 5 & 5.1** *(Complete)* | Maintenance, Tasks, Vendors, Work Orders, Projects, Operational Integrity & Open Tasks Report | PR #6 (Lesson 15), PR #7 (Lesson 16 Tasks, Projects & Community Calendar), PR #11 (Lesson 20 `Open tasks` report), PR #15 (Dec 2026 operational tables) | `Tasks` queues, `Add task`, Task Detail, `All projects`, `Maintenance → Vendors` & `Work orders`, `Community calendar` separation, live dynamic `Reports → Open tasks`; Phase 5.1 store-level atomic operational relationship validation (`operationalValidation.ts`), preserved `Unknown` imported observations, reconciled dataset docs, exact `1348×926` Phase 5 visual captures; +4 Practice Mode exercises (30 total) | 100/100 unit tests + 20/20 Playwright E2E tests green + `docs/phase-05-1-operational-integrity.md` |
| **Phase 6** *(Complete)* | Communication, Files Details Viewer & eSignatures, Resident Center, Owner Portal Completion, Community Calendar Expansion & Settings | PR #7 (Calendar), PR #8 (Lesson 17 `COMM-017`), PR #9 (Lesson 18 File permissions & eSignatures), PR #10 (Lesson 19 Resident Center & Owner Portal), PR #15 (remaining Dec 2026 tables) | `Communication → Emails` + docked `EmailComposerModal` (`1 Property` / `0 individuals` Send disabled, `Attach from Buildium` `Account → Rental`, reload persistence) + 7 offline submenus; `FileDetailsViewer` (7 categories, `Cancel`, default-Off sharing switches, metadata-only guards) & 5-tab `eSignature documents`; white-sidebar `Resident Center` (`$450.00` live balance, strict isolation) + Owner role-switch modal & Owner `Documents`; expanded `Community calendar` (`ADD PROPERTIES` chips, month nav, `Day\|Week\|Month`, cancelable `Create event`); offline `Settings`/`Users`/`User roles`/`Import data`/`Add-on services`; full 52-table / 3,810-row reconciliation; +3 Practice Mode exercises (33 total) | 109/109 unit tests + 24/24 Playwright E2E tests green + 20 matched `1348×926` screenshots + 8 Phase 6 docs complete |
| **Phase 6.1 & Phase 7** *(Complete)* | Final Integrity Corrections, Complete Application Verification, Accounting Foundations & Phase 8 Readiness | All 20 numbered lessons + 2 lease-lifecycle walkthroughs + full 296-screenshot corpus (`bdca17d6`) | Phase 6.1 CI upload-race repair (`49204878925`), resident request/audience isolation, owner role-switch & calendar hardening (`docs/phase-06-1-integrity-corrections.md`); Phase 7 Foundations A (durable bill attachments), B (real PDF/CSV exports across all 11 reports + GL/COA), C (charge-level AR allocation), 10 resolved accounting/report screens (`Sandbox-only`, `Read-only preview`, `Offline boundary`), full 296-screenshot visual coverage register, navigation/action audit, and verification report | 127/127 unit tests + 28/28 Playwright E2E tests green, full 296-screenshot register complete, zero TS/console errors |
| **Phase 7.1** *(Complete)* | Accounting Readiness Gate (Cash Flow, Scenario Isolation, Historical AR, Export Content & Honest Verification) | `BUILDIUM-SANDBOX-CONTINUED` baseline `ed709a4f` + `BUILDIUM-TUTORIAL` (`bdca17d6`) | Editable custom Cash Flow dates, real all-property aggregation, dynamic units & `Property Level`, independently derived opening cash, Accrual-to-Cash adjustments, Financing separation, Undeposited Funds without duplicate deposit income; explicit `ScenarioAccountingContext` isolation; all 7 historical AR edge cases (`arAllocation.ts`); zero-truncation multi-line PDF wrapping + independent `parseFinancialReportPdfBytes` verifier + frozen run-time export snapshots + accurate `Excel (.xls)` label; honest 74/222 visual coverage register & individual 33-exercise matrix (`docs/phase-07-1-accounting-readiness-gate.md`) | 141/141 unit tests + 30/30 Playwright E2E tests green, zero TS/console errors |
| **Phase 8A** *(Complete)* | Pam's Accounting Task Mode & `EXP-01` Vertical Slice | `BUILDIUM-SANDBOX-CONTINUED` PR #1 (`e6ed25de`: `Pam-Phase-8-planning-kit.zip`, SHA-256 `037471a6...`) + original `CC-318.pdf` (`65,819` bytes, SHA-256 `b40ff4af...`) | `/task-mode` hub (distinct from staff `/tasks/*`), 96-brief syllabus index (`1` executable `EXP-01`, `95` Planned for Phases 8B–8D), isolated `task-attempt:<id>` namespaces with reload durability, persistent `TaskModeContextBar`, slide-over `TaskModeDrawer`, automatic PDF capture, 14-check state + attachment + PDF parser grader, honest 12-skill Progress Dashboard & reviewable Draft Update for Pam (`docs/phase-08a-architecture-and-verification.md`) | 146/146 unit tests + 32/32 Playwright E2E tests green, 4 verified `1440×900` screenshots, zero TS/console errors |
| **Phase 8B–8D** *(Planned — Not Started)* | Remaining 95 Accounting Task Mode Assignments | `docs/phase-08/phase-8-task-bank.csv` + `Fiza-task-tracker.xlsx` + `Pam-accounting-syllabus.pdf` | Phase 8B: 31 remaining `EXP`/`INC`/`AR`/`AP` tasks; Phase 8C: 56 reporting tasks (`PL`/`BS`/`CF`/`RR`/`ARA`/`APR`/`PEX`); Phase 8D: 8 Owner Packet tasks (`OWN-01`–`OWN-08`) | Explicit authorization before starting Phase 8B |

---

## Detailed Approved Scope for Phase 2

Phase 2 is strictly scoped to **Exact Application Shell, Complete Staff Navigation, Global Search, Dashboard, and Documented Trial Restriction Surfaces** — zero feature creep into Phase 3 Accounting, Phase 4 Rentals/Leasing, Phase 5 Maintenance/Tasks, or Phase 6 Communication/Files/Settings.

### 1. Visual Shell Corrections (`Sidebar.tsx`, `TopBar.tsx`, `AppShell.tsx`)
- Fix sidebar trial CTA button from green (`#66b376`) to exact Buildium orange (`#dd5a26`, hover `#c74e1e`), keeping `/billing` safely inert/training-only.
- Establish clear **independent training identification** in the brand header & footer (`Training Sandbox` / independent staff simulator notice, fictional data only) while keeping Buildium's exact `#14364d` navy rail, typography, spacing, and visual proportions.
- Update bottom `Account` icon to the white circular initials badge (`BP` / training staff initials) matching `01-dashboard.png`.
- Upgrade `TopBar.tsx` with right-side **Activity Feed** icon (waveform with badge `3` + empty Activity Feed flyout popover with `Filter`), **Message bubble**, and **Notification bell** controls.
- Upgrade bottom-right floating dock to the split **`1 Drafts` | `+ Compose email`** bar matching `01-dashboard.png` and `07-property-list.png`.
- Preserve all existing `data-testid` attributes on `Sidebar.tsx` and `TopBar.tsx` so Chunk 1–6 Practice Mode lessons and Golden Path E2E tests stay 100% green.

### 2. Complete Navigation Registry & Flyout Menus (`src/screens/registry.ts`, `SidebarFlyout.tsx`)
- Add every flyout submenu from `authoring/staff-trial-navigation.json`:
  - `Leasing` (7 items), `Maintenance` (4 items), `Tasks` (5 items), `Communication` (8 items), `Calendars` (1 item), `Files` (2 items), `Help & Support` (6 items), `Settings` (9 items), `Account` (2 items).
- Build the tall scrollable **`Shortcuts`** flyout matching `screenshots/dashboard-property-navigation/08-shortcuts.png` (header + gear icon + all 19 exact quick-action entries wired to existing routes or upcoming phase placeholders).
- Keep unbuilt downstream routes cleanly labeled with Buildium-consistent placeholder screens until their assigned phase (Phases 3–7).

### 3. Global Search Overlay (`Search Buildium`)
- Clicking `Search Buildium` opens the exact centered white overlay over a dimmed page backdrop (`screenshots/dashboard-property-navigation/02-search.png` & `09-no-results.png`).
- Includes `All categories v` filter dropdown (`All categories`, `Properties`, `Units`, `Tenants`, `Rental owners`, `Leases`), `Clear` button, and live search across fictional seed records:
  - Seed read-only `Cedar Court [TRAINING]`, vacant `Unit 1`, and `Packet Test Owner [TRAINING]` alongside existing `Sample property` and `TRAINING-05` / `Sandbox Training Five` fixtures so Lesson 10 searches match exact trial results (`Packet Test Owner [TRAINING]`, `Cedar Court [TRAINING]` with `1 unit`, `Cedar Court [TRAINING] - 1` Vacant).
  - Exact empty state (`No matching results found` + cloud graphic + `"Check your spelling and filter options, or search for a different keyword"`) for unmatched queries (`no-match-training-qxz917`).
- Pure search-indexing & filtering helper in `src/utils/globalSearch.ts` with `node:test` unit coverage.

### 4. Staff Dashboard (`/dashboard`) & Analytics Hub Trial Gate (`/analytics-hub`)
- Build `/dashboard` matching `screenshots/dashboard-property-navigation/01-dashboard.png`:
  - Top greeting (`Good evening, Staff`) + right-side `Customize dashboard` control (read-only/safe modal or toggle).
  - 3-column responsive card grid backed by live sandbox store data:
    1. `Outstanding Balances - Rentals` (total balance, top 5 rows, `Showing X of Y | View all ->`)
    2. `Tasks` (`Incoming requests` / `Assigned to me` tabs, `…` menu, clickable `Tasks` card title → All tasks, `View all ->`)
    3. `Renters Insurance` (SVG donut chart with `Total`, `Insured` / `Uninsured` legend, `View all ->`)
    4. `Overdue Tasks` (`My overdue tasks` / `All overdue tasks` tabs, `View all ->`)
    5. `Expiring Leases` (`0 - 30 days` / `31 - 60 days` / `61 - 90 days` / `All` tabs, purple horizontal bar chart `Not started / Offers / Renewals / Move-outs`, `View all ->`)
    6. `Expiring Renters Insurance` (`Expired` / `0 - 30 days` / `31 - 60 days` / `61 - 90 days` tabs, `"There are no expired policies"`)
- Build `/analytics-hub` with the faithful Buildium trial upgrade gate (`"Upgrade to unlock data and insights!"`) matching `staff-trial-coverage.md` (`Blocked in trial`).

### 5. Phase 2 Acceptance & Verification Gate
- Pure unit tests (`src/utils/globalSearch.test.ts` + existing 28 tests) passing via `bun run test`.
- Playwright visual captures at `1363×936` visually inspected side-by-side against `01-dashboard.png`, `02-search.png`, `08-shortcuts.png`, and `09-no-results.png`.
- Existing 2 Golden Path E2E flows + new Phase 2 Dashboard/Global Search/Shortcuts E2E flow all passing with 0 console errors.
- `bun run lint`, `bun run test`, `bun run build`, and `bun run test:e2e` all green.

---

## Deferred Phase 8 Planning Dependencies (Post-Phase 7 Only)

Phase 8 remains strictly deferred until Phases 5, 6, and 7 pass their release gates. No learner Task Mode UI, scoring UI, or grading runner is exposed in Phase 4.1.

*(Access note: `https://github.com/huzshk0707/BUILD-GIT-SANDBOX/pull/2` is inside the private application repository and returned HTTP 404 to unauthenticated container requests; the dependencies below capture the exact architectural invariants established in Phase 4.1 so Phase 8 can plug in cleanly without refactoring.)*

### Architectural Foundations Already Prepared in Phase 4.1
1. **Isolated attempt namespaces (`src/utils/sandboxEnvironments.ts`):** `SandboxEnvironmentId` explicitly supports `` `task-attempt:${string}` `` (`createTaskAttemptEnvironmentId(attemptId)`) with isolated `localStorage` keys (`buildium-tutorial:env:task-attempt:<id>:v1`) and isolated IndexedDB binary artifact namespaces (`ns::task-attempt:<id>::<artifactId>`), plus monotonic `environmentSwitchToken` concurrency guards on async hydrations.
2. **Reusable durable binary file store (`src/utils/documentBlobStore.ts`):** `saveVerifiedBinaryFile` and `loadAndVerifyArtifactBytes` support property files, account files, batched reports, owner packets, and future Phase 8 vendor bill attachments with fail-closed SHA-256 verification.
3. **Immutable normalized portfolio baseline (`src/utils/portfolioDatasetImporter.ts`):** `importSanitizedPortfolioSnapshot()` exposes deeply frozen `normalizedSource`, `capturedReports`, and `futurePhaseStaging` alongside idempotent writable exploration copies, enabling deterministic task initial states and clean grading comparisons.
4. **Explicit ID-based domain relations & atomic mutations:** Lease participants (`applicantIds`, `cosignerIds`, `tenantIds`), bill payment histories, and immutable document SHA-256 checksums give future Phase 8 automated evaluators deterministic, unambiguous ground truth without name-matching heuristics.

### Remaining Prerequisites Before Starting Phase 8
- ~~Completion of Phase 5 & 5.1 (Maintenance, Tasks, Work Orders, Projects, Operational Integrity, Open Tasks report)~~ *(Completed)*.
- ~~Completion of Phase 6 (Communication drafts, File Details Viewer & eSignatures, Resident Center & Owner Portal, Community Calendar expansion, Settings, full 52-table reconciliation)~~ *(Completed)*.
- ~~Completion of Phase 6.1 & Phase 7 release gate (127/127 unit + 28/28 E2E + full 296-screenshot corpus register + navigation/action audit + Foundations A/B/C + visual polish)~~ *(Completed)*.
- ~~Completion of Phase 7.1 Accounting Readiness Gate (141/141 unit + 30/30 E2E + Cash Flow, Scenario Isolation, Historical AR, Frozen Zero-Truncation Exports, Honest 74/222 Visual Register & 33-Exercise Matrix)~~ *(Completed)*.
- ~~Delivery of `Pam-Phase-8-planning-kit.zip` (SHA-256 `037471a619234684cf6a51afc09c2893e91fb0485d916d993f5d4a29dd1fb7b1`) containing the original fictional `CC-318.pdf` and planning bank files~~ *(Delivered via `BUILDIUM-SANDBOX-CONTINUED` PR #1 @ `e6ed25de` and completed in Phase 8A — 146/146 unit + 32/32 E2E)*.
- **Next milestone (unstarted):** Phase 8B (remaining 31 operational `EXP`/`INC`/`AR`/`AP` assignments and their source PDFs/graders), pending explicit authorization.
