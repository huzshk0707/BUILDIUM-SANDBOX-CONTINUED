import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-05');

function ensureScreenshotDir() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function createJuniperWithVacantUnit2(page: import('@playwright/test').Page) {
  await page.goto('/rentals/properties/new');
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

  // Add vacant Unit 2
  await page.getByRole('tab', { name: /^Units/i }).click();
  await page.getByTestId('rentals.property.units.action.add-unit').click();
  await page.getByTestId('rentals.add-unit.input.number').fill('2');
  await page.getByTestId('rentals.add-unit.input.market-rent').fill('1625');
  await page.getByTestId('rentals.add-unit.action.save').click();
  await expect(page.getByTestId('rentals.unit-detail.title')).toHaveText('Unit 2');
}

test.describe('Phase 5 — Maintenance, Tasks, Vendors, Work Orders, Projects & Open Tasks Report', () => {
  test.beforeAll(() => {
    ensureScreenshotDir();
  });

  test('Lesson 15: Vacant unit Resident request blocker, standalone Work order blocker, Contact request MAINT-015, inline Vendor + Missing Insurance warning, Linked Work Order & Accounting Bill sharing', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1348, height: 926 });
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await createJuniperWithVacantUnit2(page);

    // 1. Resident request blocker on vacant Juniper Unit 2
    await page.getByTestId('nav.sidebar.tasks').click();
    await page.getByTestId('nav.flyout.tasks.incoming-requests').click();
    await expect(page.getByTestId('tasks.incoming.page')).toBeVisible();

    await page.getByTestId('tasks.incoming.addTaskMenu').click();
    await page.getByRole('menuitem', { name: 'Resident request' }).click();
    await expect(page).toHaveURL(/\/tasks\/add\/resident-request$/);

    await page
      .getByTestId('tasks.add.property')
      .selectOption({ label: 'Juniper Workshop [TRAINING]' });
    await page.getByTestId('tasks.add.unit').selectOption({ label: '2' });
    await expect(page.getByTestId('tasks.add.noEligibleResident')).toBeVisible();
    await page.getByTestId('tasks.add.subject').fill('Attempted vacant resident request');
    await page.getByTestId('tasks.add.submit').click();
    await expect(page.getByTestId('tasks.add.formErrorBanner')).toContainText(
      'There is an error above that needs fixing.'
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '01-resident-request-blocker.png'),
      fullPage: true,
    });
    await page.getByTestId('tasks.add.cancel').click();

    // 2. Standalone Work Order Add to existing task blocker before any Juniper tasks exist
    await page.getByTestId('nav.sidebar.maintenance').click();
    await page.getByTestId('nav.flyout.maintenance.work-orders').click();
    await expect(page.getByTestId('maintenance.workOrders.page')).toBeVisible();
    await page.getByTestId('maintenance.workOrders.addBtn').click();
    await expect(page.getByTestId('maintenance.workOrders.add.page')).toBeVisible();

    await page
      .getByTestId('maintenance.workOrders.add.property')
      .selectOption({ label: 'Juniper Workshop [TRAINING]' });
    await expect(page.getByTestId('maintenance.workOrders.add.noOpenTasksBlocker')).toContainText(
      'There are no open tasks for this property. Create a new task instead.'
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '02-work-order-no-open-tasks-blocker.png'),
      fullPage: true,
    });

    // Check Create new task preview boundary
    await page.getByTestId('maintenance.workOrders.add.modeCreateNew').click();
    await expect(page.getByTestId('maintenance.workOrders.add.createNewPreviewPanel')).toBeVisible();
    await page.getByTestId('maintenance.workOrders.add.cancel').click();

    // 3. Contact request MAINT-015 -> required Assigned to validation -> Save -> Incoming (0) vs All tasks (1)
    await page.goto('/tasks/add/contact-request');
    await page
      .getByTestId('tasks.add.property')
      .selectOption({ label: 'Juniper Workshop [TRAINING]' });
    await page.getByTestId('tasks.add.unit').selectOption({ label: '2' });
    await page.getByTestId('tasks.add.contactName').fill('Training Reporter');
    await page
      .getByTestId('tasks.add.subject')
      .fill('[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch');
    await page.getByTestId('tasks.add.category').selectOption('Maintenance Request');
    await page.getByTestId('tasks.add.subcategory').selectOption('General');
    await expect(page.getByTestId('tasks.add.staffNotificationDisclosure')).toContainText(
      'Email staff members who opted into task notifications.'
    );

    // Submit without Assigned to -> Required error
    await page.getByTestId('tasks.add.submit').click();
    await expect(page.getByTestId('tasks.add.error.assigneeId')).toContainText('Required');

    await page.getByTestId('tasks.add.assignee').selectOption({ label: 'Training Staff' });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-contact-request-ready.png'),
      fullPage: true,
    });
    await page.getByTestId('tasks.add.submit').click();
    await expect(page.getByTestId('tasks.detail.page')).toBeVisible();
    const maintTaskUrl = page.url();

    // Reload and verify Incoming requests (0 matches for Juniper) vs All tasks (1 match)
    await page.reload();
    await expect(page.getByTestId('tasks.detail.page')).toBeVisible();

    await page.goto('/tasks/incoming-requests');
    await page.getByTestId('tasks.incoming.filter.property').click();
    await page.getByRole('option', { name: 'Juniper Workshop [TRAINING]' }).click();
    await expect(page.getByTestId('tasks.incoming.matchCount')).toContainText('0 matches');

    await page.goto('/tasks/all');
    await page.getByTestId('tasks.all.filter.property').click();
    await page.getByRole('option', { name: 'Juniper Workshop [TRAINING]' }).click();
    await expect(page.getByTestId('tasks.all.matchCount')).toContainText('1 match');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '04-all-tasks-maint015.png'),
      fullPage: true,
    });

    // 4. From MAINT-015 Work orders tab -> Add work order -> inline Add new vendor -> missing insurance warning -> Save
    await page.goto(maintTaskUrl);
    await page.getByRole('tab', { name: /Work orders/i }).click();
    await page.getByTestId('tasks.detail.workOrders.addBtn').click();
    await expect(page.getByTestId('maintenance.workOrders.add.page')).toBeVisible();
    await expect(page.locator('h1')).toContainText(
      'Add work order for [TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch'
    );

    await page.getByTestId('maintenance.workOrders.add.inlineAddVendorBtn').click();
    await expect(page.getByTestId('maintenance.workOrders.add.vendorModal')).toBeVisible();
    await page
      .getByTestId('maintenance.workOrders.vendorModal.companyName')
      .fill('Juniper Test Repairs [TRAINING]');
    await page.getByTestId('maintenance.workOrders.vendorModal.save').click();
    await expect(page.getByTestId('maintenance.workOrders.add.vendorModal')).toBeHidden();

    // Missing insurance warning & default unchecked controls
    await expect(page.getByTestId('maintenance.workOrders.add.missingInsuranceWarning')).toContainText(
      'The selected vendor is missing insurance information. If you would like to add this information, you can do so on the vendor’s summary page.'
    );
    await expect(page.getByTestId('maintenance.workOrders.add.makePreferred')).not.toBeChecked();
    await expect(page.getByTestId('maintenance.workOrders.add.sendVendorLink')).not.toBeChecked();

    await page
      .getByTestId('maintenance.workOrders.add.workToBePerformed')
      .fill(
        'Fictional training only. At Juniper Workshop Unit 2, inspect and adjust the closet-door strike plate. Verify that the latch engages on three consecutive tries. Do not dispatch or contact anyone.'
      );
    await page
      .getByTestId('maintenance.workOrders.add.vendorNotes')
      .fill('Unit 2 vacant; key at office.');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '05-work-order-missing-insurance.png'),
      fullPage: true,
    });
    await page.getByTestId('maintenance.workOrders.add.submit').click();

    await expect(page.getByTestId('maintenance.workOrders.detail.page')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('maintenance.workOrders.detail.page')).toBeVisible();
    await expect(page.getByTestId('maintenance.workOrders.detail.vendor')).toContainText(
      'Juniper Test Repairs [TRAINING]'
    );
    await expect(page.getByTestId('maintenance.workOrders.detail.parentTaskCard')).toContainText(
      '[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch'
    );
    await expect(
      page.getByTestId('maintenance.workOrders.detail.linkedWorkOrdersSection')
    ).toContainText('No other work orders are linked to this work order.');
    await expect(page.getByTestId('maintenance.workOrders.detail.completionBoundary')).toContainText(
      'adjusting the strike plate and confirming the latch engages on three consecutive attempts'
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '06-work-order-detail.png'),
      fullPage: true,
    });

    // 5. Verify shared Vendor model: Juniper Test Repairs [TRAINING] appears in Accounting Record Bill
    await page.goto('/accounting/bills/unpaid?modal=record-bill');
    const vendorInput = page.getByTestId('accounting.bill-modal.select.vendor');
    await expect(vendorInput).toBeVisible();
    await vendorInput.click();
    await vendorInput.fill('Juniper Test Repairs');
    await expect(page.getByText('Juniper Test Repairs [TRAINING]').first()).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('Lessons 16 & 20: Shortcuts, To do TASK-016, Project association, Community calendar separation, Open tasks report & Dashboard', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1348, height: 926 });
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await createJuniperWithVacantUnit2(page);

    // Seed MAINT-015 + linked vendor/WO quickly via UI so Open Tasks report has both tasks
    await page.goto('/tasks/add/contact-request');
    await page
      .getByTestId('tasks.add.property')
      .selectOption({ label: 'Juniper Workshop [TRAINING]' });
    await page.getByTestId('tasks.add.unit').selectOption({ label: '2' });
    await page.getByTestId('tasks.add.contactName').fill('Training Reporter');
    await page
      .getByTestId('tasks.add.subject')
      .fill('[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch');
    await page.getByTestId('tasks.add.assignee').selectOption({ label: 'Training Staff' });
    await page.getByTestId('tasks.add.submit').click();
    await expect(page.getByTestId('tasks.detail.page')).toBeVisible();

    await page.getByTestId('tasks.detail.quickAddWorkOrder').click();
    await page.getByTestId('maintenance.workOrders.add.inlineAddVendorBtn').click();
    await page
      .getByTestId('maintenance.workOrders.vendorModal.companyName')
      .fill('Juniper Test Repairs [TRAINING]');
    await page.getByTestId('maintenance.workOrders.vendorModal.save').click();
    await page
      .getByTestId('maintenance.workOrders.add.workToBePerformed')
      .fill('Adjust latch strike plate.');
    await page.getByTestId('maintenance.workOrders.add.submit').click();
    await expect(page.getByTestId('maintenance.workOrders.detail.page')).toBeVisible();

    // 1. Launch Add to do via sidebar Shortcuts flyout
    await page.getByTestId('nav.sidebar.shortcuts').click();
    await page.getByTestId('nav.flyout.shortcuts.add-to-do').click();
    await expect(page).toHaveURL(/\/tasks\/add\/to-do$/);

    await page
      .getByTestId('tasks.add.property')
      .selectOption({ label: 'Juniper Workshop [TRAINING]' });
    await page.getByTestId('tasks.add.unit').selectOption({ label: '2' });
    await expect(page.getByTestId('tasks.add.noOpenProjects')).toContainText(
      'No open projects found for Juniper Workshop [TRAINING] - 2.'
    );
    await page
      .getByTestId('tasks.add.subject')
      .fill('[TRAINING] TASK-016 | Juniper Unit 2 supply checklist');
    await page.getByTestId('tasks.add.assignee').selectOption({ label: 'Training Staff' });
    await page.getByTestId('tasks.add.dueDate').fill('2026-12-15');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '07-add-todo-task016.png'),
      fullPage: true,
    });
    await page.getByTestId('tasks.add.submit').click();
    await expect(page.getByTestId('tasks.detail.page')).toBeVisible();
    const task016Url = page.url();

    // 2. Create Project Juniper Supply Check [TRAINING] linking ONLY TASK-016
    await page.getByTestId('nav.sidebar.tasks').click();
    await page.getByTestId('nav.flyout.tasks.all-projects').click();
    await expect(page.getByTestId('tasks.projects.page')).toBeVisible();
    await page.getByTestId('tasks.projects.createBtn').click();
    await expect(page.getByTestId('tasks.projects.create.page')).toBeVisible();

    await page
      .getByTestId('tasks.projects.create.property')
      .selectOption({ label: 'Juniper Workshop [TRAINING]' });
    await page.getByTestId('tasks.projects.create.unit').selectOption({ label: '2' });
    await page
      .getByTestId('tasks.projects.create.name')
      .fill('Juniper Supply Check [TRAINING]');
    await page.getByTestId('tasks.projects.create.lead').selectOption({ label: 'Training Staff' });
    await page.getByTestId('tasks.projects.create.dueDate').fill('2026-12-18');
    await page
      .getByTestId('tasks.projects.create.taskSearch')
      .fill('TASK-016');
    await page.locator('[data-testid^="tasks.projects.create.taskOption."]').first().check();
    await page.getByTestId('tasks.projects.create.submit').click();

    await expect(page.getByTestId('tasks.projects.detail.page')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('tasks.projects.detail.matchCount')).toContainText('1 match');
    await expect(page.locator('table')).toContainText('TASK-016');
    await expect(page.locator('table')).not.toContainText('MAINT-015');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '08-project-detail.png'),
      fullPage: true,
    });

    // Reopen TASK-016 and verify Project association banner
    await page.goto(task016Url);
    await expect(page.getByTestId('tasks.detail.projectLinkBanner')).toContainText(
      'Project at Juniper Workshop [TRAINING]: Juniper Supply Check [TRAINING]'
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '09-task016-with-project.png'),
      fullPage: true,
    });

    // 3. Community calendar strict separation (Dec 15 empty, Create event modal cancelable)
    await page.getByTestId('nav.sidebar.calendars').click();
    await page.getByTestId('nav.flyout.calendars.community-calendar').click();
    await expect(page.getByTestId('calendars.community.page')).toBeVisible();
    await page.getByTestId('calendars.community.propertyFilter').click();
    await page.getByRole('option', { name: 'Juniper Workshop [TRAINING]' }).click();
    await expect(page.getByTestId('calendars.community.day.15')).not.toContainText('TASK-016');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '10-community-calendar-empty.png'),
      fullPage: true,
    });

    await page.getByTestId('calendars.community.createEventBtn').click();
    await expect(page.getByTestId('calendars.community.createEventModal')).toBeVisible();
    await page.getByTestId('calendars.community.modal.cancel').click();
    await expect(page.getByTestId('calendars.community.createEventModal')).toBeHidden();

    // 4. Lesson 20 Open tasks report -> search "task" -> Juniper + Last 90 Days -> exact 2 rows
    await page.getByTestId('nav.sidebar.reports').click();
    await page.getByTestId('reports.catalog.input.search').fill('task');
    await page.getByTestId('reports.catalog.item.open-tasks').click();
    await expect(page.getByTestId('reports.openTasks.page')).toBeVisible();

    await page
      .getByTestId('reports.openTasks.filter.property')
      .selectOption({ label: 'Juniper Workshop [TRAINING]' });
    await page.getByTestId('reports.openTasks.runBtn').click();
    await expect(page.getByTestId('reports.openTasks.results')).toBeVisible();
    await expect(page.getByTestId('reports.openTasks.activeSummary')).toContainText('2 matches');
    await expect(page.getByTestId('reports.openTasks.results')).toContainText(
      '[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch'
    );
    await expect(page.getByTestId('reports.openTasks.results')).toContainText(
      'Juniper Test Repairs [TRAINING]'
    );
    await expect(page.getByTestId('reports.openTasks.results')).toContainText(
      '[TRAINING] TASK-016 | Juniper Unit 2 supply checklist'
    );
    await expect(page.getByTestId('reports.openTasks.results')).toContainText('12/15/2026');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '11-open-tasks-report-juniper.png'),
      fullPage: true,
    });

    // 5. Dashboard Tasks card reflects Assigned to me (2) while Incoming requests stays 0
    await page.goto('/dashboard');
    await expect(page.getByTestId('dashboard.card.tasks.count')).toContainText(
      'Showing 0 of 0 in last month'
    );
    await page.getByRole('tab', { name: 'Assigned to me' }).click();
    await expect(page.getByTestId('dashboard.card.tasks.count')).toContainText(
      'Showing 2 of 2 in last month'
    );

    expect(consoleErrors).toEqual([]);
  });

  test('December 2026 Portfolio Snapshot environment loads all operational Phase 5 datasets cleanly', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1348, height: 926 });
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/dashboard');
    await page.getByTestId('practice.mode-bar.toggle-portfolio').click();
    await expect(page.getByTestId('practice.mode-bar.toggle-portfolio')).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // All tasks -> 22 matches
    await page.goto('/tasks/all');
    await page.getByTestId('tasks.all.filter.status').click();
    await page.getByRole('option', { name: 'All statuses' }).click();
    await expect(page.getByTestId('tasks.all.matchCount')).toContainText('22 matches');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '12-dec2026-snapshot-all-tasks.png'),
      fullPage: true,
    });

    // Incoming requests -> 3 matches (excluding MAINT-015)
    await page.goto('/tasks/incoming-requests');
    await expect(page.getByTestId('tasks.incoming.matchCount')).toContainText('3 matches');

    // All projects -> 1 match (Juniper Supply Check [TRAINING])
    await page.goto('/tasks/all-projects');
    await expect(page.getByTestId('tasks.projects.matchCount')).toContainText('1 match');
    await expect(page.getByTestId('tasks.projects.page')).toContainText(
      'Juniper Supply Check [TRAINING]'
    );

    // Work orders -> 4 matches
    await page.goto('/maintenance/work-orders');
    await expect(page.getByTestId('maintenance.workOrders.matchCount')).toContainText('4 matches');

    // Vendors -> 33 matches
    await page.goto('/maintenance/vendors');
    await expect(page.getByTestId('maintenance.vendors.matchCount')).toContainText('33 matches');

    // Open tasks report for Juniper Workshop -> exact 2 rows
    await page.goto('/reports/open-tasks');
    await page
      .getByTestId('reports.openTasks.filter.property')
      .selectOption({ label: 'Juniper Workshop [TRAINING]' });
    await page.getByTestId('reports.openTasks.runBtn').click();
    await expect(page.getByTestId('reports.openTasks.activeSummary')).toContainText('2 matches');
    await expect(page.getByTestId('reports.openTasks.results')).toContainText(
      'Juniper Test Repairs [TRAINING]'
    );
    await expect(page.getByTestId('reports.openTasks.results')).toContainText(
      'Juniper Supply Check [TRAINING]'
    );

    expect(consoleErrors).toEqual([]);
  });
});
