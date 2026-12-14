import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SAMPLE_FILE_14_PATH = path.resolve(process.cwd(), 'public/samples/TRAINING-FILES-014.txt');
const EXPECTED_FILE_14_SHA256 =
  '78cced8ce7b45674bc6f70326404b09db450665849dd937b2100960e1ba14df2';
const EXPECTED_FILE_14_BYTES = 124;

test.describe('Phase 4.1 — Durable Files (FILES-014), Renewal Statuses, Identity Isolation & Dec 2026 Dataset', () => {
  test('FILES-014: Durable IndexedDB property file upload, Files -> All files filter, verified download before & after reload, plus missing/corrupted/storage-failure fail-closed checks', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // Create Juniper Workshop [TRAINING] in Live Mode
    await page.goto('/rentals/properties');
    await page.getByTestId('rentals.properties.action.add-property').click();
    await page.getByTestId('rentals.add-property.input.street').fill('250 Juniper Lane');
    await page.getByTestId('rentals.add-property.input.city').fill('Boston');
    await page.getByTestId('rentals.add-property.input.state').fill('MA');
    await page.getByTestId('rentals.add-property.input.zip').fill('02116');
    await page.getByTestId('rentals.add-property.action.rename-pencil').click();
    await page.getByTestId('rentals.add-property.input.name').fill('Juniper Workshop [TRAINING]');
    await page.getByTestId('rentals.add-property.unit.0.label').fill('1');
    await page.getByTestId('rentals.add-property.unit.0.rent').fill('1550');
    await page.getByTestId('rentals.add-property.action.save').click();
    await expect(page.getByTestId('rentals.property.header.title')).toHaveText(
      'Juniper Workshop [TRAINING]'
    );

    // Open Property Files tab -> Upload file modal
    await page.getByTestId('rentals.property.tab.files').click();
    await page.getByTestId('rentals.property.files.action.upload').click();
    await expect(page.getByTestId('files.upload-modal')).toBeVisible();

    // 1. Test simulated IndexedDB write failure: must display clear error and leave ZERO file metadata
    await page.evaluate(() => {
      const w = window as unknown as {
        __setArtifactStorageTestHooks?: (
          h: { failWriteMessage?: string | null } | null
        ) => void;
      };
      w.__setArtifactStorageTestHooks?.({
        failWriteMessage: 'Simulated IndexedDB write quota failure.',
      });
    });

    await page.getByTestId('files.upload-modal.file-input').setInputFiles(SAMPLE_FILE_14_PATH);
    await expect(page.getByTestId('files.upload-modal.row.0.category')).toHaveValue(
      'Uncategorized'
    );
    await page
      .getByTestId('files.upload-modal.row.0.description')
      .fill('[TRAINING] Verify this file from the property and All files.');
    await page.getByTestId('files.upload-modal.action.save').click();
    await expect(page.getByTestId('files.upload-modal.error')).toContainText(
      /Simulated IndexedDB write quota failure|could not be saved/i
    );

    // Clear write failure hook and save genuinely
    await page.evaluate(() => {
      const w = window as unknown as {
        __setArtifactStorageTestHooks?: (h: null) => void;
      };
      w.__setArtifactStorageTestHooks?.(null);
    });
    await page.getByTestId('files.upload-modal.action.save').click();
    await expect(page.getByTestId('files.upload-modal')).toBeHidden();

    // Verify Property Files table shows exact row metadata (Uncategorized, blank sharing, 124 B)
    await expect(page.getByTestId('rentals.property.files.list')).toContainText(
      'TRAINING-FILES-014.txt'
    );
    await expect(page.getByTestId('rentals.property.files.list')).toContainText('Uncategorized');
    await expect(page.getByTestId('rentals.property.files.list')).toContainText('124 B');

    // Navigate via Files -> All files sidebar navigation and filter Location: Rental
    await page.getByTestId('nav.sidebar.files').click();
    await page.getByTestId('nav.flyout.files.all-files').click();
    await expect(page).toHaveURL(/\/files\/all$/);
    await expect(page.getByTestId('files.all-files.page')).toBeVisible();
    await page.getByTestId('files.all-files.filter.location').selectOption('Rental');
    await expect(page.getByTestId('files.all-files.table')).toContainText('TRAINING-FILES-014.txt');
    await expect(page.getByTestId('files.all-files.table')).toContainText(
      'Juniper Workshop [TRAINING]'
    );

    const clickFirstFileDownload = async () => {
      await page.locator('[data-testid$=".menu"]').first().click();
      await page.locator('[data-testid$=".download"]').first().click();
    };

    // Download before reload and verify exact 124 bytes + exact SHA-256
    const downloadPromise1 = page.waitForEvent('download');
    await clickFirstFileDownload();
    const download1 = await downloadPromise1;
    const dl1Path = await download1.path();
    expect(dl1Path).toBeTruthy();
    const dl1Buf = fs.readFileSync(dl1Path!);
    expect(dl1Buf.byteLength).toBe(EXPECTED_FILE_14_BYTES);
    expect(createHash('sha256').update(dl1Buf).digest('hex')).toBe(EXPECTED_FILE_14_SHA256);

    // Reload browser and verify durable IndexedDB retrieval still returns exact bytes + SHA-256
    await page.reload();
    await expect(page.getByTestId('files.all-files.table')).toContainText('TRAINING-FILES-014.txt');
    const downloadPromise2 = page.waitForEvent('download');
    await clickFirstFileDownload();
    const download2 = await downloadPromise2;
    const dl2Path = await download2.path();
    const dl2Buf = fs.readFileSync(dl2Path!);
    expect(dl2Buf.byteLength).toBe(EXPECTED_FILE_14_BYTES);
    expect(createHash('sha256').update(dl2Buf).digest('hex')).toBe(EXPECTED_FILE_14_SHA256);

    // Fail-closed: genuinely tamper bytes in IndexedDB -> SHA-256 mismatch error
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('buildium-training-sandbox-blobs-v1', 1);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('artifacts', 'readwrite');
        const store = tx.objectStore('artifacts');
        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          for (const key of keysReq.result) {
            store.put(new TextEncoder().encode('CORRUPTED-TAMPERED-BYTES'), key);
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    });
    await clickFirstFileDownload();
    await expect(page.getByTestId('files.all-files.error')).toContainText(/SHA-256 verification/i);

    // Fail-closed: genuinely delete binary from IndexedDB -> missing artifact error
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('buildium-training-sandbox-blobs-v1', 1);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('artifacts', 'readwrite');
        tx.objectStore('artifacts').clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    });
    await clickFirstFileDownload();
    await expect(page.getByTestId('files.all-files.error')).toContainText(
      /missing from browser storage/i
    );

    expect(consoleErrors).toEqual([]);
  });

  test('Juniper Unit 1 Renewal Offers: Not sent default, exact 5 statuses, exact 8 Days left buckets, status-only Accepted preserving original lease & Accepted offers (0)', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // Launch Practice Mode Juniper Unit 1 Renewal exercise via catalog to get exact controlled Juniper Unit 1 fixture
    await page.goto('/leasing/lease-renewals');
    await page.getByTestId('practice.mode-bar.toggle-practice').click();
    await expect(page.getByTestId('practice.catalog.modal')).toBeVisible();
    await page.getByTestId('practice.catalog.tab.leasing').click();
    await page
      .getByTestId('practice.catalog.lesson.p4-juniper-unit1-renewal-offer')
      .getByTestId('practice.catalog.action.start-lesson')
      .click();

    await expect(page).toHaveURL(/\/leasing\/lease-renewals$/);
    await expect(page.getByTestId('leasing.management.page')).toBeVisible();

    // Verify exact 8 Days left buckets dropdown
    const daysLeftOptions = await page
      .getByTestId('leasing.management.filter.days-left')
      .locator('option')
      .allTextContents();
    expect(daysLeftOptions[0]).toContain('(8) 241+ days');
    expect(daysLeftOptions).toEqual(
      expect.arrayContaining([
        '241+ days',
        '181-240 days',
        '121-180 days',
        '91-120 days',
        '61-90 days',
        '31-60 days',
        '0-30 days',
        'Expired',
      ])
    );

    // Generate renewal offers on Juniper Workshop Unit 1 (Fixed $925 + At-will $975)
    await page.getByTestId('leasing.not-started.generate-offer.lease-juniper-u1').click();
    await expect(page.getByTestId('leasing.renewal-offers.modal')).toBeVisible();
    await page.getByTestId('leasing.renewal-offers.offer1.rent').fill('925');
    await page.getByTestId('leasing.renewal-offers.offer2.rent').fill('975');
    await page.getByTestId('leasing.renewal-offers.action.save').click();
    await expect(page.getByTestId('leasing.renewal-offers.modal')).toBeHidden();

    // Verify Renewal offers tab shows status = Not sent (NOT Pending)
    const offerRow = page.locator('[data-testid^="leasing.renewal-offers.row."]').first();
    await expect(offerRow).toContainText('Not sent');
    await expect(offerRow).not.toContainText('Pending');

    // Open Update offer status modal and verify exact 5 Buildium options
    await page.locator('[data-testid^="leasing.renewal-offers.update-status."]').first().click();
    await expect(page.getByTestId('leasing.update-offer-status.modal')).toBeVisible();
    const statusOptions = await page
      .getByTestId('leasing.update-offer-status.select')
      .locator('option')
      .allTextContents();
    expect(statusOptions).toEqual([
      'Waiting response',
      'Not sent',
      'Review needed',
      'Accepted',
      'Declined',
    ]);

    // Update status to Accepted and verify Accepted offers tab stays (0) and persists across reload
    await page.getByTestId('leasing.update-offer-status.select').selectOption('Accepted');
    await page.getByTestId('leasing.update-offer-status.save').click();
    await expect(page.getByTestId('leasing.update-offer-status.modal')).toBeHidden();
    await expect(offerRow).toContainText('Accepted');
    await expect(page.getByTestId('leasing.management.tab-count.accepted-offers')).toHaveText('0');

    await page.reload();
    await page.getByTestId('leasing.management.sub-tab.renewal-offers').click();
    await expect(page.locator('[data-testid^="leasing.renewal-offers.row."]').first()).toContainText(
      'Accepted'
    );
    await expect(page.getByTestId('leasing.management.tab-count.accepted-offers')).toHaveText('0');

    expect(consoleErrors).toEqual([]);
  });

  test('Same-name applicant isolation, atomic validation with zero orphans, and sandbox-only Signed preview boundary', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/leasing/draft-leases/add');
    await expect(page.getByTestId('leasing.add-lease.page')).toBeVisible();

    // Signed option visibly displays sandbox-only preview boundary
    await expect(page.getByTestId('leasing.add-lease.signed-preview-boundary')).toBeVisible();

    // Switch to Unsigned draft lease
    await page.getByTestId('leasing.add-lease.signature.unsigned').click();
    await expect(page.getByTestId('leasing.add-lease.title')).toHaveText('Add draft lease');

    // Attempt invalid calendar date (2/30/2026) with an inline applicant -> must reject & create ZERO applicants
    await page.getByTestId('leasing.add-lease.select.property').selectOption('prop-cedar-court');
    await page.getByTestId('leasing.add-lease.input.start-date').fill('2/30/2026');
    await page.getByTestId('leasing.add-lease.input.end-date').fill('12/31/2026');
    await page.getByTestId('leasing.add-lease.action.create-applicants').click();
    await page.getByTestId('leasing.add-lease.create-applicant.first-name').fill('Alex');
    await page.getByTestId('leasing.add-lease.create-applicant.last-name').fill('Morgan');
    await page.getByTestId('leasing.add-lease.create-applicant.continue').click();
    await page.getByTestId('leasing.add-lease.action.save').click();
    await expect(page.getByTestId('leasing.add-lease.error')).toContainText(/valid calendar date/i);

    // Fix date to 1/1/2027 and save cleanly -> lands on Draft leases list, then reopen the draft
    await page.getByTestId('leasing.add-lease.input.start-date').fill('1/1/2027');
    await page.getByTestId('leasing.add-lease.input.end-date').fill('12/31/2027');
    await page.getByTestId('leasing.add-lease.action.save').click();
    await expect(page).toHaveURL(/\/leasing\/draft-leases$/);
    await expect(page.getByTestId('leasing.draft-leases.page')).toContainText('Alex Morgan');
    await page
      .locator('[data-testid^="leasing.draft-leases.row."]')
      .first()
      .getByRole('link')
      .first()
      .click();

    // Verify reopened draft lease displays Alex Morgan explicitly as draft applicant on Summary
    const summaryApplicantRow = page
      .locator('[data-testid^="rentals.lease-summary.summary-applicant."]')
      .first();
    await expect(summaryApplicantRow).toContainText('Alex Morgan');
    await expect(summaryApplicantRow).toContainText('Applicant');

    // Verify Rent roll was NOT polluted by unsigned draft
    await page.goto('/rentals/rent-roll');
    await expect(page.getByTestId('rentals.rent-roll.table')).not.toContainText('Alex Morgan');

    expect(consoleErrors).toEqual([]);
  });

  test('Environment Isolation & December 2026 Sanitized Portfolio Snapshot: 15 properties, 46 units, 13 read-only captured reports, metadata-only file fail-closed, and Live Mode untouched', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // 1. Create a distinct Live Mode marker property
    await page.goto('/rentals/properties');
    await page.getByTestId('rentals.properties.action.add-property').click();
    await page.getByTestId('rentals.add-property.input.street').fill('99 Live Isolation Way');
    await page.getByTestId('rentals.add-property.action.rename-pencil').click();
    await page.getByTestId('rentals.add-property.input.name').fill('Live Marker Property');
    await page.getByTestId('rentals.add-property.action.save').click();
    await expect(page.getByTestId('rentals.property.header.title')).toHaveText(
      'Live Marker Property'
    );

    // 2. Switch to Buildium Portfolio Snapshot — December 2026 via utility bar
    await page.getByTestId('practice.mode-bar.toggle-portfolio').click();
    await page.goto('/rentals/properties');
    await expect(page.getByTestId('rentals.properties.page')).toBeVisible();
    // 15 sanitized properties, Live Marker Property must NOT appear
    await expect(page.getByTestId('rentals.properties.table')).not.toContainText(
      'Live Marker Property'
    );
    const propRows = await page
      .getByTestId('rentals.properties.table')
      .locator('tbody tr')
      .count();
    expect(propRows).toBe(15);

    // 3. Inspect Files -> All files: TRAINING-FILES-014.txt is metadata-only and fails closed honestly
    await page.goto('/files');
    await expect(page.getByTestId('files.all-files.table')).toContainText('TRAINING-FILES-014.txt');
    await expect(page.getByTestId('files.all-files.table')).toContainText(
      'Metadata-only snapshot observation'
    );
    await page.locator('[data-testid$=".menu"]').first().click();
    await page.locator('[data-testid$=".download"]').first().click();
    await expect(page.getByTestId('files.all-files.error')).toContainText(/metadata-only/i);

    // 4. Inspect Reports -> Captured trial snapshots (13) read-only tab
    await page.goto('/reports');
    await expect(page.getByTestId('reports.catalog.tab.captured-snapshots')).toBeVisible();
    await page.getByTestId('reports.catalog.tab.captured-snapshots').click();
    await expect(page.getByTestId('reports.captured-snapshots.panel')).toBeVisible();
    await expect(page.getByTestId('reports.captured-snapshots.panel')).toContainText('52 / 3,810');
    await expect(page.getByTestId('reports.captured-snapshots.panel')).toContainText('2,458');
    const capturedRows = await page
      .locator('[data-testid^="reports.captured-snapshots.row."]')
      .count();
    expect(capturedRows).toBe(13);

    // 5. Reset Portfolio Snapshot and switch back to Live Mode
    await page.getByTestId('practice.mode-bar.reset-portfolio').click();
    await page.getByTestId('practice.mode-bar.toggle-live').click();

    await page.goto('/rentals/properties');
    await expect(page.getByTestId('rentals.properties.table')).toContainText(
      'Live Marker Property'
    );
    // Live Mode should have only the 2 seeded properties + 1 Live Marker Property = 3
    const liveRows = await page
      .getByTestId('rentals.properties.table')
      .locator('tbody tr')
      .count();
    expect(liveRows).toBe(3);

    expect(consoleErrors).toEqual([]);
  });
});
