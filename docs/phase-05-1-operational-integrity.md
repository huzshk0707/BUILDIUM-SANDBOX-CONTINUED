# Phase 5.1 — Operational Integrity, Importer Accuracy & Matched-Viewport Verification

**Baseline commit:** `ea6d20118997afd1454bd764cb7d451b418d4760`  
**Reference corpus:** `https://github.com/huzshk0707/BUILDIUM-TUTORIAL` (`bdca17d64573f1508b191f07f7569633235d3468`)

---

## 1. Store-Level Operational Relationship Validation (`src/utils/operationalValidation.ts` & `src/store/useAppStore.ts`)

Previously, operational integrity for tasks, work orders, projects, and project-task associations relied primarily on UI form filtering. All seven operational store actions now independently enforce relational integrity atomically (returning `{ ok: boolean; error?: string; ... }` and leaving store state untouched when validation fails):

| Store Action | Enforced Invariants |
|---|---|
| `addTask` | Non-empty subject; non-`Unknown` task type; existing `propertyId`; existing `unitId` belonging to `propertyId`; required eligible active staff assignee on `Contact request`; eligible active staff check whenever `assigneeId` is provided (rejecting unverified imported aliases); `Resident request` requester must exist and belong to the selected property/unit via an `Active` or `Future` lease; `Rental owner request` requester must exist and own the selected property when linked; `Contact request` requires a contact name. |
| `updateTask` | Task must exist; re-validates subject, property/unit ownership, staff assignee eligibility, and requester compatibility; blocks relocating a task if linked work orders or linked projects would become inconsistent. |
| `addWorkOrder` | Parent `taskId` must exist and be in an open status; `vendorId` must exist; subject required; work-order `propertyId` and `unitId` must exactly match the parent task; optional `assigneeId` must resolve to an eligible active staff member. |
| `updateWorkOrder` | Work order, parent task, and vendor must exist; location must continue matching parent task; optional `assigneeId` must resolve to an eligible active staff member. |
| `addProject` | Non-empty name; existing `propertyId`; optional `unitId` belonging to `propertyId`; optional `leadStaffId` resolving to an eligible active staff member; validates every ID in `initialTaskIds` before writing (rejects non-existent tasks, closed/ineligible tasks, duplicate IDs, or scope-incompatible tasks atomically without creating orphan projects or partial links). |
| `updateProject` | Project must exist; validates property/unit and lead staff; rejects changing project scope if any currently linked task would become out of scope. |
| `linkTaskToProject` | Both task and project must exist; prevents duplicate associations; rejects closed/completed/ineligible tasks and completed projects; enforces exact property and unit scope compatibility (`isProjectTaskScopeCompatible`). |

Direct store-action unit tests bypassing the UI are implemented in `src/utils/phase51.test.ts`.

---

## 2. Imported Operational Data Accuracy & Documentation Reconciliation

- **Unknown / Unsupported Enum Preservation (`src/utils/portfolioDatasetImporter.ts`):** Exported pure normalizers (`normalizeImportedTaskType`, `normalizeImportedTaskStatus`, `normalizeImportedTaskPriority`, `normalizeImportedWorkOrderStatus`, `normalizeImportedProjectStatus`) now map unrecognized or blank source values to `'Unknown'` while retaining `rawObservedTaskType`, `rawObservedStatus`, and `rawObservedPriority` metadata rather than coercing unknown tokens into `'To do'`, `'New'`, or `'Normal'`.
- **Staff Identity Alias Handling (`staff-identity-aliases.csv`):** All 5 imported rows (`Sample staff 8E38A`, `847AB`, `EEF94`, `47ED7`, `D397A`) are flagged with `isImportedAlias: true`, `verificationStatus: 'alias-observation'`, `isActive: false`, `isCurrentUser: false`, and `role: undefined`. They are never treated as verified active staff users or granted fabricated permissions, and `Tasks → My tasks` surfaces an explicit unverified-staff notice in `Portfolio 2026`.
- **Documentation Reconciliation:** `docs/phase-05-dataset-integration.md` Section 3 was corrected to match `docs/phase-04-2-dataset-integrity-gate.md`: all 18 imported rows in `bills.csv` are incomplete, non-posting observations (`date: ''`, `billDateUnknown: true`, `propertyAccountUnknown: true`, `lineItems: []`) and never fabricate original bill dates or property allocations.

---

## 3. Controlled Tutorial Subjects & Matched-Viewport Visual Verification

- **Measured Reference Image Dimensions:** Measuring individual PNG screenshots in `BUILDIUM-TUTORIAL` (`screenshots/maintenance-intake/`, `maintenance-save/`, `task-project-calendar/`, `reports-settings/`) confirmed native dimensions of **`1348×926`** (with several `1363×936` captures) rather than `1280×800`.
- **Exact Tutorial Subjects Applied:** Controlled Practice Mode presets (`src/data/practicePresets.ts`), Phase 5 lessons (`src/data/phase5Lessons.ts`), unit fixtures, and Playwright E2E walkthroughs now use the exact Buildium tutorial subjects:
  - MAINT-015: `[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch`
  - Work order scope: `Fictional training only. At Juniper Workshop Unit 2, inspect and adjust the closet-door strike plate. Verify that the latch engages on three consecutive tries. Do not dispatch or contact anyone.`
  - TASK-016: `[TRAINING] TASK-016 | Juniper Unit 2 supply checklist`
- **Matched-Viewport Captures (`docs/screenshots/phase-05/`):** Re-captured at `1348×926` across Add task forms, All tasks, Work-order creation/detail, Project detail, Community calendar separation, Open tasks report, and December 2026 Portfolio Snapshot. Minor cosmetic spacing differences remain tracked for Phase 7 polish.
