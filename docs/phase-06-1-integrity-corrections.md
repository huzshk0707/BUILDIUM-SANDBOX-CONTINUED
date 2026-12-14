# Phase 6.1 — Final Integrity Corrections

## 1. Summary

Phase 6.1 resolves the failed GitHub CI test from run `49204878925` and closes five high-priority operational, isolation, asynchronous race, attachment integrity, and reset-route findings identified during independent Phase 6 review.

## 2. Root Causes & Implementation Changes

### 2.1 Failed GitHub CI (`tests/e2e/phase-06-comm-files-roles-calendar-settings.spec.ts:168`)
- **Root Cause**: Test 2 (Lesson 18) clicked `files.upload-modal.action.save` and immediately called `page.goto('/files/all')` without waiting for asynchronous Web Crypto SHA-256 hashing, IndexedDB binary persistence, store metadata registration, and modal closure to finish. Under slower CI runner timing, navigating away aborted the in-flight upload transaction before metadata was committed, leaving `/files/all` empty (`No files match the current filter.`).
- **Fix**:
  - `UploadFileModal.tsx` now verifies durable readback (`loadAndVerifyArtifactBytes`) after `saveVerifiedBinaryFile` succeeds, awaits `onSaved`, disables Close/Cancel while an upload is in flight, and keeps errors visible & retryable without clearing staged rows.
  - Updated Lesson 18 E2E test to use the documented `Juniper Workshop [TRAINING]` fixture, wait for `files.upload-modal` to close (`toBeHidden`) and `TRAINING-FILES-014.txt` to appear in `rentals.property.files.list` before navigating to `/files/all`, verify `/files/all` shows the same record, reload the browser, and verify original file bytes and exact SHA-256 (`78cced8ce7b45674…`).

### 2.2 Resident Request Isolation (`src/utils/roleIsolation.ts`)
- **Root Cause**: `getResidentVisibleRequests` previously returned any task matching `requesterId` regardless of `taskType` or location, and exposed `Resident request` tasks with a missing `requesterId` to any occupant of the same unit.
- **Fix**: Hardened `getResidentVisibleRequests` to strictly require:
  1. `task.taskType === 'Resident request'` (excludes staff `To do`, `Rental owner request`, `Contact request`, and unknown types),
  2. Explicit non-empty `task.requesterId === tenantId` (missing/unknown requester IDs never grant access),
  3. Non-owner / non-contact `requesterType`, and
  4. Active lease relationship matching `task.propertyId` (and exact `(propertyId, unitId)` when `unitId` is present).

### 2.3 Resident Audience Eligibility (`src/utils/roleIsolation.ts`, `ResidentCenterPage.tsx`)
- **Root Cause**: `getResidentLeases` previously included every non-Draft lease (`Past` and `Future`), granting former and future tenants automatic access to current property-wide documents, announcements, and Community calendar events.
- **Fix**: Separated lease eligibility into:
  - `getResidentHistoricalLeases` (`Active` + `Past`) for historical payment history and balance lookup (preserving historical accounting without rewriting past ledgers).
  - `getResidentActiveLeases` (`Active` only) for current property-wide documents (`getResidentVisibleFiles`), current Community calendar (`getResidentVisibleCalendarEvents`), current announcements (`getResidentVisibleAnnouncements`), and active resident requests (`getResidentVisibleRequests`).
  - Labeled this conservative restriction explicitly as a **local simulator safeguard** in Resident Center UI where Buildium's exact production portal policy for Past/Future leases is unverified.

### 2.4 Asynchronous Role & Environment Protection
- **Root Cause**: Async preview and download handlers in `ResidentCenterPage.tsx`, `OwnerPortalPage.tsx`, `PropertyDetailPage.tsx`, `AllFilesPage.tsx`, and `EmailComposerModal.tsx` did not capture and revalidate full role/resident/owner/environment/token context after awaiting binary storage reads.
- **Fix**:
  - Added `captureAsyncAccessContext`, `isAsyncAccessContextValid`, `revalidateResidentDocumentAfterAwait`, and `revalidateOwnerDocumentAfterAwait` in `src/utils/roleIsolation.ts`.
  - Applied pre-await capture and post-await revalidation across `ResidentCenterPage`, `OwnerPortalPage`, `PropertyDetailPage`, `AllFilesPage`, `EmailComposerModal`, and auto-close context guards in `FileDetailsViewer`.
  - Added deterministic `readDelayMs` hook in `src/utils/documentBlobStore.ts` to test mid-flight role, resident, owner, sharing, and environment switches.

### 2.5 Email Attachment Integrity (`src/utils/emailDrafts.ts`, `EmailComposerModal.tsx`, `useAppStore.ts`)
- **Root Cause**: `validateEmailAttachmentCandidate` checked only metadata (`isMetadataOnlySnapshot` and `artifactId`) without verifying actual binary bytes or SHA-256 in IndexedDB, and deleting a source `PropertyFile` left draft references ambiguous.
- **Fix**:
  - Added async `verifyEmailAttachmentCandidateBytes` confirming real bytes exist in IndexedDB and match expected SHA-256, enforcing active environment, Staff View role, and valid property scope before attaching.
  - Hardened `saveEmailDraft` to enforce Staff View role, attachment environment/artifact integrity, and genuine persistence before reporting `"Draft saved"`.
  - Defined explicit deleted-source behavior: `deletePropertyFile` calls `markDeletedSourceAttachmentsInDrafts`, preserving the draft attachment reference with `sourceDeleted: true` and displaying a clear `Source file deleted — bytes unavailable` warning in `EmailComposerModal` (never silently substituting bytes).

### 2.6 Development Reset Route (`src/App.tsx`)
- **Root Cause**: `DevResetRoute` previously deleted `STORAGE_KEY` directly via `localStorage.removeItem` and navigated immediately without awaiting `resetState()`.
- **Fix**: `DevResetRoute` now restricts `/__dev/reset` in non-local production builds, calls and `await`s the approved environment-aware `resetState()` (never touching raw storage keys or other environment namespaces), verifies the active environment did not change mid-flight before navigating, and surfaces cleanup failures visibly with a `Retry reset` action.

## 3. Verification Coverage
- **Unit tests (`src/utils/phase61.test.ts`)**: Positive and negative tests for all 5 resident request isolation scenarios, Active vs. Past vs. Future resident audience eligibility, delayed binary retrieval (`readDelayMs`) mid-flight role/resident/owner/env/sharing cancellation, email attachment byte/SHA-256/scope verification + deleted source file handling, and environment-aware reset isolation & failure surfacing.
- **E2E tests (`tests/e2e/phase-06-comm-files-roles-calendar-settings.spec.ts`)**: Repaired Lesson 18 test verified independently and across the full Playwright regression suite.

## 4. Remaining Limitations
- Role isolation and environment separation are client-side browser simulator safeguards (not production server-side authentication or RBAC).
- Outbound email sending, eSignature dispatch, online payments, and welcome emails remain intentionally disabled offline.
