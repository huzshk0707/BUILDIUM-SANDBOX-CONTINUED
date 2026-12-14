# Phase 5 Task, Project, Calendar Separation & Open Tasks Report Verification (Lessons 16 & 20)

**Reference authority:** `BUILDIUM-TUTORIAL` PR #7 (`a5232e5`, `lessons/16-task-project-and-calendar.md`, `screenshots/task-project-calendar/`) and PR #11 (`9a4bcf3`, `lessons/20-open-tasks-report-settings-and-analytics.md`, `screenshots/reports-settings/01`–`04`).  
**Automated verification:** `src/utils/phase5.test.ts` (unit tests) and `tests/e2e/phase-05-maintenance-tasks-projects-reports.spec.ts` (Test 2).

---

## 1. Shortcuts Launch & Internal To-Do `TASK-016` (`task-project-calendar/` — Lesson 16)

| Requirement | Verified Sandbox Behavior | Evidence |
|---|---|---|
| Shortcuts entry point | `Sidebar → Shortcuts → Add to do` navigates directly to `/tasks/add?type=to-do` | Verified via E2E Test 2 |
| Empty project lookup | Selecting `Juniper Workshop [TRAINING]` → `Unit 2` before any project exists displays exact helper text: `No open projects found for Juniper Workshop [TRAINING] - 2.` | `docs/screenshots/phase-05/07-add-todo-task016.png` |
| US Date normalization | Entering due date `2026-12-15` saves and displays in Buildium US format `12/15/2026` | Verified on Task Detail & Open Tasks Report |
| Queue isolation | Saving `TASK-016 [TRAINING] Check supply shelf` adds it to `All tasks` (`2 matches` alongside `MAINT-015`) while `Incoming requests` remains `0 matches` | Verified via E2E Test 2 |

---

## 2. Project Creation & Non-Duplicating Task Association (`All projects → Create project`)

| Requirement | Verified Sandbox Behavior | Evidence |
|---|---|---|
| Project creation | `Tasks → All projects → Create project` creates `Juniper Supply Check [TRAINING]` for `Juniper Workshop [TRAINING]` and allows linking existing open tasks | Verified via E2E Test 2 |
| Selective association | Selecting ONLY `TASK-016 [TRAINING] Check supply shelf` links `TASK-016` to `Juniper Supply Check [TRAINING]` while leaving `MAINT-015` unlinked | `docs/screenshots/phase-05/08-project-detail.png` |
| Zero task duplication | Linking an existing task updates `task.projectId` and `project.linkedTaskIds` in place — `All tasks` stays at exactly `2` tasks (never duplicates `TASK-016`) | Verified via unit + E2E |
| Task Detail readback | Reopening `TASK-016` after reload displays `Project at Juniper Workshop [TRAINING]: Juniper Supply Check [TRAINING]` linking back to the Project detail screen | `docs/screenshots/phase-05/09-task016-with-project.png` |

---

## 3. Community Calendar Strict Separation (`Calendars → Community calendar`)

| Requirement | Verified Sandbox Behavior | Evidence |
|---|---|---|
| Strict separation from Tasks & Projects | Navigating to `Calendars → Community calendar` (December 2026 monthly grid) displays **zero** entries on December 15, 2026 (`TASK-016` due date) and does NOT render `MAINT-015`, `TASK-016`, or `Juniper Supply Check [TRAINING]` anywhere on the calendar | `docs/screenshots/phase-05/10-community-calendar-empty.png` |
| Safe event preview boundary | Clicking `Create event` opens the Community Event preview modal explaining that Community calendar events are resident-facing announcements (not internal staff tasks); clicking `Cancel` closes cleanly with **0** events created and **0** outbound invitations | Verified via E2E Test 2 |

---

## 4. Live Dynamic Open Tasks Report (`Reports → Individual reports → Open tasks` — Lesson 20)

| Requirement | Verified Sandbox Behavior | Evidence |
|---|---|---|
| Catalog discoverability | `Reports → Individual reports` search for `task` filters to `Open tasks` under Tasks & Maintenance and opens `/reports/open-tasks` | Verified via E2E Test 2 |
| Default & Juniper filter behavior | Selecting Property `Juniper Workshop [TRAINING]` with `Last 90 Days` (`9/12/2026 – 12/11/2026`) dynamically queries the live store via `computeOpenTasksReport()` | `docs/screenshots/phase-05/11-open-tasks-report-juniper.png` |
| Exact 2-row output | Returns exact **`2 matches`**: (1) `MAINT-015 [TRAINING] Front door latch sticks` showing vendor `Juniper Test Repairs [TRAINING]`, blank due date, blank project; (2) `TASK-016 [TRAINING] Check supply shelf` showing due date `12/15/2026` and project `Juniper Supply Check [TRAINING]` | Verified across reload |
| Future due date & non-duplication invariants | Future due date (`12/15/2026`) is **not** excluded by the `Last 90 Days` created-date window (`9/12/2026 – 12/11/2026`), and the work order linked to `MAINT-015` populates the `VENDOR` column without duplicating `MAINT-015` as an extra row | Verified in `src/utils/phase5.test.ts` + E2E Test 2 |
| Live-computed (not CSV-driven) | Dynamically reflects newly created/updated/closed tasks in real time; never reads from the read-only `report-open-tasks.csv` captured snapshot | Verified in unit + E2E tests |
| Exports & Dashboard consistency | Supports CSV, Excel, and PDF export via `reportExport.ts`; Staff Dashboard `Tasks` card reflects live `Assigned to me` count (`2`) while `Incoming requests` tab remains `0` | Verified via E2E Test 2 |
