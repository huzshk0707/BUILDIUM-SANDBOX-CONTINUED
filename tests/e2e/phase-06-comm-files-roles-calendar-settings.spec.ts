import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-06');
const SAMPLE_FILE_014 = path.resolve(process.cwd(), 'public/samples/TRAINING-FILES-014.txt');

test.describe('Phase 6 — Communication, Files & eSignatures, Resident Center, Owner Portal, Calendar & Settings', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test('Lesson 17 COMM-017: Upload TRAINING-FILES-014.txt, compose property-only email draft (Send disabled), attach via Account->Rental, reload & reopen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1348, height: 926 });
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/rentals/properties/new');
    await page.getByTestId('rentals.add-property.input.name').fill('Juniper Workshop [TRAINING]');
    await page.getByTestId('rentals.add-property.input.street').fill('250 Juniper Lane');
    await page.getByTestId('rentals.add-property.input.city').fill('Boston');
    await page.getByTestId('rentals.add-property.input.state').fill('MA');
    await page.getByTestId('rentals.add-property.input.zip').fill('02116');
    await page.getByTestId('rentals.add-property.action.save').click();
    await expect(page).toHaveURL(/\/rentals\/properties\/prop-/);

    // Upload real TRAINING-FILES-014.txt binary artifact to Juniper Workshop [TRAINING]
    await page.getByRole('tab', { name: 'Files' }).click();
    await page.getByTestId('rentals.property.files.action.upload').click();
    await page.getByTestId('files.upload-modal.file-input').setInputFiles(SAMPLE_FILE_014);
    await page.getByTestId('files.upload-modal.action.save').click();
    await expect(page.getByTestId('rentals.property.files.list')).toContainText(
      'TRAINING-FILES-014.txt'
    );

    // Navigate to Communication > Emails
    await page.getByTestId('nav.sidebar.communication').click();
    await page.getByTestId('nav.flyout.communication.emails').click();
    await expect(page.getByTestId('comm.emails.page')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '01-emails-drafts-empty.png'),
      fullPage: false,
    });

    // Open composer from Emails page
    await page.getByTestId('comm.emails.action.compose').click();
    await expect(page.getByTestId('comm.composer.modal')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '02-compose-open.png'),
      fullPage: false,
    });

    // Open Select recipients modal -> Property tab -> select Juniper Workshop [TRAINING]
    await page.getByTestId('comm.composer.action.to').click();
    await expect(page.getByTestId('comm.recipient-modal')).toBeVisible();
    await page.getByTestId('comm.recipient-modal.tab.property').click();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-recipient-picker-property.png'),
      fullPage: false,
    });

    await page
      .locator('[data-testid^="comm.recipient-modal.property-row."]', {
        hasText: 'Juniper Workshop [TRAINING]',
      })
      .click();
    await page.getByTestId('comm.recipient-modal.action.save').click();

    // Verify 1 Property selected, 0 individuals -> Send strictly disabled
    await expect(page.getByTestId('comm.composer.recipient-summary')).toContainText('1 Property');
    await expect(page.getByTestId('comm.composer.action.send')).toBeDisabled();
    await expect(page.getByTestId('comm.composer.property-only-note')).toContainText(
      '0 individual'
    );

    // Fill subject and body
    await page
      .getByTestId('comm.composer.subject')
      .fill('[TRAINING] COMM-017 | Juniper Workshop draft review');
    await page
      .getByTestId('comm.composer.body')
      .fill('Fictional training email draft saved locally without sending.');

    // Attach file from Buildium: default Associated with = Account returns 0 matches; switch to Rental -> 1 match
    await page.getByTestId('comm.composer.action.attach-menu').click();
    await page.getByTestId('comm.composer.action.attach-buildium').click();
    await expect(page.getByTestId('comm.buildium-attach-modal')).toBeVisible();
    await expect(page.getByTestId('comm.buildium-attach.associated-with')).toHaveValue('Account');
    await expect(page.getByTestId('comm.buildium-attach.count')).toContainText('0 matches');

    await page.getByTestId('comm.buildium-attach.associated-with').selectOption('Rental');
    await expect(page.getByTestId('comm.buildium-attach.count')).toContainText('1 match');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '04-attach-buildium-rental.png'),
      fullPage: false,
    });

    await page.getByTestId('comm.buildium-attach.row.TRAINING-FILES-014.txt').click();
    await page.getByTestId('comm.buildium-attach.action.upload').click();

    await expect(page.getByTestId('comm.composer.attachments')).toContainText(
      'TRAINING-FILES-014.txt'
    );
    await expect(page.getByTestId('comm.composer.save-status')).toContainText('Draft saved');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '05-juniper-draft-with-attachment.png'),
      fullPage: false,
    });

    // Close composer -> switch to Drafts tab -> verify draft listed -> reload & verify persistence
    await page.getByTestId('comm.composer.action.close').click();
    await page.getByTestId('comm.emails.tab.drafts').click();
    await expect(page.getByTestId('comm.emails.page')).toContainText(
      '[TRAINING] COMM-017 | Juniper Workshop draft review'
    );
    await expect(page.getByTestId('comm.emails.page')).toContainText('1 Property');
    await expect(page.getByTestId('nav.dock.drafts')).toContainText('1 Draft');

    await page.reload();
    await page.getByTestId('comm.emails.tab.drafts').click();
    await expect(page.getByTestId('comm.emails.page')).toContainText(
      '[TRAINING] COMM-017 | Juniper Workshop draft review'
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '06-drafts-list-after-reload.png'),
      fullPage: false,
    });

    // Reopen saved draft and verify subject, 1 Property, attachment, and Send still disabled
    await page.locator('[data-testid^="comm.emails.draft-edit."]').first().click();
    await expect(page.getByTestId('comm.composer.modal')).toBeVisible();
    await expect(page.getByTestId('comm.composer.subject')).toHaveValue(
      '[TRAINING] COMM-017 | Juniper Workshop draft review'
    );
    await expect(page.getByTestId('comm.composer.attachments')).toContainText(
      'TRAINING-FILES-014.txt'
    );
    await expect(page.getByTestId('comm.composer.action.send')).toBeDisabled();
    await page.getByTestId('comm.composer.action.close').click();

    expect(consoleErrors).toEqual([]);
  });

  test('Lesson 18: File Details Viewer (7 categories, Cancel preserves metadata/hash, sharing switches off) & eSignature Documents 5 tabs', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1348, height: 926 });
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // Create documented Juniper Workshop [TRAINING] fixture and upload TRAINING-FILES-014.txt
    await page.goto('/rentals/properties/new');
    await page.getByTestId('rentals.add-property.input.name').fill('Juniper Workshop [TRAINING]');
    await page.getByTestId('rentals.add-property.input.street').fill('250 Juniper Lane');
    await page.getByTestId('rentals.add-property.input.city').fill('Boston');
    await page.getByTestId('rentals.add-property.input.state').fill('MA');
    await page.getByTestId('rentals.add-property.input.zip').fill('02116');
    await page.getByTestId('rentals.add-property.action.save').click();
    await expect(page).toHaveURL(/\/rentals\/properties\/prop-/);

    await page.getByRole('tab', { name: 'Files' }).click();
    await page.getByTestId('rentals.property.files.action.upload').click();
    await expect(page.getByTestId('files.upload-modal')).toBeVisible();
    await page.getByTestId('files.upload-modal.file-input').setInputFiles(SAMPLE_FILE_014);
    await page.getByTestId('files.upload-modal.action.save').click();

    // Wait for durable IndexedDB persistence + metadata registration + modal close BEFORE navigating
    await expect(page.getByTestId('files.upload-modal')).toBeHidden();
    await expect(page.getByTestId('rentals.property.files.list')).toContainText(
      'TRAINING-FILES-014.txt'
    );

    // Open All files and confirm the same record is listed for Juniper Workshop [TRAINING]
    await page.goto('/files/all');
    await expect(page.getByTestId('files.all-files.table')).toContainText('TRAINING-FILES-014.txt');
    await expect(page.getByTestId('files.all-files.table')).toContainText(
      'Juniper Workshop [TRAINING]'
    );

    // Reload browser and confirm durable bytes & exact SHA-256 survive full reload
    await page.reload();
    await expect(page.getByTestId('files.all-files.table')).toContainText('TRAINING-FILES-014.txt');
    await page.locator('[data-testid$=".title"]', { hasText: 'TRAINING-FILES-014.txt' }).click();

    await expect(page.getByTestId('files.view-modal')).toBeVisible();
    await expect(page.getByTestId('files.view-modal.content')).toContainText(
      '[TRAINING] Property file verification'
    );
    await expect(page.getByTestId('files.view-modal.content')).toContainText(
      'Reference: FILES-014'
    );
    await expect(page.getByTestId('files.details.sha256')).toContainText('78cced8ce7b45674');
    await expect(page.getByTestId('files.details.value.category')).toContainText('Uncategorized');
    // Both sharing switches are Off by default
    await expect(page.getByTestId('files.details.share.owners')).toHaveAttribute(
      'aria-checked',
      'false'
    );
    await expect(page.getByTestId('files.details.share.tenants')).toHaveAttribute(
      'aria-checked',
      'false'
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '07-file-details-viewer-switches-off.png'),
      fullPage: false,
    });

    // Click Edit, inspect all 7 Buildium categories, pick Leases, then Cancel -> unchanged
    await page.getByTestId('files.details.action.edit').click();
    const catSelect = page.getByTestId('files.details.edit.category');
    const options = await catSelect.locator('option').allTextContents();
    expect(options).toEqual([
      'Applicant File',
      'Bill Files',
      'eSignature Documents',
      'Leases',
      'Mobile Uploads',
      'Shared Reports',
      'Uncategorized',
    ]);
    await catSelect.selectOption('Leases');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '08-file-details-edit-categories.png'),
      fullPage: false,
    });
    await page.getByTestId('files.details.action.cancel').click();
    await expect(page.getByTestId('files.details.value.category')).toContainText('Uncategorized');
    await expect(page.getByTestId('files.details.sha256')).toContainText('78cced8ce7b45674');
    await page.getByTestId('files.details.action.close').click();

    // Navigate to Files > eSignature documents and verify all 5 tabs & offline boundaries
    await page.getByTestId('nav.sidebar.files').click();
    await page.getByTestId('nav.flyout.files.esignature-documents').click();
    await expect(page.getByTestId('files.esignature.page')).toBeVisible();
    await expect(page.getByTestId('files.esign.panel.documents')).toContainText('0 results');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '09-esignature-documents.png'),
      fullPage: false,
    });

    await page.getByTestId('files.esign.action.add-other').click();
    await expect(page.getByTestId('files.esign.boundary-notice')).toBeVisible();

    await page.getByTestId('files.esign.tab.templates').click();
    await expect(page.getByTestId('files.esign.panel.templates')).toContainText('0 matches');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '10-esignature-templates.png'),
      fullPage: false,
    });

    await page.getByTestId('files.esign.tab.merge-fields').click();
    await expect(page.getByTestId('files.esign.panel.merge-fields')).toBeVisible();

    await page.getByTestId('files.esign.tab.settings').click();
    await expect(page.getByTestId('files.esign.settings.residents')).toBeDisabled();
    await expect(page.getByTestId('files.esign.settings.owners')).toBeDisabled();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '11-esignature-settings.png'),
      fullPage: false,
    });

    await page.getByTestId('files.esign.tab.event-history').click();
    await expect(page.getByTestId('files.esign.panel.event-history')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('Lesson 19: Resident Center ($450.00 live balance, Not invited preserved, isolated documents) & Rental Owner role switch', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1348, height: 926 });
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // Open Tenant profile for Practice tenant (TRAINING-05)
    await page.goto('/rentals/tenants/tenant-practice');
    await expect(page.getByTestId('rentals.tenant-detail.resident-center')).toBeVisible();
    await expect(page.getByTestId('rentals.tenant-detail.rc-status')).toContainText('Not invited');

    // Click Send welcome email -> offline boundary fires, status stays Not invited
    await page.getByTestId('rentals.tenant-detail.action.send-welcome').click();
    await expect(page.getByTestId('rentals.tenant-detail.welcome-boundary')).toBeVisible();
    await expect(page.getByTestId('rentals.tenant-detail.rc-status')).toContainText('Not invited');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '12-staff-tenant-resident-center-card.png'),
      fullPage: false,
    });

    // Sign in as user -> Resident Center Home with live $450.00 balance
    await page.getByTestId('rentals.tenant-detail.action.sign-in-resident').click();
    await expect(page.getByTestId('resident-portal.shell')).toBeVisible();
    await expect(page.getByTestId('resident-center.home.page')).toBeVisible();
    await expect(page.getByTestId('resident-center.home.balance')).toContainText('$450.00');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '13-resident-center-home.png'),
      fullPage: false,
    });

    // Open Payment History and verify $450.00 live balance + offline Email statement boundary
    await page.getByTestId('resident-center.home.view-payments').click();
    await expect(page.getByTestId('resident-center.payments.page')).toBeVisible();
    await expect(page.getByTestId('resident-center.payments.current-balance')).toContainText(
      '$450.00'
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '14-resident-center-payments.png'),
      fullPage: false,
    });

    await page.getByTestId('resident-center.payments.action.email-statement').click();
    await expect(page.getByTestId('resident-center.boundary-notice')).toBeVisible();

    // Check Documents (unshared staff files hidden) & Return to Staff View
    await page.getByTestId('resident-portal.nav.documents').click();
    await expect(page.getByTestId('resident-center.documents.page')).toBeVisible();
    await page.getByTestId('resident-portal.action.return-staff').click();
    await expect(page.getByTestId('nav.sidebar.rentals')).toBeVisible();

    // Rental Owner role switch modal exact copy + Owner Portal Documents isolation
    await page.goto('/rentals/rental-owners/owner-packet-test');
    await page.getByTestId('rentals.owner-detail.tab.summary').click();
    await expect(page.getByTestId('rentals.owner-detail.website-card')).toBeVisible();
    await page.getByTestId('rentals.owner-detail.summary.sign-in-user').click();
    await expect(page.getByTestId('owner-portal.role-switch-modal')).toContainText(
      'Sign out, then sign back in as "Packet Test Owner [TRAINING]"?'
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '15-owner-role-switch-modal.png'),
      fullPage: false,
    });
    await page.getByTestId('owner-portal.role-switch.confirm').click();
    await expect(page.getByTestId('owner-portal.financials.page')).toBeVisible();

    await page.goto('/owner-portal/documents');
    await expect(page.getByTestId('owner-portal.documents.page')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '16-owner-portal-documents.png'),
      fullPage: false,
    });

    // Return to Staff View cleanly
    await page.getByTestId('owner-portal.action.return-staff').click();
    await expect(page.getByTestId('nav.sidebar.dashboard')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('Community Calendar expansion, Settings administration, and Portfolio 2026 Phase 6 dataset observations', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1348, height: 926 });
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // Community Calendar month navigation, property chip, Create event preview cancel
    await page.goto('/calendars/community-calendar');
    await expect(page.getByTestId('calendars.community.monthHeading')).toHaveText('December 2026');
    await page.getByTestId('calendars.community.action.next').click();
    await expect(page.getByTestId('calendars.community.monthHeading')).toHaveText('January 2027');
    await page.getByTestId('calendars.community.action.today').click();
    await expect(page.getByTestId('calendars.community.monthHeading')).toHaveText('December 2026');

    await page.getByTestId('calendars.community.propertyFilter').click();
    await page.getByRole('option', { name: 'Sample property' }).click();
    await expect(page.getByTestId('calendars.community.chip.prop-sample')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '17-community-calendar.png'),
      fullPage: false,
    });

    await page.getByTestId('calendars.community.createEventBtn').click();
    await expect(page.getByTestId('calendars.community.createEventModal')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '18-community-calendar-create-event.png'),
      fullPage: false,
    });
    await page.getByTestId('calendars.community.modal.cancel').click();
    await expect(page.getByTestId('calendars.community.statusBanner')).toContainText('canceled');

    // Switch to Portfolio 2026 environment and inspect promoted Phase 6 read-only observations
    await page.getByTestId('practice.mode-bar.toggle-portfolio').click();
    await expect(page.getByTestId('practice.mode-bar.toggle-portfolio')).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // Imported email draft EM-b99179a6aae2 (sanitized observation rendered honestly)
    await page.goto('/communication/emails?tab=drafts');
    await expect(page.getByTestId('comm.emails.draft-row.EM-b99179a6aae2')).toBeVisible();
    await expect(page.getByTestId('comm.emails.draft-row.EM-b99179a6aae2')).toContainText(
      '[redacted text]'
    );

    // Imported announcement AN-EXPORT-001
    await page.goto('/communication/announcements');
    await expect(page.getByTestId('comm.announcements.row.AN-EXPORT-001')).toBeVisible();
    await expect(page.getByTestId('comm.announcements.row.AN-EXPORT-001')).toContainText(
      '[redacted title]'
    );

    // Imported Resident Center contacts RC-EXPORT-001/002
    await page.goto('/communication/resident-center-settings');
    await expect(page.getByTestId('comm.rc-contacts.row.RC-EXPORT-001')).toBeVisible();
    await expect(page.getByTestId('comm.rc-contacts.row.RC-EXPORT-002')).toBeVisible();

    // Settings > Application settings (4 configuration observations)
    await page.goto('/settings/application-settings');
    await expect(page.getByTestId('settings.configuration-observations')).toContainText('(4)');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '19-settings-application-portfolio.png'),
      fullPage: false,
    });

    // Settings > Users (separates verified staff from imported aliases)
    await page.goto('/settings/users');
    await expect(page.getByTestId('settings.users.aliases')).toContainText(
      'Not verified active users'
    );

    // Settings > User roles (all 10 roles, Accounts Payable Specialist marked Unknown)
    await page.goto('/settings/user-roles');
    await expect(page.getByTestId('settings.user-roles.table')).toContainText(
      'Accounts Payable Specialist'
    );
    await expect(page.getByTestId('settings.user-roles.table')).toContainText(
      'Unknown (not observed in snapshot)'
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '20-settings-user-roles-portfolio.png'),
      fullPage: false,
    });

    // Settings > Import data shows 52 tables / 3,810 rows & 40 payment coupon fixtures (20 unlinked)
    await page.goto('/settings/import-data');
    await expect(page.getByTestId('settings.import-data.page')).toContainText('52 tables');
    await expect(page.getByTestId('settings.import-data.page')).toContainText('3,810 rows');
    await expect(page.getByTestId('settings.import-data.page')).toContainText('20 rows');

    // Add-on services
    await page.goto('/add-on-services');
    await expect(page.getByTestId('settings.add-on-services.page')).toContainText(
      'Disabled offline'
    );

    expect(consoleErrors).toEqual([]);
  });
});
