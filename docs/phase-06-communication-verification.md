# Phase 6 Communication Verification Report (Lesson 17 — `COMM-017`)

**Reference evidence:** `huzshk0707/BUILDIUM-TUTORIAL` `PR #8` (`0cd389a`), `lessons/17-email-draft-and-recipient-review.md`, `screenshots/communication/01`–`14`  
**Verification methods:** Pure unit tests (`src/utils/phase6.test.ts`), Playwright E2E workflow test (`tests/e2e/phase-06-comm-files-roles-calendar-settings.spec.ts`), and matched `1348×926` visual review.

---

## 1. Verified `COMM-017` Workflow Checklist

| Step | Expected Buildium Trial Behavior | Verified Sandbox Implementation | Status |
|---|---|---|---|
| 1. Property file prerequisite | `TRAINING-FILES-014.txt` (124 B, SHA-256 `78cced8ce7b45674bc6f70326404b09db450665849dd937b2100960e1ba14df2`) exists under `Juniper Workshop [TRAINING]` (`Location: Rental`) | Uploaded in IndexedDB via `UploadFileModal` and verified via SHA-256 before metadata save | PASS |
| 2. Emails landing & tabs | `Communication → Emails` displays `Threads`, `Sent`, `Scheduled (0)`, `Drafts (N)` + `Compose email`, `Add template`, `Automated email settings` | Verified on `/communication/emails` (`docs/screenshots/phase-06/01-emails-drafts-empty.png`) | PASS |
| 3. Compose email entry points | Accessible from both `Emails → Compose email` and bottom-right split dock (`N Drafts \| + Compose email`) | Both entry points open `EmailComposerModal` (`z-[80]`, floating cleanly above the `z-[70]` environment bar) | PASS |
| 4. Recipient picker modes | `Select recipients` modal provides `Individual` and `Property` tabs | Verified tab switching (`docs/screenshots/phase-06/03-recipient-picker-property.png`) | PASS |
| 5. Property-only selection & Send guard | Selecting `Juniper Workshop [TRAINING]` (vacant property with 0 residents/owners selected individually) displays `1 Property`, resolves `0 individual recipients`, and keeps `Send` **strictly disabled** | Verified in `resolveEmailRecipientSummary` unit test and E2E (`comm.composer.action.send` disabled, `comm.composer.property-only-note` displays `0 individual recipients resolved — Send remains disabled`) | PASS |
| 6. Attach from Buildium (`Account` → `Rental`) | `Attach → Attach from Buildium` defaults `Associated with` to `Account` (`0 matches`), then switching to `Rental` reveals `TRAINING-FILES-014.txt` (`1 match`) | Verified via `filterBuildiumAttachmentFiles` unit test and E2E (`docs/screenshots/phase-06/04-attach-buildium-rental.png`) | PASS |
| 7. Attachment binding | Attaching `TRAINING-FILES-014.txt` binds verified binary identity (`fileId`, `artifactId`, `sha256`, `sizeBytes: 124`) to the draft | Verified (`docs/screenshots/phase-06/05-juniper-draft-with-attachment.png`) | PASS |
| 8. Auto-save, reload & reopen | Closing composer updates `Drafts (1)` and dock `1 Draft`; reloading page preserves draft subject (`[TRAINING] COMM-017 \| Juniper Workshop draft review`), `1 Property`, and attachment; reopening restores state with `Send` still disabled | Verified across `page.reload()` in Playwright E2E (`docs/screenshots/phase-06/06-drafts-list-after-reload.png`) | PASS |
| 9. Outbound send & schedule boundary | No external email can ever be transmitted or scheduled; even when an individual recipient is selected, clicking `Send` triggers the offline boundary notice without mutating `Sent` or `Scheduled` | Verified in `EmailComposerModal` and `EmailsPage` (`Sent` and `Scheduled (0)` remain empty) | PASS |

---

## 2. Store & Concurrency Integrity Checks

- **Environment isolation:** Drafts created in `Live Mode` never appear in `Practice Mode` or `Portfolio 2026`, and vice versa.
- **Stale async save guard:** `saveEmailDraft(draft, { environmentId, environmentSwitchToken })` rejects out-of-date autosaves if the user switches environments mid-edit (covered in `src/utils/phase6.test.ts`).
- **Read-only imported snapshot drafts:** In `Portfolio 2026`, imported `email-drafts.csv` row `EM-b99179a6aae2` renders `[redacted text]`, `Read-only snapshot observation`, and `unknown` for recipient/attachment metadata; store mutations and deletions against `isImportedObservation === true` drafts are rejected atomically.
- **Metadata-only file attachment block:** Metadata-only snapshot file `F-9d7e7c22f860` (`isMetadataOnlySnapshot: true`) displays an explicit `Metadata-only snapshot observation (no stored bytes to attach)` notice and cannot be selected or attached to an email draft.

---

## 3. Remaining 7 Communication Submenus

All 7 additional Buildium `Communication` flyout routes are implemented in `src/pages/communication/CommunicationSubPage.tsx` with explicit offline boundaries:
- `/communication/text-messages` — Offline SMS preview boundary (no external SMS sent).
- `/communication/mailings` — Offline physical mailings preview boundary.
- `/communication/announcements` — Displays `AN-EXPORT-001` (`[redacted title]`, `12/3/2026`, `expiration: unknown`, `Current`) honestly in `Portfolio 2026`; creation disabled offline.
- `/communication/templates` — Mailing and email templates preview boundary.
- `/communication/automated-email-settings` — Read-only automated email triggers overview (no live triggers enabled).
- `/communication/resident-center-settings` — Displays `RC-EXPORT-001` & `RC-EXPORT-002` (`Utilities`) honestly in `Portfolio 2026`; live invitation/branding edits disabled offline.
- `/communication/public-site` — Public marketing website preview boundary (no public publishing).
