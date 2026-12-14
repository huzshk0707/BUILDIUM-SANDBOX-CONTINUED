# Phase 5 Maintenance & Work Order Verification Report (Lesson 15)

**Reference authority:** `BUILDIUM-TUTORIAL` PR #6 (`6cfde9e`), `lessons/15-maintenance-request-and-work-order.md`, `screenshots/maintenance-intake/` (13 screenshots + video), `screenshots/maintenance-save/` (15 screenshots + video).  
**Automated verification:** `src/utils/phase5.test.ts` (unit tests) and `tests/e2e/phase-05-maintenance-tasks-projects-reports.spec.ts` (Test 1).

---

## 1. Vacant-Unit Resident Request Blocker (`maintenance-intake/04`–`06`)

| Requirement | Verified Sandbox Behavior | Evidence |
|---|---|---|
| Entry path | `Tasks → Incoming requests → Add task ▾ → Resident request` | Verified via E2E Test 1 |
| Vacant unit selection | Selecting `Juniper Workshop [TRAINING]` → `Unit 2` (vacant, zero active leases/residents) yields zero residents in `Requested by` | `getResidentsForPropertyOrUnit` returns `[]` |
| Exact validation blocker | Submitting without a resident highlights `REQUESTED BY (REQUIRED)` and renders exact red banner: `There is an error above that needs fixing.` | `docs/screenshots/phase-05/01-resident-request-blocker.png` |
| Cancel safety | Clicking `Cancel` returns to `Incoming requests` and creates **0** task records | Verified (`tasks.length === 0`) |

---

## 2. Standalone Work Order Blocker & Preview Boundary (`maintenance-intake/11`, `13`, `14`, `19`, `21`)

| Requirement | Verified Sandbox Behavior | Evidence |
|---|---|---|
| Entry path | `Maintenance → Work orders → Add work order` | Verified via E2E Test 1 |
| `Add to existing task` blocker | Selecting `Juniper Workshop [TRAINING]` before any open tasks exist disables the task selector and displays exact red alert: `There are no open tasks for this property. Create a new task instead.` | `docs/screenshots/phase-05/02-work-order-no-open-tasks-blocker.png` |
| `Create new task` tab boundary | Switching to `Create new task` renders an explicit trial preview-only boundary (never fabricates unverified standalone work-order task creation) | Verified via E2E Test 1 |
| Cancel safety | Canceling leaves `Work orders` empty (`0` records created) | Verified |

---

## 3. Contact Request `MAINT-015` Save & Queue Routing (`maintenance-save/04`–`08`)

| Requirement | Verified Sandbox Behavior | Evidence |
|---|---|---|
| Required assignee validation | Submitting `Contact request` without `Assigned to` blocks save with red inline validation | Verified via unit + E2E |
| Staff sharing disclosure | Displays checked non-toggleable staff sharing card with exact trial copy: `Email staff members who opted into task notifications.` (safe offline simulation; zero external email sent) | `docs/screenshots/phase-05/03-contact-request-ready.png` |
| Saved fields | Subject `MAINT-015 [TRAINING] Front door latch sticks`, Category `Maintenance Request`, Subcategory `General`, Property `Juniper Workshop [TRAINING]`, Unit `2`, Status `New`, Priority `Normal`, Assigned to `Staff`, blank Due date | Persisted across reload |
| Exact Buildium routing behavior | Saved `Contact request` sets `inIncomingQueue: false`: `Tasks → Incoming requests` shows **`0 matches`**, while `Tasks → All tasks` shows **`1 match`** (`MAINT-015 [TRAINING] Front door latch sticks`) | `docs/screenshots/phase-05/04-all-tasks-maint015.png` |

---

## 4. Task-Linked Work Order, Inline Fictional Vendor & Missing Insurance Warning (`maintenance-save/10`–`20`)

| Requirement | Verified Sandbox Behavior | Evidence |
|---|---|---|
| Inherited heading | Navigating `All tasks → MAINT-015 → Work orders tab → Add work order` opens `Add work order for MAINT-015 [TRAINING] Front door latch sticks` with Property/Unit inherited | Verified via E2E Test 1 |
| Inline `Add new` vendor | Creating `Juniper Test Repairs [TRAINING]` (`Company` checked, blank email, blank phone, blank insurance) selects the new vendor immediately and persists to shared `vendors` store | Verified via E2E Test 1 |
| Exact missing-insurance warning | Selecting `Juniper Test Repairs [TRAINING]` displays exact amber warning banner: `The selected vendor is missing insurance information. If you would like to add this information, you can do so on the vendor’s summary page.` | `docs/screenshots/phase-05/05-work-order-missing-insurance.png` |
| Safe unchecked defaults | Both `Make this vendor preferred` and `Send work order link to vendor` default to **unchecked** | Verified in DOM assertions |
| Completion standard boundary | Work order scope documents `adjusting the strike plate and confirming the latch engages on three consecutive attempts`; status remains `New` (unverified closeout / `Clock in` / `Enter bill` remain explicit boundaries) | `docs/screenshots/phase-05/06-work-order-detail.png` |
| Reload & linked state | Reloading `WorkOrderDetailPage` and parent `TaskDetailPage → Work orders` persists the 1 linked work order (`$0.00` bill total), keeps parent task status `New`, and keeps `Linked work orders` card **empty** (`No linked work orders`) | Verified across `page.reload()` |

---

## 5. Cross-Module Accounting Sharing & Zero Side-Effect Proof

- **Shared Vendor in Accounting:** Navigating directly to `Accounting → Bills → Record bill` (`accounting.bill-modal.select.vendor`) immediately lists `Juniper Test Repairs [TRAINING]` created inside Maintenance — confirming one shared `vendors` collection across Maintenance and Accounting.
- **Zero Financial or Calendar Side Effects:** Completing the entire Lesson 15 flow creates **0** vendor bills, **0** bank register transactions, and **0** Community calendar events.
