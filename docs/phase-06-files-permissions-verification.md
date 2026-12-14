# Phase 6 Files, Permissions & eSignatures Verification Report (Lesson 18)

**Reference evidence:** `huzshk0707/BUILDIUM-TUTORIAL` `PR #9` (`89664be`), `lessons/18-file-permissions-and-esignatures.md`, `screenshots/files-esignatures/01`–`13`  
**Verification methods:** Pure unit tests (`src/utils/phase6.test.ts`), Playwright E2E test (`tests/e2e/phase-06-comm-files-roles-calendar-settings.spec.ts`), and matched `1348×926` visual inspection.

---

## 1. File Details Viewer & Metadata Integrity

| Verification Item | Observed Buildium Trial Behavior | Sandbox Implementation & Verification | Status |
|---|---|---|---|
| Entry points | Clicking a file title in `Property → Files` or `Files → All files` opens the full-screen File Details Viewer | Wired on both `PropertyDetailPage.tsx` and `AllFilesPage.tsx` (`FileDetailsViewer.tsx`) | PASS |
| Dark header & preview pane | Dark `#313942` header with close `×`, title, size/SHA-256 verification status, and green `Download` button; left gray canvas displaying verified file preview | Verified via SHA-256 readback from IndexedDB (`docs/screenshots/phase-06/07-file-details-viewer-switches-off.png`) | PASS |
| Exact 7 Buildium categories | `Edit` mode category selector contains strictly: `Applicant File`, `Bill Files`, `eSignature Documents`, `Leases`, `Mobile Uploads`, `Shared Reports`, `Uncategorized` | Enforced in `FILE_CATEGORY_OPTIONS` (`src/types/domain.ts`), `FileDetailsViewer.tsx`, and `useAppStore.updatePropertyFile`; asserted verbatim in Playwright E2E (`docs/screenshots/phase-06/08-file-details-edit-categories.png`) | PASS |
| Cancel preserves metadata & hash | Selecting `Leases` in `Edit` mode then clicking `Cancel` restores `Uncategorized` and leaves binary bytes & SHA-256 untouched | Verified in Playwright E2E and unit tests | PASS |
| Immutable binary identity | `updatePropertyFile` permits editing only `title`, `description`, `category`, `sharedWithOwners`, and `sharedWithTenants`; `fileName`, `sizeBytes`, `sha256`, and `artifactId` remain immutable | Verified via direct store unit tests in `src/utils/phase6.test.ts` | PASS |
| Default sharing switches | `Rental owners` and `Tenants` switches both default to **Off** (`aria-checked="false"`) on newly uploaded files | Verified in `UploadFileModal`, `FileDetailsViewer`, unit tests, and E2E | PASS |
| Metadata-only snapshot guard | Imported Portfolio 2026 file `F-9d7e7c22f860` (`isMetadataOnlySnapshot: true`) has no stored bytes | Preview displays honest fail-closed notice; `updatePropertyFile` rejects enabling `sharedWithOwners` or `sharedWithTenants` on metadata-only files | PASS |

---

## 2. `Files → eSignature documents` Verification (5 Tabs)

Implemented in `src/pages/files/ESignatureDocumentsPage.tsx` (`Powered by Dropbox Sign` badge, `Add other document`, `Add draft lease`):

| Tab | Verified UI & Behavior | Offline Safety Boundary | Status |
|---|---|---|---|
| **Documents** | `Document types` (`All types`, `Lease`, `Addendum`, `Other`), `eSignature status` (`All statuses`, `Not sent`, `Sent`, `Signed`, `Voided`), search input, `0 results` empty state (matching `esignature-documents.csv` = `0` rows) | `Add other document` displays explicit Dropbox Sign offline boundary notice; `Add draft lease` navigates to the local unsigned draft lease form | PASS |
| **Templates** | Blue info banner (`"Templates are currently only available for leases and addenda."`), `(2) Lease, Addendum` filter chip, `0 matches`, `Create template` button | Clicking `Create template` triggers offline boundary notice without inventing templates (`docs/screenshots/phase-06/10-esignature-templates.png`) | PASS |
| **Merge fields** | Read-only catalog of standard Buildium lease/property/resident merge tokens | Strictly read-only reference view | PASS |
| **Settings** | `Document Settings` card (`"Automatically share fully signed documents with recipients?"`) with `Residents` and `Rental Owners` checkboxes | Both checkboxes are strictly `disabled` and unchecked (`docs/screenshots/phase-06/11-esignature-settings.png`) | PASS |
| **Event history** | Empty audit table (`0 events`) | Never fabricates Dropbox Sign sent/viewed/signed events | PASS |
