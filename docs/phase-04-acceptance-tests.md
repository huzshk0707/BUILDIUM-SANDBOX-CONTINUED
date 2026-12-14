# Phase 4 Acceptance & Regression Test Results

**Verification Environment:** Local Vite + Bun (`bun run lint`, `bun run test`, `bun run build`, `PLAYWRIGHT_BASE_URL=http://localhost:3000 bun run test:e2e`)  
**Prerequisite Stage:** Phase 3.2 Document Integrity Gate passed 100% prior to Phase 4 start (`docs/phase-03-2-document-integrity-gate.md`).

---

## 1. Automated Verification Summary

| Suite | Command | Result | Scope |
|---|---|---|---|
| TypeScript Typecheck | `bun run lint` (`tsc --noEmit`) | **PASS (0 errors)** | Full codebase including all Phase 4 Rentals, Leasing, store, and pure engine modules |
| Production Bundle | `bun run build` (`vite build`) | **PASS** | Clean production bundle (`dist/`) |
| Unit Tests | `bun run test` | **76 / 76 PASS** | Existing 69 accounting/PDF/ZIP/Phase 3.2/navigation/search tests + 7 new `src/utils/leasingLifecycle.test.ts` tests |
| Playwright E2E Suite | `PLAYWRIGHT_BASE_URL=http://localhost:3000 bun run test:e2e` | **13 / 13 PASS (0 console errors)** | All 9 prior-phase regression specs + 4 new Phase 4 end-to-end lifecycle tests |

---

## 2. Phase 4 Unit Tests (`src/utils/leasingLifecycle.test.ts` — 7 / 7 PASS)

1. `buildUnitStreetAddress` & `buildFullUnitAddress` auto-append `- <unitNumber>` for Lesson 14 Add Unit.
2. `computeLeaseDaysLeft` & `matchesDaysLeftBucket` validate all 8 Days-Left filter buckets including `At will` (`no-end-date`).
3. `computeOfferEndDate` computes accurate Fixed 12-month end dates (including leap-year Feb 29) and returns blank for `At will`.
4. `validateProspectContact` enforces email-or-phone requirement; `canSendOnlineApplicationLink` disables online link when both email and phone are blank.
5. `hasDuplicateDraftLease` detects duplicate unsigned drafts across identical unit, dates, and tenant set while allowing distinct drafts.
6. PR #13 renewal offer selectors keep `Update offer status -> Accepted` rows in `Renewal offers`, keep `Accepted offers` at `0 matches`, and report independent `tabCount` vs `filteredMatchCount`.
7. PR #14 move-out / move-in / vacancy selectors report `Notice given` with blank `Comments` and blank `Next lease` while incoming `Draft lease` appears in `Move ins` (`Dec 31, 2026`) and the unit stays `Occupied` (excluded from `Vacancies`).

---

## 3. Phase 4 End-to-End Tests (`tests/e2e/phase-04-rentals-leasing-lifecycle.spec.ts` — 4 / 4 PASS)

1. **Lesson 14 — Property & Unit Setup (`Juniper Workshop [TRAINING]`)**:
   - Created `Juniper Workshop [TRAINING]` (`250 Juniper Lane`, inline pencil rename, Unit `1`), verified Property Summary & live financial card.
   - Confirmed required `Year built` validation in `Edit listing information`, saved `1998` + property description.
   - Added Unit `2` verifying auto-appended `250 Juniper Lane - 2`, saved independent inline unit listing description without altering property description.
   - Added Property Note + uploaded `juniper-floorplan.pdf`, reloaded page, and verified persistence + Global Search (`2 units`).
2. **Lesson 11 — Listings, Prospects & Applicants**:
   - Edited `Cedar Court [TRAINING] - 1` `Unit details` without publishing (`Unlisted`), verified safe `Post listing` training boundary.
   - Verified `Add prospect` email-or-phone validation, saved `Jordan Prospect`, navigated `More options → View details → More details → Listing summary → Add`, verified irreversible warning, and attached `Cedar Court [TRAINING] - 1`.
   - Created contact-free `Casey Applicant` confirming `Email link to online rental application` disabled, transitioned `Undecided → Approved`, confirmed manual application automated-screening acknowledgement modal, and verified reload persistence.
3. **Lesson 12 + PR #12 — Unsigned Draft Lease Gate**:
   - Confirmed default `Signature status = Signed` (`Add lease`), switched to `Unsigned` (`Add draft lease` + Applicant Center welcome-email notice), verified safe `Save and prepare eSignature` boundary.
   - Attached contact-free applicant via `Create applicants → Continue`, saved plain `Draft` lease, verified `/leasing/draft-leases` shows `Not sent` / `Not executed`, confirmed `/rentals/rent-roll` excludes Draft lease, and verified duplicate draft guard blocks identical save.
4. **Lesson 13 + PR #13 + PR #14 — Renewal Offers & Scheduled Move-Out**:
   - Generated renewal offers on `lease-b` confirming `Offer 2` (`At will`) disables Duration and End Date, saved `Pending`, updated status to `Accepted`, reloaded, and confirmed row stays in `Renewal offers` with `Accepted` + `Renew Lease`, `Accepted offers` stays `0 matches`, and `lease-b` retains empty `eSignature documents`.
   - Created incoming `Draft` lease (`12/31/2026`) on `unit-training-05`, scheduled future Move-Out (`12/13/2026`, `12/31/2026`) on `lease-training-05`, verified exact `"Tenants moved out"` toast, reloaded, and verified: `Move outs` shows `Notice given` with blank `Comments` and blank `Next lease`; `Move ins` shows `Dec 31, 2026` `Draft lease`; Unit Detail stays `Occupied` with coexisting `Active` & `Draft` leases; Lease Summary stays `Active` with `MOVING OUT` badge, `Undo move out`, and `Edit` modal unit-transfer boundary note.

---

## 4. Prior-Phase Regression Suite (9 / 9 PASS)

- `tests/e2e/golden-path-tenant-payment.spec.ts` — PASS
- `tests/e2e/golden-path-vendor-bill.spec.ts` — PASS
- `tests/e2e/phase-02-shell-navigation-dashboard.spec.ts` (4 tests) — PASS
- `tests/e2e/phase-03-accounting-reports-packets-reconciliation.spec.ts` — PASS
- `tests/e2e/phase-03-1-integrity-isolation-visuals.spec.ts` (2 tests, including Phase 3.2 strict SHA-256 immutability, real PDF text decoding, and missing-artifact error gate) — PASS
