# Phase 8B Verification — Managing Accounts Receivable (`AR-01` through `AR-08`)

**Skill Family:** `AR` — Managing accounts receivable (8 of 8 executable)  
**Source Module:** `src/taskMode/families/arTasks.ts`  
**Unit Test Coverage:** `src/utils/phase8b.test.ts` (positive + negative grading for every task `AR-01..08`)  
**Playwright E2E Coverage:** `tests/e2e/phase-08b-task-mode-transactions.spec.ts` (`AR-03`, `AR-07`, `AR-08`)

---

## 1. Accounting Integrity Rules Verified Across `AR-01`–`AR-08`

- **Charge-level allocation verification (`AR-02`, `AR-03`)**: Verifies explicit `chargeAllocations` via `computeLeaseChargeReceivables()` so `AR-03` clears the `$300` October charge (`chg-ar03-unitb-oct`) and leaves exactly `$950` remaining on the `$1,150` November charge (`chg-ar03-unitb-nov`).
- **Historical as-of cutoff integrity (`AR-07`)**: Runs on a controlled scenario clock of `12/03/2026` where `TRAINING-05` had `$450` open as of `11/30/2026` and received the final `$450` check (`pmt-ar07-dec02-450`) on `12/02/2026` — confirming historical cutoff balance (`$450`) vs current balance (`$0`) without mutating dates.
- **Credit balance vs debt accuracy (`AR-06`)**: Distinguishes a `-$100` tenant credit overpayment (`$1,200` paid against `$1,100` charge) from receivable debt and forbids issuing unapproved refunds or collection actions.
- **Same-surname identity disambiguation (`AR-08`)**: Enforces exact lease ID routing (`lease-b` for Jordan Carter, Unit B, Check `#4418`, leaving `$200` balance) while leaving same-surname distractor Alex Carter (`lease-a`, Unit A, `$600` balance) completely untouched.

---

## 2. Task-by-Task Verification Matrix

| Task ID | Scenario Version | Controlled Clock | Source PDF(s) | Objective Acceptance Criteria | Positive Test | Negative Test(s) |
|---|---|---|---|---|---|---|
| **AR-01** | `1.0.0` | `11/30/2026` | None (live ledger) | Structured fields: `chargeEntryId='chg-ar-t05-nov'`, `paymentEntryId='pmt-ar-t05-1042'`, `outstandingBalance='450'`; zero ledger mutations | Passed (`phase8b.test.ts`) | Wrong balance or mutating ledger rejected |
| **AR-02** | `1.0.0` | `11/30/2026` | `TRAINING-05-Final-Check-1098.pdf` | 1 `$450.00` receipt dated `11/20/2026` on `lease-training-05` allocated to `chg-ar-t05-nov`; `$0.00` open balance; prior `$750` receipt preserved | Passed (`phase8b.test.ts`) | Wrong lease or duplicate receipt rejected |
| **AR-03** | `1.0.0` | `11/30/2026` | `Unit-B-Allocation-Instruction-Nov08.pdf` | 1 `$500.00` receipt dated `11/08/2026` on `lease-b` with `chargeAllocations`: `$300` to `chg-ar03-unitb-oct` (`$0` open) + `$200` to `chg-ar03-unitb-nov` (`$950` open) | Passed (Unit + Playwright E2E) | Misallocating `$500` entirely to November rejected |
| **AR-04** | `1.0.0` | `11/30/2026` | None (live ledger) | Structured fields: `delinquentLeases=['lease-b','lease-training-05']`, `totalDelinquentAmount='650'`, `cutoffDate='11/30/2026'`; Unit A (`$0`) excluded; zero tenant messages/mutations | Passed (`phase8b.test.ts`) | Including `$0` Unit A or contacting tenants rejected |
| **AR-05** | `1.0.0` | `11/30/2026` | `TRAINING-05-Remittance-Claim-1200.pdf` | Structured fields: `recordedReceiptAmount='750'`, `discrepancyAmount='450'`, `recommendedAction='request_payment_proof_no_post'`; zero unsupported receipts posted | Passed (`phase8b.test.ts`) | Posting unsupported `$450` receipt rejected |
| **AR-06** | `1.0.0` | `11/30/2026` | None (live ledger) | Structured fields: `balanceInterpretation='tenant_credit_overpayment'`, `creditAmount='100'`, `recommendedAction='no_collection_no_refund'`; zero mutations | Passed (`phase8b.test.ts`) | Treating credit as debt or issuing refund rejected |
| **AR-07** | `1.0.0` | `12/03/2026` | `TRAINING-05-Dec02-Check-1120.pdf` | Structured fields: `nov30Balance='450'`, `currentDec03Balance='0'`, `subsequentPaymentDate='12/02/2026'`, `subsequentPaymentId='pmt-ar07-dec02-450'`; zero mutations | Passed (Unit + Playwright E2E) | Reporting `$0` at Nov 30 cutoff rejected |
| **AR-08** | `1.0.0` | `11/30/2026` | `Carter-Unit-B-Check-4418.pdf` | 1 `$400.00` Check `#4418` receipt dated `11/16/2026` on `lease-b` (Jordan Carter Unit B -> `$200` balance); Alex Carter (`lease-a`, `$600`) completely untouched | Passed (Unit + Playwright E2E) | Posting payment to same-surname distractor `lease-a` rejected |
