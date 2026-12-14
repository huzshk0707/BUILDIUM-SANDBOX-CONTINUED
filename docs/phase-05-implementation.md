# Phase 5 Implementation Report — Maintenance, Tasks, Vendors, Work Orders, Projects & Open Tasks Report

**Application repository:** `https://github.com/huzshk0707/BUILD-GIT-SANDBOX` (`main`, built directly on top of the verified Phase 4.2 Data Integrity Gate)  
**Reference authority:** `https://github.com/huzshk0707/BUILDIUM-TUTORIAL` (`main` @ `bf15d8b` + PRs #1–#15 through `bdca17d64573f1508b191f07f7569633235d3468`: 20 numbered lessons, 2 additional lease-lifecycle walkthroughs, 296 screenshots, 4 walkthrough videos, 52 sanitized data CSVs / 3,810 rows). Re-verified via `git ls-remote` at completion: zero newer commits or PRs beyond PR #15.  
**Scope boundary:** Phase 5 stops cleanly after Maintenance, Tasks, Vendors, Work Orders, Projects, Community Calendar separation, Open Tasks report, December 2026 operational dataset promotion, Dashboard/Shortcuts/Property/Unit wiring, and 4 new Practice Mode exercises. Phase 6 (Communication, File permissions & eSignatures, Resident Center, Settings), Phase 7, and Phase 8 (Learner Task Mode / grading) are intentionally NOT started.

---

## 1. Architecture & Shared Domain Model

### Extended Domain Entities (`src/types/domain.ts`, `src/data/seed.ts`)
- **`Vendor` (shared across Maintenance & Accounting):** Extended with `companyName`, `firstName`, `lastName`, `isCompany`, `category`, `email`, `phone`, `website`, `insuranceExpiry`, `preferredPropertyIds`, `status`, and `notes`. Vendors added in `Maintenance → Vendors → Add vendor` or inline via `Add work order → Add new` immediately appear in `Accounting → Bills → Record bill` (`accounting.bill-modal.select.vendor`) and share real missing-insurance checks (`!vendor.insuranceProvider && !vendor.insuranceExpiry`).
- **`TaskRecord`:** Captures `taskType` (`'To do' | 'Resident request' | 'Rental owner request' | 'Contact request'`), explicit **`inIncomingQueue: boolean`** (faithfully modeling Buildium's observed Contact Request routing where saving a `Contact request` sets `inIncomingQueue: false` so `Incoming requests` remains `0 matches` while `All tasks` shows `1 match`), `subject`, `description`, `category`, `subcategory`, `propertyId`, `unitId`, `locationLabel`, `requestedByName`, `requestedByContact`, `requestedByTenantId`, `status` (`'New' | 'In progress' | 'Completed' | 'Closed' | 'Deferred'`), `priority`, `dueDate` (normalized US `M/D/YYYY` format), `assignedToStaffId`, `assignedToName`, `projectId`, `createdAt`, `updatedAt`, and `trainingReference`.
- **`WorkOrder`:** Captures `taskId` (linked parent task), `propertyId`, `unitId`, `subject`, `workToBePerformed`, `vendorId`, `vendorNotes`, `assignedToStaffId`, `assignedToName`, `status`, `priority`, `dueDate`, `invoiceNumber`, `makeVendorPreferred` (default `false`), `sendWorkOrderLinkToVendor` (default `false`), `vendorStatus`, `billIds`, `billTotal`, `billStatus`, `createdAt`, `updatedAt`, and `trainingReference`.
- **`ProjectRecord`:** Captures `name`, `description`, `propertyId`, `unitId`, `status` (`'Open' | 'Completed' | 'Closed'`), `dueDate`, `linkedTaskIds`, `createdAt`, and `updatedAt`.
- **`StaffMember` & `StaffRole`:** Supports real staff identity resolution (`BP` / Staff / Trial User / aliases from `staff-identity-aliases.csv`) for task assignment, `My tasks`, `Assigned to me`, and `Open tasks` reporting.

### Pure Business Logic (`src/utils/tasksMaintenance.ts`)
- `hasMissingVendorInsurance(vendor)` — shared deterministic missing-insurance predicate used by both Work Orders and Accounting Pay Bills by Check.
- `getResidentsForPropertyOrUnit(...)` — checks active residents/leases so selecting a vacant unit on `Resident request` yields zero residents and triggers Buildium's exact red validation blocker.
- `getOpenTasksForProperty(tasks, propertyId)` — determines whether a property has open tasks (`New` / `In progress`) for `Add work order → Add to existing task`.
- `filterTasksForQueue(tasks, queue, filters, currentStaffId)` — enforces exact separation between `Incoming requests` (`inIncomingQueue === true`), `My tasks` (assigned to current staff), and `All tasks`.
- `computeOpenTasksReport({ tasks, workOrders, projects, properties, units, vendors, filters })` — live dynamic report engine joining operational Tasks, Properties, Units, Vendors (via linked Work Orders), and Projects. Never reads from `capturedReports` CSVs, never duplicates Work Orders as separate rows, and never drops future-dated open tasks (`12/15/2026`) when filtering by `Last 90 Days` (`9/12/2026 – 12/11/2026`).
- `formatUsDateFromIso(value)` — normalizes HTML `<input type="date">` values (`YYYY-MM-DD`) into Buildium's US date display (`M/D/YYYY`, e.g., `12/15/2026`).

---

## 2. Implemented Screens & Routes (`src/screens/registry.ts`)

| Route | Component | Buildium Trial Fidelity |
|---|---|---|
| `/tasks/incoming-requests` | `TasksQueuePage` (`mode="incoming"`) | `Add task ▾` green dropdown (`To do`, `Resident request`, `Rental owner request`, `Contact request`), filters, strict `inIncomingQueue === true` membership |
| `/tasks/all` & `/tasks/my-tasks` | `TasksQueuePage` (`mode="all" \| "my"`) | `Tasks` / `Analytics` tabs (`Tasks performance` explicit preview boundary), `(2) New, In progress` default status filter, live counts |
| `/tasks/add` | `AddTaskPage` | Supports `?type=to-do\|resident-request\|rental-owner-request\|contact-request`; vacant-unit Resident request blocker (`There is an error above that needs fixing.`); Contact request required `Assigned to` & staff-sharing disclosure (`Email staff members who opted into task notifications.`); To do empty-project message (`No open projects found for ...`) |
| `/tasks/:taskId` | `TaskDetailPage` | 5 tabs (`Summary`, `Work orders`, `Work sessions`, `Communications`, `Updates`); explicit preview boundaries for `Work sessions`, `Clock in`, `Completed tasks` closeout; live `Project at <Property>: <Project>` link; `Work orders` tab with `Add work order` CTA |
| `/tasks/projects` | `ProjectsPage` | Projects directory with `Create project` CTA, status/property filters, and linked task counts |
| `/tasks/projects/new` | `CreateProjectPage` | Creates a project scoped to a property and links ONLY explicitly selected existing tasks (zero task duplication) |
| `/tasks/projects/:projectId` | `ProjectDetailPage` | Project detail showing linked tasks table, `+ Add existing task` modal, and isolated property scope |
| `/tasks/recurring` | `RecurringTasksPage` | Explicit Buildium preview boundary (`Recurring tasks` schedule creation not captured in trial) |
| `/maintenance/vendors` | `VendorsPage` | Shared Vendors directory with Insurance status, Preferred indicators, and `Add vendor` link |
| `/maintenance/vendors/new` | `AddVendorPage` | Standalone fictional vendor creation form with optional insurance fields (never fabricates insurance) |
| `/maintenance/vendors/:vendorId` | `VendorDetailPage` | Vendor summary showing Contact info, Missing Insurance notice, Linked Work Orders, and Linked Accounting Bills |
| `/maintenance/work-orders` | `WorkOrdersPage` | 12-column Buildium Work Orders grid (`WORK ORDER`, `PROPERTY`, `UPDATED`, `AGE`, `DUE`, `STATUS`, `ASSIGNED TO`, `PRIORITY`, `VENDOR`, `VENDOR STATUS`, `BILL TOTAL`, `BILL STATUS`) |
| `/maintenance/work-orders/new` | `AddWorkOrderPage` | Both standalone mode (`Add to existing task` exact red no-open-tasks blocker + `Create new task` preview boundary) and task-linked mode (`Add work order for <Task>`, inline `Add new` vendor modal, exact missing-insurance warning, unchecked `Make this vendor preferred` & `Send work order link to vendor`) |
| `/maintenance/work-orders/:workOrderId` | `WorkOrderDetailPage` | Inherited task header, `< All work orders`, `New` status pill, Work order card, Contacts card (orange vendor initial + non-sending `Send email` notice), Location card, empty `Linked work orders` card, explicit `Enter bill` / `Clock in` boundaries |
| `/maintenance/property-inspections` & `/maintenance/inventory-assets` | `MaintenancePreviewBoundaryPage` | Explicit trial preview boundaries matching `staff-trial-coverage.md` (`Perform inspections anywhere` / `Inventory storage`) |
| `/calendars/community-calendar` | `CommunityCalendarPage` | December 2026 monthly calendar kept strictly separate from internal tasks/projects; cancelable `Create event` preview modal creating zero calendar entries |
| `/reports/open-tasks` | `OpenTasksReportPage` | Live dynamic `Open tasks` report (`Reports → Individual reports` searchable by `task`) with Property, Status, Category, Assigned to, and Date Range (`Last 90 Days` `9/12/2026 – 12/11/2026`) filters + CSV/Excel/PDF export |

---

## 3. Cross-Module Integrations

- **Staff Dashboard (`src/pages/DashboardPage.tsx`):** Wired `Tasks` (`Incoming requests` / `Assigned to me`) and `Overdue Tasks` (`My overdue tasks` / `All overdue tasks`) cards directly to live store selectors while preserving exact empty-state copy when clean Live Mode has zero tasks.
- **Sidebar Shortcuts (`src/data/navigationMenu.ts`):** `Shortcuts → Add to do`, `Add resident request`, `Add rental owner request`, `Add contact request`, `Add work order`, `Add vendor`, and `Add project` route directly to their real Phase 5 creation pages.
- **Property & Unit Detail (`PropertyDetailPage.tsx`, `UnitDetailPage.tsx`):** Property `Tasks` and `Vendors` tabs render live property-scoped tasks and vendors; `Inventory and assets` renders an honest trial preview boundary; Unit Detail displays a live `Tasks & Work orders` card linking directly to task/work-order detail screens.
- **Global Search (`src/utils/globalSearch.ts`, `GlobalSearchOverlay.tsx`):** Indexed Tasks, Work Orders, Projects, and Vendors into live search across all environments.
- **Practice Mode (`src/data/phase5Lessons.ts`, `src/data/practicePresets.ts`, `src/components/practice/LessonCatalogModal.tsx`):** Added 2 isolated presets (`juniper-unit2-vacant-maintenance`, `juniper-task-project-ready`) and 4 guided lessons (`p5-01` through `p5-04`) under a new `Maintenance & Tasks` catalog tab, bringing the total from **26 → 30 guided lessons** without modifying any prior exercise.

---

## 4. Non-Transactional Safety Boundaries Preserved

- Zero external emails, SMS, vendor portal links, or calendar invites are ever transmitted (`Send work order link to vendor` defaults unchecked; `Send email` on Vendor/Work Order detail is a safe offline notice).
- Creating tasks, work orders, or projects never creates Accounting bills, bank transactions, or Community calendar events (`0` financial side effects).
- Unverified trial workflows (`Create new task` tab inside `Add work order`, `Recurring tasks`, `Property inspections`, `Inventory and assets`, `Work sessions`, `Clock in`, `Tasks performance`, `Completed tasks`, and `Create event` on Community calendar) are explicitly marked as safe preview boundaries.
