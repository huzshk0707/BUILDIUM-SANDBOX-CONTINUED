export interface NavSubmenuItem {
  id: string;
  label: string;
  path: string;
  /** Exact testid slug; preserves existing nav.flyout.<module>.<slug> testids */
  slug: string;
  /** Optional horizontal divider rendered above this item in the flyout */
  dividerBefore?: boolean;
  /** True when the route opens an already-working workflow rather than a future-phase notice */
  isWorkingShortcut?: boolean;
  /** Optional phase label for clearly marking incomplete future-phase screens */
  plannedPhase?: string;
}

export interface PrimarySidebarModule {
  id: string;
  label: string;
  path: string;
  hasFlyout: boolean;
}

export interface FooterSidebarModule {
  id: 'help-support' | 'settings' | 'account';
  label: string;
  path: string;
  hasFlyout: boolean;
}

/**
 * Exact 13 primary sidebar modules in observed Buildium staff trial order
 * (authoring/staff-trial-navigation.json).
 */
export const PRIMARY_SIDEBAR_MODULES: PrimarySidebarModule[] = [
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard', hasFlyout: false },
  { id: 'rentals', label: 'Rentals', path: '/rentals', hasFlyout: true },
  { id: 'leasing', label: 'Leasing', path: '/leasing', hasFlyout: true },
  { id: 'accounting', label: 'Accounting', path: '/accounting', hasFlyout: true },
  { id: 'maintenance', label: 'Maintenance', path: '/maintenance', hasFlyout: true },
  { id: 'tasks', label: 'Tasks', path: '/tasks', hasFlyout: true },
  { id: 'communication', label: 'Communication', path: '/communication', hasFlyout: true },
  { id: 'calendars', label: 'Calendars', path: '/calendars', hasFlyout: true },
  { id: 'files', label: 'Files', path: '/files', hasFlyout: true },
  { id: 'reports', label: 'Reports', path: '/reports', hasFlyout: false },
  { id: 'analytics-hub', label: 'Analytics Hub', path: '/analytics-hub', hasFlyout: false },
  { id: 'add-on-services', label: 'Add-on services', path: '/add-on-services', hasFlyout: false },
  { id: 'shortcuts', label: 'Shortcuts', path: '/shortcuts', hasFlyout: true },
];

/**
 * Exact 3 sidebar footer modules in observed Buildium staff trial order
 * (authoring/staff-trial-navigation.json).
 */
export const FOOTER_SIDEBAR_MODULES: FooterSidebarModule[] = [
  { id: 'help-support', label: 'Help & Support', path: '/help-support', hasFlyout: true },
  { id: 'settings', label: 'Settings', path: '/settings', hasFlyout: true },
  { id: 'account', label: 'Account', path: '/account', hasFlyout: true },
];

/**
 * Complete 12 flyout menus (78 total submenu/action items) in exact
 * authoring/staff-trial-navigation.json order.
 */
export const NAVIGATION_MENUS: Record<string, NavSubmenuItem[]> = {
  rentals: [
    {
      id: 'rentals-properties',
      label: 'Properties',
      path: '/rentals/properties',
      slug: 'properties',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'rentals-rent-roll',
      label: 'Rent roll',
      path: '/rentals/rent-roll',
      slug: 'rent-roll',
    },
    {
      id: 'rentals-tenants',
      label: 'Tenants',
      path: '/rentals/tenants',
      slug: 'tenants',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'rentals-rental-owners',
      label: 'Rental owners',
      path: '/rentals/rental-owners',
      slug: 'rental-owners',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'rentals-outstanding-balances',
      label: 'Outstanding balances',
      path: '/rentals/outstanding-balances',
      slug: 'outstanding-balances',
      plannedPhase: 'Phase 4',
    },
  ],

  leasing: [
    {
      id: 'leasing-listings',
      label: 'Listings',
      path: '/leasing/listings',
      slug: 'listings',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'leasing-pipeline',
      label: 'Pipeline',
      path: '/leasing/pipeline',
      slug: 'pipeline',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'leasing-prospects',
      label: 'Prospects',
      path: '/leasing/prospects',
      slug: 'prospects',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'leasing-applicants',
      label: 'Applicants',
      path: '/leasing/applicants',
      slug: 'applicants',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'leasing-draft-leases',
      label: 'Draft leases',
      path: '/leasing/draft-leases',
      slug: 'draft-leases',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'leasing-lease-renewals',
      label: 'Lease renewals',
      path: '/leasing/lease-renewals',
      slug: 'lease-renewals',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'leasing-management',
      label: 'Leasing',
      path: '/leasing/management',
      slug: 'leasing',
      plannedPhase: 'Phase 4',
    },
  ],

  accounting: [
    {
      id: 'accounting-financials',
      label: 'Financials',
      path: '/accounting/financials',
      slug: 'financials',
      plannedPhase: 'Phase 6',
    },
    {
      id: 'accounting-general-ledger',
      label: 'General ledger',
      path: '/accounting/general-ledger',
      slug: 'general-ledger',
      plannedPhase: 'Phase 6',
    },
    {
      id: 'accounting-banking',
      label: 'Banking',
      path: '/accounting/banking',
      slug: 'banking',
    },
    {
      id: 'accounting-bills',
      label: 'Bills',
      path: '/accounting/bills',
      slug: 'bills',
      dividerBefore: true,
    },
    {
      id: 'accounting-recurring-transactions',
      label: 'Recurring transactions',
      path: '/accounting/recurring-transactions',
      slug: 'recurring-transactions',
      plannedPhase: 'Phase 6',
    },
    {
      id: 'accounting-eft-approvals',
      label: 'EFT approvals',
      path: '/accounting/eft-approvals',
      slug: 'eft-approvals',
      plannedPhase: 'Phase 6',
    },
    {
      id: 'accounting-budgets',
      label: 'Budgets',
      path: '/accounting/budgets',
      slug: 'budgets',
      dividerBefore: true,
      plannedPhase: 'Phase 6',
    },
    {
      id: 'accounting-chart-of-accounts',
      label: 'Chart of accounts',
      path: '/accounting/chart-of-accounts',
      slug: 'chart-of-accounts',
      plannedPhase: 'Phase 6',
    },
    {
      id: 'accounting-company-financials',
      label: 'Company financials',
      path: '/accounting/company-financials',
      slug: 'company-financials',
      plannedPhase: 'Phase 6',
    },
    {
      id: 'accounting-1099-tax-filings',
      label: '1099 tax filings',
      path: '/accounting/1099-tax-filings',
      slug: '1099-tax-filings',
      dividerBefore: true,
      plannedPhase: 'Phase 6',
    },
  ],

  maintenance: [
    {
      id: 'maintenance-vendors',
      label: 'Vendors',
      path: '/maintenance/vendors',
      slug: 'vendors',
    },
    {
      id: 'maintenance-work-orders',
      label: 'Work orders',
      path: '/maintenance/work-orders',
      slug: 'work-orders',
    },
    {
      id: 'maintenance-property-inspections',
      label: 'Property inspections',
      path: '/maintenance/property-inspections',
      slug: 'property-inspections',
      plannedPhase: 'Preview',
    },
    {
      id: 'maintenance-inventory-and-assets',
      label: 'Inventory and assets',
      path: '/maintenance/inventory-and-assets',
      slug: 'inventory-and-assets',
      plannedPhase: 'Preview',
    },
  ],

  tasks: [
    {
      id: 'tasks-incoming-requests',
      label: 'Incoming requests',
      path: '/tasks/incoming-requests',
      slug: 'incoming-requests',
    },
    {
      id: 'tasks-my-tasks',
      label: 'My tasks',
      path: '/tasks/my-tasks',
      slug: 'my-tasks',
    },
    {
      id: 'tasks-all-tasks',
      label: 'All tasks',
      path: '/tasks/all',
      slug: 'all-tasks',
    },
    {
      id: 'tasks-recurring-tasks',
      label: 'Recurring tasks',
      path: '/tasks/recurring-tasks',
      slug: 'recurring-tasks',
      plannedPhase: 'Preview',
    },
    {
      id: 'tasks-all-projects',
      label: 'All projects',
      path: '/tasks/all-projects',
      slug: 'all-projects',
    },
  ],

  communication: [
    {
      id: 'communication-emails',
      label: 'Emails',
      path: '/communication/emails',
      slug: 'emails',
    },
    {
      id: 'communication-text-messages',
      label: 'Text messages',
      path: '/communication/text-messages',
      slug: 'text-messages',
    },
    {
      id: 'communication-mailings',
      label: 'Mailings',
      path: '/communication/mailings',
      slug: 'mailings',
    },
    {
      id: 'communication-announcements',
      label: 'Announcements',
      path: '/communication/announcements',
      slug: 'announcements',
    },
    {
      id: 'communication-templates',
      label: 'Mailing and email templates',
      path: '/communication/templates',
      slug: 'mailing-and-email-templates',
    },
    {
      id: 'communication-automated-email',
      label: 'Automated email settings',
      path: '/communication/automated-email-settings',
      slug: 'automated-email-settings',
    },
    {
      id: 'communication-resident-center',
      label: 'Resident Center settings',
      path: '/communication/resident-center-settings',
      slug: 'resident-center-settings',
    },
    {
      id: 'communication-public-site',
      label: 'Public site',
      path: '/communication/public-site',
      slug: 'public-site',
    },
  ],

  calendars: [
    {
      id: 'calendars-community-calendar',
      label: 'Community calendar',
      path: '/calendars/community-calendar',
      slug: 'community-calendar',
    },
  ],

  files: [
    {
      id: 'files-all-files',
      label: 'All files',
      path: '/files/all',
      slug: 'all-files',
    },
    {
      id: 'files-esignature-documents',
      label: 'eSignature documents',
      path: '/files/esignature-documents',
      slug: 'esignature-documents',
    },
  ],

  shortcuts: [
    {
      id: 'shortcuts-add-lease',
      label: 'Add lease',
      path: '/leasing/draft-leases/add',
      slug: 'add-lease',
      plannedPhase: 'Phase 4',
    },
    {
      id: 'shortcuts-receive-tenant-payment',
      label: 'Receive tenant payment',
      path: '/rentals/leases/lease-training-05/financials/payments/new',
      slug: 'receive-tenant-payment',
      isWorkingShortcut: true,
    },
    {
      id: 'shortcuts-record-owner-contribution',
      label: 'Record owner contribution',
      path: '/accounting/owner-contributions/new',
      slug: 'record-owner-contribution',
      plannedPhase: 'Phase 3',
    },
    {
      id: 'shortcuts-owner-draw-by-check',
      label: 'Owner draw by check',
      path: '/accounting/owner-draw/check',
      slug: 'owner-draw-by-check',
      plannedPhase: 'Phase 3',
    },
    {
      id: 'shortcuts-record-check',
      label: 'Record check',
      path: '/accounting/banking/acct-rent/transactions',
      slug: 'record-check',
      isWorkingShortcut: true,
    },
    {
      id: 'shortcuts-record-deposit',
      label: 'Record deposit',
      path: '/accounting/banking/acct-trust/transactions',
      slug: 'record-deposit',
      isWorkingShortcut: true,
    },
    {
      id: 'shortcuts-print-checks',
      label: 'Print checks',
      path: '/accounting/banking/print-checks',
      slug: 'print-checks',
      plannedPhase: 'Phase 3',
    },
    {
      id: 'shortcuts-collect-management-fees',
      label: 'Collect management fees',
      path: '/accounting/collect-management-fees',
      slug: 'collect-management-fees',
      plannedPhase: 'Phase 3',
    },
    {
      id: 'shortcuts-pay-out-management-income',
      label: 'Pay out management income accounts',
      path: '/accounting/pay-out-management-income-accounts',
      slug: 'pay-out-management-income-accounts',
      plannedPhase: 'Phase 3',
    },
    {
      id: 'shortcuts-record-bill',
      label: 'Record bill',
      path: '/accounting/bills/unpaid?modal=record-bill',
      slug: 'record-bill',
      isWorkingShortcut: true,
    },
    {
      id: 'shortcuts-pay-bills-by-check',
      label: 'Pay bills by check',
      path: '/accounting/bills/pay-by-check',
      slug: 'pay-bills-by-check',
      plannedPhase: 'Phase 3',
    },
    {
      id: 'shortcuts-add-to-do',
      label: 'Add to do',
      path: '/tasks/add/to-do',
      slug: 'add-to-do',
      isWorkingShortcut: true,
    },
    {
      id: 'shortcuts-add-resident-request',
      label: 'Add resident request',
      path: '/tasks/add/resident-request',
      slug: 'add-resident-request',
      isWorkingShortcut: true,
    },
    {
      id: 'shortcuts-add-rental-owner-request',
      label: 'Add rental owner request',
      path: '/tasks/add/rental-owner-request',
      slug: 'add-rental-owner-request',
      isWorkingShortcut: true,
    },
    {
      id: 'shortcuts-add-contact-request',
      label: 'Add contact request',
      path: '/tasks/add/contact-request',
      slug: 'add-contact-request',
      isWorkingShortcut: true,
    },
    {
      id: 'shortcuts-add-work-order',
      label: 'Add work order',
      path: '/maintenance/work-orders/add',
      slug: 'add-work-order',
      isWorkingShortcut: true,
    },
    {
      id: 'shortcuts-income-statement',
      label: 'Income statement',
      path: '/reports/income-statement',
      slug: 'income-statement',
      plannedPhase: 'Phase 3',
    },
    {
      id: 'shortcuts-income-statement-detailed',
      label: 'Income statement detailed',
      path: '/reports/income-statement-detailed',
      slug: 'income-statement-detailed',
      plannedPhase: 'Phase 3',
    },
    {
      id: 'shortcuts-rental-owner-statement',
      label: 'Rental owner statement',
      path: '/reports/rental-owner-statement',
      slug: 'rental-owner-statement',
      plannedPhase: 'Phase 3',
    },
  ],

  'help-support': [
    {
      id: 'help-center',
      label: 'Buildium Help Center',
      path: '/help-support/help-center',
      slug: 'help-center',
      plannedPhase: 'Training Notice',
    },
    {
      id: 'help-hub',
      label: 'Buildium Help Hub New',
      path: '/help-support/help-hub',
      slug: 'help-hub',
      plannedPhase: 'Training Notice',
    },
    {
      id: 'help-academy',
      label: 'Buildium Academy',
      path: '/help-support/academy',
      slug: 'academy',
      plannedPhase: 'Training Notice',
    },
    {
      id: 'help-suggest-feature',
      label: 'Suggest a feature',
      path: '/help-support/suggest-a-feature',
      slug: 'suggest-a-feature',
      plannedPhase: 'Training Notice',
    },
    {
      id: 'help-submit-ticket',
      label: 'Submit a support ticket',
      path: '/help-support/submit-ticket',
      slug: 'submit-ticket',
      plannedPhase: 'Training Notice',
    },
    {
      id: 'help-system-status',
      label: 'Check system status',
      path: '/help-support/system-status',
      slug: 'system-status',
      plannedPhase: 'Training Notice',
    },
  ],

  settings: [
    {
      id: 'settings-application-settings',
      label: 'Application settings',
      path: '/settings/application-settings',
      slug: 'application-settings',
    },
    {
      id: 'settings-custom-fields',
      label: 'Custom fields',
      path: '/settings/custom-fields',
      slug: 'custom-fields',
    },
    {
      id: 'settings-workflows',
      label: 'Workflows',
      path: '/settings/workflows',
      slug: 'workflows',
    },
    {
      id: 'settings-users',
      label: 'Users',
      path: '/settings/users',
      slug: 'users',
    },
    {
      id: 'settings-user-roles',
      label: 'User roles',
      path: '/settings/user-roles',
      slug: 'user-roles',
    },
    {
      id: 'settings-account-billing',
      label: 'Account and billing',
      path: '/settings/account-and-billing',
      slug: 'account-and-billing',
    },
    {
      id: 'settings-add-on-services',
      label: 'Add-on services',
      path: '/add-on-services',
      slug: 'add-on-services',
    },
    {
      id: 'settings-import-data',
      label: 'Import data',
      path: '/settings/import-data',
      slug: 'import-data',
    },
    {
      id: 'settings-export-data',
      label: 'Export data',
      path: '/settings/export-data',
      slug: 'export-data',
    },
  ],

  account: [
    {
      id: 'account-my-settings',
      label: 'My settings',
      path: '/account/my-settings',
      slug: 'my-settings',
      plannedPhase: 'Training Notice',
    },
    {
      id: 'account-sign-out',
      label: 'Sign out',
      path: '/account/sign-out',
      slug: 'sign-out',
      plannedPhase: 'Training Notice',
    },
  ],
};

export function getTotalNavigationSubmenuCount(): number {
  return Object.values(NAVIGATION_MENUS).reduce((sum, items) => sum + items.length, 0);
}
