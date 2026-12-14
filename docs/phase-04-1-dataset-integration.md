# Phase 4.1 — Sanitized Portfolio Dataset Integration Architecture

**Profile name:** `Buildium Portfolio Snapshot — December 2026`  
**Environment ID:** `portfolio-2026-12`  
**Import version:** `2026.12.13-p41.1`  
**Source archive:** `samples/sandbox-data/post-workflows-2026-12-13-sandbox.zip`  
**Archive SHA-256:** `0cda5a5dfd82cc4a729a12396a52252c8a6b90c87feac18080c97b2059cb52f3`  
**Source commit:** `huzshk0707/BUILDIUM-TUTORIAL` @ `bdca17d64573f1508b191f07f7569633235d3468` (PR #15)

---

## 1. Environment & Artifact Namespace Isolation Architecture

Implemented in `src/utils/sandboxEnvironments.ts`, `src/utils/documentBlobStore.ts`, and `src/store/useAppStore.ts`:

| Environment ID | Label | `localStorage` Key | IndexedDB Artifact Key Format | Purpose |
|---|---|---|---|---|
| `live` | Existing Training Environment (`Live Mode`) | `buildium-tutorial:state:v1` | `<artifactId>` (backward-compatible) | Default interactive sandbox with November accounting close & Lesson 1–14 workflows |
| `practice` | Guided Practice Mode | `buildium-tutorial:env:practice:v1` | `ns::practice::<artifactId>` | Isolated step-by-step Practice Mode (26 lessons); presets & resets never overwrite `live` |
| `portfolio-2026-12` | Buildium Portfolio Snapshot — December 2026 | `buildium-tutorial:env:portfolio-2026-12:v1` | `ns::portfolio-2026-12::<artifactId>` | Writable exploration copy of all 52 sanitized tables (15 properties, 46 units) |
| `task-attempt:<id>` | Future Phase 8 Task Mode Attempt *(UI deferred)* | `buildium-tutorial:env:task-attempt:<id>:v1` | `ns::task-attempt:<id>::<artifactId>` | Reserved isolated attempt workspace architecture for future Task Mode |

**Concurrency guard:** `useAppStore` maintains a monotonic `environmentSwitchToken`. Any asynchronous fixture hydration (such as `hydrateFixedSharedOwnerPacketFixture`) captures `expectedToken` before starting and aborts without writing if `environmentSwitchToken` or `activeEnvironmentId` changed while the promise was in flight.

---

## 2. Read-Only Source vs. Writable Exploration Copy

- `src/data/portfolioSnapshot2026Raw.json` bundles all **52 data CSV tables (3,810 rows)** plus manifest (`71` entries) and data dictionary (`428` rows) provenance metadata verbatim.
- `importSanitizedPortfolioSnapshot()` (`src/utils/portfolioDatasetImporter.ts`) returns:
  - `normalizedSource`: deeply frozen (`Object.freeze`) read-only canonical table map.
  - `capturedReports`: deeply frozen read-only historical report observations (`13` report runs, `2,458` GL lines, `351` financial report postings, `111` balance sheet lines, `21` cash flow display totals, `29` owner statement rows).
  - `futurePhaseStaging`: deeply frozen Phase 5/6 operational observation counts (`tasks`, `projects`, `work-orders`, `email-drafts`, `announcements`, `esignature-documents`, `resident-center-contacts`).
  - `seedData`: a fresh, idempotent writable exploration copy (`SeedData`) loaded into `portfolio-2026-12`. Resetting `portfolio-2026-12` clears only its isolated storage key and artifact namespace and regenerates `seedData` cleanly without touching `live` or `practice`.

---

## 3. Strict Accounting & Unknown-Value Safeguards

1. **No additive GL or report double-posting:** The `2,458` rows in `general-ledger-lines.csv` and the `11` `financial-report-observation` tables are **never** imported into `bankTransactions`, `vendorBills`, or lease ledgers as additive live postings. Only the `4` explicit `bank-transactions.csv` register rows are mapped into `bankTransactions`.
2. **Captured reports separated from live computed reports:** When active in `portfolio-2026-12`, `ReportsCatalogPage.tsx` exposes a dedicated read-only **`Captured trial snapshots (13)`** tab clearly labeled as historical trial observations — never combined with live computed reports or summed across Cash and Accrual bases.
3. **Unknown values preserved faithfully (zero fabrication):**
   - `1` unit with no occupancy status, no active lease, and no vacancy row is preserved as `occupancyStatus: 'Unknown'`.
   - `5` properties with no `ownership-links.csv` row remain `ownerId: undefined` (rendered as `—`).
   - Blank `market_rent` and blank `year_built` remain `null` / `undefined` (never coerced to `0`).
   - All `11` rows in `applicants.csv` are preserved verbatim alongside the documented `10 UI visible / 11 export rows` discrepancy note.
   - The `1` row in `file-metadata.csv` (`TRAINING-FILES-014.txt`) is marked `isMetadataOnlySnapshot: true` with `artifactId: undefined`; clicking Download/View fails closed with an honest metadata-only message rather than synthesizing fake bytes.
