# Phase 8B Verification — Recording & Managing Income (`INC-01` through `INC-08`)

**Skill Family:** `INC` — Recording and managing income (8 of 8 executable)  
**Source Module:** `src/taskMode/families/incomeTasks.ts`  
**Unit Test Coverage:** `src/utils/phase8b.test.ts` (positive + negative grading for every task `INC-01..08`)  
**Playwright E2E Coverage:** `tests/e2e/phase-08b-task-mode-transactions.spec.ts` (`INC-03`, `INC-05`, `INC-06`, `INC-07`)

---

## 1. Accounting Integrity Rules Verified Across `INC-01`–`INC-08`

- **Charge vs Receipt vs Deposit separation**: Rent charges create AR (`$1,200` on `11/01/2026`), tenant receipts reduce AR and increase Undeposited Funds (`$750` on `11/05/2026`, leaving `$450` due), and bank deposits reclassify Undeposited Funds into Trust Cash (`$750` on `11/06/2026`) with **zero duplicate rental income** and **unchanged tenant balance**.
- **Equal-value distractor identity (`INC-05`)**: Deposit linkage is verified by exact `paymentTransactionIds` (`pmt-inc-t05-1042` + `pmt-inc-unitb-2088`), NOT merely by dollar sum (`$950`), rejecting selection of equal-value distractor Check `#2099` (`pmt-inc-unita-2099`, `$200`).
- **No-mutation duplicate & ambiguity controls (`INC-06`, `INC-07`, `INC-08`)**: Duplicate check forwarding and unreferenced multi-lease checks require zero ledger/deposit mutations and structured identification of the exact conflicting/existing records.

---

## 2. Task-by-Task Verification Matrix

| Task ID | Scenario Version | Controlled Clock | Source PDF(s) | Objective Acceptance Criteria | Positive Test | Negative Test(s) |
|---|---|---|---|---|---|---|
| **INC-01** | `1.0.0` | `11/30/2026` | None (fixed rental terms) | Exactly 1 `$1,200.00` Rent Income charge dated `11/01/2026` on `lease-training-05`; 0 payments, 0 deposits, `$1,200` ending balance | Passed (`phase8b.test.ts`) | Duplicate charge / posting payment rejected |
| **INC-02** | `1.0.0` | `11/30/2026` | `TRAINING-05-Check-Stub-1042.pdf` | 1 `$750.00` Check `#1042` receipt dated `11/05/2026` on `lease-training-05`; `$450.00` open balance; `$750.00` remains in Undeposited Funds (no deposit) | Passed (`phase8b.test.ts`) | Premature deposit or wrong lease rejected |
| **INC-03** | `1.0.0` | `11/30/2026` | `TRAINING-05-Deposit-Slip-Nov06.pdf` | 1 Trust (`acct-trust`) deposit dated `11/06/2026` for `$750.00` linked directly to `pmt-inc-t05-1042`; `depositId` set; Undeposited Funds cleared; `$450` balance untouched | Passed (Unit + Playwright E2E) | Wrong bank account (`acct-rent`) or duplicate receipt rejected |
| **INC-04** | `1.0.0` | `11/30/2026` | `Unit-A-Rent-Receipt-Nov03.pdf` | `$1,100.00` Nov 1 Rent Income charge + `$1,100.00` Nov 3 receipt on `lease-a`; `$0.00` balance on Unit A; `lease-b` completely untouched | Passed (`phase8b.test.ts`) | Mutating Unit B rejected |
| **INC-05** | `1.0.0` | `11/30/2026` | `Trust-Deposit-Slip-Nov06-950.pdf` | 1 Trust deposit dated `11/06/2026` for `$950.00` selecting exact receipt IDs `[pmt-inc-t05-1042, pmt-inc-unitb-2088]`; equal-value `$200` distractor `pmt-inc-unita-2099` (#2099) stays undeposited | Passed (Unit + Playwright E2E + Screenshot `02`) | Substituting equal-value `$200` Check `#2099` rejected |
| **INC-06** | `1.0.0` | `11/30/2026` | `Forwarded-Check-1042-Duplicate.pdf` | Structured fields: `duplicateDecision='duplicate_no_post'`, `existingReceiptId='pmt-inc-t05-1042'`, `existingPaymentDate='11/05/2026'`, `existingCheckRef='1042'`; zero ledger/deposit mutations | Passed (Unit + Playwright E2E) | Posting duplicate `$750` payment rejected |
| **INC-07** | `1.0.0` | `11/30/2026` | `Unreferenced-Check-3011-900.pdf` | Structured fields: `clarificationAction='hold_and_clarify_lease_split'`, `ambiguousLeases=['lease-a','lease-b']`, `checkReference='3011'`; zero mutations; instructor review checkbox yields `instructor_review_required` (never auto-approved) | Passed (Unit + Playwright E2E + Screenshot `04`) | Guessing lease / posting payment rejected |
| **INC-08** | `1.0.0` | `11/30/2026` | `TRAINING-05-Rent-Trace-Summary.pdf` | Structured fields: `chargeEntryId='chg-inc-t05-nov'`, `receiptEntryId='pmt-inc-t05-1042'`, `bankDepositId='dep-inc08-trust-750'`, `remainingBalance='450'`, `depositCreatesSecondIncome=false`; zero mutations | Passed (`phase8b.test.ts`) | Claiming deposit adds second rent income (`true`) rejected |
