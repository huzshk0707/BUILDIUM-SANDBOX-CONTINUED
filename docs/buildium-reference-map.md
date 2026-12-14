# Buildium Reference Map (`huzshk0707/BUILDIUM-TUTORIAL`)

**Audited source repository:** `https://github.com/huzshk0707/BUILDIUM-TUTORIAL` (read-only reference; not merged or modified)  
**Audit scope:** `main` (`bf15d8b`) plus all fifteen stacked open Pull Requests (`PR #1` through `PR #15`, cumulative tip `bdca17d64573f1508b191f07f7569633235d3468`)  
**Total reference artifacts inventoried:** **296 screenshots** (`.png`/`.jpg` across 26 directories; `282` at PR #13 + `14` added in PR #14 for `move-in-out-readback/`), **4 edited screenshot walkthrough clips** (`.mp4`, `300` total media files in `screenshots/`), **22 lesson files** (`lessons/01`–`20` plus `lessons/13-renewal-offer-save-and-readback.md` and `lessons/13-move-in-out-and-transfer-review.md`), **6 sample fixtures** (`samples/`, including PR #15 `samples/sandbox-data/post-workflows-2026-12-13-sandbox.zip`), **6 authoring inventories** (`authoring/`), and `README.md`.

---

## 1. Branch & Stacked Pull Request Lineage

The twelve open PRs form a strictly linear stack on top of `main`:

| Ref | Branch Name / Scope | Head SHA | Parent SHA | Scope Added | Images Added | Videos Added |
|---|---|---|---|---|---:|---:|
| `main` | `main` | `bf15d8b` | `939a305` | Lessons 1–9, baseline accounting/reports/banking/owner-packet/reconciliation captures, 4 PDF samples, 3 authoring files | 103 | 0 |
| `PR #1` | `training/staff-navigation-lesson-10` | `4be0f15` | `bf15d8b` | App-wide staff trial navigation JSON + coverage map + Lesson 10 (Dashboard, Global Search, Cedar Court, Shortcuts) | +9 | 0 |
| `PR #2` | `training/rentals-lesson-11` | `f2e3253` | `4be0f15` | Lesson 11 (Property/Unit listing edit, TRAINING-05 Lease Summary/Tenants, Tenant Summary, Owner Properties, Notes/Files) | +13 | 0 |
| `PR #3` | `training/leasing-lesson-12` | `cb9ffec` | `f2e3253` | Lesson 12 (Unlisted units, Listing details edit, Add prospect, Link request, Create applicant, Screening gate, Add lease/Unsigned draft review) | +19 | 0 |
| `PR #4` | `training/lease-lifecycle-lesson-13` | `f51ff60` | `cb9ffec` | Lesson 13 (Lease management 6 queues: Renewals Not Started/Offers/Accepted, Move outs, Move ins, Vacancies; Offer & Move-out & Comment rehearsals) | +15 | 0 |
| `PR #5` | `training/property-unit-files-lesson-14` | `2cbcec3` | `f51ff60` | Lesson 14 (Add Multi-Family property, Add Unit 2, Upload internal property file, All files readback & byte-verified download) | +25 | +2 |
| `PR #6` | `training/maintenance-lesson-15` | `6cfde9e` | `d85d93f` → `2cbcec3` | Lesson 15 (Incoming requests, Resident request validation blocker, Contact request save, All tasks readback, Add work order, Add fictional vendor, Linked work order reload) | +28 | +2 |
| `PR #7` | Lesson 16: Tasks, projects & Community calendar | `a5232e5` | `6cfde9e` | Lesson 16 (`All tasks → Add task → To do` TASK-016, `All projects → Create project` & link task, `Calendars → Community calendar` month view & canceled resident event form) | +13 | 0 |
| `PR #8` | Lesson 17: Email drafts & recipient review | `0cd389a` | `a5232e5` | Lesson 17 (Email drafting dock, recipient review, draft persistence without sending external email) | +12 | 0 |
| `PR #9` | Lesson 18: File permissions & eSignatures | `89664be` | `0cd389a` | Lesson 18 (Property file preview, Rental owners/Tenants sharing switches left off, `Files → eSignature documents` Dropbox Sign entry points, Templates/Settings read-only) | +12 | 0 |
| `PR #10` | Lesson 19: Staff, rental owner & resident views | `ba05696` | `89664be` | Lesson 19 (Staff tenant Summary, Resident Center Home & `TRAINING-05` `$450` Payments history, Rental Owner role-switch notice, Owner `Financials`, `Documents → Shared Reports`, PDF preview & Download) | +10 | 0 |
| `PR #11` | Lesson 20: Open tasks, Report settings & Analytics Hub | `9a4bcf3` | `ba05696` | Lesson 20 (`Reports → Open tasks` Juniper filter returning MAINT-015 & TASK-016, `Reports → Report settings` Prepared by & Logo preview, `Analytics Hub` 6-topic upgrade card) | +6 | 0 |
| `PR #12` | Unsigned lease Save evidence gate & verified Save | `487949a` (`b6d46d0` → `b33b548` → `487949a`) | `9a4bcf3` | Lesson 12/13 addendum: applicant-linked unsigned draft lease Save & reload readback (`leasing-draft-save/01`–`07`; `eSignature Status: Not sent`, `Lease Status: Not executed`) | +7 | 0 |
| `PR #13` | Renewal offer save & acceptance status readback | `16d0c31` | `487949a` | Lesson 13 follow-up (`13-renewal-offer-save-and-readback.md`): disposable Juniper lease `Generate offer` plain `Save` -> `Not sent`, `Update offer status` -> `Accepted` persisted in `Renewal offers` while `Accepted offers` stays `0 matches` and active lease term remains unchanged (`renewal-offer-readback/`) | +10 | 0 |
| `PR #14` | Move-in, move-out & transfer review readback | `f6fdc4f` | `16d0c31` | Lesson 13 follow-up (`13-move-in-out-and-transfer-review.md`): scheduled future Move-Out (`12/13/2026`, `12/31/2026`) toast `"Tenants moved out"`, `Notice given` with blank Comments & blank Next lease, coexisting Active + Draft lease on Occupied unit, `MOVING OUT` / `Undo move out` on Lease Summary, and non-transfer Unit picker boundary (`move-in-out-readback/`) | +14 | 0 |
| `PR #15` | Sanitized post-workflow offline sandbox dataset | `bdca17d` | `f6fdc4f` | Adds `samples/sandbox-data/README.md` & `samples/sandbox-data/post-workflows-2026-12-13-sandbox.zip` (`SHA-256: 0cda5a5dfd82cc4a729a12396a52252c8a6b90c87feac18080c97b2059cb52f3`, 52 data CSVs / 3,810 rows, 71 manifest entries, 428 data dictionary rows; re-checked at Phase 7 completion via `git fetch`: `main` remains `bf15d8b` with 15 open PRs through `bdca17d` and 0 newer commits; all 296 screenshots indexed in `docs/phase-07-visual-coverage-register.md`) | 0 | 0 |
| **Cumulative Total (`PR #15`)** | — | **`bdca17d`** | — | **20 Numbered Lessons + 2 Lease-Lifecycle Walkthroughs (22 Lessons) + Complete Trial Inventory + 52-Table Sanitized Dataset** | **296** | **4** |

---

## 2. Complete Screenshot Corpus Breakdown (212 Images + 4 Videos)

### A. Previously Audited in Chunk 6 Baseline (58 Images on `main`)

| Directory | Count | Source Ref | Primary Lesson(s) | Coverage Notes |
|---|---:|---|---|---|
| `screenshots/` (root `01`–`10`) | 10 | `main` | Lessons 1–2 | Sidebar, Rentals/Accounting flyouts, Rent roll, Reports, Banking, Rent account tabs, Reconciliation controls |
| `screenshots/priority/` | 27 | `main` | Lessons 1–3 | Full-viewport Report catalog, Rent roll Details/Summary/Balance due, Cash flow filters/results, Unpaid bills filters/empty/export menu, Banking register, Reconciliation history |
| `screenshots/tenant-payment/` | 11 | `main` | Lesson 5 | Enter charge, Starting ledger, Receive payment, Receipt overlay, Record deposit, Trust account post-deposit, Edit deposit, Delinquent tenants aging |
| `screenshots/vendor-bill/` | 10 | `main` | Lesson 4 | Blank Record bill, Vendor picker, Filled MC-102, Unpaid bills row, Unpaid bills report search/filters/results, Export menu/dialog, PDF Page 1 |
| **Chunk 6 Subtotal** | **58** | `main` | **Lessons 1–5** | Baseline audited in `docs/chunk-06-fidelity-audit.md` |

### B. New on `main` After Chunk 6 (45 Images — Lessons 4 follow-up & 6–9)

| Directory | Count | Source Ref | Primary Lesson(s) | Representative Screenshots & Workflows |
|---|---:|---|---|---|
| `screenshots/paid-bill/` | 9 | `main` | Lesson 6 | `01-bill-before-save.jpg`..`09-november-unpaid-report.jpg`: MC-101 ($150) bill, Pay bills by check selection, Prepare payment modal, Paid bills tab, Bank register check row, Nov 30 Unpaid bills recheck |
| `screenshots/november-close/` | 12 | `main` | Lesson 7 | `01-cash-filters.jpg`..`16-rent-roll-balance-due.jpg`: Income statement detailed (Cash & Accrual), Balance sheet (Accrual tie-out), Income statement by unit (Property Level Repairs), Cash flow ($8,745.95), Rent roll Balance Due |
| `screenshots/owner-packet/` | 12 | `main` | Lesson 8 | `01-statement-filters.jpg`..`15-sanitized-statement-page.png`: Rental owner statement filters, Batched reports list, 6-step batch wizard (single property, 2 reports, Nov filters, MC-101 PDF attachment, 3-item review, Consolidated PDF), Ready batch, Share recipient review |
| `screenshots/owner-delivery/` | 3 | `main` | Lesson 8 (Sec. 6) | `recipient.jpg`, `shared.jpg`, `owner-files.jpg`: Controlled Cedar Court owner packet share, Shared timestamp in batch list, Shared Reports PDF in Owner Files tab |
| `screenshots/manual-reconciliation/` | 4 | `main` | Lesson 9 | `01-register.jpg`, `02-statement.jpg`, `03-cleared.jpg`, `04-completed.jpg`: Unlinked practice checking register ($1,550), Statement setup ($1,600), Clearing screen ("You did it!"), Completed reconciliation ($50 outstanding check 9002) |
| `screenshots/property-aging/` | 5 | `main` | Lesson 4 (Sec. 2) | `bill-before.jpg`, `bill-after.jpg`, `original.jpg`, `cedar.jpg`, `both-summary.jpg`: CC-201 ($90) on Cedar Court, Property groups (`November Aging [TRAINING]`), 1–30 vs 31–60 Days aging ($165 total) |
| **New `main` Subtotal** | **45** | `main` | **Lessons 4b, 6–9** | Total `main` corpus = **103 images** |

### C. New Across Stacked Open PRs #1–#6 (109 Images + 4 Videos — Lessons 10–15)

| Directory | Images | Videos | Source PR | Primary Lesson | Workflows Captured |
|---|---:|---:|---|---|---|
| `screenshots/dashboard-property-navigation/` | 9 | 0 | PR #1 (`4be0f15`) | Lesson 10 | Dashboard cards (`01`), Global search overlay (`02`, `09`), Property Summary (`03`), Unit list & `…` actions (`04`, `05`), Vacant Unit 1 (`06`), Properties grid (`07`), Shortcuts flyout (`08`) |
| `screenshots/rentals-records/` | 13 | 0 | PR #2 (`f2e3253`) | Lesson 11 | Property `Edit listing information` modal (`01`–`03`), Unit inline `Listing information` edit (`04`–`06`), Occupied `TRAINING-05` unit (`07`), Lease Summary & Tenants tab (`08`–`09`), Tenant Summary (`10`), Owner Properties (`11`), Property Notes & Files (`12`–`13`) |
| `screenshots/leasing-vacancy-to-draft/` | 19 | 0 | PR #3 (`cb9ffec`) | Lesson 12 | Unlisted units grid (`02`), Listing details & inline Unit details edit (`03`–`05`), Add prospect full-screen drawer & unassigned request (`06`–`08`), Link request to Cedar Court Unit 1 (`09`–`10`), Create contact-free applicant (`11`–`13`), Application tab & automated screening acknowledgement gate (`14`–`15`), Approved status (`17`), Add lease Signed→Unsigned draft review & Applicant Center email warning (`18`–`21`) |
| `screenshots/lease-lifecycle/` | 15 | 0 | PR #4 (`f51ff60`) | Lesson 13 | Lease management 6 queues: Renewals `Not Started` (`01`, `10`–`12`), `Renewal offers` (`02`), `Accepted offers` (`03`), Leasing `Move outs` (`04`), `Move ins` (`05`), `Vacancies` & row menu (`06`–`07`, `15`); `Add comment` modal (`08`–`09`), `Move out tenants` dialog (`13`), `Generate renewal offers` full-screen view (`14`) |
| `screenshots/add-property-unit/` | 16 | 1 | PR #5 (`2cbcec3`) | Lesson 14 | Rentals menu (`01`), Properties (`02`), Add property form (`03`–`08b`: Multi-Family, address, pencil rename, Trust account, Unit 1), Saved Summary (`09`), Add unit form (`10`–`13`), Saved Unit 2 & 2-unit readback (`14`–`15`), `walkthrough.mp4` |
| `screenshots/property-files/` | 9 | 1 | PR #5 (`2cbcec3`) | Lesson 14 | Property Files empty state (`16`), Upload File modal & Save without sharing (`17`–`20`), Files flyout menu (`21`), All files filtered by Location: Rental (`22`), Row `…` Download (`23`), Reload persistence (`24`), `walkthrough.mp4` |
| `screenshots/maintenance-intake/` | 13 | 1 | PR #6 (`6cfde9e`) | Lesson 15 | Incoming requests (`02`), Add task menu (`03`), Resident request & missing-resident red validation blocker (`04`–`06`), Contact request draft & Staff sharing card (`08`–`09`), Work orders grid (`11`), Add work order link mode & "no open tasks" red alert (`13`–`14`), Create new task Unit 2 & Vendor creation preview & submit boundary (`17`, `19`, `21`), `preview-walkthrough.mp4` |
| `screenshots/maintenance-save/` | 15 | 1 | PR #6 (`6cfde9e`) | Lesson 15 | Required assignee validation (`04`), Ready Contact request (`05`), Saved request Summary (`06`), Incoming requests 0 matches (`07`), All tasks 1 match (`08`), Request Work orders tab (`10`), Inherited Add work order form (`11`), Add fictional vendor modal & missing insurance warning (`12`–`13`), Work order subject/scope & unchecked vendor link (`15`–`16`), Saved order & reloaded request/order/tab (`17`–`20`), `save-and-verify.mp4` |
| `screenshots/task-project-calendar/` | 13 | 0 | PR #7 (`a5232e5`) | Lesson 16 | `All tasks → Add task → To do` (`TASK-016`), `All projects → Create project` & link task, `Calendars → Community calendar` December view & canceled resident event form |
| `screenshots/communication/` | 12 | 0 | PR #8 (`0cd389a`) | Lesson 17 | Email draft composer, recipient review, draft persistence without external email send |
| `screenshots/files-esignatures/` | 12 | 0 | PR #9 (`89664be`) | Lesson 18 | Property file preview, Rental owners/Tenants sharing switches left off, `Files → eSignature documents` Dropbox Sign entry points, Templates/Settings read-only |
| `screenshots/role-views/` | 10 | 0 | PR #10 (`ba05696`) | Lesson 19 | Staff Dashboard & tenant Summary (`01`–`04`), Resident Center Home & `TRAINING-05` `$450` payment history (`05`–`06`), Rental Owner role-switch notice (`07`), Owner `Financials` (`08`), Owner `Documents` (`09`), Owner PDF preview & Download (`10`) |
| `screenshots/reports-settings/` | 6 | 0 | PR #11 (`9a4bcf3`) | Lesson 20 | Report catalog task search (`01`), `Open tasks` defaults/Juniper filters/result returning `MAINT-015` & `TASK-016` (`02`–`04`), `Report settings` Prepared by & Logo preview (`05`), `Analytics Hub` 6-topic upgrade card (`06`) |
| `screenshots/leasing-draft-save/` | 7 | 0 | PR #12 (`b33b548`, `487949a`) | Lesson 12/13 addendum | Verified applicant-linked unsigned draft lease Save & reload readback (`01`–`07`; `eSignature Status: Not sent`, `Lease Status: Not executed`) |
| `screenshots/renewal-offer-readback/` | 10 | 0 | PR #13 (`16d0c31`) | Lesson 13 follow-up | Disposable Juniper lease renewal offer plain `Save` (`Not sent`), `Update offer status` (`Accepted` persisted in `Renewal offers` while `Accepted offers` remains `0 matches`), and unchanged Active lease verification (`04`–`15`) |
| `screenshots/move-in-out-readback/` | 14 | 0 | PR #14 (`f6fdc4f`) | Lesson 13 follow-up | Scheduled future Move-Out (`Notice given`, blank Comments, blank Next lease), toast `"Tenants moved out"`, Move-Ins (`Dec 31, 2026`, `Draft lease`), Occupied unit with coexisting Active + Draft leases, Lease Summary `MOVING OUT` / `Undo move out`, Edit modal `Unit` picker boundary |
| **PR #1–#15 Subtotal** | **193** | **4** | **PR #1–#15** | **Lessons 10–20 + 13b/13c** | Combined total = **296 images + 4 videos (300 media files)** |

---

## 3. Lessons, Samples, and Authoring Inventory

### Lessons (`lessons/` — 20 files)

| File | Ref | Primary Topic | Status in Trial |
|---|---|---|---|
| `lessons/01-navigation-and-rent-roll.md` | `main` | Navigation, working Rent roll, Rent roll report | Verified |
| `lessons/02-banking-and-reconciliation.md` | `main` | Banking register & reconciliation history (read-only) | Verified |
| `lessons/03-priority-report-click-through.md` | `main` | Rent Roll, Cash Flow, Unpaid Bills report click-through | Verified |
| `lessons/04-unpaid-vendor-bill-and-pdf.md` | `main` | MC-102 ($75) bill, Portrait PDF, CC-201 ($90) two-property aging & private group | Verified |
| `lessons/05-offline-rent-payment-and-deposit.md` | `main` | TRAINING-05 $1,200 charge, $750 receipt, $750 deposit, $450 aging | Verified |
| `lessons/06-paid-repair-bill-and-register.md` | `main` | MC-101 ($150) bill, manual check payment, Paid bills, bank register | Verified |
| `lessons/07-november-financial-reports.md` | `main` | 7-report November close tie-out (P&L Detailed Cash/Accrual, Balance Sheet, Cash Flow, Rent Roll, Delinquent, Unpaid Bills, P&L by Unit) | Verified |
| `lessons/08-november-owner-packet.md` | `main` | Rental Owner Statement, 6-step Batched Reports wizard, 6-page Consolidated PDF, controlled Cedar Court owner delivery | Verified (original unshared; Cedar Court delivered) |
| `lessons/09-manual-bank-reconciliation.md` | `main` | Unlinked practice checking account, $1,000 baseline, $1,600 manual reconciliation with $50 outstanding check 9002 | Verified |
| `lessons/10-dashboard-search-and-property-navigation.md` | PR #1 | Dashboard cards, Global search (`Cedar Court`, `TRAINING-05`, empty), Property Summary, Unit list/detail, Properties grid, Shortcuts | Verified (read-only) |
| `lessons/11-rentals-property-unit-lease-tenant-owner.md` | PR #2 | Edit property & unit listing descriptions, trace TRAINING-05 Unit→Lease→Tenant, Owner Properties, Property Notes & Files | Verified |
| `lessons/12-leasing-vacancy-to-unsigned-draft.md` | PR #3 + PR #12 | Unlisted units→Listing details edit, Add prospect & link request, Create applicant, Screening gate, Add draft lease unsigned Save & reload readback | Verified saved & reopened (no eSignature/execution) |
| `lessons/13-lease-lifecycle.md` | PR #4 + PR #12 | Lease management 6 queues (Renewals & Leasing), Generate renewal offers review, Move out tenants dialog, Vacancy Add comment rehearsal | Verified as preview/rehearsal; no destructive submits |
| `lessons/13-renewal-offer-save-and-readback.md` | PR #13 (`16d0c31`) | Disposable Juniper lease `Generate offer` plain `Save` (`Not sent`) -> `Update offer status` (`Accepted` in `Renewal offers`) vs empty `Accepted offers` queue vs unchanged Active lease term | Verified saved & reloaded (no email, no eSignature, no lease renewal execution) |
| `lessons/13-move-in-out-and-transfer-review.md` | PR #14 (`f6fdc4f`) | Future Move-Out (`12/13/2026`, `12/31/2026`), toast `"Tenants moved out"`, `Notice given` + blank Comments + blank Next lease, coexisting Active & Draft leases on Occupied unit, `MOVING OUT` / `Undo move out`, non-transfer Edit Unit picker | Verified saved & reloaded (zero accounting entries) |
| `lessons/14-create-property-unit-and-verify-file.md` | PR #5 | Add Multi-Family property (`Juniper Workshop [TRAINING]`), Add Unit 2, Upload internal TXT file, All files readback & byte-verified download | Verified |
| `lessons/15-maintenance-request-and-work-order.md` | PR #6 | Resident request blocker, Contact request save, All tasks vs Incoming requests behavior, Add work order + fictional vendor, Reload readback | Verified saved as `New`; closeout unverified |
| `lessons/16-task-project-and-calendar.md` | PR #7 | To-do task (`TASK-016`), Create project & link task, Community calendar month view & canceled resident event | Verified (event canceled) |
| `lessons/17-email-draft-and-recipient-review.md` | PR #8 | Email draft composition & recipient review without external send | Verified (draft only) |
| `lessons/18-file-permissions-and-esignatures.md` | PR #9 | Property file sharing switches left off, `Files → eSignature documents` Dropbox Sign entry points, Templates/Settings read-only | Verified (read-only) |
| `lessons/19-staff-owner-resident-views.md` | PR #10 | Staff tenant Summary, Resident Center Home & `$450` Payments history, Rental Owner role switch, Owner `Financials`, `Documents → Shared Reports`, PDF preview & Download | Verified (read-only role comparison) |
| `lessons/20-open-tasks-report-settings-and-analytics.md` | PR #11 | `Open tasks` Juniper run (`MAINT-015` + `TASK-016`), `Report settings` defaults (not saved), `Analytics Hub` 6-topic upgrade gate | Verified (read-only settings/gate) |

### Sample Fixtures (`samples/` — 6 files)

| File | Ref | Purpose |
|---|---|---|
| `samples/unpaid-bills-mc-102-sanitized.pdf` | `main` | Sanitized 1-page Portrait PDF export of Unpaid Bills (`MC-102`, `$75.00`) |
| `samples/MC-101-TRAINING-INVOICE.pdf` | `main` | Dummy `$150.00` repair invoice marked `TRAINING SAMPLE / NOT PAYABLE` attached to Lesson 8 owner packet |
| `samples/november-owner-packet-sanitized.pdf` | `main` | Verified 6-page consolidated November owner packet (Pages 1–4 Owner Statement, Page 5 Cash P&L Detailed, Page 6 MC-101 Invoice) |
| `samples/lesson-09-mock-bank-statement.pdf` | `main` | Mock Dec 2–8, 2026 bank statement (`$1,600.00` ending balance, Check 9001 cleared, Check 9002 outstanding) |
| `samples/TRAINING-FILES-014.txt` | PR #5 | 124-byte synthetic file (`Reference: FILES-014`, SHA-256 `78cced8ce7b45674bc6f70326404b09db450665849dd937b2100960e1ba14df2`) |
| `samples/sandbox-data/post-workflows-2026-12-13-sandbox.zip` | PR #15 (`bdca17d`) | Sanitized post-workflow dataset snapshot for offline sandbox validation |

### Authoring & Navigation Maps (`authoring/` — 6 files)

| File | Ref | Role in Sandbox Development |
|---|---|---|
| `authoring/trial-menu-inventory.json` | `main` | Exact submenu label lists for all 10 collapsible sidebar/footer flyout menus |
| `authoring/accounting-practice-plan.md` | `main` | Authoritative accounting tie-out math (`$600` cash profit, `$975` accrual profit, `$450` AR, `$75` AP, `$1,600` bank vs `$1,550` book) |
| `authoring/lesson-template.md` | `main` | Standard structure for documenting verified trial workflows |
| `authoring/staff-trial-navigation.json` | PR #1 | Canonical Buildium URL routes, sidebar order (13 modules), footer menus (3), and all 66 flyout submenu items with `opens_new_tab` flags |
| `authoring/staff-trial-coverage.md` | PR #1–#6 | 145-row master verification status table distinguishing `Verified in trial`, `Visible only`, `Blocked in trial`, `Already covered`, and `Still to explore` |
| `authoring/non-accounting-chapter-plan.md` | PR #1–#6 | Planned non-accounting chapters (Lessons 10–15 complete; 16–20+ planned for Tasks/Projects/Calendars, Communication, Files/eSign, Role views, Non-accounting reports/Settings) |

---

## 4. Authoritative Buildium Staff Navigation Map

From `authoring/staff-trial-navigation.json` (observed December 9, 2026):

- **Primary Sidebar (13 items in exact order):** `Dashboard`, `Rentals`, `Leasing`, `Accounting`, `Maintenance`, `Tasks`, `Communication`, `Calendars`, `Files`, `Reports`, `Analytics Hub`, `Add-on services`, `Shortcuts`.
- **Sidebar Footer (3 items + Trial card):** Trial countdown + orange `BUY NOW` button; `Help & Support` (6 links), `Settings` (9 links), `Account` (`BP` avatar: `My settings`, `Sign out`).
- **Flyout Submenus Currently Missing from Sandbox `screenRegistry`:**
  - `Leasing` (7 links): `Listings`, `Pipeline`, `Prospects`, `Applicants`, `Draft leases`, `Lease renewals`, `Leasing`
  - `Maintenance` (4 links): `Vendors`, `Work orders`, `Property inspections`, `Inventory and assets`
  - `Tasks` (5 links): `Incoming requests`, `My tasks`, `All tasks`, `Recurring tasks`, `All projects`
  - `Communication` (8 links): `Emails`, `Text messages`, `Mailings`, `Announcements`, `Mailing and email templates`, `Automated email settings`, `Resident Center settings`, `Public site`
  - `Calendars` (1 link): `Community calendar`
  - `Files` (2 links): `All files`, `eSignature documents`
  - `Shortcuts` (19 quick-action links across Leases, Accounting, Tasks, Work orders, Reports)
  - `Help & Support` (6 links), `Settings` (9 links), `Account` (2 links)

---

## 5. Observed Trial Boundaries & Permission Restrictions

These real Buildium trial boundaries MUST be faithfully modeled rather than bypassed or invented:

1. **Analytics Hub (`Blocked in trial`):** Displays upgrade gate (`"Upgrade to unlock data and insights!"`); underlying analytics unavailable in trial.
2. **Sign in as user — Rental Owner (`Blocked in trial`):** Disabled button on Owner Summary (`"Two-factor authentication is required to sign in as a different user."`).
3. **Resident Request for Vacant Unit (`Blocked in trial`):** `Tasks → Incoming requests → Add task → Resident request` requires a resident; searching a vacant unit yields none and triggers red validation (`"There is an error above that needs fixing."`).
4. **Work Order Link to Property With No Open Tasks (`Blocked in trial`):** `Add work order → Add to existing task` for a property with no open tasks disables the task picker and shows red alert `"There are no open tasks for this property. Create a new task instead."`
5. **Contact Request Routing Quirk (`Verified in trial`):** Saving a `Contact request` via `Incoming requests → Add task` lands in `All tasks` (`New`), while `Incoming requests` remains `0 matches`.
6. **Automated Screening Gate (`Trial preview only`):** `Applicant → Application → Manually enter application details` opens an acknowledgement dialog warning that automated screening may be ordered when name + email are provided.
7. **Draft Lease Applicant Center Email Warning (`Trial preview only`):** `Add lease → Unsigned` (`Add draft lease`) warns under `Move-in charges` that saving an applicant-linked draft sends an Applicant Center welcome email (separate from Resident Center Welcome Email).
8. **Lease Lifecycle Destructive Transitions (`Trial preview only`):** `Generate renewal offers`, `Move out tenants` (permanent renters insurance deletion warning), and `Vacancies → Add comment` were rehearsed through Cancel; full live state transitions belong to a disposable contact-free lease.
9. **Add-on Services & Property Inspections (`Trial preview only`):** Trial surfaces catalog/informational landing pages (`Upgrade account`, `Perform inspections anywhere`) rather than active paid modules.
10. **Vendor Missing Insurance Warning (`Verified in trial`):** Assigning a vendor with no insurance policy triggers yellow alert banner on `Pay bills by check` and inline warning on `Add work order`.
