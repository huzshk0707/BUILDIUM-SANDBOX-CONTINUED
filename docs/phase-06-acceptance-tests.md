# Phase 6 Acceptance & Regression Test Results

**Date:** December 13, 2026  
**Scope:** Combined verification of Phase 5.1 operational integrity fixes + Phase 6 implementation alongside full regression across Phases 1–5.

---

## 1. Automated Verification Summary

| Verification Gate | Command | Result | Details |
|---|---|---|---|
| Frozen dependency check | `bun install --frozen-lockfile` | **PASS** | Clean lockfile resolution, zero drift |
| TypeScript & static lint | `bun run lint` (`tsc --noEmit`) | **PASS** | **0 errors** |
| Unit test suite | `bun run test` | **PASS** | **109 / 109 tests passing** across **24 suites** (`95` prior baseline + `5` Phase 5.1 + `9` Phase 6) |
| Production build | `bun run build` | **PASS** | Clean Vite production bundle |
| Playwright E2E suite | `bun run test:e2e` | **PASS** | **24 / 24 tests passing** across **9 specs** (`20` prior regression tests + `4` Phase 6 E2E tests), **0 console errors**, **0 page errors** |

---

## 2. Phase 6 Unit Test Coverage (`src/utils/phase6.test.ts` — 9 Tests)

1. Email recipient resolution (`1 Property` with `0 individuals` keeps `Send` disabled; `Individual` resolution; search filtering).
2. Buildium attachment picker filtering (`Associated with: Account` returns `0` matches for rental files; switching to `Rental` returns `TRAINING-FILES-014.txt`; metadata-only snapshot files excluded from attachment).
3. Email draft store persistence, deduplication, monotonic `environmentSwitchToken` stale-save rejection, deletion, and strict read-only protection of imported `EM-b99179a6aae2`.
4. `FileDetailsViewer` metadata updates (`updatePropertyFile`), exact 7-category validation (`FILE_CATEGORY_OPTIONS`), immutable binary identity locking (`fileName`, `sizeBytes`, `sha256`, `artifactId`), and blocking sharing switches on metadata-only snapshot files (`F-9d7e7c22f860`).
5. Resident Center strict isolation (`resolveAuthorizedResident` fail-closed with zero fallback, live `$450.00` ledger calculation for `TRAINING-05`, shared-only `Documents`, own-only `Resident request` visibility, property-scoped `Community calendar` events).
6. Rental Owner Portal strict isolation (`resolveAuthorizedOwner` fail-closed, owner-scoped `Shared Reports` and `Rental owners`-shared property files).
7. Community Calendar month navigation math, property chip limit (`<= 15`), and strict exclusion of internal tasks/work orders/projects.
8. Portfolio 2026 Phase 6 dataset promotion (`52` tables / `3,810` rows: `email-drafts`, `announcements`, `resident-center-contacts`, `40` `payment-coupon-fixtures` with `20` unlinked nulls and exact `payment_amount`, `4` `configuration-observations` with verbatim `feature`/`observed_status`/`note`, `10` `staff-roles` with `Accounts Payable Specialist` unknown, `1` metadata-only `file-metadata` row, global search indexing).
9. Practice Mode catalog integrity (`33` total lessons: all `30` prior preserved + `3` new Phase 6 `communication-roles` lessons, valid presets including exact 124-byte `TRAINING-FILES-014.txt` SHA-256 `78cced8ce7b45674bc6f70326404b09db450665849dd937b2100960e1ba14df2`, and route guards).

---

## 3. Phase 6 Playwright E2E Coverage (`tests/e2e/phase-06-comm-files-roles-calendar-settings.spec.ts` — 4 Specs)

1. **Lesson 17 (`COMM-017`):** Create `Juniper Workshop [TRAINING]`, upload real `TRAINING-FILES-014.txt`, open `Emails → Compose email`, select property-only recipient (`1 Property`, `0 individual` → `Send` disabled), attach via `Account` (`0 matches`) → `Rental` (`1 match`), auto-save, reload browser, verify persistence in `Drafts (1)` & `1 Draft` dock, reopen and confirm `Send` remains disabled.
2. **Lesson 18 (`File Details Viewer` & `eSignature Documents`):** Open `FileDetailsViewer` from `All files`, verify both sharing switches `aria-checked="false"`, open `Edit`, assert all 7 exact Buildium categories verbatim, select `Leases` then `Cancel` verifying `Uncategorized` restored, navigate to `Files → eSignature documents` and verify all 5 tabs (`Documents`, `Templates`, `Merge fields`, `Settings` with disabled checkboxes, `Event history`) + offline boundary notice.
3. **Lesson 19 (`Resident Center` & `Rental Owner Portal`):** Open `Sandbox Training Five` (`tenant-practice`), verify `Not invited`, click `Send welcome email` verifying boundary fires while status remains `Not invited`, `Sign in as user` into `Resident Center`, verify `$450.00` live balance on `Home` and `Payments`, click `Email statement` offline boundary, verify isolated `Documents`, return to Staff View; open `Packet Test Owner [TRAINING] → Summary → Sign in as user`, verify exact confirmation copy, inspect owner-scoped `Documents`, return to Staff View.
4. **Community Calendar, Settings & Portfolio 2026 Observations:** Verify `December 2026` → `January 2027` → `Today`, property chip selection, cancelable `Create event` preview modal; switch to `Portfolio 2026` and verify `EM-b99179a6aae2` (`[redacted text]`), `AN-EXPORT-001` (`[redacted title]`), `RC-EXPORT-001`/`RC-EXPORT-002`, `Application settings` (4 verbatim observations), `Users` (`Not verified active users`), `User roles` (10 roles with `Accounts Payable Specialist` marked `Unknown`), `Import data` (`52 tables`, `3,810 rows`, `20` unlinked coupons), and `Add-on services` (`Disabled offline`).
