# Phase 5 Sanitized Dataset Integration — December 2026 Operational Tables

**Dataset source:** `BUILDIUM-TUTORIAL` PR #15 (`bdca17d64573f1508b191f07f7569633235d3468`), `samples/sandbox-data/post-workflows-2026-12-13-sandbox.zip` (`SHA-256: 0cda5a5dfd82cc4a729a12396a52252c8a6b90c87feac18080c97b2059cb52f3`, 52 CSV tables / 3,810 rows).  
**Importer module:** `src/utils/portfolioDatasetImporter.ts`  
**Environment namespace:** `portfolio-2026-12` (`Portfolio 2026` toggle — strictly isolated from `live`, `practice`, and future `task-attempt:*` environments).

---

## 1. Phase 5 Operational Tables Promoted From Staging to Live Store

Previously staged as read-only metadata during Phase 4.1, the following **8 operational Phase 5 tables** are hydrated into the writable `portfolio-2026-12` exploration state (`PortfolioImportResult.seedData`) with exact foreign-key resolution, explicit unknown-value handling, and zero fabricated fields:

| CSV Table | Row Count | Hydrated Store Field | Key Integrity Rules Enforced |
|---|---:|---|---|
| `tasks.csv` | **22** | `state.tasks` | Preserves original task IDs, exact `taskType`, `status`, `priority` (preserving unknown/unsupported tokens as `'Unknown'` with raw observed metadata rather than inventing defaults), `dueDate` (blank when empty), `propertyId`, `unitId`, `assigneeId`, and `trainingReference` |
| `incoming-request-membership.csv` | **3** | `task.inIncomingQueue` | Explicitly sets `inIncomingQueue: true` **only** for the 3 verified incoming-request rows; `MAINT-015` remains `inIncomingQueue: false` matching Buildium's observed queue split |
| `projects.csv` | **1** | `state.projects` | Hydrates `Juniper Supply Check [TRAINING]` linked to `Juniper Workshop [TRAINING]` (`status` preserved without coercing unknown states) |
| `task-project-links.csv` | **1** | `state.taskProjectLinks` | Links `TASK-016` (`TK-f7002095e5db`) to `Juniper Supply Check [TRAINING]` (`PJ-f86915bd0de6`) via explicit IDs (`MAINT-015` unlinked) |
| `work-orders.csv` | **4** | `state.workOrders` | Resolves `taskId`, `propertyId`, `unitId`, `vendorId`, `status` (unknown values kept as `'Unknown'`), `priority`, `dueDate`, and `estimatedAmount` without auto-creating bills |
| `vendors.csv` | **33** | `state.vendors` | Hydrates all 33 vendors (including `Juniper Test Repairs [TRAINING]` with blank email/phone/insurance preserved — never fabricated) into the shared Maintenance + Accounting vendor registry |
| `staff-identity-aliases.csv` | **5** | `state.staffMembers` | Preserves all 5 anonymized staff alias observations (`Sample staff 8E38A`, `847AB`, `EEF94`, `47ED7`, `D397A`) explicitly flagged as `isImportedAlias: true`, `isActive: false`, `isCurrentUser: false`, `verificationStatus: 'alias-observation'` — NEVER treated as verified active users or assigned invented roles/permissions |
| `staff-roles.csv` | **10** | `state.staffRoles` | Preserves all 10 observed staff role records verbatim (preserving `visible_permission_summary: 'unknown'` on `Accounts Payable Specialist` as `permissionSummaryUnknown: true`) |

---

## 2. Read-Only Captured Report Snapshot Preservation

- **`report-open-tasks.csv` (22 rows):** Remains strictly in the frozen, read-only `capturedReports` snapshot (`openTasksReportRowCount: 22`) alongside the other 12 captured trial reports (`13` captured snapshots total).
- **Live Open Tasks Report Independence:** Running `Reports → Open tasks` inside the `Portfolio 2026` environment executes `computeOpenTasksReport()` against the **live hydrated `state.tasks`, `state.workOrders`, `state.projects`, and `state.vendors`** — never reading from `report-open-tasks.csv`.
- **Verified Juniper Tie-Out:** In `Portfolio 2026`, running `Reports → Open tasks` filtered to `Juniper Workshop [TRAINING]` dynamically returns exact **`2 matches`** (`[TRAINING] MAINT-015 | [redacted text]` with vendor `Juniper Test Repairs [TRAINING]` and `[TRAINING] TASK-016 | [redacted text]` with due date `12/15/2026` and project `Juniper Supply Check [TRAINING]`), independently confirming parity with the captured Buildium trial evidence. In controlled Practice Mode and Live Mode walkthrough fixtures, the full non-redacted tutorial subjects (`[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch` and `[TRAINING] TASK-016 | Juniper Unit 2 supply checklist`) are used.

---

## 3. Preserved Phase 4.2 Data Integrity Invariants (Reconciled with `phase-04-2-dataset-integrity-gate.md`)

Promoting Phase 5 operational tables did not relax any Phase 4.2 integrity rule:
- **18 Imported Bills (`bills.csv`) Remain Incomplete, Non-Posting Observations:** Source `bills.csv` does not include an original bill date, property allocation, unit allocation, or GL expense account. Accordingly, all 18 imported rows are preserved strictly as non-posting observations (`date: ''`, `billDateUnknown: true`, `propertyAccountUnknown: true`, `lineItems: []`, `isIncompleteObservation: true`). They are NEVER assigned fabricated bill dates, NEVER defaulted to `properties[0]`, NEVER posted to live accounting reports, and NEVER eligible for live bill payment until complete accounting allocation exists.
- **`capturedReports`, `normalizedSource`, and `futurePhaseStaging`** remain deeply frozen (`Object.freeze`) and strictly separated from live writable mutations.
- **Environment Isolation:** Switching between `Live Mode`, `Practice Mode`, and `Portfolio 2026` isolates both `localStorage` and IndexedDB namespaces via monotonic `environmentSwitchToken` guards, leaving `Live Mode` completely untouched.
