# Phase 4.1 — Acceptance & Regression Test Results

**Date:** 2026-12-13  
**Baseline:** `7eb9beae17cb87b748c2e33313da4b27ef392bcc`  
**Execution environment:** Bun 1.4.5, TypeScript (`tsc --noEmit`), Node.js `tsx --test`, Vite 8 production build (`dist/`), Playwright production preview (`CI=true PLAYWRIGHT_BASE_URL=http://localhost:4173`).

---

## 1. Automated Command Results

| Command | Result | Summary |
|---|---|---|
| `bun install --frozen-lockfile` | **PASS** | 205 installs verified across 315 packages (0 lockfile drift) |
| `bun run lint` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `bun run test` (`tsx --test src/utils/*.test.ts`) | **PASS** | **84 / 84 unit tests passed** (76 preserved + 8 new Phase 4.1 tests, 0 failed) |
| `bun run build` (`vite build`) | **PASS** | Production bundle built cleanly (`dist/index.html`, CSS, JS) |
| `CI=true PLAYWRIGHT_BASE_URL=http://localhost:4173 bun run test:e2e` | **PASS** | **17 / 17 Playwright E2E tests passed** (all 13 existing including repaired Phase 3 Owner Portal test + 4 new Phase 4.1 tests, 0 failed, 0 console errors) |

---

## 2. Playwright E2E Test Matrix (17 / 17 Passing)

| # | Spec File | Scenario | Status |
|---|---|---|---|
| 1 | `golden-path-tenant-payment.spec.ts` | Tenant payment lifecycle, receipt, deposit & delinquent aging cleared | PASS |
| 2 | `golden-path-vendor-bill.spec.ts` | Vendor bill lifecycle, unpaid bills report & PDF export | PASS |
| 3–6 | `phase-02-shell-navigation-dashboard.spec.ts` | Sidebar/flyouts, Shortcuts scrolling & navigation, Global Search overlay, Dashboard & Analytics Hub gate | PASS (4/4) |
| 7–8 | `phase-03-1-integrity-isolation-visuals.spec.ts` | $150 -> $50 -> $100 partial bill payments, real 6-page PDF merging, SHA-256 immutability & two-owner PDF isolation | PASS (2/2) |
| 9 | `phase-03-accounting-reports-packets-reconciliation.spec.ts` | **Repaired CI Run `49111732780`**: full Phase 3 accounting, Owner Portal `Shared Reports` delivery, reload persistence & `%PDF-1.4` download | **PASS** |
| 10 | `phase-04-1-corrections-files-dataset.spec.ts` | **FILES-014**: simulated IndexedDB write failure (0 orphan metadata), durable upload (`124 B`, `Uncategorized`), `Files → All files` (`Location: Rental`), exact 124-byte / SHA-256 download before & after reload, tampered-bytes SHA-256 mismatch error, deleted-bytes missing artifact error | **PASS** |
| 11 | `phase-04-1-corrections-files-dataset.spec.ts` | **Juniper Unit 1 Renewal Offers**: Practice preset launch, exact 8 Buildium `Days left` buckets, Fixed `$925` + At-will `$975` saved as `Not sent`, exact 5 statuses in `Update offer status`, status-only `Accepted` preserving `Accepted offers (0)` across reload | **PASS** |
| 12 | `phase-04-1-corrections-files-dataset.spec.ts` | **Identity Isolation & Atomic Validation**: sandbox-only `Signed` preview notice, `2/30/2026` atomic rejection leaving 0 orphan records, reopened draft explicitly displaying `Alex Morgan` as `Applicant`, Rent Roll exclusion | **PASS** |
| 13 | `phase-04-1-corrections-files-dataset.spec.ts` | **Environment Isolation & Dec 2026 Dataset**: Live Marker Property isolated from `portfolio-2026-12` (15 properties), metadata-only `TRAINING-FILES-014.txt` fail-closed error, `Captured trial snapshots (13)` (`52 / 3,810`, `2,458` GL lines), safe reset & Live Mode restored intact | **PASS** |
| 14–17 | `phase-04-rentals-leasing-lifecycle.spec.ts` | Lessons 11, 12 (PR #12), 13 (PR #13 & PR #14), and 14 complete Rentals & Leasing lifecycle | PASS (4/4) |
