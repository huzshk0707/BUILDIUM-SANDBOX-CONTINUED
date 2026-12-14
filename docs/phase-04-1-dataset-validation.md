# Phase 4.1 — December 2026 Sanitized Dataset Validation Report

**Archive:** `post-workflows-2026-12-13-sandbox.zip`  
**SHA-256:** `0cda5a5dfd82cc4a729a12396a52252c8a6b90c87feac18080c97b2059cb52f3`  
**Importer:** `src/utils/portfolioDatasetImporter.ts` (`importSanitizedPortfolioSnapshot`)  
**Automated test:** `src/utils/phase41.test.ts` (`PASS`)

---

## 1. Summary Validation Metrics

| Metric | Expected (Archive) | Validated (Importer) | Status |
|---|---:|---:|---|
| Data CSV tables classified | 52 | 52 | PASS |
| Total data rows across 52 tables | 3,810 | 3,810 | PASS |
| Duplicate primary keys across all 52 tables | 0 | 0 | PASS |
| Blocking validation errors | 0 | 0 | PASS |
| Manifest entries recorded | 71 | 71 | PASS |
| Data dictionary rows recorded | 428 | 428 | PASS |
| Idempotent repeated import | Identical IDs & counts | Verified | PASS |
| Read-only `normalizedSource` & `capturedReports` frozen | `Object.isFrozen === true` | Verified | PASS |

---

## 2. Classification Breakdown (All 52 Tables)

| Classification Category | Table Count | Tables Included |
|---|---:|---|
| `lookup-master` | 10 | `properties`, `units`, `rental-owners`, `tenants`, `vendors`, `bank-accounts`, `chart-of-accounts`, `staff-identity-aliases`, `staff-roles`, `report-catalog` |
| `relationship` | 5 | `ownership-links`, `lease-participants`, `draft-applicant-links`, `incoming-request-membership`, `task-project-links` |
| `operational-observation` | 19 | `leases`, `draft-leases`, `listings`, `prospects`, `applicants`, `renewals-not-started`, `renewal-offers`, `accepted-offers`, `move-outs`, `move-ins`, `vacancies`, `file-metadata`, `esignature-documents`, `tasks`, `projects`, `work-orders`, `email-drafts`, `announcements`, `resident-center-contacts` |
| `financial-event` | 6 | `bank-transactions`, `bank-reconciliations`, `bills`, `tenant-ledger-entries`, `recurring-transactions`, `payment-coupon-fixtures` |
| `financial-report-observation` *(read-only, never posted)* | 11 | `report-runs`, `general-ledger-lines`, `general-ledger-account-totals`, `financial-report-postings`, `balance-sheet-report-lines`, `cash-flow-display-totals`, `report-owner-statements`, `report-rent-roll`, `report-delinquent-tenants`, `report-unpaid-bills`, `report-open-tasks` |
| `configuration-observation` | 1 | `report-settings` |
| **Total** | **52** | **3,810 rows** |

---

## 3. Verified Core Entity Counts & Unknown-Value Preservation

| Entity / Check | Count | Integrity Verification |
|---|---:|---|
| Properties | 15 | 10 linked via `ownership-links.csv`; **5 unlinked preserved as `ownerId: undefined`** |
| Units | 46 | 23 Occupied, 22 Vacant, **1 Unknown occupancy preserved as `'Unknown'`** |
| Active / Past / Future Leases | 24 | Mapped with explicit `tenantIds` from `lease-participants.csv` |
| Draft Leases | 9 | Unsigned drafts mapped with explicit `applicantIds` from `draft-applicant-links.csv` |
| Tenants | 27 | Preserved verbatim |
| Rental Owners | 7 | Linked via `ownership-links.csv` (10 links); non-blocking export alias warning preserved without fabricating parent owner rows |
| Applicants | 11 | **All 11 sanitized export rows preserved** (documented 10 UI visible / 11 export discrepancy) |
| Prospects | 18 | Preserved verbatim |
| Renewal Offers / Move-Outs | 1 / 1 | Mapped cleanly with Buildium status taxonomy |
| Bank Accounts / Reconciliations | 11 / 2 | Preserved without fabricating synthetic transactions |
| Vendors / Bills | 33 / 18 | Exact observed statuses preserved |
| Live `bankTransactions` mapped | 4 | **Strictly only the 4 explicit bank register rows** — `2,458` GL lines remain strictly read-only |
| Read-Only `report-runs` / GL Lines | 13 / 2,458 | Exposed strictly under `Reports → Captured trial snapshots (13)` |
| File Metadata (`TRAINING-FILES-014.txt`) | 1 | Marked `isMetadataOnlySnapshot: true` (`artifactId: undefined`); fails closed honestly on Download/View |
