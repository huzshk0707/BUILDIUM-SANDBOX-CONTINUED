# Phase 6 Dataset Reconciliation Report — Sanitized Portfolio Snapshot (December 2026)

**Archive:** `samples/sandbox-data/post-workflows-2026-12-13-sandbox.zip` (`huzshk0707/BUILDIUM-TUTORIAL` `PR #15` @ `bdca17d64573f1508b191f07f7569633235d3468`)  
**SHA-256:** `0cda5a5dfd82cc4a729a12396a52252c8a6b90c87feac18080c97b2059cb52f3`  
**Importer:** `src/utils/portfolioDatasetImporter.ts` (`importVersion: '2026.12.13-p6.0'`)  
**Totals verified programmatically:** **52 tables / 3,810 rows** (`DATASET_PROVENANCE.expectedTableCount === 52`, `expectedRowCount === 3810`, `validationReport.ok === true`).

---

## 1. Phase 6 Table Promotions & Honest Preservation Rules

Every remaining non-report table from the December 2026 snapshot has been promoted into `Portfolio 2026` (`portfolio-2026-12`) with strict zero-fabrication semantics:

| Table | Rows | Phase 6 Destination | Exact Fidelity & Zero-Fabrication Handling |
|---|---:|---|---|
| `email-drafts.csv` | 1 | `seedData.emailDrafts` (`Communication → Emails → Drafts`) | `EM-b99179a6aae2` promoted as `isImportedObservation: true` (read-only). Preserves `list_display: "[redacted text]"`, `last_edited: "2026-12-09"`, `recipient_selection: "unknown"`, `attachments: "unknown"`. Never invents body, recipient emails, or attachments; store rejects edits/deletions. |
| `announcements.csv` | 1 | `seedData.announcements` (`Communication → Announcements`) | `AN-EXPORT-001` promoted as read-only observation preserving `display_label: "[redacted title]"`, `created_date: "2026-12-03"`, `expiration_date: "unknown"`, `status: "Current"`. |
| `resident-center-contacts.csv` | 2 | `seedData.residentCenterContacts` (`Communication → Resident Center settings`) | `RC-EXPORT-001` and `RC-EXPORT-002` promoted with `category: "Utilities"` and zero fabricated phone numbers/emails. |
| `payment-coupon-fixtures.csv` | 40 | `seedData.paymentCouponFixtures` (`Settings → Import data`) | All 40 rows preserved with exact `payment_amount` (e.g., `$785`, `$800`, `$1,200`, `$250`, `$900`) and `frequency: "Monthly"`. The **20 rows** with blank `property_id`, `unit_id`, and `lease_id` are preserved strictly as `null` (never backfilled). |
| `configuration-observations.csv` | 4 | `seedData.configurationObservations` (`Settings → Application settings`) | Exact `feature`, `observed_status`, and `note` preserved verbatim: `Analytics Hub` (`blocked` — `"Upgrade to unlock data and insights!"`), `Reports › Report settings` (`viewed`), `Staff session` (`verified`), `Trial banner` (`verified`). |
| `staff-roles.csv` | 10 | `seedData.staffRoles` (`Settings → User roles`) | All 10 roles preserved. `Accounts Payable Specialist` preserves `permissionSummaryUnknown: true` (`Unknown (not observed in snapshot)`); the other 9 roles preserve their exact observed permission summaries verbatim. |
| `staff.csv` | 5 | `seedData.staffMembers` (`Settings → Users`) | Explicitly tagged as imported identity aliases (`isVerifiedActiveUser: false`, `Not verified active users`) and separated from local training staff. |
| `file-metadata.csv` | 1 | `seedData.propertyFiles` (`Files → All files`) | `F-9d7e7c22f860` (`TRAINING-FILES-014.txt`) preserved as `isMetadataOnlySnapshot: true`, `sharedWithOwners: false`, `sharedWithTenants: false`. Preview/download fail closed; sharing toggles and email attachment are blocked because no binary bytes exist in the CSV snapshot. |
| `esignature-documents.csv` | 0 | `Files → eSignature documents` | Explicitly preserved as `0` rows — zero synthetic eSignature packets or events created. |

---

## 2. Full 52-Table Reconciliation Accounting

| Category | Tables | Rows | Runtime Status in `Portfolio 2026` |
|---|---:|---:|---|
| Core Rental & Leasing (`properties`, `units`, `rental-owners`, `ownership-links`, `tenants`, `leases`, `lease-tenants`, `listings`, `vacancies`, `prospects`, `applicants`, `draft-leases`, `renewal-offers`, `move-outs`) | 14 | 296 | Promoted live in Phase 4.1/4.2; blank `year_built`, unlinked owners/bank accounts/managers, and `Unknown` occupancy preserved without invention |
| Banking & Accounting (`bank-accounts`, `bank-transactions`, `reconciliations`, `vendors`, `vendor-bills` + unpaid/paid accounting tables) | 9 | 212 | Promoted in Phase 4.1/4.2/5; 18 incomplete `vendor-bills` rows preserved as non-posting observations with `billDate: undefined`, `propertyId: undefined`, `unitId: undefined` (never silently dated or assigned to `properties[0]`) |
| Maintenance, Tasks & Projects (`tasks`, `incoming-requests`, `projects`, `task-project-links`, `work-orders`) | 5 | 31 | Promoted in Phase 5 + hardened in Phase 5.1 (`rawObserved*` preserved; unknown statuses/types/priorities remain `'Unknown'` rather than defaulting to `To do`/`New`/`Normal`) |
| Communication, Files, Roles & Settings (`email-drafts`, `announcements`, `resident-center-contacts`, `payment-coupon-fixtures`, `configuration-observations`, `staff`, `staff-roles`, `file-metadata`, `esignature-documents`, `community-calendar-events` / metadata tables) | 11 | 67 | Promoted in Phase 6 as honest read-only observations with zero fabricated content |
| Captured Trial Reports (`13` immutable CSV snapshot reports) | 13 | 3,204 | Deeply frozen under `capturedReports` (`Reports → Captured trial snapshots`), strictly separated from live dynamic financial & Open Tasks reports |
| **Total** | **52** | **3,810** | **100% reconciled — zero dropped rows, zero silent defaults** |
