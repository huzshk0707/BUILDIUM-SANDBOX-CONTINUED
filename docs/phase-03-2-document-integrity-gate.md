# Phase 3.2 — Final Document Integrity Gate

**Baseline Commit:** `0158206d7b7f37a6c8eafb16be125418de1659c2`  
**Status:** Passed — All Phase 3.2 integrity, fail-closed storage, scope enforcement, and regression checks verified before beginning Phase 4.

## 1. Summary of Targeted Fixes

### 1.1 Removed Unsafe Historical Document Regeneration
- Removed all live-store fallback imports and regeneration calls (`buildBatchedReportPdfBytes`, `buildBatchedReportZipBytes`, `buildBatchedReportPages`) from:
  - `src/components/domain/reports/BatchedReportsSection.tsx`
  - `src/components/domain/reports/BatchedReportPreviewModal.tsx`
  - `src/pages/owner-portal/OwnerPortalPage.tsx`
- Added SHA-256 + binary parseability verification loaders in `src/utils/pdfZipGenerator.ts`:
  - `loadVerifiedBatchPdfBytes(batch)`
  - `loadVerifiedBatchZipBytes(batch)`
  - `loadVerifiedSharedOwnerPdfBytes(file)`
- `BatchedReportPreviewModal` verifies the persisted artifact hash on open. If an artifact is missing, hash-mismatched, or corrupted, the modal renders an explicit `Document unavailable` error card (`data-testid="reports.batched.preview.unavailable-error"`) and disables sharing rather than silently regenerating or substituting another file.
- Legacy seeded Practice Mode fixture (`with-shared-owner-packet`) now hydrates immutable PDF, ZIP, and owner-scoped artifacts via `hydrateFixedSharedOwnerPacketFixture()` strictly from the fixed documented fixture snapshot in `src/data/practicePresets.ts`—never from mutable live accounting state.

### 1.2 Hardened Durable IndexedDB Artifact Persistence & Atomic Rollback
- Updated `src/utils/documentBlobStore.ts`:
  - `saveArtifactBytes` commits durably to IndexedDB first in browser runtimes and updates the in-memory cache only after `tx.oncomplete`. Any IndexedDB failure evicts cached entries and throws `ArtifactPersistenceError` instead of silently falling back to volatile memory.
  - `loadArtifactBytes` reads from IndexedDB when available and evicts stale memory entries if absent from IndexedDB.
  - Added `loadAndVerifyArtifactBytes(artifactId, expectedSha256, label)` returning typed `'missing' | 'hash-mismatch' | 'corrupted'` failures.
- Updated `generateAndPersistImmutableBatch` in `src/utils/pdfZipGenerator.ts`:
  - Tracks every written artifact ID (per-property PDFs, master PDF, and master ZIP) and persists both `pdfSha256` and `zipSha256`.
  - Wraps generation in a `try/catch` rollback handler that deletes all partial artifacts (`deleteArtifactBytes`) and rethrows on any persistence failure so partially written batches are never marked `Ready`.

### 1.3 Hardened Owner-Scoped Sharing & Repeated-Share Immutability
- Updated `buildOwnerScopedSharedArtifact(batch, owner, existingSharedFile?)` in `src/utils/pdfZipGenerator.ts`:
  - Verifies every required source per-property artifact via `loadAndVerifyArtifactBytes` before merging; fails closed returning `null` if any source artifact is missing or corrupted.
  - Preserves an existing historical `SharedOwnerFile` and its SHA-256 unchanged on repeated sharing.
- Hardened `shareBatchedReport` in `src/store/useAppStore.ts`:
  - Requires a valid pre-built artifact matching `batchId`, `ownerId`, canonical `artifactId`, non-empty `sha256`, and an exact `authorizedPropertyIds` match against `owner.propertyIds ∩ batch.propertyIds`.
  - Rejects over-broad or mismatched scopes rather than silently narrowing metadata.
  - Never marks an owner as shared if artifact generation or IndexedDB persistence failed.
- Updated `ShareBatchedReportModal.tsx` to surface retryable persistence errors without mutating sharing status.

## 2. Verification Results

| Check | Command | Result |
| --- | --- | --- |
| TypeScript lint | `bun run lint` (`tsc --noEmit`) | **PASS** (0 errors) |
| Unit test suite | `bun run test` (`node --test` via `tsx`) | **PASS** (69 / 69 tests passing, 0 failed) |
| Production build | `bun run build` (`vite build`) | **PASS** (clean bundle) |
| Full Playwright E2E suite | `PLAYWRIGHT_BASE_URL=http://localhost:3000 bun run test:e2e` | **PASS** (9 / 9 E2E specs passing, 0 console errors) |

### Key Phase 3.2 Tests Verified
- **Unit tests (`src/utils/pdfZipGenerator.test.ts`)**:
  - Missing artifact fails closed with `reason: 'missing'` (PDF, ZIP, shared owner PDF).
  - Tampered/corrupted PDF and ZIP bytes fail closed with `reason: 'hash-mismatch'`.
  - IndexedDB write failure during ZIP save rolls back all partial per-property and master PDF artifacts and retries cleanly once storage recovers.
  - Deleted source per-property artifact fails closed during owner artifact generation without marking the owner shared.
  - Over-broad `authorizedPropertyIds` and mismatched `batchId` are rejected by `shareBatchedReport`.
  - Repeated sharing preserves the original `SharedOwnerFile` ID and SHA-256 hash unchanged.
  - `hydrateFixedSharedOwnerPacketFixture()` persists verified immutable artifacts from the fixed snapshot.
- **Browser E2E (`tests/e2e/phase-03-1-integrity-isolation-visuals.spec.ts`)**:
  - Generates 6-page November packet with uploaded `MC-101-TRAINING-INVOICE.pdf`, posts a new live vendor bill (`POST-GEN-999`, `$444.00`) and mutates Report Settings, reloads, and verifies both downloaded PDF and ZIP SHA-256 hashes remain bit-for-bit identical.
  - Shares multi-property batch with both owners, extracts actual PDF text from both downloaded binaries (decoding `ASCII85Decode` + `FlateDecode` streams), and confirms Cedar Court owner's PDF contains `Cedar Court [TRAINING]` and excludes `Sample property` and `MC-101`, while Sample property owner's PDF contains `Sample property` and `MC-101` and excludes `Cedar Court`.
  - Clears the IndexedDB `artifacts` store, reloads, opens preview, and confirms `Document unavailable` renders with `Share` disabled instead of silently regenerating.
