# Phase 2 Visual Comparison & Fidelity Report (Updated after Phase 2.1)

**Captured environment:** Chromium Headless via Playwright against live local build  
**Captured screenshots:** `docs/screenshots/phase-02/` (latest corrected captures) & `docs/screenshots/phase-02-1/` (before, after, and 50/50 reference+implementation overlays)  
**Detailed Phase 2.1 bounding-box audit:** [Phase 2.1 Independent Visual Review Corrections](phase-02-1-visual-corrections.md)  
**Reference authority:** `huzshk0707/BUILDIUM-TUTORIAL` @ `6cfde9e5aba642637175d56be131f0686fec3630`

---

## 1. Objective Screenshot-by-Screenshot Fidelity Matrix

| # | Phase 2 Reference Capture (`BUILDIUM-TUTORIAL`) | Implementation Capture & Overlay | Viewport | Verification Classification | Measured Geometry Summary (Phase 2.1) |
|---|---|---|---|---|---|
| 1 | `screenshots/dashboard-property-navigation/01-dashboard.png` | `docs/screenshots/phase-02-1/01-dashboard-after.png` & `01-dashboard-overlay.png` | `1348×926` | **Measured match (≤ 2 px)** | Sidebar `228 px` (`#153d57`), TopBar `58 px`, white canvas `#ffffff`, Row 1 cards `x=258..599 / 610..950 / 961..1302`, `y=133..524` (`h=391`), Row 2 `y=547..938`, regular `18.5 px` headings + `y=179` separator, bordered rectangular tabs, horizontal Outstanding Balances header, `146×146` donut at `x=984, y=203` (count above `Total`), vertical-axis Expiring Leases chart defaulting to `0 - 30 days`, orange `#cd4a1c` `BUY NOW` (`186×37`, `y=693..730`), footer icons at `y=775/813/851`, bottom dock `y=885..926`. |
| 2 | `screenshots/dashboard-property-navigation/02-search.png` | `docs/screenshots/phase-02-1/02-search-cedar-court-after.png` & `02-search-cedar-court-overlay.png` | `1348×926` | **Measured match (≤ 3 px)** | Full-viewport dimmed backdrop (`0..1348, 0..926`) dimming sidebar + right top bar; single contained `790 px` overlay (`x=228..1018`, `y=0..260`, Ref `y=263`); compact 3 rows with no default highlight (`activeIndex=-1`) and unclipped `All categories` filter. |
| 3 | `screenshots/dashboard-property-navigation/09-no-results.png` | `docs/screenshots/phase-02-1/03-search-no-results-after.png` & `03-search-no-results-overlay.png` | `1348×926` | **Measured match (≤ 3 px)** | Contained `790 px` overlay (`x=228..1018`, `y=0..257`, Ref `y=256`); original `156×99 px` pale gray `#e7ebee` organic blob + two white clouds SVG at `x=545..701, y=80..179` (Ref `x=545..700, y=83..181`). |
| 4 | `screenshots/dashboard-property-navigation/08-shortcuts.png` | `docs/screenshots/phase-02-1/04-shortcuts-flyout-after.png` & `04-shortcuts-flyout-overlay.png` | `1348×926` | **Measured match (0 px box)** | Exact `282×646 px` panel (`x=228..510, y=0..646`) with sticky `Shortcuts` + gear header and preserved internal scrolling across all 19 items. |
| 5 | `screenshots/priority/25-full-accounting-menu.jpg` | `docs/screenshots/phase-02-1/05-accounting-flyout-after.png` & `05-accounting-flyout-overlay.png` | `1363×936` | **Measured match (≤ 2 px)** | `170×402 px` panel (`x=231..401, y=175..577`; Ref `172×401 px` at `x=233..405, y=177..578`) with exact 10 items and Buildium section dividers. |
| 6 | `screenshots/add-property-unit/01-rentals-menu.png` | `docs/screenshots/phase-02-1/06-rentals-flyout-after.png` & `06-rentals-flyout-overlay.png` | `1348×926` | **Measured match on width/origin (`-10 px` total height)** | `170×195 px` panel (`x=231..401, y=103..298`; Ref `167×205 px` at `x=231..398, y=105..310`) with exact 5 items. |
| 7 | `screenshots/01-sidebar.jpg` (rail collapse) | `docs/screenshots/phase-02/07-sidebar-collapsed-1440x900.png` | `1440×900` | **Verified functional + visual match** | Collapses cleanly between `228 px` and `64 px` icon rail. |
| 8 | `staff-trial-coverage.md` (Activity Feed open flyout — no reference screenshot) | `docs/screenshots/phase-02/08-topbar-activity-and-dock-1440x900.png` | `1440×900` | **Inferred / awaiting reference screenshot** | TopBar right icons and bottom dock match `01-dashboard.png`; the open `Activity Feed` flyout interior is inferred from `staff-trial-coverage.md` (`Activity Feed`, `Filter`, empty copy) because no open-panel trial screenshot exists. |
| 9 | `staff-trial-coverage.md` (Analytics Hub trial restriction — no reference screenshot) | `docs/screenshots/phase-02/09-analytics-hub-trial-gate-1363x936.png` | `1363×936` | **Inferred / awaiting reference screenshot** | Exact documented heading `"Upgrade to unlock data and insights!"` and non-transactional gate; layout is inferred because no trial screenshot exists in `BUILDIUM-TUTORIAL`. |
| 10 | `screenshots/dashboard-property-navigation/03–07` (Property/Unit/List destinations) | Deferred to **Phase 4** | N/A | **Scoped for Phase 4** | Global Search routes cleanly to labeled Phase 4 placeholders; full Property/Unit views build in Phase 4. |

---

## 2. Phase 2.1 Corrections Summary

Phase 2.1 replaced the earlier subjective visual review with quantitative pixel measurements and 50/50 reference overlays, resolving every major discrepancy identified in independent review:
- Rebuilt Dashboard on a white `#ffffff` canvas with `391 px` card heights, `y=133` Row 1 and `y=547` Row 2 coordinates, regular `18.5 px` headings + immediate separators, bordered rectangular Buildium tabs, horizontal Outstanding Balances header, `146 px` Renters Insurance donut with count above `Total` and exact legend colors, and vertical-axis Expiring Leases chart defaulting to `0 - 30 days` with no gray zero-value tracks.
- Corrected Sidebar to `228 px` (`#153d57`), TopBar to `58 px`, `#cd4a1c` `186×37` `BUY NOW` button, and footer vertical placement (`y=775/813/851`).
- Reverted the incorrect full-width Global Search header bar to the exact contained `790 px` overlay (`x=228..1018`) over a full-viewport dimmed backdrop, compact result rows (`y=260`) with no default row highlight, and an original `156×99 px` pale gray organic blob + two-cloud SVG empty state (`y=257`).
- Corrected Shortcuts flyout to `282×646 px` with preserved internal scrolling, and narrowed standard flyouts (`Accounting`, `Rentals`, etc.) from `224 px` to `170 px`.
- Documented existing `/rentals/rent-roll` visual discrepancies for Phase 3 (`docs/phase-02-1-visual-corrections.md` Section 4.1).

---

## 3. Remaining Intentional Differences

1. **Independent Training Simulator Branding**: `Training Sandbox / Independent Simulator` in the sidebar and independent simulator disclaimer in the footer.
2. **Floating `Live Mode | Practice Mode` Pill**: Required for the sandbox's dual-mode guided lesson system.
3. **Live Fictional Store Data**: Uses real sandbox totals (`$450.00` outstanding balance, `3` leases, `0` tasks until Phase 5) instead of copying trial balances or fabricating task counts.
4. **Phase 4–6 Destination Placeholders**: Unbuilt module routes display clearly labeled future-phase placeholders.
