# Phase 3.1 — Owner Document Isolation & Local Simulator Security Scope

## 1. Security Scope Boundary (Honest Framing)

Buildium Training Sandbox is a **client-side local staff training simulator** persisted in browser `localStorage` and IndexedDB with fictional data only. Its Rental Owner Portal role switcher provides **client-side training-simulator data isolation** so staff can verify owner-scoped reports and documents safely without external logins or real emails. **This is NOT production server-side authentication or multi-tenant access control.**

---

## 2. Isolation Defects Corrected in Phase 3.1

1. **Removed Hardcoded Property Fallbacks**:
   - Eliminated all fallback defaults to `'prop-cedar-court'` or `properties[0]` in `OwnerPortalPage.tsx`, `useAppStore.ts`, and `trainingAccounting.ts`.
   - Owners with zero assigned properties now see an explicit empty state (`owner-portal.financials.empty-state` / empty `Shared Reports (0)`) and **never** inherit another owner's properties or documents.
2. **Strict Property Intersection on Sharing (`shareBatchedReport` & `buildOwnerScopedSharedArtifact`)**:
   - When a batched report contains multiple properties (e.g., `Sample property` + `Cedar Court [TRAINING]`), `ShareBatchedReportModal` lists **only** owners with a non-empty intersection `owner.propertyIds ∩ batch.propertyIds`.
   - During sharing, `buildOwnerScopedSharedArtifact` constructs a **separate, immutable, owner-specific PDF** in IndexedDB (`artifact-shared-{batchId}-{ownerId}`) containing **strictly** the pages and PDF attachments assigned to `owner.propertyIds ∩ batch.propertyIds`.
   - `shareBatchedReport` re-verifies authorized property intersection in the store and rejects unauthorized owners or cross-property artifact assignments.
3. **Strict Owner Read & Preview Isolation (`getOwnerScopedSharedFiles` & `resolveAuthorizedOwnerFile`)**:
   - Filters `sharedOwnerFiles` strictly by `file.ownerId === activeOwner.id`, `!file.isStaffOnly`, and `file.authorizedPropertyIds.every(pid => activeOwner.propertyIds.includes(pid))`.
   - Opening a preview or downloading a file resolves strictly through `resolveAuthorizedOwnerFile(activeOwner, fileId, sharedOwnerFiles)`, preventing guessed batch/file IDs belonging to another owner or staff-only documents from opening.
   - `BatchedReportPreviewModal` renders the owner's scoped `sharedFile` (`previewPages` and immutable `artifactId` PDF bytes) rather than the full staff multi-property `batch`.

---

## 3. Verified Two-Owner Multi-Property Isolation Test

Verified in both `src/utils/pdfZipGenerator.test.ts` (unit test) and `tests/e2e/phase-03-1-integrity-isolation-visuals.spec.ts` (Playwright E2E with real browser downloads parsed by `pdf-lib`):

| Active Owner | Assigned Property | Shared From Same Multi-Property Batch (`Sample property` + `Cedar Court [TRAINING]`, `MC-101` attached to `Sample property`) | Parsed Downloaded PDF Verification (`pdf-lib`) |
|---|---|---|---|
| **Packet Test Owner [TRAINING]** (`owner-packet-test`) | `Cedar Court [TRAINING]` | Isolated artifact scoped to `['prop-cedar-court']` | **3 pages** — contains `Cedar Court [TRAINING]` reports only; **0** `Sample property` pages; **0** `MC-101` attachment pages. |
| **Seeded test owner** (`owner-sample-seeded`) | `Sample property` | Isolated artifact scoped to `['prop-sample']` | **6 pages** — contains `Sample property` reports + genuine merged 1-page `MC-101-TRAINING-INVOICE.pdf`; **0** `Cedar Court [TRAINING]` pages. |
| **Unassigned Owner (`propertyIds: []`) / Staff-Only File (`isStaffOnly: true`)** | None | Rejected by `getOwnerScopedProperties`, `getOwnerScopedSharedFiles`, and `resolveAuthorizedOwnerFile` | `0` properties, `0` shared files, `null` resolution on guessed batch IDs. |
