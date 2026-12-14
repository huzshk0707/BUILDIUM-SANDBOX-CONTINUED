# Phase 6 Matched-Viewport Visual Comparison Report

**Capture viewport:** `1348×926` (matched directly to the measured dimensions of `BUILDIUM-TUTORIAL` PRs #7–#10 PNG captures: `1348×926`)  
**Captured screenshots:** `docs/screenshots/phase-06/01` through `20` (20 PNGs generated cleanly during Playwright E2E runs with 0 console errors)  
**Visual critique & fix pass:** Every screenshot was inspected directly via image viewer; 4 visual/data defects identified during the first inspection were corrected and re-captured before sign-off.

---

## 1. Visual Defects Caught & Fixed During Phase 6 Inspection

| Defect Found in First Visual Pass | Affected Screenshot(s) | Root Cause & Fix Applied | Re-Verified |
|---|---|---|---|
| Floating `practice.mode-bar` (`z-[70]`) overlapped the bottom-left footer (`Attach`) of `EmailComposerModal` (`z-[70]`) | `02-compose-open.png`, `05-juniper-draft-with-attachment.png` | Raised `EmailComposerModal` (docked + minimized) to `z-[80]` while keeping nested pickers at `z-[85]` | YES |
| Active green tab underline lagged on previous tab during instant tab switch | `03-recipient-picker-property.png`, `10-esignature-templates.png`, `11-esignature-settings.png` | Removed `transition-colors` on tab indicator borders in `EmailComposerModal.tsx` and `ESignatureDocumentsPage.tsx` | YES |
| Resident Center sidebar kept `Home` highlighted green while viewing `/resident-center/payments` | `14-resident-center-payments.png` | Added `end={item.to === '/resident-center'}` on `<NavLink>` in `ResidentPortalShell.tsx` | YES |
| `Settings → Application settings` showed `Unknown` for all 4 `configuration-observations` rows | `19-settings-application-portfolio.png` | Mapped exact CSV columns `feature`, `observed_status`, `note` (and `payment_amount` for coupons) in `portfolioDatasetImporter.ts` | YES |
| Bottom-right dock button rendered icon + `"Compose email"` instead of exact `"+ Compose email"` | `06-drafts-list-after-reload.png` (also caught by Phase 2 regression test) | Restored exact `+ Compose email` label in `ComposeEmailButton.tsx` | YES |

---

## 2. Side-by-Side Comparison Matrix (`1348×926`)

| Workflow Area | Sandbox Screenshot (`docs/screenshots/phase-06/`) | Reference Screenshot (`BUILDIUM-TUTORIAL`) | Parity Assessment | Remaining Minor Polish (Deferred to Phase 7) |
|---|---|---|---|---|
| Emails & Drafts Empty | `01-emails-drafts-empty.png` | `communication/02-emails-drafts.png` | **Match** — 4 tabs (`Threads`, `Sent`, `Scheduled (0)`, `Drafts (N)`), green `Compose email`, `Add template`, `Automated email settings`, filter bar | None |
| Compose Email Modal | `02-compose-open.png` | `communication/03-compose.png` | **Match** — dark `#313942` header with minimize/expand/close, `From`, `To`, `Subject`, `Template`, formatting bar, disabled green `Send`, `Attach`, trash icon | Minor rich-text toolbar icon set refinement in Phase 7 |
| Recipient Picker (`Property` tab) | `03-recipient-picker-property.png` | `communication/04-recipient-modes.png`, `06-juniper-selected.png` | **Match** — `Individual \| Property` tabs with crisp active underline, search, checkbox property list, live selection counter, green `Save` / `Cancel` | None |
| Attach from Buildium (`Rental`) | `04-attach-buildium-rental.png` | `communication/10-rental-file-search.png` | **Match** — `Category`, `Associated with` (`Account` default → `Rental`), `Search files`, `1 match`, selectable row, `Upload files` CTA | None |
| Juniper Draft With Attachment | `05-juniper-draft-with-attachment.png` | `communication/11-juniper-draft-with-attachment.png` | **Match** — `Juniper Workshop [TRAINING]` chip, `To: 1 Property`, `0 individual recipients resolved — Send remains disabled`, `TRAINING-FILES-014.txt (124 B)` pill, `✓ Draft saved` | None |
| Drafts List After Reload | `06-drafts-list-after-reload.png` | `communication/14-draft-list-after-reload.png` | **Match** — `Drafts (1)` row with subject, From/To summary, attachment chip, `Last edited`, `Created by`, `Edit` & delete buttons, dock `1 Draft` | None |
| File Details Viewer (Switches Off) | `07-file-details-viewer-switches-off.png` | `files-esignatures/01-rental-file-original.png`, `06-audience-switches-off.png` | **Match** — full-screen `#313942` bar + green `Download`, left preview card with verified SHA-256 badge, right `File details` + `Sharing` (`Rental owners: Off`, `Tenants: Off`) | None |
| File Details Edit (7 Categories) | `08-file-details-edit-categories.png` | `files-esignatures/05-file-category-choices.png` | **Match** — inline `Title`, `Description`, `Category` (all 7 exact categories), green `Save` & blue `Cancel` | None |
| eSignature Documents, Templates & Settings | `09`, `10`, `11` | `files-esignatures/09`, `12`, `13` | **Match** — `Powered by Dropbox Sign`, `Add other document`, `Add draft lease`, all 5 tabs, blue Templates banner, `(2) Lease, Addendum`, disabled `Residents` & `Rental Owners` checkboxes | None |
| Staff Tenant Resident Center Card | `12-staff-tenant-resident-center-card.png` | `role-views/03-staff-tenant-summary.png`, `04-staff-resident-preview-control.png` | **Match** — `ST` orange-ringed avatar, `Resident Center` card with `Not invited` badge, `Send welcome email` boundary, green `Sign in as user` | None |
| Resident Center Home & Payments | `13-resident-center-home.png`, `14-resident-center-payments.png` | `role-views/05-resident-home.png`, `06-resident-payment-history.png` | **Match** — independent white 9-item sidebar, `Hello, Sandbox!`, live `$450.00` balance, `History` table (`$1,200.00` charge, `($750.00)` check, `$450.00` running balance), right summary cards | Optional subtle card shadow tuning in Phase 7 |
| Owner Role Switch & Documents | `15-owner-role-switch-modal.png`, `16-owner-portal-documents.png` | `role-views/07-owner-role-switch-notice.png`, `09-owner-documents.png` | **Match** — exact `"Sign out, then sign back in as \"Packet Test Owner [TRAINING]\"?"` modal; owner-scoped `Documents` (`Shared Reports` + `Shared Property Files`) | None |
| Community Calendar & Create Event | `17-community-calendar.png`, `18-community-calendar-create-event.png` | `task-project-calendar/09-calendar-after-task-reload.png`, `10-resident-event-preview.png` | **Match** — `ADD PROPERTIES (UP TO 15)` chips, `Today`/`<`/`>`, `December 2026` with circled `11`, `Day\|Week\|Month`, full cancelable `Create event` preview modal, 0 staff tasks | Minor spacing tweaks in `Day`/`Week` grid headers in Phase 7 |
| Settings Application & User Roles (`Portfolio 2026`) | `19-settings-application-portfolio.png`, `20-settings-user-roles-portfolio.png` | `staff-trial-coverage.md`, `configuration-observations.csv`, `staff-roles.csv` | **Match** — 4 verbatim configuration observations (`Analytics Hub` blocked, etc.) and all 10 user roles with `Accounts Payable Specialist` marked `Unknown (not observed in snapshot)` | None |
