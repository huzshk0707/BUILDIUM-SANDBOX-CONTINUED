# Phase 4.1 — Rental Workflow Corrections, CI Regression Repair & Visual Alignment

**Application repository:** `huzshk0707/BUILD-GIT-SANDBOX` (`main`)  
**Starting baseline:** `7eb9beae17cb87b748c2e33313da4b27ef392bcc`  
**Reference authority:** `huzshk0707/BUILDIUM-TUTORIAL` (`main` @ `bf15d8b` + PRs #1–#15 through `bdca17d64573f1508b191f07f7569633235d3468`: 20 numbered lessons, 2 additional lease lifecycle walkthroughs, 296 screenshots, 4 videos, and sanitized dataset archive `post-workflows-2026-12-13-sandbox.zip`)

---

## 1. Root Cause & Repair of Failed GitHub CI Run `49111732780`

**Failing test:** `tests/e2e/phase-03-accounting-reports-packets-reconciliation.spec.ts:270` (`Owner Portal Documents` expected `Shared Reports`, actual `"No shared reports have been delivered to this owner yet."`).

### Actual Root Cause (Two Coupled Defects)
1. **Asynchronous `BatchedReportWizard` race in E2E harness:** After clicking `Create report`, `BatchedReportWizard` runs asynchronous `pdf-lib` PDF generation + IndexedDB writes before committing the new Cedar Court batch to Zustand state and closing the wizard. The test clicked `Preview` on the first existing batch row (`batchedReports[0]`) without waiting for the wizard to close or targeting the Cedar Court batch explicitly (`prop-cedar-court`). Under GitHub Actions production-preview timing, `batchedReports[0]` could resolve to the earlier `Sample property` batch (`owner-sample-seeded`) instead of `Cedar Court [TRAINING]` (`owner-packet-test`), so sharing delivered to `Seeded test owner` rather than `Packet Test Owner [TRAINING]`.
2. **False-positive `rentals.owner-detail.files-table` assertion:** In `src/pages/rentals/RentalOwnerDetailPage.tsx`, `data-testid="rentals.owner-detail.files-table"` was placed on the outer `<section>` element containing the heading `Shared Reports (0)` instead of on the `<table>` element itself. Consequently, `toContainText('Shared Reports')` passed even when zero rows existed for `Packet Test Owner [TRAINING]`.

### Surgical Repair (Zero Weakening of Authorization or Document Immutability)
- `src/pages/rentals/RentalOwnerDetailPage.tsx`: Moved `data-testid="rentals.owner-detail.files-table"` onto the `<table>` element (with per-row `data-testid="rentals.owner-detail.files-row.<id>"`) and lowercased the empty-state copy so empty tables can never false-positive against `"Shared Reports"`.
- `src/components/domain/reports/BatchedReportsSection.tsx`: Added `data-property-ids={batch.propertyIds.join(',')}` on batched report table rows.
- `tests/e2e/phase-03-accounting-reports-packets-reconciliation.spec.ts`: Explicitly waits for `reports.batched.wizard` to hide and targets `tr[data-property-ids="prop-cedar-court"]` deterministically before Preview, Share, Owner Portal Documents inspection, reload persistence, and `%PDF-1.4` download verification.
- Strict owner-property authorization, SHA-256 verification, and zero unsafe historical report regeneration remain 100% intact.

---

## 2. Genuine Durable Property File Storage, `Files → All files`, & `FILES-014`

- **Binary persistence (`src/utils/documentBlobStore.ts`):** Added `saveVerifiedBinaryFile`, `loadAndVerifyArtifactBytes`, `formatExactFileSize`, and environment-namespaced IndexedDB keys (`live` unprefixed; non-live `ns::<namespace>::<artifactId>`). Bytes are committed to IndexedDB and SHA-256 hashed **before** any metadata is persisted. IndexedDB write failures throw `ArtifactPersistenceError` and leave zero orphaned metadata. Missing or SHA-256-mismatched artifacts fail closed with clear user-facing errors and never synthesize replacement bytes.
- **Upload File Modal (`src/components/domain/files/UploadFileModal.tsx`):** Recreates Buildium's Lesson 14 `Upload File` dialog (`17-upload-default.png`–`19-file-filled.png`) with drag-and-drop / Browse file input, editable `TITLE`, `CATEGORY` (default `Uncategorized`), `DESCRIPTION`, exact byte size display, plain `Save` (leaving sharing blank), and a safe non-sending training notice for `Save and share`.
- **Property Files tab (`src/pages/rentals/PropertyDetailPage.tsx`):** Displays uploaded files with `TITLE`, `SHARING` (blank when unshared), `CATEGORY`, `SIZE`, `LAST MODIFIED BY`, and row `…` actions (`View`, `Download`, `Delete`).
- **`Files → All files` directory (`src/pages/files/AllFilesPage.tsx`):** Wired on `/files`, `/files/all`, and `/files/all-files` with `Upload account file`, `Manage categories`, `LOCATION` (`All`, `Rental`, `Account`), `CATEGORY`, `UPLOADED`, search, match count, and SHA-256-verified `View`/`Download`/`Delete`.
- **Fixture asset (`public/samples/TRAINING-FILES-014.txt`):** Exact 124 bytes, SHA-256 `78cced8ce7b45674bc6f70326404b09db450665849dd937b2100960e1ba14df2`.

---

## 3. Renewal Offer Status Fidelity & Exact 8 Buildium `Days left` Buckets

- **Initial status corrected (`'Not sent'`):** `GenerateRenewalOffersModal.tsx` saves renewal offers with status `'Not sent'` (never `'Pending'`). Legacy `'Pending'` persisted values migrate safely to `'Not sent'` on hydration in `src/store/useAppStore.ts`.
- **Exact 5 Buildium renewal offer statuses (`src/utils/leasingLifecycle.ts`, `LeaseManagementPage.tsx`):** `Waiting response`, `Not sent`, `Review needed`, `Accepted`, `Declined` — wired in both the `Update offer status` modal and the new `Offer status` filter (`leasing.management.filter.offer-status`).
- **Exact 8 Buildium `Days left` buckets:** `241+ days`, `181-240 days`, `121-180 days`, `91-120 days`, `61-90 days`, `31-60 days`, `0-30 days`, `Expired` (default label `(8) 241+ days, 181-240 days...`, with At-will leases handled gracefully).
- **Juniper Unit 1 renewal acceptance fidelity:** Updating an offer to `'Accepted'` records status on the offer row while keeping `Accepted offers` at `0` and leaving the original Active lease dates and rent untouched across reload.

---

## 4. Applicant/Tenant Identity Isolation, Atomic Validation & Sandbox Boundaries

- **Zero name-matching in `AddLeasePage.tsx`:** Removed all `find((a) => a.name.toLowerCase() === ...)` and `find((t) => t.name.toLowerCase() === ...)` lookups. Draft leases persist explicit `applicantIds`, `cosignerIds`, `tenantIds`, and typed `participants` records. Two same-name applicants (`Alex Morgan`) remain strictly isolated by unique ID across duplicate checks and reopened draft summaries.
- **Atomic validation before record creation (`createLeaseAtomic` + `validateLeaseProposal`):** Strict calendar date parsing (`parseStrictUsDate` rejects `2/30/2026`, `2/29/2026`), `endDate >= startDate`, property/unit ownership check, duplicate draft detection by participant ID, and overlapping active lease checks run **before** any inline applicant, tenant, or lease is committed to Zustand state — leaving zero orphan records on rejection.
- **Explicit sandbox-only preview boundaries:** Clearly labeled in-app notices on `AddLeasePage` (`Signed` lease activation boundary), `LeaseSummaryPage` (`Undo move out` and `Edit lease` non-transfer boundaries), while keeping unsigned `Save` strictly creating Draft leases (`Not sent` / `Not executed`) excluded from Rent Roll.

---

## 5. Matched-Viewport (`1348×926`) Visual Verification

All 12 Phase 4.1 visual verification captures are saved under `docs/screenshots/phase-04-1/`:
- `01-upload-file-modal.png`, `02-property-files-saved.png`, `03-files-all-files-filtered.png`
- `04-renewal-offers-not-sent.png`, `05-update-offer-status-modal.png`, `06-days-left-8-buckets.png`
- `07-add-draft-lease-unsigned.png`, `08-lease-summary-reopened-applicant.png`
- `09-portfolio-2026-properties.png`, `10-portfolio-2026-captured-reports.png`
- `11-owner-portal-shared-reports.png`, `12-practice-catalog-leasing-files.png`

Visual inspection also identified and resolved a bottom-bar spacing adjustment in `PracticeModeBar.tsx` (`right-[254px]`) so the environment switcher clears both `RecordBillModal`'s `Cancel` button and the bottom-right `1 Drafts | + Compose email` dock cleanly.
