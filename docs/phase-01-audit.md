# Phase 1 Audit Report — Foundation, Reference Audit & Visual Verification Standard

**Repository:** `huzshk0707/BUILD-GIT-SANDBOX` (branch `main`)  
**Baseline audited:** `d738627a3c6d0dc7a90c3cc5d475b282d800d98e`  
**Reference repository:** `huzshk0707/BUILDIUM-TUTORIAL` (`main` @ `bf15d8b` + stacked PRs #1–#6 through `6cfde9e`)  
**Historical baseline preserved untouched:** `docs/chunk-06-fidelity-audit.md`, `docs/chunk-06-deviation-report.md`, `docs/chunk-06-manual-acceptance.md`

---

## 1. Expansion Beyond the Chunk 6 Audit

The Chunk 6 audit evaluated **58 reference screenshots** covering Lessons 1–5 (`43 match`, `9 near`, `1 inferred`, `5 deviation`). Since Chunk 6, the authoritative `BUILDIUM-TUTORIAL` reference repository expanded substantially across `main` (Lessons 4b and 6–9) and six stacked open PRs (Lessons 10–15 plus an app-wide staff trial navigation inventory):

| Corpus Segment | Reference Source | Screenshots | Walkthrough MP4s | Visually Inspected in Phase 1 |
|---|---|---:|---:|---:|
| Chunk 6 Baseline (`screenshots/`, `priority/`, `tenant-payment/`, `vendor-bill/`) | `main` (Lessons 1–5) | 58 | 0 | 2 re-inspected directly (`01-sidebar.jpg`, `priority/26-full-banking-transactions.jpg`) + 58 audited in Chunk 6 |
| New `main` Accounting/Reports (`paid-bill/`, `november-close/`, `owner-packet/`, `owner-delivery/`, `manual-reconciliation/`, `property-aging/`) | `main` @ `bf15d8b` (Lessons 4b, 6–9) | 45 | 0 | **21** directly opened & inspected pixel-by-pixel |
| Stacked PRs #1–#6 (`dashboard-property-navigation/`, `rentals-records/`, `leasing-vacancy-to-draft/`, `lease-lifecycle/`, `add-property-unit/`, `property-files/`, `maintenance-intake/`, `maintenance-save/`) | PRs #1–#6 (`4be0f15`..`6cfde9e`, Lessons 10–15) | 109 | 4 | **45** directly opened & inspected pixel-by-pixel |
| **Total Reference Corpus** | **`main` + PRs #1–#6** | **212** | **4** | **68 unique reference images directly visually inspected in Phase 1** (spanning all 14 new directories + key baseline captures) |

---

## 2. Re-Evaluation of Chunk 6 Deviations & Newly Discovered Visual Gaps

Under the ultimate objective (**exact screen-for-screen recreation of the actual Buildium trial with clear independent training identification and fictional data only**), every previously accepted Chunk 6 deviation and newly observed shell mismatch was re-audited directly against the actual screenshots:

### A. Newly Discovered App-Shell Visual Mismatches (Found by Direct Pixel Inspection)

| # | Visual Element | Actual Trial Screenshots | Current Sandbox (`d738627`) | Required Phase 2 Fix |
|---|---|---|---|---|
| 1 | **Sidebar `BUY NOW` CTA color** | Solid Buildium **orange** (`#dd5a26` / `#d9531e`) across all trial captures (`26-full-banking-transactions.jpg`, `01-dashboard.png`, `04-select-only-mc101.jpg`) | Green (`bg-[#66b376]`) in `src/components/layout/Sidebar.tsx` | Change CTA background to exact Buildium orange `#dd5a26` (hover `#c74e1e`), keeping it safely inert / training-only. |
| 2 | **Independent training identification vs trademark copy** | Real trial shows `Buildium® / A RealPage Company` and copyright footer | `Sidebar.tsx` currently renders `Buildium®` and `A RealPage Company` verbatim | Update brand badge and footer to clear independent training identification (e.g., `Training Sandbox` subtitle / `Independent Staff Training Simulator — Fictional Data Only`) while preserving exact Buildium layout geometry, navy/green/blue/orange palette, and visual rhythm. |
| 3 | **Sidebar bottom `Account` avatar** | White circular badge with navy initials `BP` (`01-dashboard.png`, `07-property-list.png`) | Solid gray empty circle (`bg-[#7e95a8]`) | Render circular white/navy initials badge (`TR` or `BP` training initials) matching trial geometry. |
| 4 | **Sidebar flyout submenus coverage** | 10 flyout menus (`Rentals`, `Leasing`, `Accounting`, `Maintenance`, `Tasks`, `Communication`, `Calendars`, `Files`, `Shortcuts`, plus footer menus `Help & Support`, `Settings`, `Account`) per `staff-trial-navigation.json` | Only `Rentals` and `Accounting` flyouts exist in `screenRegistry` | Register complete flyout menus from `staff-trial-navigation.json` in Phase 2 (`Shortcuts` 19-item scrollable menu, `Leasing` 7 items, `Maintenance` 4, `Tasks` 5, `Communication` 8, `Calendars` 1, `Files` 2, footer menus). |
| 5 | **Top bar controls & Global Search overlay** | `Search Buildium` opening dimmed centered overlay with `All categories` filter, `Clear`, grouped entity rows & `No matching results found` empty state (`02-search.png`, `09-no-results.png`); right-side Activity Feed waveform icon with red badge `3`, Message bubble, Notification bell | Static/minimal search input without full trial overlay, category filter, or Activity Feed flyout | Build authentic Global Search overlay (exact Cedar Court / TRAINING-05 / empty states) + right-side Activity Feed flyout & header icons in Phase 2. |
| 6 | **Bottom-right communication dock** | Split floating pill/bar: `1 Drafts` + `+ Compose email` (`01-dashboard.png`, `04-unit-list.png`, `07-property-list.png`) | Single `+ Compose email` button without `Drafts` counter segment | Match split `Drafts | + Compose email` dock styling in Phase 2. |
| 7 | **Sidebar collapse button behavior** | Blue circular `<` chevron overlaps sidebar right edge on hover (`01-dashboard.png`, `21-files-menu.png`) | Always visible blue circle at `top-[44px] -right-[11px]` | Match exact vertical placement (`top-[50px]` aligned with topbar divider) and crisp hover/collapsed polish in Phase 2. |

### B. Re-Classification of Prior Chunk 6 Accepted Deviations (`docs/chunk-06-deviation-report.md`)

| Chunk 6 Deviation | Original Status | Phase 1 Decision | Target Phase & Action |
|---|---|---|---|
| **Bank account transaction action bar alignment (`26-full-banking-transactions.jpg`)** | Left-aligned with green `Record deposit` to match Lesson 6 hint | **FIX — Must match trial** | **Phase 5:** Restore Buildium's exact right-aligned joined white button group (`Record check \| Record deposit \| Record other transaction \| Print checks \| Reconcile account`) and update Practice Mode Lesson 6 hint copy in lockstep. |
| **Bills action button placement (`vendor-bill/05-unpaid-row.jpg`, `paid-bill/07-mc101-paid.jpg`)** | Buttons rendered top-right beside `Bills` title | **FIX — Must match trial** | **Phase 5:** Place `Record bill` (green), `Pay bills v`, `Request owner contribution`, `…` below the `Unpaid bills / Paid bills / Draft bills (0) / Owner contributions` tab bar, right-aligned above the filter card. |
| **Disabled Export dialog preview (`priority/18b-unpaid-export-preview.jpg`)** | Omitted empty gray right-hand preview canvas | **FIX — Should match trial** | **Phase 5:** Render the empty gray right-hand preview frame alongside the red no-results alert banner so the dialog layout matches Buildium pixel-for-pixel. |
| **Record Bill left dropzone illustration (`vendor-bill/02-blank-bill.jpg`)** | Lucide `CloudUpload` emblem | **FIX — Low-cost visual polish** | **Phase 5:** Replace with clean Buildium-style document/dollar dropzone SVG illustration matching `02-blank-bill.jpg`. |
| **Transaction detail overlay `Export` caret (`tenant-payment/04-saved-receipt-details.jpg`)** | Missing dropdown caret on left-pane `Export` | **FIX — Cheap polish** | **Phase 5:** Add matching dropdown caret to `Export` button in `TransactionDetailOverlay`. |
| **Enter charge line-item account dropdown border (`tenant-payment/00-rent-charge-before-save.jpg`)** | Subtle border kept for affordance | **RETAIN (Acceptable minor affordance)** | Visual match is >98%; keep clear focus/border accessibility unless adjusted during Phase 5 table polish. |
| **Reconciliations `Set up auto reconciliation` spinner (`10-reconciliation-controls.jpg`)** | Enabled without transient spinner | **RETAIN (Intentional)** | Reference capture caught a transient loading spinner; static enabled button is accurate. |
| **Lease Ledger sidebar active highlight (`tenant-payment/11-ledger-after-deposit.jpg`)** | Highlights `Rentals` instead of trial capture's `Reports` glitch | **RETAIN (Intentional bug fix)** | Real Buildium highlights `Rentals` for Lease routes; screenshot 11 had a stale highlight glitch. |
| **Unit A rent consistency (`priority/22`, `priority/24`)** | Live store computation (`$1,100.00`) vs capture's divergent `$875.00` | **RETAIN (Mathematical integrity)** | Live reports MUST reconcile mathematically with the underlying ledger and rent roll store. |
| **Banking index (`08-banking.jpg`)** | Clean inferred table (reference was redacted/blurred) | **ENHANCE in Phase 5** | Keep clean table without redaction bars; add `Add bank account` button and `Reconciliation Practice [TRAINING]` support per Lesson 9. |
| **PDF export via printable HTML/CSS (`window.print()`)** | Browser print sheet instead of server PDF | **RETAIN + ENHANCE** | Keep client-only printable PDF preview + add structured CSV download and sanitized Lesson 8 multi-page owner packet preview/download. |
| **Redacted screenshot values** | Clean synthetic labels with zero black bars | **RETAIN (Mandatory Policy)** | Never render redaction bars or real data; use clean fictional training records only. |

---

## 3. Repeatable Visual Testing & Screenshot Comparison Standard (Phases 2–7)

Every phase from Phase 2 through Phase 7 MUST pass this repeatable visual verification gate before completion:

### A. Capture Protocol
1. **Standard desktop viewports:** Capture Playwright screenshots against the production preview (`bun run build && bun run preview`) at **1363 × 936** (matching the exact `BUILDIUM-TUTORIAL` Chrome trial capture viewport documented in Lessons 10 and 14) and **1440 × 900** (matching Chunk 1–6 Playwright E2E config).
2. **Deterministic seed state:** Navigate to `/__dev/reset` before visual capture runs so dates (`SANDBOX_NOW`), match counts, and balances are 100% reproducible.
3. **Side-by-side image inspection:** Visually inspect every newly built or modified screen's Playwright screenshot directly alongside its mapped reference image in `BUILDIUM-TUTORIAL/screenshots/...` via image viewer — never rely solely on DOM text assertions.

### B. 12-Point Visual Fidelity Checklist
Every new/modified screen must be checked against its reference screenshot across all 12 axes:
1. **Sidebar & active state:** Correct module highlighted (`#26516e` on `#14364d`), accurate flyout items/order, orange `#dd5a26` trial CTA, bottom utility items.
2. **Top bar & dock:** `Search Buildium` width/icon, right-side Activity Feed / Message / Bell icons, bottom-right `Drafts | + Compose email` dock.
3. **Header & breadcrumb geometry:** Exact `h1` size/weight, breadcrumb (`Reports > ...`), subtitle + `Help article` blue link, top-right action buttons and `< ≡ >` record pager where present.
4. **Tab & sub-tab hierarchy:** Primary tabs with Buildium green active underline (`#66b376`), secondary sub-tabs directly beneath, exact tab counts in parentheses (`Units (1)`, `Tenants (1)`, `Not Started (19)`).
5. **Action bar placement & button hierarchy:** Exact placement (beside title vs below tabs vs right-aligned joined white button bar vs sticky dark navy bottom footer `#14364d`).
6. **Color palette & semantic accents:** Navy `#14364d`, primary green `#66b376`, link/accent blue `#2974a6` / `#2c7fb8`, trial orange `#dd5a26`, green left-accent filter/edit cards (`border-l-[3px] border-[#66b376]`), amber/red warning banners, pale blue summary callouts (`#e8f3fb`).
7. **Typography & casing:** Exact Buildium sentence-case headings/buttons (`Save and prepare Invoice`, `Add property`, `Record bill`), uppercase muted table headers (`DATE`, `REF NO.`, `PAID BY`), tabular right-aligned currency columns.
8. **Filter cards & dropdown controls:** Exact field order, label text, multi-select counts (`All (4)`, `Inactive properti... (1)`), `Add filter option v` placement, date inputs (`m/d/yyyy`), radio button styles.
9. **Tables, badges & row actions:** Exact column headers, sort carets, `N matches` + `Export` bar above grid, status pills (`OVERDUE` red outline, `PAID` green outline, `New` amber outline, `MISSING` red outline), right-most circular `…` action button & anchored popover.
10. **Forms, modals & full-screen overlays:** Modal title left / `[X]` right, inline green-accent panels (Unit edit, Listing post), full-screen drawers (`Add prospect`, `Generate renewal offers`, `Batched reports` 6-step wizard) with sticky navy footer bar.
11. **Empty states, validation & trial boundaries:** Exact empty messages (`No matching results found`, `We didn't find any leases matching your criteria...`), exact red validation banners (`There is an error above that needs fixing.`, `There are no open tasks for this property. Create a new task instead.`), exact disabled-button tooltips/gates.
12. **Console & layout hygiene:** Zero console errors, zero uncaught page errors, zero horizontal viewport overflow at `1363×936` and `1440×900`, zero clipped text or overlapping controls.

---

## 4. Fictional Data & Real-Account Exclusion Policy

1. **Strictly fictional entities only:** All seed data and practice fixtures MUST use clearly synthetic training names aligned with `BUILDIUM-TUTORIAL` (`Sample property`, `Cedar Court [TRAINING]`, `Juniper Workshop [TRAINING]`, `TRAINING-05`, `Sandbox Training Five`, `Practice tenant`, `Packet Test Owner [TRAINING]`, `Cedar Leasing [TRAINING]`, `Sample vendor`, `Juniper Test Repairs [TRAINING]`, `Reconciliation Practice [TRAINING]`, `MC-101`, `MC-102`, `CC-201`, `FILES-014`, `MAINT-015`, `cedar-leasing-training@example.invalid`, `1400 Training Sample Way, Louisville, KY 40202`).
2. **Absolute exclusions:** Never include real tenant/owner/staff names, real street addresses, real bank routing/account numbers, real email addresses, Buildium tenant hostnames, credentials, activation links, or live third-party integrations (ePay, bank feeds, eSignature transmission, automated credit/background screening, real email/SMS delivery).
3. **Clear independent training identification:** The application identifies itself clearly as an **independent Buildium-style staff training simulator** using fictional data only, without claiming official RealPage/Buildium affiliation or transmitting external data.

---

## 5. CI Failure Root Cause Analysis (`run 48822748720`) & Fix

- **Observed failure cause:** `.github/workflows/ci.yml` previously specified:
  - `actions/setup-node@v4` with `cache: npm`
  - `run: npm ci`
  However, the repository contains `bun.lock` (Bun lockfileVersion 2) and **no `package-lock.json`**. Furthermore, running `npm install --package-lock-only` fails with an upstream `ERESOLVE` peer-dependency conflict on `vite@"^8.3.0"` vs `@tailwindcss/vite` / `@vitejs/plugin-react`, whereas `bun install --frozen-lockfile` resolves cleanly in <10 ms against `bun.lock`.
- **Direct API log caveat:** `GET /repos/huzshk0707/BUILD-GIT-SANDBOX/actions/runs/48822748720/jobs` returned HTTP 404 from this unauthenticated container because `BUILD-GIT-SANDBOX` is private; the root cause was confirmed directly by inspecting `.github/workflows/ci.yml`, workspace lockfiles (`bun.lock` present, `package-lock.json` absent), and reproducing both `npm` failure and `bun install --frozen-lockfile` success locally.
- **Resolution applied in Phase 1:**
  1. Standardized package management on **Bun (`bun.lock`) + Node.js 22** across `.github/workflows/ci.yml`, `vercel.json`, and `README.md`.
  2. Updated `.github/workflows/ci.yml` to remove `cache: npm` and `npm ci`, add `oven-sh/setup-bun@v2`, install dependencies via `bun install --frozen-lockfile`, and run `bun run lint` (`tsc --noEmit`), `bun run test`, `bun run build`, `bunx playwright install --with-deps chromium`, and `bun run test:e2e`.
  3. Preserved `bun.lock` as the single authoritative lockfile (no dual lockfiles).
