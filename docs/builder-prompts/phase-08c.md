# PHASE 8C — Financial Reporting Assignments and Reusable Assessment Engine

Status: approved for implementation after Phase 8B. This is the complete current builder prompt. Complete Phase 8C only, then stop for review.

## 1. Baseline and repository boundaries

Active application and only authorized development destination: https://github.com/huzshk0707/BUILD-GIT-SANDBOX (private repository, main).
Verified imported Phase 8B baseline: d035b17d8b606ef98a494f27cc172f5a680e5442. Its tree 6dab6a88b3b00f9f45224f9b23980f5bbc8324d5 is exactly identical to continued-repository source commit 8443d313df5ec9f76a0f968fc8d5a7c3e1e34f15 (478 tracked files).
Source snapshot successful CI: https://github.com/huzshk0707/BUILDIUM-SANDBOX-CONTINUED/actions/runs/49285204067.
Destination CI: https://github.com/huzshk0707/BUILD-GIT-SANDBOX/actions/runs/49294014880. Confirm the destination baseline CI result before proceeding; if it fails, diagnose and correct the verified baseline first. Do not claim passing CI before checking.

Read these instructions from the prompt branch, but implement in the current application workspace on top of the latest reviewed main. Do not check out, reset to, or build the documentation branch. Do not merge this prompt PR. If application main has advanced, identify the new baseline and preserve its legitimate changes.

Preserve the 32 executable transaction assignments, all 162 existing unit tests, 37 Playwright tests, 33 guided exercises, existing assessment history, Live/Practice/Portfolio environments, accounting and document integrity, owner/resident isolation, and every existing property-management module.

All new development must occur in BUILD-GIT-SANDBOX. Check the authenticated Git origin before changing code; it must be huzshk0707/BUILD-GIT-SANDBOX, not the continued repository. Do not modify, push, mirror, or sync BUILDIUM-SANDBOX-CONTINUED. A later one-way synchronization from BUILD-GIT-SANDBOX to BUILDIUM-SANDBOX-CONTINUED will occur only with explicit project-owner authorization. Preserve repository privacy. Do not modify BUILDIUM-TUTORIAL. Do not begin Phase 8D, 8E or 9.

## 2. Revised scope: final supporting documents deferred until master dataset approval

The final release will have only two user-facing modes: Live Mode and Task Mode. Standalone Practice Mode and Portfolio 2026 will eventually be removed from the learner-facing interface, while all underlying functionality remains. Hints in Task Mode will supply learning support.

The project owner will supply one new exact master dataset of properties, units, tenants, shared tenancies, owners and portfolios. Both modes will originate from this dataset. Live is its own working copy; Task attempts use isolated, repeatable copies or controlled scenario overlays of the same master. No uncontrolled Live changes should alter assessment expectations.

The final dataset is not yet fully supplied or approved. This restriction applies to BOTH Phase 8C and Phase 8D:
- Do not author or design final invoices, checks, remittance/deposit slips, client letters, approval documents or other polished learner source documents.
- Keep all 27 existing source PDFs as temporary development/regression fixtures; preserve the original planning archive and CC-318 invoice byte-for-byte.
- Use existing development artifacts, minimal structured source evidence or the smallest programmatic temporary test artifacts necessary. Do not generate a new decorative batch of PDFs.
- Actual report PDF/CSV exports and actual owner packet generation are software outputs, not learner source documents. Continue implementing and testing those fully.
- Make task descriptions, scenario identities, dates, property/unit/tenant/vendor/owner relationships, expected balances, document requirements and source paths configurable. Resolve names from stable IDs instead of embedding Sample property, Cedar Court or TRAINING-05 in generic graders.
- Create a document requirements manifest for Phase 9. Defer final source-document authoring until the new dataset and all assignment mappings are approved.
- Do not introduce actual tenant records or the new property dataset yet, even though this repository is private. Do not fabricate the final dataset. Never transfer private tenant data to a public repository; later synchronization must explicitly exclude any private data, and exact public/private mirroring must cease once private records are introduced.
- Do not prematurely remove current modes or fixtures; their regression tests still matter.

Later phases: 9A exact master dataset and portfolios, 9B adapt all 96 assignment scenarios and recalculate every expected result, 9C create final supporting documents together, 9D simplify to two modes and final release. Existing temporary documents will not be presented as final learner content. These are future requirements, not authorization to start Phase 9.

## 3. Required targeted Phase 8B corrections

A. Strict task version lookup in src/taskMode/engine/taskRegistry.ts. getExecutableTaskRegistration(taskId, version) currently falls back to the latest registration when an explicitly requested version is missing. Require exact historical version matches; fail with an unavailable-version condition rather than silently choosing a new grader. Make task-version and scenario-version keys unambiguous. Preserve historical evidence/results. Test missing versions, multiple versions, legacy attempts, and unchanged past submissions.

B. Reconcile docs/phase-08b-task-coverage-register.csv, which currently incorrectly marks implemented cases Planned (Blocked). Derive metadata from actual registry and tests where practical. Separately track planned/implemented/unit-tested/browser-tested, supporting-document readiness, final-dataset readiness and learner results. Automated tests are not Fiza's training results.

## 4. Scope and authority

Implement all 56 financial reporting cases in these seven skill families:
PL-01–08, BS-01–08, CF-01–08, RR-01–08, ARA-01–08, APR-01–08, PEX-01–08.
Target: 88 executable development assignments, 8 planned OWN assignments, 96 total, 11 implemented skill families. Distinguish development executability from final dataset/document readiness.

Read the original planning files in docs/phase-08/: phase-8-task-bank.csv, proposed-case-coverage-register.csv, planner-review-and-integration.md, Phase-8-planner-prompt.txt. Follow all approved requests, evidence, deliverables and case-specific criteria. Do not substitute easier tasks. If a draft or source document is missing, use a minimal structured fixture or actual application-generated test report and record its future document requirement.

# PART A — Reusable reporting assessment

## 5. Scenario and grading architecture

Extend the existing versioned Task Mode registry; reuse the actual report pages, not a separate report UI per assignment. Each scenario defines stable identities, controlled date, scenario version, explicit opening balances, starting records and transactions, required report type, property/unit scope, basis, dates, filters, detail/summary mode, expected results, evidence, allowed changes and forbidden effects. Keep descriptions and names derived from scenario configuration.

A frozen report run must preserve: run ID, original attempt ID and namespace, scenario version, report type, property/unit IDs, basis, period/as-of, applied filters, detail/summary mode, relevant accounting state digest, result rows/totals, generation timestamp. Export from this snapshot, not subsequently edited filter controls. Guard async capture against stale environment/attempt changes. Persist exact bytes and hashes, with appropriate missing/corrupt-storage errors.

Support multiple required reports (different basis, as-of dates, periods, property or report type). Allow primary/comparison/supporting artifacts. Grade each independently; reject duplicates masquerading as different reports, missing evidence, wrong scope despite matching figures, stale results, unauthorized extra data, cross-attempt files. Do not combine distinct owner/property outputs merely for convenient grading.

Verify actual PDF and CSV content independently: report type, original frozen filters, basis, dates, connected row identity, financial values, subtotals, grand totals, orientation, and absence of unauthorized data. Parse CSV columns and records. Verify PDF rows or sections with values tied to the correct account, lease, invoice, property or unit; no loose text-fragment checks alone. Use independently established expected results, not the same production report function as the sole grading oracle. Valid empty reports must pass when requested.

Use structured fields for objective explanations (cash/accrual bridge, gross vs net AR, undeposited vs bank cash, current vs overdue AP, scheduled vs ledger rent, shared vs unit costs) and relevant record references. Optional free-text response. Do not grade prose by keywords/length. Route subjective or requested review to Instructor review required, never auto-approve. Do not reveal expected results in labels/defaults.

Reporting is read-only unless explicitly authorized. Verify canonical record-level state delta and prohibited action evidence. Reject changes to charges, receipts, deposits, bills, payments, opening balances, owner relationships, unauthorized sharing or unrelated records. Allow reporting, export, evidence capture and structured responses.

# PART B — All 56 financial report cases

The following numerical targets are temporary development scenarios from the original approved task bank, not the final dataset. Preserve all case requirements and test them via the actual reports. Build internally consistent opening balances and events, not arbitrary balancing plugs.

## 6. Income statement detailed (PL)
- PL-01: November cash P&L Sample property, income 750, expense 150, profit 600.
- PL-02: same November accrual, income 1,200, expense 225, profit 975.
- PL-03: identical scope/period cash vs accrual reports, bridge difference 375 = 450 uncollected rent less 75 unpaid expense.
- PL-04: Cedar Court October only, accrual 90 expense and -90 net, no Sample records.
- PL-05: November 16–30 cash, genuine zero activity, preserve filters and explain zero.
- PL-06: receipt 750 and matching deposit, cash rent counted once; linked evidence, no posting.
- PL-07: separate November accrual reports Sample 975, Cedar -185, never merge owners' submissions.
- PL-08: draft ended Nov 17; correct to Nov 1–30 accrual, include Nov 18 MC-102 expense 75, corrected profit 975. Use minimal draft/run evidence.

Verify account category, date, basis, property isolation and exports.

## 7. Balance sheet (BS)
- BS-01: isolated November 30 zero opening; bank 600, AR 450, assets 1,050; AP 75, equity 975.
- BS-02: Nov 4 AR 1,200, exclude Nov 5 receipt.
- BS-03: Nov 5 bank cash zero, undeposited 750, AR 450, assets 1,200.
- BS-04: compare Nov 5/6: bank +750, undeposited -750, total assets unchanged.
- BS-05: compare Nov 11/12: bank cash and AP each decrease 150 when paying MC-101; no duplicate expense.
- BS-06: Cedar Oct 31 assets zero, AP 90, equity -90.
- BS-07: compare Nov 30 and Dec 3; AR 450 to zero, linked Dec 2 receipt.
- BS-08: correct Dec 1 draft to Nov 30, exclude Dec 1 charge 400; verify balance equation.

Use independently derived journal balances/equity and scenario opening balances. Never force the equation using residual equity.

## 8. Cash flow statement (CF)
- CF-01: isolated November, opening 0, movement +600, ending 600.
- CF-02: whole-property exercise opening 6,650, movement +2,095.95, closing 8,745.95; distinguish from isolated subset. Use verified documented scenario records.
- CF-03: Cedar October opening 500, unpaid repair 90, cash movement zero, ending 500.
- CF-04: opening 500, Oct inflow 200, Oct ending 700; Nov opening 700, net +600, ending 1,300; same property/basis.
- CF-05: Nov 18 unpaid 75 repair appears in accrual P&L, no cash outflow; submit both supporting reports.
- CF-06: correct Unit A-only scope to entire Sample property including Property Level; net +600.
- CF-07: Nov 10–15 custom period, opening 750, Nov 12 outflow 150, ending 600.
- CF-08: separate November Sample and Cedar statements, closing 600 and 410 respectively (Cedar opens 500 and pays 90).

Verify derived opening cash, correct custom and consecutive periods, receipts/deposits without duplicate income, property-level costs, unpaid bills not cash outflows, separate property exports.

## 9. Rent roll report (RR)
Inspect RentRollReportPage and computations; implement missing historical, unit and summary filters/exports.
- RR-01: Nov 30 outstanding only, TRAINING-05 450, no paid-up leases.
- RR-02: outstanding and zero, three leases, total due 450.
- RR-03: credit only, A credit 100 with correct sign, no refund.
- RR-04: scheduled rent zero vs ledger balance due 450 (manual 1,200 charge, 750 payment), explain.
- RR-05: property summary including relevant categories, total due 450, no resident details in output.
- RR-06: compare Nov 4/6, 1,200 and 450; identify receipt.
- RR-07: Unit A only 125, exclude Unit B 200.
- RR-08: three unique leases, gross 450 due, credit 100, zero, net 350; explain separately.

Verify historical lease population, categories, scheduled vs ledger rent, property/unit scope, summary vs detail exported content. Summary must not leak tenant-level details.

## 10. AR aging (ARA)
Provisional mapping: Delinquent tenants. Exact uncaptured Buildium presentation remains a documented sandbox implementation.
- ARA-01: Nov 30 TRAINING-05 450 in 0–30.
- ARA-02: 0–30 450, 31–60 200, 61–90 300, total 950.
- ARA-03: active tenants with >90-day balances, A 220 only in oldest bucket; exclude younger balance.
- ARA-04: Nov 30 450 vs Dec 3 no positive balance after Dec 2 payment.
- ARA-05: Cedar only, valid empty aging, no Sample data.
- ARA-06: same tenant, Nov charge 400 (0–30), Oct charge 300 (31–60), total 700.
- ARA-07: compare rent roll net 350 with gross collections 450, credit 100 explains difference; same date.
- ARA-08: earlier posted receipt clears October 300, November 500 remains 0–30; no new receipt.

Age each open charge using applicable dates and allocations, not aggregate lease balance. Test bucket boundaries, historical payment cutoffs, active lease filter, credits and empty results. Never offset unrelated tenants' debt by another tenant's credit in gross collections.

## 11. AP reports (APR)
Use Unpaid bills by property and relevant vendor filters; document provisional mapping.
- APR-01: Sample Nov 30, MC-102 75 in 1–30; exclude paid MC-101.
- APR-02: Cedar CC-201 90 in 31–60.
- APR-03: internal two-property one-vendor report, Sample 75 and Cedar 90, total 165.
- APR-04: Nov 10 cutoff only MC-101 150 current, exclude later MC-102 and Nov 12 payment.
- APR-05: Nov 20 MC-101 outstanding 100 after Nov 12 partial 50, before Nov 26 final 100.
- APR-06: correct mistaken vendor filter; Cedar CC-201 90, no new bill.
- APR-07: current 240 due Dec 15, overdue 75 due Nov 25, total 315.
- APR-08: landscape PDF, correct vendor, reference, due date, outstanding 75; exclude settled bill.

Verify original dates, historical partial payments, current vs overdue, vendor/property filters, actual exported orientation.

## 12. Property expense report (PEX)
Provisional mapping: Income statement by unit. Add missing expense-only, account and multi-unit/Property Level filters.
- PEX-01: Sample Nov accrual Property Level Repairs 225.
- PEX-02: Nov cash repairs 150, exclude unpaid 75.
- PEX-03: A repairs 90 and shared Property Level 150 separately, exclude B 40.
- PEX-04: Cedar Oct accrual expenses 90 Repairs and 60 Utilities, total 150; no revenue.
- PEX-05: one split invoice 180 A + 120 B = 300 once, trace same reference.
- PEX-06: separate November accrual reports Sample Repairs 225, Cedar 185; exclude Cedar Oct 90.
- PEX-07: all expenses 280, A 50 + B 80 = unit subtotal 130, shared 150, no recoding.
- PEX-08: internal draft with 60 utilities and 225 repairs; correct to Repairs only 225, correct period, keep unsent.

Do not duplicate property-level costs per unit or fabricate allocations. Preserve bill references and original coding.

# PART C — UI and future dataset configuration

## 13. Task Mode usability

Scale inbox to 88 executable cases, preserve search, skill/readiness/status filters, Start/Resume, clean retries, prior history, hints and instructor review. Adapt drawer to report-specific deliverables and multiple artifacts; do not require unrelated invoices or proposals. Keep expected answers private from learner UI, acknowledging client-side rubric concealment is not security. Keep underlying Buildium screens and actions unobstructed.

Use declarative stable mappings for property, unit, lease, tenant, owner, vendor, account, transaction reference, source document and reporting period. Do not broadly rewrite verified 32 cases or change expected results without documented correction.

## 14. Final source-document requirements manifest

Create docs/phase-09-document-requirements.csv covering known requirements across all 96 tasks: task ID, document ID/type/purpose, required fields, property/unit and tenant/vendor relationships, dates/amounts, existing temporary fixture, final-document status, dataset dependency, verification requirement.

Mark final source documents Deferred pending master dataset. Do not produce polished new source PDFs. Minimal structured test evidence or existing/temporary binary fixtures suffice. Actual report and packet outputs remain required.

# PART D — Verification and documentation

## 15. Unit and browser acceptance

Preserve every prior test. For all 56 new tasks, individual positive and case-specific negative validation must test actual scenario, report evidence, numbers, scope, forbidden effects. Reject wrong type, property, unit, vendor, account, basis, period/cutoff, detail level, aging bucket, orientation, totals, row identity, comparison evidence or provenance. Numerical match alone is insufficient.

Browser tests: complete real workflow for every skill family. Mandatory higher-risk cases PL-03, PL-07, BS-04, BS-08, CF-04, CF-07, RR-05, RR-07, RR-08, ARA-05, ARA-06, ARA-07, APR-05, APR-08, PEX-03, PEX-05, PEX-08. Test actual report controls, exports, evidence selection and grading. Test reload, resume, clean retry, transaction/report assignment switching, and cross-attempt isolation. Do not mark unexecuted browser cases as tested.

## 16. Reference refresh

At beginning and end, inspect current BUILDIUM-TUTORIAL main and relevant open PRs:
https://github.com/huzshk0707/BUILDIUM-TUTORIAL
Last known cumulative reference bdca17d64573f1508b191f07f7569633235d3468 (20 numbered lessons, 296 screenshots, 15 PRs, 52 data tables). Add newly verified relevant evidence; no modifications to tutorial. Keep provisional mappings and missing evidence documented honestly.

## 17. Required deliverables

Create:
- docs/phase-08c-implementation.md
- docs/phase-08c-report-assessment-architecture.md
- docs/phase-08c-profit-loss-verification.md
- docs/phase-08c-balance-sheet-verification.md
- docs/phase-08c-cash-flow-verification.md
- docs/phase-08c-rent-roll-verification.md
- docs/phase-08c-ar-aging-verification.md
- docs/phase-08c-ap-report-verification.md
- docs/phase-08c-property-expense-verification.md
- docs/phase-08c-acceptance-tests.md
- docs/phase-08c-task-coverage-register.csv
- docs/phase-09-document-requirements.csv
- docs/screenshots/phase-08c/

Update master 96-case coverage, correct Phase 8B register, README, roadmap and regression inventory. Separate executable development status from final dataset and document readiness and learner performance. Capture relevant visual evidence and report actual test coverage.

## 18. Phase 8D handoff (not implementation)

Record dependencies for the eight OWN cases: independently configured reports, actual PDF attachment merging and order, immutable historical artifacts, owner-specific sharing, approval-only preparation, scoped portal readback, cross-owner isolation. The revised supporting-document restriction remains binding. Do not implement OWN now.

## 19. Final gate and stopping point

Run bun install --frozen-lockfile, bun run lint, bun run test, bun run build, bun run test:e2e. Preserve tests; no skipping or weakening.

Report Phase 8B metadata/version fixes, 56 new reporting IDs, 88 executable/8 planned, actual calculation and PDF/CSV verification, multi-report grading, report-only state protection, isolation, exact test counts, visuals, deferred source-document manifest, Phase 8D dependencies and final dataset readiness. Report any blocker or incomplete case honestly.

Prepare changes for sync to main in BUILD-GIT-SANDBOX only. Leave BUILDIUM-SANDBOX-CONTINUED unchanged. Stop after Phase 8C; await independent review. No Phase 8D, 8E, Phase 9, repo migration, external payments, emails or real sharing.

Our objective is to complete reusable functionality and assessment now, then configure the approved master dataset and author final supporting documents only once.
