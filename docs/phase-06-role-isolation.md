# Phase 6 Role Views & Portal Isolation Report (Lesson 19)

**Reference evidence:** `huzshk0707/BUILDIUM-TUTORIAL` `PR #10` (`ba05696`), `lessons/19-staff-owner-resident-views.md`, `screenshots/role-views/01`–`10`  
**Isolation engine:** `src/utils/roleIsolation.ts` (tested directly in `src/utils/phase6.test.ts` and end-to-end in `tests/e2e/phase-06-comm-files-roles-calendar-settings.spec.ts`).

---

## 1. Security & Scope Boundary Notice

This application is an **offline client-side training simulator**. Role switching (`Staff` ↔ `Resident Center` ↔ `Rental Owner Portal`) is a **local UI/selector simulation** that enforces strict deterministic record scoping in `src/utils/roleIsolation.ts` and `src/store/useAppStore.ts`, not production server-side authentication or RBAC. No real user credentials, password prompts, two-factor challenges, or external portal sessions are created.

---

## 2. Resident Center Isolation & Live Ledger Accuracy

### A. Staff Entry Point (`TenantDetailPage.tsx`)
- Right-rail `Resident Center` card displays exact invitation state (`Not invited` for `Sandbox Training Five` / `tenant-practice` on `Sample property - TRAINING-05`).
- Clicking `Send welcome email` triggers an offline training notice and **never** changes `Not invited` to `Invited` or sends email.
- Clicking `Sign in as user` enters the independent white-sidebar `ResidentPortalShell` (`portalRole = 'resident'`, `activePortalResidentId = tenant.id`).

### B. Strict Resident Data Scoping (`src/utils/roleIsolation.ts`)
| Data Domain | Enforced Selector | Verified Isolation Rule |
|---|---|---|
| Active Resident | `resolveAuthorizedResident(tenants, activePortalResidentId)` | **No fallback resident** — returns `null` when `activePortalResidentId` is blank or unknown (renders fail-closed unauthorized view). |
| Leases & Ledger Balance | `getResidentLeases` + `getResidentLedgerSummary` | Scoped strictly to `lease.tenantId === residentId` (or `tenantIds.includes(residentId)`). For `TRAINING-05`, computes live balance `$1,200.00 - $750.00 = $450.00` directly from live lease ledger entries — never hardcoded (`docs/screenshots/phase-06/13-resident-center-home.png`, `14-resident-center-payments.png`). |
| Documents | `getResidentVisibleFiles(files, leases, residentId)` | Exposes **only** files where `sharedWithTenants === true`, `isMetadataOnlySnapshot !== true`, and `propertyId` belongs to the resident's leased properties. Unshared staff files (`TRAINING-FILES-014.txt` with switches Off) and other properties' files are strictly hidden. |
| Maintenance Requests | `getResidentVisibleRequests(tasks, leases, residentId)` | Exposes **only** `taskType === 'Resident request'` tasks belonging to the resident (`requesterId === residentId`). Staff `To do` (`TASK-016`), `Contact request` (`MAINT-015`), and other tenants' requests are never exposed. |
| Community Calendar | `getResidentVisibleCalendarEvents(events, leases, residentId)` | Exposes **only** resident-facing `Community calendar` events matching the resident's property IDs. Internal staff tasks, work orders, and projects never appear. |
| Offline Actions | `Make payment`, `Email statement`, `Submit request`, `Set up Renters Insurance` | All present clear offline simulator boundary notices without processing payments, sending statements, or mutating accounting ledgers. |

---

## 3. Rental Owner Role Switch & Owner Portal Completion

### A. Staff Entry Point (`RentalOwnerDetailPage.tsx`)
- `Summary` tab displays the `Rental owner website` card with `Sign in as user`.
- Clicking `Sign in as user` opens the exact Buildium role-switch confirmation modal (`docs/screenshots/phase-06/15-owner-role-switch-modal.png`):
  > `Sign out, then sign back in as "<Owner Name>"?`
- Confirming switches to `portalRole = 'owner'` scoped exclusively to `activePortalOwnerId`.

### B. Strict Owner Data Scoping (`OwnerPortalPage.tsx` & `src/utils/roleIsolation.ts`)
| Data Domain | Enforced Rule | Status |
|---|---|---|
| Authorized Owner | `resolveAuthorizedOwner` — returns `null` (fail-closed) when `activePortalOwnerId` is invalid; zero fallback to `owners[0]` | PASS |
| Shared Reports (`Documents`) | Filtered strictly to `sharedOwnerFiles` delivered to `owner.id` and matching `owner.propertyIds`, verified via SHA-256 against IndexedDB before PDF preview/download | PASS |
| Shared Property Files (`Documents`) | `getOwnerVisiblePropertyFiles(files, owner)` exposes **only** files where `sharedWithOwners === true`, `isMetadataOnlySnapshot !== true`, and `owner.propertyIds.includes(file.propertyId)` | PASS |
| Clean Exit | `Return to Staff View` resets `portalRole = 'staff'` and returns cleanly to the Staff shell without mutating any owner, resident, or accounting records | PASS |
