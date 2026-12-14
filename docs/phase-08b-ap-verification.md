# Phase 8B Verification — Managing Accounts Payable (`AP-01` through `AP-08`)

**Skill Family:** `AP` — Managing accounts payable (8 of 8 executable)  
**Source Module:** `src/taskMode/families/apTasks.ts`  
**Unit Test Coverage:** `src/utils/phase8b.test.ts` (positive + negative grading for every task `AP-01..08`)  
**Playwright E2E Coverage:** `tests/e2e/phase-08b-task-mode-transactions.spec.ts` (`AP-02`, `AP-03`, `AP-04`, `AP-05`, `AP-06`)

---

## 1. Accounting & Control Rules Verified Across `AP-01`–`AP-08`

- **Single & selective check disbursement (`AP-01`, `AP-05`)**: Verifies exact bill settlement (`MC-101` `$150` on `11/12/2026` in `AP-01`; `MC-101` `$150` + `MC-102` `$75` = `$225` on `11/27/2026` in `AP-05` — accepting either 1 consolidated check or 2 separate checks), linked bank register outflows (`paymentAmount`, `(depositAmount ?? 0) === 0`), and strict preservation of unapproved bills (`MC-102` in `AP-01`; `CC-201` `$90` in `AP-05`).
- **Partial & final payment history + historical aging (`AP-02`, `AP-03`)**:
  - `AP-02` verifies `$50` partial check on `11/12/2026`, `Partially paid` status, and `$100` remaining balance.
  - `AP-03` verifies preserving the prior `11/12/2026` `$50` payment record alongside the new `11/26/2026` `$100` final check (`2` payments total, `Paid` status, `$0` remaining) AND independently runs `computeUnpaidBillsAsOf(..., '11/25/2026')` to confirm historical aging before the final payment still reports **`$100.00` open** (while `11/30/2026` reports `$0.00`).
- **Review-only payment preparation without disbursement (`AP-04`)**:
  - In `PayBillsByCheckPage.tsx`, selecting `CC-201 ($90)` -> `Prepare payment` -> **`Save proposal for approval (no payment)`** captures a `PaymentProposalEvidence` snapshot bound to `(attemptId, namespace)` in `useTaskModeStore` **without calling `payBillsByCheck()`**.
  - Grader verifies proposal target (`CC-201`, `Sample vendor`, `$90.00`, Trust account), structured confirmation `approvalDecision='prepared_awaiting_pam_approval'`, **zero bank transactions**, **zero bill payment records**, and `CC-201` remaining `$90` unpaid.
- **Overpayment, duplicate check & vendor approval scope controls (`AP-06`, `AP-07`, `AP-08`)**: Rejects issuing payments when the request exceeds remaining balance (`$150` request vs `$100` open -> `$50` risk in `AP-06`), when `MC-101` is already paid (`11/12/2026`, Check `#9012`, `btx-ap-mc101-9012` in `AP-07`), or when summarizing open contractor invoices (`$75` overdue `MC-102` + `$240` current `MC-325` = `$315`, excluding paid `MC-101` and Buildium vendor bill in `AP-08`).

---

## 2. Task-by-Task Verification Matrix

| Task ID | Scenario Version | Controlled Clock | Source PDF(s) | Objective Acceptance Criteria | Positive Test | Negative Test(s) |
|---|---|---|---|---|---|---|
| **AP-01** | `1.0.0` | `11/30/2026` | `AP-01-Payment-Approval-MC101.pdf` | 1 `$150.00` check dated `11/12/2026` from `acct-rent` settling `MC-101` (`Paid`, `$0` remaining) with linked bank transaction; `MC-102` (`$75`) stays unpaid | Passed (`phase8b.test.ts`) | Paying `MC-102` or wrong bank account rejected |
| **AP-02** | `1.0.0` | `11/30/2026` | `AP-02-Partial-Approval-MC101-50.pdf` | 1 `$50.00` partial check dated `11/12/2026` on `MC-101` -> `Partially paid` status, `$100.00` remaining, linked `$50` bank outflow | Passed (Unit + Playwright E2E) | Paying full `$150` (marking `Paid`) rejected |
| **AP-03** | `1.0.0` | `11/30/2026` | `AP-03-Final-Approval-MC101-100.pdf` | 2 preserved payments (`$50` on `11/12` + `$100` on `11/26`) settling `MC-101` to `Paid` (`$0`); historical aging as of `11/25/2026` still shows `$100.00` open (`$0` on `11/30`) | Passed (Unit + Playwright E2E) | Backdating final payment to `11/20/2026` (destroying Nov 25 aging) rejected |
| **AP-04** | `1.0.0` | `11/30/2026` | `AP-04-Approval-Request-CC201.pdf` | `PaymentProposalEvidence` captured via `Prepare payment` -> `Save proposal for approval (no payment)` for `CC-201` (`$90.00`) + `approvalDecision='prepared_awaiting_pam_approval'`; **0 bank transactions**, `CC-201` stays unpaid | Passed (Unit + Playwright E2E + Screenshot `03`) | Releasing payment / posting bank transaction rejected |
| **AP-05** | `1.0.0` | `11/30/2026` | `AP-05-Approved-Schedule-Nov27.pdf` | `MC-101` (`$150`) + `MC-102` (`$75`) settled on `11/27/2026` (`$225` total outflow, consolidated or 2 checks); `CC-201` (`$90`) stays completely unpaid | Passed (Unit + Playwright E2E) | Paying unapproved `CC-201` rejected |
| **AP-06** | `1.0.0` | `11/30/2026` | `AP-06-Vendor-Request-MC101-150.pdf` | Structured fields: `remainingBalance='100'`, `overpaymentRiskAmount='50'`, `recommendedAction='hold_request_corrected_authorization'`; zero payment issued | Passed (Unit + Playwright E2E) | Issuing `$150` or `$100` payment rejected |
| **AP-07** | `1.0.0` | `11/30/2026` | `AP-07-Vendor-Unpaid-Inquiry-MC101.pdf` | Structured fields: `paidBillRef='MC-101'`, `paidDate='11/12/2026'`, `checkReference='9012'`, `bankTransactionId='btx-ap-mc101-9012'`; zero duplicate checks | Passed (`phase8b.test.ts`) | Issuing duplicate check rejected |
| **AP-08** | `1.0.0` | `11/30/2026` | `AP-08-Vendor-Approval-Packet-Summary.pdf` | Structured fields: `openRelevantBills=['MC-102','MC-325']`, `overdueAmount='75'`, `currentAmount='240'`, `totalOpenRelevant='315'`; excludes paid `MC-101` and Buildium vendor bill; zero payments | Passed (`phase8b.test.ts`) | Including paid `MC-101` or unrelated vendor rejected |
