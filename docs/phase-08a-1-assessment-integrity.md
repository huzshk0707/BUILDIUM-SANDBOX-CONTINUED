# Phase 8A.1 — Assessment Integrity Hardening & EXP-01 Verification Gate

## 1. Purpose

Before expanding Pam's Accounting Task Mode from 1 executable assignment (`EXP-01`) to 32 executable accounting transaction assignments in Phase 8B, Phase 8A.1 eliminated EXP-01-specific hardcoding and closed assessment integrity gaps identified during independent source inspection of Phase 8A.

## 2. Architecture & Integrity Corrections Implemented

### 2.1 Reusable Versioned Task Execution Registry
- Introduced `src/taskMode/engine/taskRegistry.ts` keyed by `(taskId, version)`.
- Each executable task registers its brief, scenario factory, controlled scenario clock, initial-state hash, source artifact manifest, deliverable schema, allowed/forbidden effects, grader, entry route, and hints.
- Removed EXP-01 hardcoding from `src/store/useTaskModeStore.ts` so `startNewAttempt`, `resumeAttempt`, `captureArtifactForActiveAttempt`, and `submitAttempt` execute generically via the registry.
- Preserved full backward compatibility for existing Phase 8A persisted `TaskAttemptRecord` objects (new optional fields `actionEvidence`, `paymentProposal`, and `structuredResponse` default cleanly when absent).

### 2.2 Canonical Record-Level State-Delta Grading
- Introduced `src/taskMode/engine/stateDelta.ts` (`compareCanonicalAccountingState` and `computeAccountingStateDigest`).
- Replaced count-only baseline checks with canonical deep comparisons across `properties`, `units`, `tenants`, `leases`, `ledgerEntries`, `undepositedPayments`, `vendors`, `vendorBills`, `bankAccounts`, `bankTransactions`, `bankDeposits`, `sharedOwnerFiles`, `batchedReports`, `propertyFiles`, `emailDrafts`, `announcements`, `tasks`, `workOrders`, `projects`, `calendarEvents`, and `scenarioContext`.
- Same-count modifications, replacements, and deletions outside each task's explicit allowlist are now detected and rejected.
- Added a decoupled action-evidence event bus (`src/taskMode/engine/actionEvidenceBus.ts`) wired into `src/store/useAppStore.ts` and `src/store/useTaskModeStore.ts` so prohibited actions (such as issuing an unauthorized payment or sharing an owner report) remain recorded in attempt evidence even if the learner subsequently reverses the action.
- **Honest security note**: Client-side event tracking and module separation improve grading accuracy for honest learners and prevent accidental undo masking, but they are **not** claimed to be tamper-proof browser security against a determined user inspecting DevTools or localStorage.

### 2.3 All-Artifact & Connected-Row PDF Validation + Provenance
- Introduced `src/taskMode/engine/artifactValidation.ts` (`validateAllSelectedArtifacts`, `matchesConnectedUnpaidBillRow`).
- Every selected artifact is now validated—no longer only the last selected PDF.
- Extra documents containing unauthorized property data (e.g., selecting both an All-Properties PDF and a Cedar Court PDF) now fail submission.
- Artifacts belonging to another attempt (`attemptId` / `namespace` mismatch), missing or corrupted binary blobs, or SHA-256 mismatches are rejected.
- Report rows are validated as connected contiguous records (Date + Vendor + Ref No + Due Date + aging amounts on the same row) rather than disconnected text fragments scattered across a PDF.
- `src/utils/reportExport.ts` and `src/components/practice/PracticeModeProvider.tsx` now synchronously capture start-of-export context (`attemptId`, `namespace`, `environmentSwitchToken`, `generatedAt`) before async PDF generation begins, preserving full `TaskArtifactProvenance` (attempt ID, scenario version, report type, frozen filters, generation timestamp, accounting state digest, and binary SHA-256).

### 2.4 Asynchronous Attempt Integrity & Immutability
- `startNewAttempt` uses a per-task in-flight promise lock to prevent duplicate attempt creation from rapid double-clicks.
- `submitAttempt` uses a per-attempt lock to prevent double submission while grading is running.
- Environment switches increment `environmentSwitchToken`; stale async captures or submissions whose token/namespace no longer matches are rejected without corrupting the newly active workspace.
- Initial-state hashes are verified before grading.
- Grading freezes a deep clone of the accounting snapshot and persists immutable submission snapshots (`scenarioVersion`, `accountingStateDigest`, `selectedArtifactSnapshots`, `structuredResponse`, `paymentProposal`, `actionEvidenceSnapshot`). Subsequent workspace edits never mutate historical submission records.
- `clearAllTaskModeData` explicitly checks every attempt namespace deletion and retains failed records with a visible error rather than silently erasing history on storage failure.

### 2.5 Structured Responses & `instructor_review_required`
- Extended `src/types/taskMode.ts`, `src/taskMode/engine/gradingHelpers.ts`, and `src/taskMode/progressAnalytics.ts` with typed structured response fields (`StructuredResponseFieldSpec`, `TaskStructuredResponse`), payment proposal evidence (`PaymentProposalEvidence`), and the `instructor_review_required` outcome status.
- Prose fields are never graded by keyword matching or non-empty checks. Objective facts are validated automatically; flagged/ambiguous or instructor-review submissions remain `instructor_review_required` and never auto-upgrade to `passed_independently`.

### 2.6 Independent vs. Assisted Performance Transparency
- `src/taskMode/progressAnalytics.ts` tracks `firstAttemptIndependentPassCount`, `laterIndependentPassCount`, and `priorAssistedIndependentPassCount`, and retains prior hint exposure and failed corrective feedback history in both the progress summary and `generateDraftUpdateForPam`.

## 3. EXP-01 Verification Gate Results

- **Original invoice `public/task-assets/EXP-01/CC-318.pdf`**: Verified intact (`65,819` bytes, SHA-256 `b40ff4af1fab67b9aaf9f55a2bac22f7d901c306aacdbc2f354b0f9afe10fdfc`).
- **Automated Verification (`src/utils/phase8a1.test.ts` + full suite)**:
  - All 146 existing unit tests preserved and passing.
  - All new Phase 8A.1 integrity unit tests verified passing:
    - Original invoice hash & task registry verification.
    - Same-count unauthorized record modification rejection (both `MC-102` memo mutation and `bankTransactions` replacement).
    - All-selected-artifact validation rejecting extra leaked All-Properties PDF even when a valid Cedar Court PDF is also selected.
    - Connected-row PDF validation rejecting disconnected text fragments.
    - Cross-attempt artifact rejection.
    - Prohibited action evidence rejection even if reversed.
    - `instructor_review_required` never auto-upgrading to `passed_independently`.
    - Concurrent double-click `startNewAttempt` deduplication, stale async capture rejection across environment switch, and immutable submission snapshot preservation.
    - Legacy Phase 8A attempt compatibility and prior assistance exposure reporting in progress analytics and `Draft Update for Pam`.
