import { expect, test } from '@playwright/test';

const EXPECTED_MENUS: Array<{ moduleId: string; expectedLabels: string[] }> = [
  {
    moduleId: 'rentals',
    expectedLabels: [
      'Properties',
      'Rent roll',
      'Tenants',
      'Rental owners',
      'Outstanding balances',
    ],
  },
  {
    moduleId: 'leasing',
    expectedLabels: [
      'Listings',
      'Pipeline',
      'Prospects',
      'Applicants',
      'Draft leases',
      'Lease renewals',
      'Leasing',
    ],
  },
  {
    moduleId: 'accounting',
    expectedLabels: [
      'Financials',
      'General ledger',
      'Banking',
      'Bills',
      'Recurring transactions',
      'EFT approvals',
      'Budgets',
      'Chart of accounts',
      'Company financials',
      '1099 tax filings',
    ],
  },
  {
    moduleId: 'maintenance',
    expectedLabels: ['Vendors', 'Work orders', 'Property inspections', 'Inventory and assets'],
  },
  {
    moduleId: 'tasks',
    expectedLabels: [
      'Incoming requests',
      'My tasks',
      'All tasks',
      'Recurring tasks',
      'All projects',
    ],
  },
  {
    moduleId: 'communication',
    expectedLabels: [
      'Emails',
      'Text messages',
      'Mailings',
      'Announcements',
      'Mailing and email templates',
      'Automated email settings',
      'Resident Center settings',
      'Public site',
    ],
  },
  {
    moduleId: 'calendars',
    expectedLabels: ['Community calendar'],
  },
  {
    moduleId: 'files',
    expectedLabels: ['All files', 'eSignature documents'],
  },
  {
    moduleId: 'shortcuts',
    expectedLabels: [
      'Add lease',
      'Receive tenant payment',
      'Record owner contribution',
      'Owner draw by check',
      'Record check',
      'Record deposit',
      'Print checks',
      'Collect management fees',
      'Pay out management income accounts',
      'Record bill',
      'Pay bills by check',
      'Add to do',
      'Add resident request',
      'Add rental owner request',
      'Add contact request',
      'Add work order',
      'Income statement',
      'Income statement detailed',
      'Rental owner statement',
    ],
  },
  {
    moduleId: 'help-support',
    expectedLabels: [
      'Buildium Help Center',
      'Buildium Help Hub New',
      'Buildium Academy',
      'Suggest a feature',
      'Submit a support ticket',
      'Check system status',
    ],
  },
  {
    moduleId: 'settings',
    expectedLabels: [
      'Application settings',
      'Custom fields',
      'Workflows',
      'Users',
      'User roles',
      'Account and billing',
      'Add-on services',
      'Import data',
      'Export data',
    ],
  },
  {
    moduleId: 'account',
    expectedLabels: ['My settings', 'Sign out'],
  },
];

test.describe('Phase 2 — Exact Application Shell, Complete Navigation, Global Search & Dashboard', () => {
  test('sidebar expand/collapse, all 12 navigation menus in exact order, topbar & dock controls', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/dashboard');
    await expect(page.getByTestId('dashboard.page')).toBeVisible();

    // Verify independent training branding, orange BUY NOW, 9 days remaining, BP avatar
    await expect(page.getByTestId('nav.sidebar')).toContainText('Training Sandbox');
    await expect(page.getByTestId('nav.trial-banner.days-remaining')).toHaveText(
      '9 days remaining'
    );
    await expect(page.getByTestId('nav.trial-banner.buy-now')).toHaveText('BUY NOW');
    await expect(page.getByTestId('nav.sidebar.account-avatar')).toHaveText('BP');

    // Verify all 12 flyout menus and exact item order (78 total items)
    let totalItems = 0;
    for (const menu of EXPECTED_MENUS) {
      await page.getByTestId(`nav.sidebar.${menu.moduleId}`).click();
      const panel = page.getByTestId(`nav.flyout.${menu.moduleId}.panel`);
      await expect(panel).toBeVisible();
      const labels = await panel.getByRole('menuitem').allInnerTexts();
      expect(labels.map((s) => s.trim())).toEqual(menu.expectedLabels);
      totalItems += labels.length;
    }
    expect(totalItems).toBe(78);

    // Close active flyout with Escape
    await page.keyboard.press('Escape');

    // Verify sidebar collapse and expand toggle
    const sidebar = page.getByTestId('nav.sidebar');
    await expect(sidebar).toHaveAttribute('data-collapsed', 'false');
    await page.getByTestId('nav.sidebar.collapse-toggle').click();
    await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    await page.getByTestId('nav.sidebar.collapse-toggle').click();
    await expect(sidebar).toHaveAttribute('data-collapsed', 'false');

    // Verify TopBar Activity Feed flyout & Bottom-Right Communication Dock
    await page.getByTestId('nav.topbar.activity-badge').click();
    const activityPanel = page.getByTestId('nav.topbar.activity-panel');
    await expect(activityPanel).toBeVisible();
    await expect(activityPanel).toContainText('Activity Feed');
    await expect(activityPanel).toContainText('Filter');
    await page.keyboard.press('Escape');

    await expect(page.getByTestId('nav.dock.drafts')).toContainText('Drafts');
    await expect(page.getByTestId('nav.dock.compose-email')).toContainText('+ Compose email');
    await page.getByTestId('nav.dock.compose-email').click();
    await expect(page.getByTestId('comm.composer.modal')).toBeVisible();
    await page.getByTestId('comm.composer.action.close').click();
    await expect(page.getByTestId('comm.composer.modal')).toBeHidden();

    expect(consoleErrors).toEqual([]);
  });

  test('Shortcuts flyout scrolling and working shortcut navigation', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/dashboard');

    // Open Shortcuts flyout and verify Record bill opens actual Bills modal
    await page.getByTestId('nav.sidebar.shortcuts').click();
    const shortcutsPanel = page.getByTestId('nav.flyout.shortcuts.panel');
    await expect(shortcutsPanel).toBeVisible();
    await expect(shortcutsPanel).toContainText('Shortcuts');

    // Scroll to bottom shortcut to verify scrollable menu works
    const lastShortcut = page.getByTestId('nav.flyout.shortcuts.rental-owner-statement');
    await lastShortcut.scrollIntoViewIfNeeded();
    await expect(lastShortcut).toBeVisible();

    // Click working shortcut: Record bill -> opens actual Record Bill modal on Unpaid bills
    await page.getByTestId('nav.flyout.shortcuts.record-bill').click();
    await expect(page).toHaveURL(/\/accounting\/bills\/unpaid\?modal=record-bill$/);
    await expect(page.getByTestId('accounting.bill-modal')).toBeVisible();

    // Close modal via Cancel and test Receive tenant payment shortcut
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeHidden();
    await page.getByTestId('nav.sidebar.shortcuts').click();
    await page.getByTestId('nav.flyout.shortcuts.receive-tenant-payment').click();
    await expect(page).toHaveURL(/\/rentals\/leases\/lease-training-05\/financials\/payments\/new$/);
    await expect(page.getByTestId('rentals.payment-form.input.date')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('Global Search overlay open, Cedar Court grouped results, filtering, Clear, empty state, Escape and routing', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/dashboard');

    // Open Global Search overlay
    await page.getByTestId('nav.topbar.search').click();
    await expect(page.getByTestId('global-search.overlay')).toBeVisible();

    // Search Cedar Court -> 3 grouped results (Owner, Property, Vacant Unit)
    const searchInput = page.getByTestId('global-search.input');
    await searchInput.fill('Cedar Court');

    const resultsList = page.getByTestId('global-search.results');
    await expect(resultsList).toBeVisible();
    await expect(resultsList).toContainText('Packet Test Owner [TRAINING]');
    await expect(resultsList).toContainText('Cedar Court [TRAINING]');
    await expect(resultsList).toContainText('1 unit');
    await expect(resultsList).toContainText('Cedar Court [TRAINING] - 1');
    await expect(resultsList).toContainText('Vacant');

    // Filter category to Properties -> only Cedar Court property remains
    await page.getByTestId('global-search.category').selectOption('properties');
    await expect(resultsList.getByRole('option')).toHaveCount(1);
    await expect(resultsList).toContainText('Cedar Court [TRAINING]');

    // Clear resets query & category
    await page.getByTestId('global-search.clear').click();
    await expect(searchInput).toHaveValue('');
    await expect(page.getByTestId('global-search.category')).toHaveValue('all');

    // Search Sandbox Training Five -> surfaces resident & linked unit
    await searchInput.fill('Sandbox Training Five');
    await expect(resultsList).toContainText('Practice tenant');
    await expect(resultsList).toContainText('Sample property - TRAINING-05');

    // Search no-match-training-qxz917 -> exact No matching results found empty state
    await searchInput.fill('no-match-training-qxz917');
    await expect(page.getByTestId('global-search.empty')).toBeVisible();
    await expect(page.getByTestId('global-search.empty')).toContainText(
      'No matching results found'
    );

    // Escape closes overlay
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('global-search.overlay')).toBeHidden();

    // Re-open, search Cedar Court, click property title -> routes cleanly & closes overlay
    await page.getByTestId('nav.topbar.search').click();
    await page.getByTestId('global-search.input').fill('Cedar Court');
    await page
      .getByTestId('global-search.result.property:prop-cedar-court')
      .getByRole('button', { name: 'Cedar Court [TRAINING]' })
      .click();
    await expect(page.getByTestId('global-search.overlay')).toBeHidden();
    await expect(page).toHaveURL(/\/rentals\/properties\/prop-cedar-court$/);

    expect(consoleErrors).toEqual([]);
  });

  test('Dashboard cards, Tasks navigation, Analytics Hub trial gate, BUY NOW safety & Practice Mode compatibility', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // Root / redirects cleanly to /dashboard
    await page.goto('/');
    await expect(page).toHaveURL(/\/dashboard$/);

    // Greeting & Customize dashboard modal
    await expect(page.getByRole('heading', { name: /Good evening, Staff/i })).toBeVisible();
    await page.getByTestId('dashboard.customize').click();
    await expect(page.getByTestId('dashboard.customize.modal')).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByTestId('dashboard.customize.modal')).toBeHidden();

    // All 6 cards visible + live data checks
    await expect(page.getByTestId('dashboard.card.outstanding-balances')).toBeVisible();
    await expect(page.getByTestId('dashboard.outstanding.total')).toHaveText('$450.00');
    await expect(page.getByTestId('dashboard.card.tasks')).toBeVisible();
    await expect(page.getByTestId('dashboard.card.renters-insurance')).toBeVisible();
    await expect(page.getByTestId('dashboard.card.overdue-tasks')).toBeVisible();
    await expect(page.getByTestId('dashboard.card.expiring-leases')).toBeVisible();
    await expect(page.getByTestId('dashboard.card.expiring-insurance')).toBeVisible();

    // Switch Expiring Leases tabs cleanly (Phase 2.1: default tab matches Buildium trial "0 - 30 days")
    await expect(page.getByTestId('dashboard.expiring-leases.count')).toHaveText('0 leases');
    await page
      .getByTestId('dashboard.card.expiring-leases')
      .getByRole('tab', { name: '61 - 90 days' })
      .click();
    await expect(page.getByTestId('dashboard.expiring-leases.count')).toHaveText('1 lease');
    await page
      .getByTestId('dashboard.card.expiring-leases')
      .getByRole('tab', { name: 'All' })
      .click();
    await expect(page.getByTestId('dashboard.expiring-leases.count')).toHaveText('3 leases');

    // Tasks card title navigates directly to All tasks (Lesson 10 verified behavior)
    await page.getByTestId('dashboard.card.tasks.title').click();
    await expect(page).toHaveURL(/\/tasks\/all$/);

    // Analytics Hub trial restriction gate (non-transactional)
    await page.getByTestId('nav.sidebar.analytics-hub').click();
    await expect(page).toHaveURL(/\/analytics-hub$/);
    await expect(page.getByTestId('analytics-hub.trial-gate')).toContainText(
      'Upgrade to unlock data and insights!'
    );
    await page.getByTestId('analytics-hub.upgrade-button').click();
    await expect(page.getByTestId('analytics-hub.non-transactional-notice')).toBeVisible();

    // BUY NOW button routes to safe non-transactional training notice
    await page.getByTestId('nav.trial-banner.buy-now').click();
    await expect(page).toHaveURL(/\/billing$/);
    await expect(page.getByTestId('billing.training-notice')).toBeVisible();

    // Practice Mode compatibility check: toggle Practice Mode & open Lesson 1
    await page.getByTestId('practice.mode-bar.toggle-practice').click();
    await expect(page.getByTestId('practice.catalog.modal')).toBeVisible();
    await page
      .getByTestId('practice.catalog.lesson.rentals-navigate-rent-roll')
      .getByTestId('practice.catalog.action.start-lesson')
      .click();
    await expect(page.getByTestId('practice.drawer')).toBeVisible();
    await page.getByTestId('nav.sidebar.rentals').click();
    await page.getByTestId('nav.flyout.rentals.rent-roll').click();
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);
    // Exit Practice Mode cleanly back to Live Mode
    await page.getByTestId('practice.drawer.action.exit-lesson').click();
    await page.getByTestId('practice.mode-bar.toggle-live').click();

    expect(consoleErrors).toEqual([]);
  });
});
