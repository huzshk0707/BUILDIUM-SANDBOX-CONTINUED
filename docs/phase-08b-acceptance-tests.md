# Phase 8B Acceptance & Regression Test Report

**Repository:** `https://github.com/huzshk0707/BUILDIUM-SANDBOX-CONTINUED` (`main`)  
**Verification Gate:** Full local & CI-equivalent pipeline (`bun install --frozen-lockfile && bun run lint && bun run test && bun run build && bun run test:e2e`)  
**Important Assessment Honesty Note:** Automated unit and Playwright E2E tests verify sandbox integrity, source document provenance, scenario isolation, and grader accuracy — they are **never** counted as Fiza's completed learner progress (which starts at `0/96` in a clean browser profile).

---

## 1. Automated Verification Summary

| Check | Command | Result | Coverage |
|---|---|---|---|
| Dependencies | `bun install --frozen-lockfile` | **Passed** | Exact frozen lockfile reproducibility |
| TypeScript | `bun run lint` (`tsc --noEmit`) | **Passed (0 errors)** | Full strict TypeScript check across all app, Task Mode, and test modules |
| Unit Tests | `bun run test` | **162 / 162 passed** (34 suites, 0 fail, 0 skipped) | All 146 preserved prior tests + 9 Phase 8A.1 integrity tests (`phase8a1.test.ts`) + 7 Phase 8B test suites (`phase8b.test.ts`) covering all 27 PDFs, 32 executable / 64 planned boundary, positive + negative grading for all 32 tasks, and multi-attempt isolation |
| Production Build | `bun run build` | **Passed** | Clean Vite production bundle |
| Playwright E2E | `bun run test:e2e` | **37 / 37 passed** (13 specs, 0 fail, 0 skipped) | All 32 preserved prior E2E tests + 5 new Phase 8B E2E tests (`phase-08b-task-mode-transactions.spec.ts`) covering INC, EXP, AR, AP higher-risk workflows & lifecycle integrity |
| Visual Inspection | Headless Chromium `1440×900` | **5 screenshots verified, 0 console/page errors** | `docs/screenshots/phase-08b/01`–`05` inspected pixel-by-pixel |

---

## 2. Higher-Risk Workflows Exercised End-to-End in Real Browser Controls (`tests/e2e/phase-08b-task-mode-transactions.spec.ts`)

| Higher-Risk Workflow | Task ID | Real Application Controls Exercised | Verified Outcome |
|---|---|---|---|
| Receipt-to-deposit linkage | `INC-03` | `Banking → Trust account → Record deposit` modal selecting `pmt-inc-t05-1042` (`$750`, `11/06/2026`) | `passed_independently`, Undeposited Funds cleared, `$450` balance intact |
| Equal-value receipt distractor | `INC-05` | `RecordDepositModal` showing Check `#2088` (`pmt-inc-unitb-2088`) vs Check `#2099` (`pmt-inc-unita-2099`); selecting `#1042` + `#2088` (`$950`), leaving `#2099` unchecked | `passed_independently`, distractor `#2099` preserved undeposited |
| No-action clarification + Instructor Review | `INC-07` | `TaskModeDrawer` structured fields + `Request instructor review` checkbox -> `Submit for Grading` + Inbox status filter `instructor_review_required` | `instructor_review_required` (never auto-approved as `passed_independently`) |
| Two invoices with distinct property PDFs | `EXP-03` | `RecordBillModal` twice: `MC-321` (`$85`, Sample property, `MC-321.pdf`) + `CC-322` (`$120`, Cedar Court, `CC-322.pdf`) | `passed_independently`, SHA-256 verified on both bills |
| Split unit allocations on single bill | `EXP-04` | `RecordBillModal` with `Add lines` (`MC-323`, `$300`: Unit A `$180` + Unit B `$120`, `MC-323.pdf`) | `passed_independently`, 0 property-level line |
| Attachment-only edit preserving partial payment | `EXP-08` | `BillsPage` -> inspect `bill-exp08-mc101` (`$100` remaining) -> upload `MC-101.pdf` | `passed_independently`, `$50` partial payment & status unchanged |
| Explicit multi-month AR charge allocation | `AR-03` | `ReceivePaymentPage` on `lease-b` (`$500`, `11/08/2026`) explicitly allocating `$300` Oct + `$200` Nov | `passed_independently`, Oct cleared & `$950` Nov open |
| Historical cutoff vs current balance | `AR-07` | Controlled clock `12/03/2026` structured findings (`$450` Nov 30 vs `$0` Dec 3 after `12/02/2026` `pmt-ar07-dec02-450`) | `passed_independently`, zero date mutations |
| Same-surname identity disambiguation | `AR-08` | `ReceivePaymentPage` on `lease-b` (Jordan Carter Unit B, Check `#4418`, `$400`) | `passed_independently`, Alex Carter (`lease-a`, `$600`) untouched |
| Partial AP check payment | `AP-02` | `PayBillsByCheckPage` -> `MC-101` `$50` (`11/12/2026`, Check `#9001`) -> `Prepare payment` -> `Confirm` | `passed_independently`, `Partially paid` with `$100` open |
| Final AP check preserving historical aging | `AP-03` | `PayBillsByCheckPage` -> `MC-101` `$100` (`11/26/2026`, Check `#9002`) -> `Confirm` | `passed_independently`, `$100` open on `11/25/2026`, `$0` on `11/30/2026` |
| Review-only approval proposal (zero payment) | `AP-04` | `PayBillsByCheckPage` -> `CC-201` (`$90`) -> `Prepare payment` -> `Save proposal for approval (no payment)` -> `approvalDecision` | `passed_independently`, `Proposal saved` badge, 0 bank transactions |
| Selective multi-bill payment | `AP-05` | `PayBillsByCheckPage` -> `MC-101` (`$150`) + `MC-102` (`$75`) = `$225` (`11/27/2026`, Check `#9015`), `CC-201` unchecked | `passed_independently`, `CC-201` untouched |
| Overpayment risk clarification | `AP-06` | Structured findings (`$100` remaining, `$50` risk, `hold_request_corrected_authorization`) | `passed_independently`, 0 payments issued |
| Lifecycle, reload, retry & mode isolation | `INC-06`, `EXP-05` | Hint reveal -> `completed_with_help` -> Clean Retry showing prior-assistance banner -> simultaneous switch to `EXP-05` -> `page.reload()` -> Progress Dashboard (`32/96`, `64` planned) -> switch to Live Mode | Complete isolation, zero state leakage, preserved history |

---

## 3. Defects Caught & Fixed During Phase 8B Verification

1. **Nullable `depositAmount` check on real UI check payments (`src/taskMode/families/apTasks.ts`)**: `payBillsByCheck()` sets `depositAmount: null` on check bank transactions, whereas `AP-01` checked `linkedTx.depositAmount === 0`. Fixed to `(linkedTx.depositAmount ?? 0) === 0` so real UI check payments grade accurately.
2. **Reload hydration normalization false positive in state-delta grader (`src/taskMode/engine/stateDelta.ts`)**: Caught by `phase-08a-task-mode-exp01.spec.ts` after `page.reload()` + Live Mode round-trip! `hydrateEnvironmentState()` runs `migrateVendorBill()` on reloaded bills, normalizing omitted `payments` to `[]` and recalculating `Overdue`/`Due` status, causing `stableStringify(initBill) !== stableStringify(currBill)` on untouched bills (`CC-201`, `MC-102`). Fixed by normalizing both `initialBills` and `currentBills` through `migrateVendorBill()` inside `compareVendorBills` and `computeAccountingStateDigest`.
3. **Passed Solo sub-label legibility (`src/pages/task-mode/TaskModeHubPage.tsx`)**: Caught during visual critique of `05-progress-dashboard-phase8b.png` where `{count} 1st-try` visually read as `11st-try`. Updated to `1st-try: {count} · Retry: {count}` and re-verified cleanly in the re-captured screenshot.
