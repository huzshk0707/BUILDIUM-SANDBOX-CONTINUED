# Phase 4.1 — Practice Mode Verification & Repeatable Phase 4 Exercises

**Catalog total:** **26 Guided Practice Mode lessons** (`19` preserved prior lessons across Rentals, Accounting, and Reports + **`7` new Phase 4 Leasing & Files lessons**).

---

## 1. Environment Isolation for Practice Mode

- Starting or entering **Practice Mode** (`src/store/usePracticeStore.ts`) switches `useAppStore` into the isolated `'practice'` environment (`buildium-tutorial:env:practice:v1`, IndexedDB artifact namespace `ns::practice::*`).
- Returning to **Live Mode** restores `'live'` (`buildium-tutorial:state:v1`) completely intact.
- Applying presets, resetting lessons, or running Juniper exercises in Practice Mode **never mutates Live Mode, never mutates `TRAINING-05` accounting ledger entries, and never mutates the December 2026 Portfolio Snapshot**.

---

## 2. Preserved Existing Exercises (19 Lessons — Zero Regressions)

- **Rentals (4 lessons):** Lessons 1–4 (`TRAINING-05` rent roll, charge, payment, receipt review) preserved untouched.
- **Accounting (6 lessons):** Banking review, deposit recording, deposit verification, vendor bill recording, check payment, and Lesson 9 manual reconciliation preserved untouched.
- **Reports (9 lessons):** Rent roll search, Cash flow, Unpaid bills empty & PDF export, Delinquent tenants aging, Multi-property aging, November financial close, Batched owner packet wizard, and Owner Portal delivery preserved untouched (with monotonic `environmentSwitchToken` guard added to async `with-shared-owner-packet` hydration).

---

## 3. New Phase 4 Guided Practice Exercises (`Leasing & Files` Tab — 7 Lessons)

Implemented in `src/data/phase4Lessons.ts` and backed by 4 deterministic presets in `src/data/practicePresets.ts` (`leasing-pipeline-ready`, `juniper-property-ready`, `juniper-unit1-renewal`, `juniper-unit2-lifecycle`):

| # | Lesson ID | Preset | Workflow Verified |
|---|---|---|---|
| 1 | `p4-create-juniper-property` | `leasing-pipeline-ready` | Add `Juniper Workshop [TRAINING]` with initial Unit 1 and verify Financial Summary card |
| 2 | `p4-property-unit-editing` | `juniper-property-ready` | Edit property listing details (`Year built = 1998`) and add Unit 2 with auto-appended `"- 2"` address |
| 3 | `p4-listings-prospects-applicants` | `leasing-pipeline-ready` | Edit unlisted Cedar Court Unit 1 marketing description while keeping status `Unlisted` |
| 4 | `p4-unsigned-draft-lease` | `leasing-pipeline-ready` | Switch Signature status `Signed → Unsigned`, attach contact-free applicant, and save unsigned Draft lease without affecting Rent Roll |
| 5 | `p4-juniper-unit1-renewal-offer` | `juniper-unit1-renewal` | Generate Fixed `$925` + At-will `$975` renewal offers on Juniper Unit 1, verify `Not sent` default status (never mutates `TRAINING-05`) |
| 6 | `p4-juniper-unit2-move-out` | `juniper-unit2-lifecycle` | Schedule future `12/31/2026` move-out on Juniper Unit 2 alongside coexisting incoming Draft lease in `Move ins` |
| 7 | `p4-files-014-upload-verify` | `juniper-property-ready` | Open Juniper `Files`, launch `Upload File` modal, attach `TRAINING-FILES-014.txt` with exact description, and inspect `Files → All files` |

## 4. Verification Results

- Verified in `src/utils/phase41.test.ts`: confirms `19` prior lessons preserved, `7` new leasing lessons registered, and `lease-training-05` (`2` ledger entries, `$1,200` rent) remains 100% untouched across all 4 Phase 4 presets.
- Verified end-to-end in `tests/e2e/phase-04-1-corrections-files-dataset.spec.ts` (launches `p4-juniper-unit1-renewal-offer` from the `Leasing & Files` catalog tab and completes the Juniper Unit 1 renewal acceptance workflow) and visually verified in `docs/screenshots/phase-04-1/12-practice-catalog-leasing-files.png`.
