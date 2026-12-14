# Phase 2.1 — Independent Visual Review Corrections

**Scope:** Pixel-measured visual fidelity pass for Application Shell, Dashboard, Global Search Overlay, Search Empty State, Shortcuts Flyout, and Standard Flyout Menus (no Phase 3 features added).  
**Approved functional baseline:** `a0c576081aad99df080f8f847e64d33c5042fef4` (`main`)  
**Reference corpus:** `huzshk0707/BUILDIUM-TUTORIAL` @ `6cfde9e5aba642637175d56be131f0686fec3630`  
**Visual artifacts directory:** `docs/screenshots/phase-02-1/` (18 images: 6 before, 6 after, 6 semi-transparent 50/50 reference+implementation overlays)

---

## 1. Visual Verification Methodology & Coordinate System

Every corrected screen was verified quantitatively rather than subjectively:

1. Sampled exact pixel coordinates and hex colors directly from the uncompressed Buildium trial PNG/JPEG captures (`01-dashboard.png`, `02-search.png`, `09-no-results.png`, `08-shortcuts.png`, `01-rentals-menu.png` at `1348×926`; `25-full-accounting-menu.jpg` and `28-full-working-rent-roll.jpg` at `1363×936`).
2. Accounted for capture scaling (`1:1` CSS pixels at `1348×926` vs. `1363×936`) and browser scrollbar width (Windows/macOS trial capture displays a `~22 px` vertical scrollbar on Dashboard; headless Linux Chromium uses a `0 px` overlay scrollbar, compensated via right content margin so the 3-column card grid and donut align identically at `1348×926`).
3. Rendered the corrected implementation in Playwright Chromium Headless at the exact matched viewports, extracted live DOM `getBoundingClientRect()` coordinates, and blended 50/50 semi-transparent overlay images (`*-overlay.png`) directly over each reference capture.

---

## 2. Artifact Index (Before, After & 50/50 Overlay Comparisons)

| Screen | Reference Capture (`BUILDIUM-TUTORIAL`) | Viewport | Before (Phase 2) | After (Phase 2.1) | 50/50 Overlay |
|---|---|---|---|---|---|
| Staff Dashboard & Shell | `screenshots/dashboard-property-navigation/01-dashboard.png` | `1348×926` | `docs/screenshots/phase-02-1/01-dashboard-before.png` | `docs/screenshots/phase-02-1/01-dashboard-after.png` | `docs/screenshots/phase-02-1/01-dashboard-overlay.png` |
| Global Search (Cedar Court) | `screenshots/dashboard-property-navigation/02-search.png` | `1348×926` | `docs/screenshots/phase-02-1/02-search-cedar-court-before.png` | `docs/screenshots/phase-02-1/02-search-cedar-court-after.png` | `docs/screenshots/phase-02-1/02-search-cedar-court-overlay.png` |
| Global Search Empty State | `screenshots/dashboard-property-navigation/09-no-results.png` | `1348×926` | `docs/screenshots/phase-02-1/03-search-no-results-before.png` | `docs/screenshots/phase-02-1/03-search-no-results-after.png` | `docs/screenshots/phase-02-1/03-search-no-results-overlay.png` |
| Shortcuts Scrollable Flyout | `screenshots/dashboard-property-navigation/08-shortcuts.png` | `1348×926` | `docs/screenshots/phase-02-1/04-shortcuts-flyout-before.png` | `docs/screenshots/phase-02-1/04-shortcuts-flyout-after.png` | `docs/screenshots/phase-02-1/04-shortcuts-flyout-overlay.png` |
| Accounting Flyout Menu | `screenshots/priority/25-full-accounting-menu.jpg` | `1363×936` | `docs/screenshots/phase-02-1/05-accounting-flyout-before.png` | `docs/screenshots/phase-02-1/05-accounting-flyout-after.png` | `docs/screenshots/phase-02-1/05-accounting-flyout-overlay.png` |
| Rentals Flyout Menu | `screenshots/add-property-unit/01-rentals-menu.png` | `1348×926` | `docs/screenshots/phase-02-1/06-rentals-flyout-before.png` | `docs/screenshots/phase-02-1/06-rentals-flyout-after.png` | `docs/screenshots/phase-02-1/06-rentals-flyout-overlay.png` |

---

## 3. Measured Bounding-Box Audit (Before vs. After Correction)

### 3.1 Shared Sidebar, Top Bar & Bottom Communication Dock (`1348×926`)

| Element / Property | Reference (`01-dashboard.png`) | Before (Phase 2) | After (Phase 2.1) | Remaining Δ |
|---|---|---|---|---|
| Expanded sidebar width | `228 px` | `216 px` | **`228 px`** | **`0 px`** |
| Sidebar background hex | `#153d57` | `#14364d` | **`#153d57`** | Exact match |
| Top bar height / border | `58 px` / `#e2e2e2` | `56 px` / `#e2e7ec` | **`58 px` / `#e2e2e2`** | **`0 px`** |
| Active `Dashboard` item box | `y=67..102` (`h=36`) | `y=64..98` (`h=34`) | **`y=67..103` (`h=36`)** | **`0–1 px`** |
| `BUY NOW` button box & hex | `x=22..207, y=695..731` (`186×37`), `#cd4a1c` | `x=16..200, y=759..789` (`184×30`), `#d94e14` | **`x=21..207, y=693..730` (`186×37`), `#cd4a1c`** | **`0–2 px`** |
| Footer icons (`Help`, `Settings`, `Account`) vertical centers | `y=775, 813, 851` | `y=822, 854, 886` | **`y=775, 813, 851`** | **`0 px`** |
| Bottom communication dock (`1 Drafts \| + Compose email`) | `y=885..926` (`h=41`) | `y=889..926` (`h=37`) | **`y=885..926` (`h=41`)** | **`0 px`** |

### 3.2 Staff Dashboard Grid & Widgets (`1348×926`)

| Element / Property | Reference (`01-dashboard.png`) | Before (Phase 2) | After (Phase 2.1) | Remaining Δ |
|---|---|---|---|---|
| Page canvas background | `#ffffff` (white) | `#f4f6f8` (gray) | **`#ffffff`** | Exact match |
| Row 1 Card 1 (`Outstanding Balances`) | `x=258..599, y=133..523` (`342×391`) | `y=124..420` (`h=296`) | **`x=258..599, y=133..524` (`341×391`)** | **`0–1 px`** |
| Row 1 Card 2 (`Tasks`) | `x=610..950, y=133..523` (`341×391`) | `y=124..420` (`h=296`) | **`x=610..950, y=133..524` (`341×391`)** | **`0–1 px`** |
| Row 1 Card 3 (`Renters Insurance`) | `x=961..1302, y=133..523` (`342×391`) | `y=124..420` (`h=296`) | **`x=961..1302, y=133..524` (`341×391`)** | **`0–1 px`** |
| Row 2 Cards 4 / 5 / 6 top edge | `y=546` (extends below fold for natural scroll) | `y=436` (compressed into viewport) | **`y=547..938` (`h=391`)** | **`1 px`** |
| Card heading separator | `y=179` (`h=46` header, regular `18.5 px` weight) | Missing separator (`14.5 px` semibold) | **`y=179` (`h=46` header, regular `18.5 px`)** | **`0 px`** |
| Card tab style | Bordered rectangular Buildium tabs | Green underline tabs | **Bordered rectangular Buildium tabs** | Match |
| Outstanding balance header | Horizontal (`$amount \| Outstanding balances`) | Vertical stack | **Horizontal (`$450.00 \| Outstanding balances`)** | Match |
| Renters Insurance donut | `x=984, y=202`, `145×145`, `18 px` stroke, count above `Total`, legend `#a568e1/#ffb02f/#9e3724/#898989` | `108×108`, `12 px` stroke, `Total` above count, green legend | **`x=984, y=203`, `146×146`, `18 px` stroke, count above `Total`, exact legend colors** | **`0–1 px`** |
| Expiring Leases chart & default tab | Default `0 - 30 days`, single-row tabs, vertical axis `#595959`, solid `#b36fc6` bars, no gray zero tracks | Default `All`, gray zero-value tracks | **Default `0 - 30 days`, single-row tabs, vertical axis `#595959`, solid `#b36fc6` bars, no gray zero tracks** | Match |

### 3.3 Global Search Overlay & Empty State (`1348×926`)

| Element / Property | Reference (`02-search.png` / `09-no-results.png`) | Before (Phase 2) | After (Phase 2.1) | Remaining Δ |
|---|---|---|---|---|
| Dimmed backdrop coverage | Full viewport (dims sidebar + right top bar + page) | Main pane below `56 px` topbar only (undimmed sidebar & topbar) | **Full viewport (`0..1348, 0..926`, `bg-black/62`)** | **`0 px`** |
| Overlay panel horizontal bounds | `x=228..1018` (`w=790 px`) | Full-width white header + `860 px` dropdown | **`x=228..1018` (`w=790 px`, header inside panel)** | **`0 px`** |
| Cedar Court 3-row panel bottom | `y=263` (`63 / 71 / 71 px` compact rows, no initial highlight) | `y≈360+` (tall rows, default row 0 highlighted) | **`y=260` (`57 / 73 / 72 px` compact rows, `activeIndex=-1`)** | **`3 px`** |
| Empty-state panel bottom | `y=256` | `y≈310` | **`y=257`** | **`1 px`** |
| Empty-state illustration | `156×99 px` pale gray `#e7ebee` organic shape with two white clouds (`x=545..700, y=83..181`) | Small `54×54` circle with Lucide `CloudOff` icon | **Original `156×99 px` SVG (`x=545..701, y=80..179`)** | **`0–3 px`** |

### 3.4 Shortcuts & Standard Flyout Menus

| Element / Property | Reference Capture | Before (Phase 2) | After (Phase 2.1) | Remaining Δ |
|---|---|---|---|---|
| Shortcuts flyout (`08-shortcuts.png`, `1348×926`) | `x=228..510` (`w=282`), `y=0..646` (`h=646`), internal scroll required | `w=274, h=764` (expanded to fit all 19) | **`x=228..510` (`w=282`), `y=0..646` (`h=646`), internal scroll preserved** | **`0 px`** |
| Accounting flyout (`25-full-accounting-menu.jpg`, `1363×936`) | `x=233..405` (`w=172`), `y=177..578` (`h=401`) | `w=224` | **`x=231..401` (`w=170`), `y=175..577` (`h=402`)** | **`1–2 px`** |
| Rentals flyout (`01-rentals-menu.png`, `1348×926`) | `x=231..398` (`w=167`), `y=105..310` (`h=205`) | `w=224` | **`x=231..401` (`w=170`), `y=103..298` (`h=195`)** | `0–3 px` on x/w/top; `-10 px` total height (`2 px/row` font leading difference) |

---

## 4. Additional Visual Findings Documented for Phase 3 & Evidence Classification

### 4.1 Existing Rent Roll Visual Differences (Deferred to Phase 3 — Not Modified in Phase 2.1)
Compared `screenshots/priority/28-full-working-rent-roll.jpg` against the current `/rentals/rent-roll` screen (`05-accounting-flyout-overlay.png` background):
1. **Page heading position**: Reference `Rent roll` heading sits slightly lower/tighter inside the top band than our current header spacing.
2. **Tab positioning**: `Rent roll` / `Liability management` tabs sit higher with tighter vertical rhythm below the h1 and wider gap to the filter card.
3. **Filter control styling**: Reference uses a single bordered outer card housing the property dropdown (`Sample property`), status dropdown (`(2) Active, Future`), and borderless `Add filter option v` link, rather than an outlined button pill `Add filter +`.
4. **Header action buttons & missing overflow menu**: Reference shows a fourth square `...` overflow menu button to the right of `Receive payment` (`Add lease`, `Renew lease`, `Receive payment`, `...`); our current header omits the `...` overflow button and slightly shifts button sizing/alignment.
5. **Table header positioning & row heights**: Reference has a `2 matches` count label left of `Export` above the table header and slightly taller lease rows with gray background inset styling.
6. **Footer vertical position**: Reference `AppFooter` sits noticeably lower on the page (`y≈648` vs. our `y≈545` in `05-accounting-flyout-overlay.png`).

### 4.2 Screens Without Directly Comparable Reference Screenshots
- **Analytics Hub (`/analytics-hub`)**: Textually verified in `staff-trial-coverage.md` (`"Upgrade to unlock data and insights!"`), but no full trial screenshot exists in `BUILDIUM-TUTORIAL`. Visual styling is therefore classified as **Inferred / awaiting reference screenshot**, not independently screenshot-verified.
- **TopBar Activity Feed Flyout (`nav.topbar.activity-panel`)**: Textually verified in `staff-trial-coverage.md` (`Activity Feed`, `Filter`, empty state), with no open-flyout screenshot in `BUILDIUM-TUTORIAL`. Visual appearance is classified as **Inferred / awaiting reference screenshot**.

---

## 5. Remaining Intentional Differences

1. **Independent Training Simulator Branding**: Sidebar header reads `Training Sandbox / Independent Simulator` and footer reads `Independent Staff Training Simulator — Fictional Data Only. Not affiliated with Buildium or RealPage.` (no official Buildium®/RealPage marks restored).
2. **Live Fictional Data**: Dashboard displays live store calculations (`$450.00` outstanding balance on `Sample property - TRAINING-05`, `3 Total` renters insurance leases, `0 leases` expiring in `0 - 30 days`, and empty Tasks/Overdue Tasks until Phase 5 adds live task records) rather than copying trial financial totals or fabricating tasks.
3. **Floating `Live Mode | Practice Mode` Control**: Preserved at `right-[268px] bottom-2.5` so learners can toggle between Live Mode and the 13 guided Practice lessons without obstructing any sidebar footer, communication dock, or modal buttons.
4. **Long-Label Utility Flyout Widths**: `Communication`, `Help & Support`, and `Settings` flyouts use `204 px` width so multi-word trial labels (`Mailing and email templates`, `Automated email settings`, `Submit a support ticket`) remain readable on a single line; `Rentals`, `Accounting`, `Leasing`, `Maintenance`, `Tasks`, `Calendars`, `Files`, and `Account` use `170 px` matching the reference captures.

---

## 6. Updated Verification & Test Results

| Check | Exact Command | Result | Observed Output |
|---|---|---|---|
| TypeScript typecheck | `bun run lint` | **PASS** | `tsc --noEmit` exited `0` (0 errors) |
| Unit tests | `bun run test` | **PASS** | **40 / 40 tests passed** (`6` suites, `0` failed, `1300ms`) |
| Production build | `bun run build` | **PASS** | `1758 modules transformed`, built `dist/` in `719ms` |
| Production E2E (CI) | `CI=true PLAYWRIGHT_BASE_URL=http://localhost:4173 bun run test:e2e` | **PASS** | **6 / 6 tests passed** (`17.4s`, 0 console/page errors) |

**Test expectation updated (Section 8):** In `tests/e2e/phase-02-shell-navigation-dashboard.spec.ts`, updated the initial `Expiring Leases` count assertion from `3 leases` (old incorrect `All` default) to `0 leases` (`0 - 30 days` trial default), followed by verifying `61 - 90 days` (`1 lease`) and `All` (`3 leases`). All functional assertions remain equally strong.
