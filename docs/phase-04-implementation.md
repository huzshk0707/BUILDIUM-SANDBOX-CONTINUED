# Phase 4 Implementation Report — Rentals, Properties, Units, Tenants, Owners & Leasing Lifecycle

**Repository:** `huzshk0707/BUILD-GIT-SANDBOX` (`main`)  
**Prerequisite Gate Completed First:** Phase 3.2 — Final Document Integrity Gate (`docs/phase-03-2-document-integrity-gate.md`)  
**Reference Authority:** `huzshk0707/BUILDIUM-TUTORIAL` (`main` + stacked PRs #1–#15 through `bdca17d64573f1508b191f07f7569633235d3468`: 20 numbered lessons + 2 additional lease-lifecycle walkthroughs = 22 lessons, 296 screenshots, 4 videos, plus PR #15 sanitized post-workflow dataset)  
**Scope Boundary:** Phase 4 covers Rentals and Leasing workflows exclusively (Lessons 11, 12 + PR #12, 13 + PR #13 + PR #14, and 14). Maintenance, Tasks, Work Orders, Projects, and the Open Tasks report remain cleanly scoped to Phase 5.

---

## 1. Architecture & Data Model (`src/types/domain.ts`, `src/utils/leasingLifecycle.ts`, `src/store/useAppStore.ts`)

- **Strict Field Separation**: Separated `Property.propertyReserve`, `Unit.marketRent`, `Unit.listingRent`, and `Lease.rentAmount` so editing listing or market values never mutates active lease ledger rent or accounting tie-outs.
- **Independent Status Dimensions**: Modeled `Unit.occupancyStatus` (`Vacant` | `Occupied`), `Unit.listingStatus` (`Unlisted` | `Listed`), `Lease.status` (`Active` | `Future` | `Past` | `Draft`), `Lease.signatureStatus` (`Signed` | `Unsigned`), `Lease.eSignatureStatus` (`Not sent` | `Sent` | `Signed`), and `Lease.leaseExecutionStatus` (`Executed` | `Not executed`) independently.
- **Pure Lifecycle Engine (`src/utils/leasingLifecycle.ts`)**: Implemented deterministic selectors and helpers covered by 7 dedicated unit tests (`src/utils/leasingLifecycle.test.ts`):
  - `buildUnitStreetAddress` / `buildFullUnitAddress` (automatic `- <unitNumber>` suffixing on Add Unit).
  - `computeLeaseDaysLeft` & 8-bucket `DAYS_LEFT_BUCKET_OPTIONS` filter (`All`, `Expired`, `0-30`, `31-60`, `61-90`, `91-120`, `121+`, `No end date`).
  - `computeOfferEndDate` (leap-year safe, returning blank for `At will` where Duration and End Date are disabled).
  - `validateProspectContact` (enforces email OR phone required) & `canSendOnlineApplicationLink` (disables online rental application link when email and phone are blank).
  - `hasDuplicateDraftLease` (prevents duplicate unsigned draft leases for identical unit, dates, and tenant set).
  - All 6 Lease Management queue selectors (`selectNotStartedRenewals`, `selectRenewalOffersQueue`, `selectAcceptedOffersQueue`, `selectMoveOutsQueue`, `selectMoveInsQueue`, `selectVacanciesQueue`) computing independent unfiltered `tabCount` badges vs filtered `filteredMatchCount` (`N matches`).
- **Store Persistence & Migration**: Persisted all 8 new collections (`propertyNotes`, `propertyFiles`, `prospects`, `propertyRequests`, `applicants`, `renewalOffers`, `moveOutRecords`, `vacancyComments`) in Zustand `localStorage` with backward-compatible `merge` hydration and zero regressions to existing accounting balances or Practice Mode presets.

---

## 2. Rentals Module Delivered (`src/pages/rentals/*`)

- **Properties Directory (`/rentals/properties`)**: Exact Buildium directory layout with `Add property`, `Management fees`, `Manage bank accounts`, `Show bank accounts` toggle, active/type/search filters, and 7 columns linking directly to Property Summary and Rental Owner profiles.
- **Add Property (`/rentals/properties/new`)**: Lesson 14 Multi-Family creation workflow (`Juniper Workshop [TRAINING]`), inline pencil rename, Operating & Deposit Trust account assignment, owner linking, and initial Unit rows.
- **Property Summary & 9-Tab Chrome (`/rentals/properties/:propertyId`, `/rentals/properties/:propertyId/units`)**: Shared `PropertyDetailChrome` with exact 9 tabs (`Summary`, `Financials`, `Units (N)`, `Tasks`, `Event history`, `Notes`, `Files`, `Vendors`, `Inventory and assets`), live pale-blue `Financial summary` card computed via `computeRentalOwnerStatement`, `Edit listing information` modal enforcing required `Year built`, Property Notes CRUD, and local Property Files upload/list.
- **Add Unit (`/rentals/properties/:propertyId/units/new`) & Unit Detail (`/rentals/properties/:propertyId/units/:unitId`)**: Auto-appends `- <unitNumber>` to street address; dual Vacant (`Create applicant` / `Add lease`) vs Occupied (`Active lease financials` live balance card) right panels; inline green-accent `Listing information` editor independent of property-level listing details; coexisting `Active` and `Draft` leases table.
- **Lease Summary & Tenants Tab (`/rentals/leases/:leaseId`)**: 8-tab lease header (`Summary`, `Financials`, `Tenants (N)`, `Communications`, `Tasks`, `Files`, `Notes`, `Event history`), `eSignature documents` empty state, `Tenants (N)` tab with `MOVING OUT` badge / `Move out` / `Undo move out` actions, and `Edit` modal featuring required `Unit` picker with explicit non-transfer training boundary warning.
- **Tenants (`/rentals/tenants`, `/rentals/tenants/:tenantId`)**, **Rental Owners (`/rentals/rental-owners`, `/rentals/rental-owners/:ownerId` with `Properties (N)` tab & preserved Phase 3.2 `Files -> Shared Reports` / Owner Portal isolation)**, and **Outstanding Balances (`/rentals/outstanding-balances`)**.

---

## 3. Leasing & Lease Lifecycle Module Delivered (`src/pages/leasing/*`)

- **Listings & Listing Details (`/leasing/listings`, `/leasing/listings/:unitId`)**: `Listed units` / `Unlisted units` tabs; inline `Unit details Edit` saving marketing copy without publishing; safe `Post listing` boundary keeping units `Unlisted`.
- **Prospects & Prospect Detail (`/leasing/prospects`, `/leasing/prospects/:prospectId`)**: Full-screen `Add prospect` drawer enforcing email-or-phone validation; unassigned `New` inquiry drawer (`More options → View details → More details → Listing summary → Add`) with irreversible-property attachment warning.
- **Applicants & Applicant Detail (`/leasing/applicants`, `/leasing/applicants/:applicantId`)**: Contact-free applicant creation disabling `Email link to online rental application` when email and phone are blank; `Undecided → Approved` status transition; `Application` tab manual-application automated-screening acknowledgement modal.
- **Add Lease / Add Draft Lease & Draft Leases (`/leasing/draft-leases/add`, `/leasing/draft-leases`) — Exact PR #12 Semantics**: Defaults to `Signature status = Signed` (`Add lease`). Switching to `Unsigned` updates heading to `Add draft lease` and displays the Applicant Center welcome-email notice under `Move-in charges`. Supports `Choose existing tenant or applicant`, `Add tenant`, and contact-free `Create applicants → Continue`. Plain `Save` creates a `Draft` lease (`Not sent`, `Not executed`), enforces the duplicate draft guard, excludes Draft leases from Rent Roll, and preserves unit occupancy. `Save and prepare eSignature` displays a safe offline training boundary modal.
- **Lease Management & Generate Renewal Offers (`/leasing/lease-renewals`, `/leasing/management`) — Exact PR #13 & PR #14 Semantics**:
  - Top tabs `Renewals` and `Leasing` with all 6 sub-tabs (`Not Started`, `Renewal offers`, `Accepted offers`, `Move outs`, `Move ins`, `Vacancies`) and independent `tabCount` badges vs filtered `N matches`.
  - **PR #13**: Full-screen `Generate renewal offers` overlay with `Current terms`, green-bordered `Offer 1` (Fixed 12m) & `Offer 2` (At-will with disabled Duration & End Date), and `#102638` sticky footer (`Compose offer emails`, `Generate offer mailings`, `Save`, `Cancel`). Plain `Save` records a `Pending` offer in `Renewal offers`. `Update offer status → Accepted` persists `Accepted` in `Renewal offers` with a separate `Renew Lease` button, leaves `Accepted offers` at `0 matches`, and keeps the Active lease dates and empty `eSignature documents` unchanged.
  - **PR #14**: Shared `MoveOutTenantsModal` emits exact toast `"Tenants moved out"`, creates a `Notice given` row in `Move outs` with blank `Comments` and blank `Next lease` (while incoming `Draft lease` displays in `Move ins` for `Dec 31, 2026`), marks tenants `MOVING OUT` with `Undo move out` on Lease Summary, preserves unit `Occupied` with coexisting `Active` & `Draft` leases, and writes zero accounting entries.
- **Leasing Pipeline (`/leasing/pipeline`)**: Operational overview cards linking directly to every stage of the leasing lifecycle.
