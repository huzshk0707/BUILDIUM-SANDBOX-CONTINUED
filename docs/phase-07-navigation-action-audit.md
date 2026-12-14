# Phase 7 — Complete Navigation & Action Taxonomy Audit

This audit classifies all **13 primary sidebar modules**, **3 footer modules**, **78 flyout submenu/shortcut items** (from `src/data/navigationMenu.ts`), and key page-level actions across the Buildium Training Sandbox into the six required transparency categories:

1. **Verified Buildium behavior** — Verified directly against the `BUILDIUM-TUTORIAL` corpus (`bdca17d64573f1508b191f07f7569633235d3468`, 20 lessons + 2 lease lifecycle walkthroughs + 296 screenshots).
2. **Sandbox-only** — Real local functionality built on our double-entry/AR/PDF engines for training completeness, explicitly labeled `Sandbox-only` because Buildium trial screenshots for that screen were not captured.
3. **Read-only preview** — Safe local summary or catalog view without fabricating unverified transactional forms.
4. **Offline boundary** — Live external actions (real email transmission, real ACH/EFT bank disbursements, IRS 1099 e-filing, live eSignature sending, public listing syndication, live credit screening, live account sign-out/billing) intentionally disabled.
5. **Intentional trial/plan gate** — Preserved Buildium trial upsell/upgrade gates (`Analytics Hub`, `BUY NOW` trial banner).
6. **Unverified / deferred** — Uncaptured report/shortcut items clearly marked as non-executed preview entries.

---

## 1. Primary Sidebar Modules (13) & Footer Modules (3)

| Module | Route | Classification | Notes |
|---|---|---|---|
| Dashboard | `/dashboard` | Verified Buildium behavior | Live operational KPI cards, tasks & calendar shortcuts |
| Rentals | `/rentals` -> `/rentals/properties` | Verified Buildium behavior | Full Properties, Units, Rent Roll, Tenants, Owners, Balances |
| Leasing | `/leasing` -> `/leasing/listings` | Verified Buildium behavior | Full Listings, Pipeline, Prospects, Applicants, Draft Leases, Renewals, Move-Outs |
| Accounting | `/accounting` -> `/accounting/financials` | Verified Buildium behavior + Sandbox-only | Verified Banking, Bills, Check Pay, Manual Reconciliation; Sandbox-only GL, COA, Financials, Company Financials |
| Maintenance | `/maintenance` -> `/maintenance/work-orders` | Verified Buildium behavior | Full Vendors, Work Orders (MAINT-015); preview boundaries for Inspections & Inventory |
| Tasks | `/tasks` -> `/tasks/incoming-requests` | Verified Buildium behavior | Full Incoming, My Tasks, All Tasks, All Projects (TASK-016), Add Task types |
| Communication | `/communication` -> `/communication/emails` | Verified Buildium behavior + Offline boundary | Verified Email Drafts (COMM-017) with real attachment verification; Send disabled |
| Calendars | `/calendars` -> `/calendars/community-calendar` | Verified Buildium behavior | Community calendar separated from Tasks, task due-date sync, Resident scoping |
| Files | `/files/all` | Verified Buildium behavior | Durable IndexedDB + SHA-256 files, File Details viewer, eSignature 5-tab preview |
| Reports | `/reports` | Verified Buildium behavior + Sandbox-only | 11 implemented live reports with real PDF/CSV/Excel exports; 3 unexecuted task report catalog previews |
| Analytics Hub | `/analytics-hub` | Intentional trial/plan gate | Preserved trial upgrade preview screen |
| Add-on services | `/add-on-services` | Read-only preview | Local simulator add-on services preview |
| Shortcuts | `/shortcuts` (flyout) | Verified Buildium behavior + Unverified / deferred | Working shortcuts route directly to live forms; unverified accounting shortcuts clearly marked |
| Help & Support (footer) | `/help-support/*` | Offline boundary | External Buildium Help/Academy/Support ticket actions disabled locally |
| Settings (footer) | `/settings/*` | Verified Buildium behavior + Read-only preview | Verified Report Settings, Users, User Roles, Application Settings & local import/export observations |
| Account (footer) | `/account/*` | Offline boundary | Local simulator account settings & disabled live sign-out |

---

## 2. Accounting Module & Reports Submenu Audit (Phase 7 Completion)

All 10 previously placeholder accounting surfaces are now resolved honestly with zero dead `Phase 3`/`Phase 6` placeholders remaining:

| Surface | Route | Classification | Backing Implementation |
|---|---|---|---|
| Financials | `/accounting/financials` | Sandbox-only (Read-only overview) | Live summary of Bank Cash, Open AP, Open AR + quick-links (`AccountingPreviewSectionPage`) |
| General ledger | `/accounting/general-ledger` | Sandbox-only | Full double-entry journal register via `buildDoubleEntryJournal` + `validateJournalEntries` + real PDF/CSV export (`GeneralLedgerPage`) |
| Chart of accounts | `/accounting/chart-of-accounts` | Sandbox-only | Grouped Asset/Liability/Equity/Income/Expense directory with live Cash/Accrual balances + real PDF/CSV export (`ChartOfAccountsPage`) |
| Cash flow statement consolidated | `/reports/cash-flow-statement-consolidated` | Sandbox-only | Multi-property consolidated cash flow via `computeLiveCashFlowStatement` + real PDF/CSV/Excel export (`CashFlowConsolidatedReportPage`) |
| Unpaid bills by vendor | `/reports/unpaid-bills-by-vendor` | Sandbox-only | Vendor-grouped historical AP aging via `computeUnpaidBillsAsOf` + real PDF/CSV/Excel export (`UnpaidBillsByVendorReportPage`) |
| Company financials | `/accounting/company-financials` | Sandbox-only (Read-only preview) | Company-scoped `computeBalanceSheetFromJournalEntries({ propertyId: 'company' })` (`AccountingPreviewSectionPage`) |
| Recurring transactions | `/accounting/recurring-transactions` | Read-only preview | Honest preview boundary linking to verified Ledger & Bills workflows |
| EFT approvals | `/accounting/eft-approvals` | Offline boundary | Honest offline boundary (no live ACH/EFT bank disbursements) |
| Budgets | `/accounting/budgets` | Read-only preview | Honest preview boundary linking to live Income Statement reports |
| 1099 tax filings | `/accounting/1099-tax-filings` | Offline boundary | Read-only vendor payment summary; IRS e-filing & TIN collection disabled |

---

## 3. Page-Level Interactive Actions Audit

| Screen | Action Control | Classification | Verified Behavior |
|---|---|---|---|
| Bills (`/accounting/bills/unpaid`) | `Record bill` + file dropzone/browse | Verified Buildium behavior + Sandbox-only durability | Persists verified binary attachments in IndexedDB with SHA-256 readback before metadata save |
| Bills (`Unpaid` & `Paid` tabs) | Ref No. click / `View details & attachments` / `Attach file` / `Download` / `Remove` | Sandbox-only | Opens live bill inspection drawer; attaches/downloads/removes verified files without mutating bill financials |
| All 11 Implemented Reports | `Export` -> PDF (Portrait/Landscape), CSV, Excel; `Print` | Verified Buildium behavior + Sandbox-only export engine | Downloads real multi-page `pdf-lib` PDFs and RFC-4180 CSVs with active filters, timestamps, detail rows, and totals |
| Rent Roll & Delinquent Tenants Reports | Balance / Aging amount drill-down buttons | Verified Buildium behavior | Navigates directly to `/rentals/leases/:leaseId/financials/ledger` |
| Receive Payment (`/rentals/leases/:leaseId/financials/payments/new`) | `Save payment` + Charge-level AR allocation table | Verified Buildium behavior + Sandbox-only AR detail | Atomic FIFO or manual per-charge allocation via `receiveTenantPayment`; tracks unapplied credit; blocks invalid/duplicate/over-allocated targets |
| Email Compose (`EmailsPage`) | `Save draft`, `Attach files`, `Send` | Verified Buildium behavior + Offline boundary | Live IndexedDB SHA-256 verification on attach; deleted-source flag; `Send` stays disabled |
| Dev Reset (`/__dev/reset`) | Automated/dev reset route | Sandbox-only (Dev-only guard) | Disabled in production builds unless explicitly enabled; awaits environment-scoped reset & detects mid-flight environment switches |
