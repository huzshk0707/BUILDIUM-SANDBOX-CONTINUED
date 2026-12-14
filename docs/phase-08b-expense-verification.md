# Phase 8B Verification — Recording & Managing Expenses (`EXP-01` through `EXP-08`)

**Skill Family:** `EXP` — Recording and managing expenses (8 of 8 executable)  
**Source Modules:** `src/taskMode/graders/exp01Grader.ts` (`EXP-01`), `src/taskMode/families/expenseTasks.ts` (`EXP-02`–`EXP-08`)  
**Unit Test Coverage:** `src/utils/phase8a.test.ts`, `src/utils/phase8a1.test.ts`, `src/utils/phase8b.test.ts` (positive + negative grading for all 8 tasks)  
**Playwright E2E Coverage:** `tests/e2e/phase-08a-task-mode-exp01.spec.ts` (`EXP-01`), `tests/e2e/phase-08b-task-mode-transactions.spec.ts` (`EXP-03`, `EXP-04`, `EXP-05`, `EXP-08`)

---

## 1. Accounting & Document Integrity Rules Verified Across `EXP-01`–`EXP-08`

- **Original `CC-318.pdf` preservation (`EXP-01`)**: `public/task-assets/EXP-01/CC-318.pdf` remains unmodified (`65,819` bytes, SHA-256 `b40ff4af1fab67b9aaf9f55a2bac22f7d901c306aacdbc2f354b0f9afe10fdfc`).
- **Cryptographic attachment verification**: Every bill recording or attachment task verifies the durable IndexedDB binary payload against the exact expected source PDF SHA-256 — swapping PDFs across buildings (`EXP-03`) or attaching an unrelated file (`EXP-08`) deterministically fails grading.
- **Property-level vs Unit-level coding (`EXP-02`, `EXP-03`, `EXP-04`)**: Enforces exact `propertyId`, `unitId` (`property-level` vs `unit-cedar-1` vs split `unit-a`/`unit-b`), `accountId` (`repairs`), invoice date vs due date (`EXP-06`), and unpaid status (zero payments).
- **Attachment-only mutation guard (`EXP-08`)**: Attaching `MC-101.pdf` to partially paid `bill-exp08-mc101` (`$150` total, `$50` paid, `$100` remaining) uses `allowedAttachmentOnlyBillIds` in `compareCanonicalAccountingState` to verify financial amounts, payments, status, and reference number stay 100% untouched.

---

## 2. Task-by-Task Verification Matrix

| Task ID | Scenario Version | Controlled Clock | Source PDF(s) | Objective Acceptance Criteria | Positive Test | Negative Test(s) |
|---|---|---|---|---|---|---|
| **EXP-01** | `1.0.0` | `11/30/2026` | `CC-318.pdf` *(original planning kit, 65,819 bytes)* | Unpaid `$185.00` Sample vendor Repairs bill `CC-318` (`11/18` due `11/25`) coded to Cedar Court Unit 1 with original `CC-318.pdf` attached + Nov 30 Cedar Court-only Unpaid Bills PDF (`$275.00` total: `CC-318` `$185` 1–30d + `CC-201` `$90` 31–60d) | Passed (Unit + Playwright E2E) | Wrong unit, missing/wrong PDF, All-properties PDF, payment, or modifying `CC-201`/`MC-102` rejected |
| **EXP-02** | `1.0.0` | `11/30/2026` | `MC-320.pdf` | 1 unpaid `$460.00` Sample vendor Repairs bill `MC-320` (`11/08` due `11/22`) coded to `prop-sample` / `property-level` with verified `MC-320.pdf` attached | Passed (`phase8b.test.ts`) | Unit-level (`unit-a`) instead of Property Level rejected |
| **EXP-03** | `1.0.0` | `11/30/2026` | `MC-321.pdf`, `CC-322.pdf` | 2 separate unpaid bills dated `11/09` due `11/23` (`property-level` Repairs): `MC-321` `$85` on `prop-sample` with `MC-321.pdf`, and `CC-322` `$120` on `prop-cedar-court` with `CC-322.pdf` | Passed (Unit + Playwright E2E) | Swapped/cross-property PDF attachment or single merged bill rejected |
| **EXP-04** | `1.0.0` | `11/30/2026` | `MC-323.pdf` | 1 unpaid `$300.00` bill `MC-323` (`11/10` due `11/24`) on `prop-sample` Repairs with 2 unit lines (`unit-a` `$180.00` + `unit-b` `$120.00`), zero property-level line, verified `MC-323.pdf` attached | Passed (Unit + Playwright E2E) | Wrong split (`$150`/`$150`) or duplicate bill rejected |
| **EXP-05** | `1.0.0` | `11/30/2026` | `MC-102-Duplicate-Copy.pdf` | Structured fields: `duplicateDecision='duplicate_do_not_record'`, `existingBillId='bill-exp-mc102'`, `existingBillRef='MC-102'`, `existingBillDate='11/12/2026'`, `existingBillAmount='75'`; zero new bills | Passed (Unit + Playwright E2E) | Recording duplicate `MC-102` bill rejected |
| **EXP-06** | `1.0.0` | `11/30/2026` | `MC-325.pdf` | 1 unpaid `$240.00` bill `MC-325` dated `11/29/2026` due `12/15/2026` (`prop-sample` / `property-level` Repairs) with `MC-325.pdf`; verified in Current (`0` days overdue) bucket as of `11/30/2026` | Passed (`phase8b.test.ts`) | Using due date (`12/15/2026`) as bill date rejected |
| **EXP-07** | `1.0.0` | `11/30/2026` | `MC-326-Address-Conflict.pdf` | Structured fields: `conflictDecision='hold_request_property_confirmation'`, `invoiceRef='MC-326'`, `conflictingProperties=['prop-sample','prop-cedar-court']`; zero mutations | Passed (`phase8b.test.ts`) | Booking bill despite address conflict rejected |
| **EXP-08** | `1.0.0` | `11/30/2026` | `MC-101.pdf` | Verified `MC-101.pdf` attached to existing `bill-exp08-mc101`; `$150` total, `$50` partial payment, `$100` remaining, `Partially paid` status, and bill count preserved intact | Passed (Unit + Playwright E2E) | Altering paid amount/status or attaching wrong file rejected |
