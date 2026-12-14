import { expect, test } from '@playwright/test';

test.describe('Phase 4 — Complete Rentals, Properties, Units, Tenants, Owners & Leasing Lifecycle', () => {
  test('Lesson 14: Add Juniper Workshop property, Year built validation, Add Unit auto-address, independent listing edits, Notes, Files & reload persistence', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/dashboard');
    await page.getByTestId('nav.sidebar.rentals').click();
    await page.getByTestId('nav.flyout.rentals.properties').click();
    await expect(page).toHaveURL(/\/rentals\/properties$/);
    await expect(page.getByTestId('rentals.properties.page')).toBeVisible();

    // Create Juniper Workshop [TRAINING]
    await page.getByTestId('rentals.properties.action.add-property').click();
    await expect(page.getByTestId('rentals.add-property.page')).toBeVisible();

    await page.getByTestId('rentals.add-property.input.street').fill('250 Juniper Lane');
    await page.getByTestId('rentals.add-property.input.city').fill('Boston');
    await page.getByTestId('rentals.add-property.input.state').fill('MA');
    await page.getByTestId('rentals.add-property.input.zip').fill('02116');

    // Rename property inline using pencil
    await page.getByTestId('rentals.add-property.action.rename-pencil').click();
    await page.getByTestId('rentals.add-property.input.name').fill('Juniper Workshop [TRAINING]');

    // Initial Unit 1
    await page.getByTestId('rentals.add-property.unit.0.label').fill('1');
    await page.getByTestId('rentals.add-property.unit.0.rent').fill('1550');

    await page.getByTestId('rentals.add-property.action.save').click();
    await expect(page.getByTestId('rentals.property.summary.panel')).toBeVisible();
    await expect(page.getByTestId('rentals.property.header.title')).toHaveText(
      'Juniper Workshop [TRAINING]'
    );
    await expect(page.getByTestId('rentals.property.financial-card')).toBeVisible();

    // Edit Property Listing information: verify required Year built validation first
    await page.getByTestId('rentals.property.listing.edit').click();
    await expect(page.getByTestId('rentals.property.listing-modal')).toBeVisible();
    await page.getByTestId('rentals.property.listing-modal.input.year-built').fill('');
    await page
      .getByTestId('rentals.property.listing-modal.input.description')
      .fill('Property-level Juniper Workshop description');
    await page.getByTestId('rentals.property.listing-modal.action.save').click();
    await expect(page.getByTestId('rentals.property.listing-modal.error')).toContainText(
      /Year built/i
    );

    // Fill Year built and save
    await page.getByTestId('rentals.property.listing-modal.input.year-built').fill('1998');
    await page.getByTestId('rentals.property.listing-modal.action.save').click();
    await expect(page.getByTestId('rentals.property.listing-modal')).toBeHidden();
    await expect(page.getByTestId('rentals.property.listing.year-built')).toHaveText('1998');
    await expect(page.getByTestId('rentals.property.listing.description')).toContainText(
      'Property-level Juniper Workshop description'
    );

    // Switch to Units tab and Add Unit 2 (verifying auto-appended "- 2" street preview)
    await page.getByRole('tab', { name: /^Units/i }).click();
    await expect(page.getByTestId('rentals.property.units.panel')).toBeVisible();
    await page.getByTestId('rentals.property.units.action.add-unit').click();
    await expect(page.getByTestId('rentals.add-unit.page')).toBeVisible();

    await page.getByTestId('rentals.add-unit.input.number').fill('2');
    await expect(page.getByTestId('rentals.add-unit.input.street-preview')).toHaveValue(
      '250 Juniper Lane - 2'
    );
    await page.getByTestId('rentals.add-unit.input.market-rent').fill('1625');
    await page.getByTestId('rentals.add-unit.action.save').click();

    // Lands on Unit 2 detail inside Property chrome; verify Vacant card + independent inline Listing edit
    await expect(page.getByTestId('rentals.unit-detail.title')).toContainText('Unit 2');
    await expect(page.getByTestId('rentals.unit-detail.address')).toContainText(
      '250 Juniper Lane - 2'
    );
    await expect(page.getByTestId('rentals.unit-detail.vacant-applications-card')).toBeVisible();

    await page.getByTestId('rentals.unit-detail.listing.edit').click();
    await expect(page.getByTestId('rentals.unit-detail.listing.form')).toBeVisible();
    await page
      .getByTestId('rentals.unit-detail.listing.input.description')
      .fill('Unit 2 independent description');
    await page.getByTestId('rentals.unit-detail.listing.action.save').click();
    await expect(page.getByTestId('rentals.unit-detail.listing.description')).toHaveText(
      'Unit 2 independent description'
    );

    // Return to Property Summary and verify Property-level description stayed independent
    await page.getByRole('tab', { name: /^Summary$/i }).click();
    await expect(page.getByTestId('rentals.property.listing.description')).toContainText(
      'Property-level Juniper Workshop description'
    );

    // Add Note and Upload File on Property
    await page.getByRole('tab', { name: /^Notes/i }).click();
    await page.getByTestId('rentals.property.notes.input').fill('Juniper inspection checklist note');
    await page.getByTestId('rentals.property.notes.action.save').click();
    await expect(page.getByTestId('rentals.property.notes.list')).toContainText(
      'Juniper inspection checklist note'
    );

    // Phase 4.1: Genuine durable property file upload via UploadFileModal (17-upload-default.png / 20-property-file-saved.png)
    await page.getByRole('tab', { name: /^Files/i }).click();
    await page.getByTestId('rentals.property.files.action.upload').click();
    await expect(page.getByTestId('files.upload-modal')).toBeVisible();
    await page.getByTestId('files.upload-modal.file-input').setInputFiles({
      name: 'juniper-floorplan.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%%EOF'),
    });
    await page.getByTestId('files.upload-modal.action.save').click();
    await expect(page.getByTestId('files.upload-modal')).toBeHidden();
    await expect(page.getByTestId('rentals.property.files.list')).toContainText(
      'juniper-floorplan.pdf'
    );

    // Reload and verify persistence + Global Search discovery
    await page.reload();
    await expect(page.getByTestId('rentals.property.header.title')).toHaveText(
      'Juniper Workshop [TRAINING]'
    );
    await page.getByTestId('nav.topbar.search').click();
    await page.getByTestId('global-search.input').fill('Juniper Workshop');
    await expect(page.getByTestId('global-search.results')).toContainText(
      'Juniper Workshop [TRAINING]'
    );
    await expect(page.getByTestId('global-search.results')).toContainText('2 units');
    await page.keyboard.press('Escape');

    expect(consoleErrors).toEqual([]);
  });

  test('Lesson 11: Listings edit without publish, Prospects validation & irreversible property attach, Applicants contact-free & manual screening acknowledgement', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // 1. Listings -> Unlisted units -> Cedar Court Unit 1 -> edit without publishing + Post listing boundary
    await page.goto('/leasing/listings');
    await expect(page.getByTestId('leasing.listings.page')).toBeVisible();
    await page.getByRole('tab', { name: /Unlisted units/i }).click();
    await page.getByTestId('leasing.listings.row.unit-cedar-1.link').click();
    await expect(page.getByTestId('leasing.listing-detail.page.unit-cedar-1')).toBeVisible();

    await page.getByTestId('leasing.listing-detail.action.edit').click();
    await page
      .getByTestId('leasing.listing-detail.input.description')
      .fill('Updated Cedar Court Unit 1 marketing copy');
    await page.getByTestId('leasing.listing-detail.action.save').click();
    await expect(page.getByTestId('leasing.listing-detail.value.description')).toHaveText(
      'Updated Cedar Court Unit 1 marketing copy'
    );
    await expect(page.getByTestId('leasing.listing-detail.saved-notice')).toContainText(
      /Unlisted/i
    );

    // Post listing triggers safe training boundary and leaves unit Unlisted
    await page.getByTestId('leasing.listing-detail.action.post-listing').click();
    await expect(page.getByTestId('leasing.listing-detail.post-boundary-modal')).toBeVisible();
    await page.getByTestId('leasing.listing-detail.post-boundary.close').click();

    // 2. Prospects -> require email or phone -> attach property with irreversible warning
    await page.goto('/leasing/prospects');
    await expect(page.getByTestId('leasing.prospects.page')).toBeVisible();
    await page.getByTestId('leasing.prospects.action.add').click();
    await expect(page.getByTestId('leasing.prospects.add-modal')).toBeVisible();

    await page.getByTestId('leasing.prospects.input.first-name').fill('Jordan');
    await page.getByTestId('leasing.prospects.input.last-name').fill('Prospect');
    await page.getByTestId('leasing.prospects.action.save').click();
    await expect(page.getByTestId('leasing.prospects.add-modal.error')).toContainText(
      /email address or a phone number/i
    );

    await page.getByTestId('leasing.prospects.input.email').fill('jordan.prospect@example.com');
    await page.getByTestId('leasing.prospects.action.save').click();

    // Lands directly on Jordan Prospect detail -> attach Cedar Court Unit 1 via More options -> More details -> Listing summary -> Add
    await expect(page.getByTestId('leasing.prospect-detail.requests-card')).toBeVisible();
    await page.getByTestId('leasing.prospect-detail.request.more-options').first().click();
    await page.getByRole('menuitem', { name: 'View details' }).click();
    await expect(page.getByTestId('leasing.prospect-detail.request-drawer')).toBeVisible();
    await page.getByTestId('leasing.prospect-detail.action.more-details').click();
    await page.getByTestId('leasing.prospect-detail.listing-summary.add').click();
    await expect(page.getByTestId('leasing.prospect-detail.irreversible-warning')).toBeVisible();

    await page
      .getByTestId('leasing.prospect-detail.attach.property')
      .selectOption('prop-cedar-court');
    await page.getByTestId('leasing.prospect-detail.attach.unit').selectOption('unit-cedar-1');
    await page.getByTestId('leasing.prospect-detail.attach.save').click();
    await expect(page.getByTestId('leasing.prospect-detail.request.property-label')).toContainText(
      'Cedar Court [TRAINING]'
    );

    // 3. Applicants -> contact-free applicant disables Email link to online rental application -> Undecided -> Approved -> Manual app acknowledgement
    await page.goto('/leasing/applicants');
    await expect(page.getByTestId('leasing.applicants.page')).toBeVisible();
    await page.getByTestId('leasing.applicants.action.create').click();
    await expect(page.getByTestId('leasing.applicants.create-modal')).toBeVisible();

    await page.getByTestId('leasing.applicants.select.property').selectOption('prop-cedar-court');
    await page.getByTestId('leasing.applicants.select.unit').selectOption('unit-cedar-1');
    await page.getByTestId('leasing.applicants.input.first-name').fill('Casey');
    await page.getByTestId('leasing.applicants.input.last-name').fill('Applicant');
    await expect(page.getByTestId('leasing.applicants.checkbox.online-link')).toBeDisabled();
    await page.getByTestId('leasing.applicants.action.save').click();

    // Lands directly on Casey Applicant detail
    await expect(page.getByTestId('leasing.applicant-detail.title')).toHaveText('Casey Applicant');
    await page.getByTestId('leasing.applicant-detail.select.status').selectOption('Approved');

    await page.getByRole('tab', { name: /^Application$/i }).click();
    await page.getByTestId('leasing.applicant-detail.action.manual-application').click();
    await expect(page.getByTestId('leasing.applicant-detail.manual-app-modal')).toBeVisible();
    await page.getByTestId('leasing.applicant-detail.manual-app.confirm').click();

    await page.reload();
    await expect(page.getByTestId('leasing.applicant-detail.select.status')).toHaveValue(
      'Approved'
    );

    expect(consoleErrors).toEqual([]);
  });

  test('Lesson 12 + PR #12: Unsigned Draft Lease flow, Applicant Center notice, Not sent/Not executed, Rent Roll exclusion & duplicate draft guard', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/leasing/draft-leases/add');
    await expect(page.getByTestId('leasing.add-lease.page')).toBeVisible();

    // Exact PR #12 default: Signed -> Add lease
    await expect(page.getByTestId('leasing.add-lease.title')).toHaveText('Add lease');
    await expect(
      page.getByTestId('leasing.add-lease.applicant-center-notice')
    ).toBeHidden();

    // Switch to Unsigned -> Add draft lease + Applicant Center welcome-email notice
    await page.getByTestId('leasing.add-lease.signature.unsigned').click();
    await expect(page.getByTestId('leasing.add-lease.title')).toHaveText('Add draft lease');
    await expect(
      page.getByTestId('leasing.add-lease.applicant-center-notice')
    ).toBeVisible();

    // Safe training boundary for Save and prepare eSignature
    await page.getByTestId('leasing.add-lease.action.save-prepare-esign').click();
    await expect(page.getByTestId('leasing.add-lease.esign-boundary-modal')).toBeVisible();
    await page.getByTestId('leasing.add-lease.esign-boundary.close').click();

    // Select Cedar Court Unit 1 + contact-free Create applicants -> Continue
    await page.getByTestId('leasing.add-lease.select.property').selectOption('prop-cedar-court');
    await page.getByTestId('leasing.add-lease.select.unit').selectOption('unit-cedar-1');
    await page.getByTestId('leasing.add-lease.input.start-date').fill('12/31/2026');
    await page.getByTestId('leasing.add-lease.input.end-date').fill('12/30/2027');

    await page.getByTestId('leasing.add-lease.action.create-applicants').click();
    await page.getByTestId('leasing.add-lease.create-applicant.first-name').fill('Morgan');
    await page.getByTestId('leasing.add-lease.create-applicant.last-name').fill('Draftee');
    await page.getByTestId('leasing.add-lease.create-applicant.continue').click();

    // Plain Save redirects to Draft leases with Not sent & Not executed
    await page.getByTestId('leasing.add-lease.action.save').click();
    await expect(page).toHaveURL(/\/leasing\/draft-leases$/);
    await expect(page.getByTestId('leasing.draft-leases.page')).toContainText('Morgan Draftee');
    await expect(page.getByTestId('leasing.draft-leases.page')).toContainText('Not sent');
    await expect(page.getByTestId('leasing.draft-leases.page')).toContainText('Not executed');

    // Verify Rent Roll excludes the Draft lease
    await page.goto('/rentals/rent-roll');
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('table')).not.toContainText('Morgan Draftee');

    // Verify duplicate draft guard blocks creating an identical draft lease
    await page.goto('/leasing/draft-leases/add?signature=unsigned');
    await page.getByTestId('leasing.add-lease.select.property').selectOption('prop-cedar-court');
    await page.getByTestId('leasing.add-lease.select.unit').selectOption('unit-cedar-1');
    await page.getByTestId('leasing.add-lease.input.start-date').fill('12/31/2026');
    await page.getByTestId('leasing.add-lease.input.end-date').fill('12/30/2027');
    // Phase 4.1: Unsigned draft preserves Applicant identity without leaking into Tenants list
    await page
      .getByTestId('leasing.add-lease.select.existing-participant')
      .selectOption({ label: 'Morgan Draftee (Approved)' });
    await page.getByTestId('leasing.add-lease.action.save').click();
    await expect(page.getByTestId('leasing.add-lease.error')).toContainText(/already exists/i);

    expect(consoleErrors).toEqual([]);
  });

  test('Lesson 13 + PR #13 + PR #14: Renewal offers (At-will disabled dates, Accepted stays in Renewal offers, Accepted offers = 0) & Scheduled Move-Out with coexisting Draft lease', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // Step 1 (PR #13): Generate renewal offer for lease-b (Sample property - Unit B, 82 days left)
    await page.goto('/leasing/lease-renewals');
    await expect(page.getByTestId('leasing.management.page')).toBeVisible();
    await expect(page.getByTestId('leasing.not-started.row.lease-b')).toBeVisible();

    await page.getByTestId('leasing.not-started.generate-offer.lease-b').click();
    await expect(page.getByTestId('leasing.renewal-offers.modal')).toBeVisible();
    // Verify Offer 2 (At-will) has disabled Duration and End Date inputs
    await expect(page.getByTestId('leasing.renewal-offers.offer2.duration')).toBeDisabled();
    await expect(page.getByTestId('leasing.renewal-offers.offer2.end')).toBeDisabled();

    await page.getByTestId('leasing.renewal-offers.action.save').click();
    await expect(page.getByTestId('leasing.renewal-offers.modal')).toBeHidden();

    // Phase 4.1 verified PR #13 behavior (08-saved-offer-after-reload.png):
    // Moves to Renewal offers as Not sent; update status to Accepted
    await expect(
      page.locator('[data-testid^="leasing.renewal-offers.status."]').first()
    ).toHaveText('Not sent');
    const updateBtn = page.locator('[data-testid^="leasing.renewal-offers.update-status."]').first();
    await expect(updateBtn).toBeVisible();
    await updateBtn.click();
    await expect(page.getByTestId('leasing.update-offer-status.modal')).toBeVisible();
    await page.getByTestId('leasing.update-offer-status.select').selectOption('Accepted');
    await page.getByTestId('leasing.update-offer-status.save').click();

    await page.reload();
    await page.getByTestId('leasing.management.sub-tab.renewal-offers').click();
    // PR #13: Row remains in Renewal offers with Accepted status and Renew Lease button
    await expect(page.locator('[data-testid^="leasing.renewal-offers.status."]').first()).toHaveText(
      'Accepted'
    );
    await expect(
      page.locator('[data-testid^="leasing.renewal-offers.renew-lease."]').first()
    ).toBeVisible();

    // PR #13: Accepted offers tab stays at 0 matches!
    await page.getByTestId('leasing.management.sub-tab.accepted-offers').click();
    await expect(page.getByTestId('leasing.management.tab-count.accepted-offers')).toHaveText('0');
    await expect(page.getByTestId('leasing.accepted-offers.empty')).toContainText('0 matches');

    // Original lease stays Active with empty eSignature documents
    await page.goto('/rentals/leases/lease-b');
    await expect(page.getByTestId('rentals.lease-summary.page.lease-b')).toBeVisible();
    await expect(page.getByTestId('rentals.lease-summary.esignature-section')).toContainText(
      'No eSignature documents have been sent for this lease.'
    );

    // Step 2 (PR #14): Create an incoming Draft lease for unit-training-05 (which has Active lease-training-05 & Practice tenant)
    await page.goto('/leasing/draft-leases/add?signature=unsigned');
    await page.getByTestId('leasing.add-lease.select.property').selectOption('prop-sample');
    await page.getByTestId('leasing.add-lease.select.unit').selectOption('unit-training-05');
    await page.getByTestId('leasing.add-lease.input.start-date').fill('12/31/2026');
    await page.getByTestId('leasing.add-lease.input.end-date').fill('12/30/2027');
    await page.getByTestId('leasing.add-lease.action.create-applicants').click();
    await page.getByTestId('leasing.add-lease.create-applicant.first-name').fill('Taylor');
    await page.getByTestId('leasing.add-lease.create-applicant.last-name').fill('Incoming');
    await page.getByTestId('leasing.add-lease.create-applicant.continue').click();
    await page.getByTestId('leasing.add-lease.action.save').click();
    await expect(page).toHaveURL(/\/leasing\/draft-leases$/);

    // Schedule Move-Out on Active lease-training-05 via Lease Management
    await page.goto('/leasing/lease-renewals');
    await page.getByTestId('leasing.not-started.move-out.lease-training-05').click();
    await expect(page.getByTestId('leasing.move-out.modal')).toBeVisible();
    await page.getByTestId('leasing.move-out.input.notice-date').fill('12/13/2026');
    await page.getByTestId('leasing.move-out.input.move-out-date').fill('12/31/2026');
    await page.getByTestId('leasing.move-out.action.submit').click();

    // Exact PR #14 toast: "Tenants moved out"
    await expect(page.getByTestId('leasing.management.toast')).toContainText('Tenants moved out');

    // Reload and inspect Leasing -> Move outs & Move ins
    await page.reload();
    await page.getByTestId('leasing.management.top-tab.leasing').click();
    await page.getByTestId('leasing.management.sub-tab.move-outs').click();
    await expect(page.getByTestId('leasing.move-outs.status.lease-training-05')).toHaveText(
      'Notice given'
    );
    await expect(page.getByTestId('leasing.move-outs.next-lease.lease-training-05')).toHaveText('');
    await expect(page.getByTestId('leasing.move-outs.comments.lease-training-05')).toHaveText('');

    // Move ins displays incoming Draft lease for Dec 31, 2026
    await page.getByTestId('leasing.management.sub-tab.move-ins').click();
    await expect(page.getByTestId('leasing.management.page')).toContainText('Dec 31, 2026');
    await expect(page.getByTestId('leasing.management.page')).toContainText('Draft lease');
    await expect(page.getByTestId('leasing.management.page')).toContainText('Taylor Incoming');

    // Unit Detail stays Occupied with BOTH Active & Draft leases coexisting
    await page.goto('/rentals/properties/prop-sample/units/unit-training-05');
    await expect(page.getByTestId('rentals.unit-detail.occupied-financial-card')).toBeVisible();
    await expect(page.getByTestId('rentals.unit-detail.leases-section')).toContainText('Active');
    await expect(page.getByTestId('rentals.unit-detail.leases-section')).toContainText('Draft');

    // Lease Summary stays Active with MOVING OUT badge, Undo move out button, and Edit modal Unit picker
    await page.goto('/rentals/leases/lease-training-05');
    await page.getByRole('tab', { name: /^Tenants/i }).click();
    await expect(page.getByTestId('rentals.lease-summary.action.undo-move-out')).toBeVisible();
    await expect(page.getByTestId('rentals.lease-summary.page.lease-training-05')).toContainText(
      'MOVING OUT'
    );
    await page.getByTestId('rentals.ledger.action.edit').click();
    await expect(page.getByTestId('rentals.lease.edit-modal')).toBeVisible();
    await expect(page.getByTestId('rentals.lease.edit-modal.select.unit')).toBeVisible();
    await page.getByTestId('rentals.lease.edit-modal.select.unit').selectOption('unit-a');
    await expect(
      page.getByTestId('rentals.lease.edit-modal.transfer-boundary-note')
    ).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
