import React from 'react';
import { Navigate } from 'react-router-dom';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { DashboardPage } from '../pages/DashboardPage';
import { AnalyticsHubPage } from '../pages/AnalyticsHubPage';
import { BillingPage } from '../pages/BillingPage';
import { RentRollPage } from '../pages/rentals/RentRollPage';
import { LeaseLedgerPage } from '../pages/rentals/LeaseLedgerPage';
import { LeaseSummaryPage } from '../pages/rentals/LeaseSummaryPage';
import { EnterChargePage } from '../pages/rentals/EnterChargePage';
import { ReceivePaymentPage } from '../pages/rentals/ReceivePaymentPage';
import { RentalOwnersPage } from '../pages/rentals/RentalOwnersPage';
import { RentalOwnerDetailPage } from '../pages/rentals/RentalOwnerDetailPage';
import { PropertiesPage } from '../pages/rentals/PropertiesPage';
import { AddPropertyPage } from '../pages/rentals/AddPropertyPage';
import { PropertyDetailPage } from '../pages/rentals/PropertyDetailPage';
import { AddUnitPage } from '../pages/rentals/AddUnitPage';
import { UnitDetailPage } from '../pages/rentals/UnitDetailPage';
import { TenantsPage } from '../pages/rentals/TenantsPage';
import { TenantDetailPage } from '../pages/rentals/TenantDetailPage';
import { OutstandingBalancesPage } from '../pages/rentals/OutstandingBalancesPage';
import { ListingsPage } from '../pages/leasing/ListingsPage';
import { ListingDetailsPage } from '../pages/leasing/ListingDetailsPage';
import { LeasingPipelinePage } from '../pages/leasing/LeasingPipelinePage';
import { ProspectsPage } from '../pages/leasing/ProspectsPage';
import { ProspectDetailPage } from '../pages/leasing/ProspectDetailPage';
import { ApplicantsPage } from '../pages/leasing/ApplicantsPage';
import { ApplicantDetailPage } from '../pages/leasing/ApplicantDetailPage';
import { DraftLeasesPage } from '../pages/leasing/DraftLeasesPage';
import { AddLeasePage } from '../pages/leasing/AddLeasePage';
import { LeaseManagementPage } from '../pages/leasing/LeaseManagementPage';
import { BankingPage } from '../pages/accounting/BankingPage';
import { BankAccountTransactionsPage } from '../pages/accounting/BankAccountTransactionsPage';
import { BankAccountReconciliationsPage } from '../pages/accounting/BankAccountReconciliationsPage';
import { BillsPage } from '../pages/accounting/BillsPage';
import { PayBillsByCheckPage } from '../pages/accounting/PayBillsByCheckPage';
import { GeneralLedgerPage } from '../pages/accounting/GeneralLedgerPage';
import { ChartOfAccountsPage } from '../pages/accounting/ChartOfAccountsPage';
import { AccountingPreviewSectionPage } from '../pages/accounting/AccountingPreviewSectionPage';
import { ReportsCatalogPage } from '../pages/reports/ReportsCatalogPage';
import { RentRollReportPage } from '../pages/reports/RentRollReportPage';
import { CashFlowReportPage } from '../pages/reports/CashFlowReportPage';
import { CashFlowConsolidatedReportPage } from '../pages/reports/CashFlowConsolidatedReportPage';
import { UnpaidBillsReportPage } from '../pages/reports/UnpaidBillsReportPage';
import { UnpaidBillsByVendorReportPage } from '../pages/reports/UnpaidBillsByVendorReportPage';
import { DelinquentTenantsReportPage } from '../pages/reports/DelinquentTenantsReportPage';
import { IncomeStatementDetailedReportPage } from '../pages/reports/IncomeStatementDetailedReportPage';
import { BalanceSheetReportPage } from '../pages/reports/BalanceSheetReportPage';
import { IncomeStatementByUnitReportPage } from '../pages/reports/IncomeStatementByUnitReportPage';
import { RentalOwnerStatementReportPage } from '../pages/reports/RentalOwnerStatementReportPage';
import { ReportSettingsPage } from '../pages/reports/ReportSettingsPage';
import { OpenTasksReportPage } from '../pages/reports/OpenTasksReportPage';
import { OwnerPortalPage } from '../pages/owner-portal/OwnerPortalPage';
import { AllFilesPage } from '../pages/files/AllFilesPage';
import { TasksQueuePage } from '../pages/tasks/TasksQueuePage';
import { AddTaskPage } from '../pages/tasks/AddTaskPage';
import { TaskDetailPage } from '../pages/tasks/TaskDetailPage';
import { ProjectsPage } from '../pages/tasks/ProjectsPage';
import { CreateProjectPage } from '../pages/tasks/CreateProjectPage';
import { ProjectDetailPage } from '../pages/tasks/ProjectDetailPage';
import { RecurringTasksPage } from '../pages/tasks/RecurringTasksPage';
import { CommunityCalendarPage } from '../pages/calendars/CommunityCalendarPage';
import { VendorsPage } from '../pages/maintenance/VendorsPage';
import { AddVendorPage } from '../pages/maintenance/AddVendorPage';
import { VendorDetailPage } from '../pages/maintenance/VendorDetailPage';
import { WorkOrdersPage } from '../pages/maintenance/WorkOrdersPage';
import { AddWorkOrderPage } from '../pages/maintenance/AddWorkOrderPage';
import { WorkOrderDetailPage } from '../pages/maintenance/WorkOrderDetailPage';
import { MaintenancePreviewBoundaryPage } from '../pages/maintenance/MaintenancePreviewBoundaryPage';
import { EmailsPage } from '../pages/communication/EmailsPage';
import { CommunicationSubPage } from '../pages/communication/CommunicationSubPage';
import { ESignatureDocumentsPage } from '../pages/files/ESignatureDocumentsPage';
import { ResidentCenterPage } from '../pages/resident-center/ResidentCenterPage';
import { SettingsSectionPage } from '../pages/settings/SettingsSectionPage';
import { TaskModeHubPage } from '../pages/task-mode/TaskModeHubPage';
import { NAVIGATION_MENUS } from '../data/navigationMenu';

export type ScreenStatus = 'built' | 'placeholder';

export interface ScreenEntry {
  path: string;
  label: string;
  module: string;
  group?: 'sidebar' | 'flyout' | 'sub-tab';
  status: ScreenStatus;
  component: React.ComponentType;
  screenshot?: string;
}

const makePlaceholder = (
  title: string,
  plannedPhase?: string,
  description?: string
): React.ComponentType => {
  const Page: React.FC = () =>
    React.createElement(PlaceholderPage, { title, plannedPhase, description });
  Page.displayName = `Placeholder(${title})`;
  return Page;
};

const RentalsIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/rentals/properties', replace: true });

const LeasingIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/leasing/listings', replace: true });

const BillsIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/accounting/bills/unpaid', replace: true });

const AccountingIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/accounting/financials', replace: true });

const AccountingFinancialsRoute: React.FC = () =>
  React.createElement(AccountingPreviewSectionPage, { surface: 'financials' });

const AccountingRecurringRoute: React.FC = () =>
  React.createElement(AccountingPreviewSectionPage, { surface: 'recurring-transactions' });

const AccountingEftApprovalsRoute: React.FC = () =>
  React.createElement(AccountingPreviewSectionPage, { surface: 'eft-approvals' });

const AccountingBudgetsRoute: React.FC = () =>
  React.createElement(AccountingPreviewSectionPage, { surface: 'budgets' });

const AccountingCompanyFinancialsRoute: React.FC = () =>
  React.createElement(AccountingPreviewSectionPage, { surface: 'company-financials' });

const Accounting1099TaxFilingsRoute: React.FC = () =>
  React.createElement(AccountingPreviewSectionPage, { surface: '1099-tax-filings' });

const OwnerPortalRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/owner-portal/financials', replace: true });

const MaintenanceIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/maintenance/work-orders', replace: true });

const TasksIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/tasks/incoming-requests', replace: true });

const CalendarsIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/calendars/community-calendar', replace: true });

const IncomingRequestsRoute: React.FC = () =>
  React.createElement(TasksQueuePage, { mode: 'incoming' });

const MyTasksRoute: React.FC = () =>
  React.createElement(TasksQueuePage, { mode: 'my-tasks' });

const AllTasksRoute: React.FC = () =>
  React.createElement(TasksQueuePage, { mode: 'all' });

const AddToDoRoute: React.FC = () =>
  React.createElement(AddTaskPage, { taskType: 'To do' });

const AddResidentRequestRoute: React.FC = () =>
  React.createElement(AddTaskPage, { taskType: 'Resident request' });

const AddRentalOwnerRequestRoute: React.FC = () =>
  React.createElement(AddTaskPage, { taskType: 'Rental owner request' });

const AddContactRequestRoute: React.FC = () =>
  React.createElement(AddTaskPage, { taskType: 'Contact request' });

const PropertyInspectionsPreviewRoute: React.FC = () =>
  React.createElement(MaintenancePreviewBoundaryPage, { surface: 'property-inspections' });

const InventoryAssetsPreviewRoute: React.FC = () =>
  React.createElement(MaintenancePreviewBoundaryPage, { surface: 'inventory-and-assets' });

const CommunicationIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/communication/emails', replace: true });

const ResidentCenterIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/resident-center/home', replace: true });

const SettingsIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/settings/application-settings', replace: true });

const AccountIndexRedirect: React.FC = () =>
  React.createElement(Navigate, { to: '/account/my-settings', replace: true });

const CommTextMessagesRoute: React.FC = () =>
  React.createElement(CommunicationSubPage, { mode: 'text-messages' });
const CommMailingsRoute: React.FC = () =>
  React.createElement(CommunicationSubPage, { mode: 'mailings' });
const CommAnnouncementsRoute: React.FC = () =>
  React.createElement(CommunicationSubPage, { mode: 'announcements' });
const CommTemplatesRoute: React.FC = () =>
  React.createElement(CommunicationSubPage, { mode: 'templates' });
const CommAutomatedEmailRoute: React.FC = () =>
  React.createElement(CommunicationSubPage, { mode: 'automated-email-settings' });
const CommResidentCenterSettingsRoute: React.FC = () =>
  React.createElement(CommunicationSubPage, { mode: 'resident-center-settings' });
const CommPublicSiteRoute: React.FC = () =>
  React.createElement(CommunicationSubPage, { mode: 'public-site' });

const SettingsAppRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'application-settings' });
const SettingsCustomFieldsRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'custom-fields' });
const SettingsWorkflowsRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'workflows' });
const SettingsUsersRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'users' });
const SettingsUserRolesRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'user-roles' });
const SettingsAccountBillingRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'account-and-billing' });
const SettingsAddOnServicesRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'add-on-services' });
const SettingsImportDataRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'import-data' });
const SettingsExportDataRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'export-data' });
const AccountMySettingsRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'account-my-settings' });
const AccountSignOutRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'account-sign-out' });
const HelpSupportRoute: React.FC = () =>
  React.createElement(SettingsSectionPage, { surface: 'help-support' });

const builtEntries: ScreenEntry[] = [
  // Primary sidebar modules
  {
    path: '/dashboard',
    label: 'Dashboard',
    module: 'dashboard',
    group: 'sidebar',
    status: 'built',
    component: DashboardPage,
    screenshot: 'screenshots/dashboard-property-navigation/01-dashboard.png',
  },
  {
    path: '/rentals',
    label: 'Rentals',
    module: 'rentals',
    group: 'sidebar',
    status: 'built',
    component: RentalsIndexRedirect,
    screenshot: 'screenshots/dashboard-property-navigation/02-properties.png',
  },
  {
    path: '/leasing',
    label: 'Leasing',
    module: 'leasing',
    group: 'sidebar',
    status: 'built',
    component: LeasingIndexRedirect,
    screenshot: 'screenshots/listings-prospects-applicants/02-unlisted-grid.png',
  },
  {
    path: '/accounting',
    label: 'Accounting',
    module: 'accounting',
    group: 'sidebar',
    status: 'built',
    component: AccountingIndexRedirect,
  },
  {
    path: '/maintenance',
    label: 'Maintenance',
    module: 'maintenance',
    group: 'sidebar',
    status: 'built',
    component: MaintenanceIndexRedirect,
    screenshot: 'screenshots/maintenance-intake/11-work-orders-entry.png',
  },
  {
    path: '/tasks',
    label: 'Tasks',
    module: 'tasks',
    group: 'sidebar',
    status: 'built',
    component: TasksIndexRedirect,
    screenshot: 'screenshots/maintenance-save/08-all-tasks-saved.png',
  },
  {
    path: '/communication',
    label: 'Communication',
    module: 'communication',
    group: 'sidebar',
    status: 'built',
    component: CommunicationIndexRedirect,
    screenshot: 'screenshots/communication/02-emails-drafts.png',
  },
  {
    path: '/communication/emails',
    label: 'Emails',
    module: 'communication',
    group: 'flyout',
    status: 'built',
    component: EmailsPage,
    screenshot: 'screenshots/communication/02-emails-drafts.png',
  },
  {
    path: '/communication/text-messages',
    label: 'Text messages',
    module: 'communication',
    group: 'flyout',
    status: 'built',
    component: CommTextMessagesRoute,
  },
  {
    path: '/communication/mailings',
    label: 'Mailings',
    module: 'communication',
    group: 'flyout',
    status: 'built',
    component: CommMailingsRoute,
  },
  {
    path: '/communication/announcements',
    label: 'Announcements',
    module: 'communication',
    group: 'flyout',
    status: 'built',
    component: CommAnnouncementsRoute,
  },
  {
    path: '/communication/templates',
    label: 'Mailing and email templates',
    module: 'communication',
    group: 'flyout',
    status: 'built',
    component: CommTemplatesRoute,
  },
  {
    path: '/communication/automated-email-settings',
    label: 'Automated email settings',
    module: 'communication',
    group: 'flyout',
    status: 'built',
    component: CommAutomatedEmailRoute,
  },
  {
    path: '/communication/resident-center-settings',
    label: 'Resident Center settings',
    module: 'communication',
    group: 'flyout',
    status: 'built',
    component: CommResidentCenterSettingsRoute,
  },
  {
    path: '/communication/public-site',
    label: 'Public site',
    module: 'communication',
    group: 'flyout',
    status: 'built',
    component: CommPublicSiteRoute,
  },
  {
    path: '/calendars',
    label: 'Calendars',
    module: 'calendars',
    group: 'sidebar',
    status: 'built',
    component: CalendarsIndexRedirect,
    screenshot: 'screenshots/task-project-calendar/09-calendar-after-task-reload.png',
  },
  {
    path: '/files',
    label: 'Files',
    module: 'files',
    group: 'sidebar',
    status: 'built',
    component: AllFilesPage,
    screenshot: 'screenshots/property-files/22-all-files-result.png',
  },
  {
    path: '/files/all',
    label: 'All files',
    module: 'files',
    group: 'flyout',
    status: 'built',
    component: AllFilesPage,
    screenshot: 'screenshots/property-files/22-all-files-result.png',
  },
  {
    path: '/files/all-files',
    label: 'All files',
    module: 'files',
    group: 'flyout',
    status: 'built',
    component: AllFilesPage,
    screenshot: 'screenshots/property-files/22-all-files-result.png',
  },
  {
    path: '/files/esignature-documents',
    label: 'eSignature documents',
    module: 'files',
    group: 'flyout',
    status: 'built',
    component: ESignatureDocumentsPage,
    screenshot: 'screenshots/files-esignatures/09-esignature-entry.png',
  },
  {
    path: '/reports',
    label: 'Reports',
    module: 'reports',
    group: 'sidebar',
    status: 'built',
    component: ReportsCatalogPage,
    screenshot: 'screenshots/priority/19-full-report-catalog.jpg',
  },
  {
    path: '/analytics-hub',
    label: 'Analytics Hub',
    module: 'analytics-hub',
    group: 'sidebar',
    status: 'built',
    component: AnalyticsHubPage,
    screenshot: 'screenshots/reports-settings/06-analytics-hub-upgrade.png',
  },
  {
    path: '/add-on-services',
    label: 'Add-on services',
    module: 'add-on-services',
    group: 'sidebar',
    status: 'built',
    component: SettingsAddOnServicesRoute,
  },
  {
    path: '/shortcuts',
    label: 'Shortcuts',
    module: 'shortcuts',
    group: 'sidebar',
    status: 'placeholder',
    component: makePlaceholder('Shortcuts', 'Phase 2'),
  },

  // Rentals built flyout + sub-routes (Phase 4 complete)
  {
    path: '/rentals/properties',
    label: 'Properties',
    module: 'rentals',
    group: 'flyout',
    status: 'built',
    component: PropertiesPage,
    screenshot: 'screenshots/dashboard-property-navigation/02-properties.png',
  },
  {
    path: '/rentals/properties/new',
    label: 'Add property',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: AddPropertyPage,
    screenshot: 'screenshots/property-unit-setup/01-add-property.png',
  },
  {
    path: '/rentals/rent-roll',
    label: 'Rent roll',
    module: 'rentals',
    group: 'flyout',
    status: 'built',
    component: RentRollPage,
    screenshot: 'screenshots/priority/28-full-working-rent-roll.jpg',
  },
  {
    path: '/rentals/tenants',
    label: 'Tenants',
    module: 'rentals',
    group: 'flyout',
    status: 'built',
    component: TenantsPage,
    screenshot: 'screenshots/dashboard-property-navigation/10-tenant.png',
  },
  {
    path: '/rentals/rental-owners',
    label: 'Rental owners',
    module: 'rentals',
    group: 'flyout',
    status: 'built',
    component: RentalOwnersPage,
    screenshot: 'screenshots/owner-delivery/owner-files.jpg',
  },
  {
    path: '/rentals/outstanding-balances',
    label: 'Outstanding balances',
    module: 'rentals',
    group: 'flyout',
    status: 'built',
    component: OutstandingBalancesPage,
    screenshot: 'screenshots/tenant-payment/09-aging-result.jpg',
  },
  {
    path: '/rentals/properties/:propertyId',
    label: 'Property summary',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: PropertyDetailPage,
    screenshot: 'screenshots/property-unit-setup/09-property-saved.png',
  },
  {
    path: '/rentals/properties/:propertyId/units',
    label: 'Property units',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: PropertyDetailPage,
    screenshot: 'screenshots/property-unit-setup/06-unit-saved.png',
  },
  {
    path: '/rentals/properties/:propertyId/units/new',
    label: 'Add unit',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: AddUnitPage,
    screenshot: 'screenshots/property-unit-setup/05-add-unit.png',
  },
  {
    path: '/rentals/properties/:propertyId/units/:unitId',
    label: 'Unit detail',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: UnitDetailPage,
    screenshot: 'screenshots/dashboard-property-navigation/07-occupied-unit.png',
  },
  {
    path: '/rentals/rental-owners/:ownerId',
    label: 'Rental owner profile',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: RentalOwnerDetailPage,
    screenshot: 'screenshots/owner-delivery/owner-files.jpg',
  },
  {
    path: '/rentals/tenants/:tenantId',
    label: 'Tenant profile',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: TenantDetailPage,
    screenshot: 'screenshots/dashboard-property-navigation/10-tenant.png',
  },
  {
    path: '/rentals/leases/:leaseId',
    label: 'Lease summary',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: LeaseSummaryPage,
    screenshot: 'screenshots/dashboard-property-navigation/08-lease-summary.png',
  },
  {
    path: '/rentals/leases/:leaseId/financials/ledger',
    label: 'Lease ledger',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: LeaseLedgerPage,
    screenshot: 'screenshots/tenant-payment/03-receipt-after-save.jpg',
  },

  // Leasing built flyout + sub-routes (Phase 4 complete)
  {
    path: '/leasing/listings',
    label: 'Listings',
    module: 'leasing',
    group: 'flyout',
    status: 'built',
    component: ListingsPage,
    screenshot: 'screenshots/listings-prospects-applicants/02-unlisted-grid.png',
  },
  {
    path: '/leasing/listings/:unitId',
    label: 'Listing details',
    module: 'leasing',
    group: 'sub-tab',
    status: 'built',
    component: ListingDetailsPage,
    screenshot: 'screenshots/listings-prospects-applicants/03-listing-details.png',
  },
  {
    path: '/leasing/pipeline',
    label: 'Pipeline',
    module: 'leasing',
    group: 'flyout',
    status: 'built',
    component: LeasingPipelinePage,
  },
  {
    path: '/leasing/prospects',
    label: 'Prospects',
    module: 'leasing',
    group: 'flyout',
    status: 'built',
    component: ProspectsPage,
    screenshot: 'screenshots/listings-prospects-applicants/06-prospects.png',
  },
  {
    path: '/leasing/prospects/:prospectId',
    label: 'Prospect detail',
    module: 'leasing',
    group: 'sub-tab',
    status: 'built',
    component: ProspectDetailPage,
    screenshot: 'screenshots/listings-prospects-applicants/09-prospect-property-attached.png',
  },
  {
    path: '/leasing/applicants',
    label: 'Applicants',
    module: 'leasing',
    group: 'flyout',
    status: 'built',
    component: ApplicantsPage,
    screenshot: 'screenshots/listings-prospects-applicants/13-applicant-saved.png',
  },
  {
    path: '/leasing/applicants/:applicantId',
    label: 'Applicant detail',
    module: 'leasing',
    group: 'sub-tab',
    status: 'built',
    component: ApplicantDetailPage,
    screenshot: 'screenshots/listings-prospects-applicants/15-applicant-approved.png',
  },
  {
    path: '/leasing/draft-leases',
    label: 'Draft leases',
    module: 'leasing',
    group: 'flyout',
    status: 'built',
    component: DraftLeasesPage,
    screenshot: 'screenshots/draft-leases/21-draft-leases-list.png',
  },
  {
    path: '/leasing/draft-leases/add',
    label: 'Add lease',
    module: 'leasing',
    group: 'sub-tab',
    status: 'built',
    component: AddLeasePage,
    screenshot: 'screenshots/draft-leases/20-draft-review.png',
  },
  {
    path: '/leasing/lease-renewals',
    label: 'Lease renewals',
    module: 'leasing',
    group: 'flyout',
    status: 'built',
    component: LeaseManagementPage,
    screenshot: 'screenshots/lease-management/01-renewals.png',
  },
  {
    path: '/leasing/management',
    label: 'Leasing',
    module: 'leasing',
    group: 'flyout',
    status: 'built',
    component: LeaseManagementPage,
    screenshot: 'screenshots/lease-management/23-move-outs-after-reload.png',
  },
  {
    path: '/rentals/leases/:leaseId/financials/charges/new',
    label: 'Enter charge',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: EnterChargePage,
    screenshot: 'screenshots/tenant-payment/00-rent-charge-before-save.jpg',
  },
  {
    path: '/rentals/leases/:leaseId/financials/payments/new',
    label: 'Receive payment',
    module: 'rentals',
    group: 'sub-tab',
    status: 'built',
    component: ReceivePaymentPage,
    screenshot: 'screenshots/tenant-payment/02-receipt-before-save.jpg',
  },

  // Accounting built flyout + sub-routes
  {
    path: '/accounting/banking',
    label: 'Banking',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: BankingPage,
    screenshot: 'screenshots/08-banking.jpg',
  },
  {
    path: '/accounting/bills',
    label: 'Bills',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: BillsIndexRedirect,
    screenshot: 'screenshots/paid-bill/03-both-unpaid.jpg',
  },
  {
    path: '/accounting/bills/unpaid',
    label: 'Unpaid bills',
    module: 'accounting',
    group: 'sub-tab',
    status: 'built',
    component: BillsPage,
    screenshot: 'screenshots/paid-bill/03-both-unpaid.jpg',
  },
  {
    path: '/accounting/bills/pay-by-check',
    label: 'Pay bills by check',
    module: 'accounting',
    group: 'sub-tab',
    status: 'built',
    component: PayBillsByCheckPage,
    screenshot: 'screenshots/paid-bill/04-select-only-mc101.jpg',
  },
  {
    path: '/accounting/banking/:accountId/transactions',
    label: 'Bank account transactions',
    module: 'accounting',
    group: 'sub-tab',
    status: 'built',
    component: BankAccountTransactionsPage,
    screenshot: 'screenshots/priority/26-full-banking-transactions.jpg',
  },
  {
    path: '/accounting/banking/:accountId/reconciliations',
    label: 'Bank account reconciliations',
    module: 'accounting',
    group: 'sub-tab',
    status: 'built',
    component: BankAccountReconciliationsPage,
    screenshot: 'screenshots/manual-reconciliation/03-cleared.jpg',
  },
  {
    path: '/accounting/financials',
    label: 'Financials',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: AccountingFinancialsRoute,
  },
  {
    path: '/accounting/general-ledger',
    label: 'General ledger',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: GeneralLedgerPage,
  },
  {
    path: '/accounting/recurring-transactions',
    label: 'Recurring transactions',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: AccountingRecurringRoute,
  },
  {
    path: '/accounting/eft-approvals',
    label: 'EFT approvals',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: AccountingEftApprovalsRoute,
  },
  {
    path: '/accounting/budgets',
    label: 'Budgets',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: AccountingBudgetsRoute,
  },
  {
    path: '/accounting/chart-of-accounts',
    label: 'Chart of accounts',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: ChartOfAccountsPage,
  },
  {
    path: '/accounting/company-financials',
    label: 'Company financials',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: AccountingCompanyFinancialsRoute,
  },
  {
    path: '/accounting/1099-tax-filings',
    label: '1099 tax filings',
    module: 'accounting',
    group: 'flyout',
    status: 'built',
    component: Accounting1099TaxFilingsRoute,
  },

  // Reports built & placeholder sub-routes
  {
    path: '/reports/batched',
    label: 'Batched reports',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: ReportsCatalogPage,
    screenshot: 'screenshots/owner-packet/03-batched-reports.jpg',
  },
  {
    path: '/reports/settings',
    label: 'Report settings',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: ReportSettingsPage,
    screenshot: 'screenshots/reports-settings/05-report-settings-defaults.png',
  },
  {
    path: '/reports/rent-roll',
    label: 'Rent roll report',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: RentRollReportPage,
    screenshot: 'screenshots/priority/22-full-rent-roll-details.jpg',
  },
  {
    path: '/reports/income-statement-detailed',
    label: 'Income statement detailed',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: IncomeStatementDetailedReportPage,
    screenshot: 'screenshots/november-close/03-pl-cash-summary.jpg',
  },
  {
    path: '/reports/income-statement-by-unit',
    label: 'Income statement by unit',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: IncomeStatementByUnitReportPage,
    screenshot: 'screenshots/november-close/12-unit-repairs-cash.jpg',
  },
  {
    path: '/reports/balance-sheet',
    label: 'Balance sheet',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: BalanceSheetReportPage,
    screenshot: 'screenshots/november-close/09-balance-sheet-accrual.jpg',
  },
  {
    path: '/reports/cash-flow-statement',
    label: 'Cash flow statement',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: CashFlowReportPage,
    screenshot: 'screenshots/priority/34-full-cash-result.jpg',
  },
  {
    path: '/reports/rental-owner-statement',
    label: 'Rental owner statement',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: RentalOwnerStatementReportPage,
    screenshot: 'screenshots/owner-packet/01-owner-statement.jpg',
  },
  {
    path: '/reports/cash-flow-statement-consolidated',
    label: 'Cash flow statement consolidated',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: CashFlowConsolidatedReportPage,
  },
  {
    path: '/reports/unpaid-bills-by-property',
    label: 'Unpaid bills by property',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: UnpaidBillsReportPage,
    screenshot: 'screenshots/property-aging/both-summary.jpg',
  },
  {
    path: '/reports/unpaid-bills-by-vendor',
    label: 'Unpaid bills by vendor',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: UnpaidBillsByVendorReportPage,
  },
  {
    path: '/reports/delinquent-tenants',
    label: 'Delinquent tenants',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: DelinquentTenantsReportPage,
    screenshot: 'screenshots/tenant-payment/09-aging-result.jpg',
  },
  {
    path: '/reports/open-tasks',
    label: 'Open tasks',
    module: 'reports',
    group: 'sub-tab',
    status: 'built',
    component: OpenTasksReportPage,
    screenshot: 'screenshots/reports-settings/04-open-tasks-juniper-result.png',
  },

  // Maintenance built routes (Phase 5)
  {
    path: '/maintenance/vendors',
    label: 'Vendors',
    module: 'maintenance',
    group: 'flyout',
    status: 'built',
    component: VendorsPage,
    screenshot: 'screenshots/maintenance-save/12-fictional-vendor-before-save.png',
  },
  {
    path: '/maintenance/vendors/new',
    label: 'Add vendor',
    module: 'maintenance',
    group: 'sub-tab',
    status: 'built',
    component: AddVendorPage,
    screenshot: 'screenshots/maintenance-save/12-fictional-vendor-before-save.png',
  },
  {
    path: '/maintenance/vendors/:vendorId',
    label: 'Vendor summary',
    module: 'maintenance',
    group: 'sub-tab',
    status: 'built',
    component: VendorDetailPage,
  },
  {
    path: '/maintenance/work-orders',
    label: 'Work orders',
    module: 'maintenance',
    group: 'flyout',
    status: 'built',
    component: WorkOrdersPage,
    screenshot: 'screenshots/maintenance-intake/11-work-orders-entry.png',
  },
  {
    path: '/maintenance/work-orders/add',
    label: 'Add work order',
    module: 'maintenance',
    group: 'sub-tab',
    status: 'built',
    component: AddWorkOrderPage,
    screenshot: 'screenshots/maintenance-save/11-linked-order-inherited.png',
  },
  {
    path: '/maintenance/work-orders/:workOrderId',
    label: 'Work order summary',
    module: 'maintenance',
    group: 'sub-tab',
    status: 'built',
    component: WorkOrderDetailPage,
    screenshot: 'screenshots/maintenance-save/18-order-reloaded.png',
  },
  {
    path: '/maintenance/property-inspections',
    label: 'Property inspections',
    module: 'maintenance',
    group: 'flyout',
    status: 'built',
    component: PropertyInspectionsPreviewRoute,
  },
  {
    path: '/maintenance/inventory-and-assets',
    label: 'Inventory and assets',
    module: 'maintenance',
    group: 'flyout',
    status: 'built',
    component: InventoryAssetsPreviewRoute,
  },

  // Tasks & Projects built routes (Phase 5 — static paths BEFORE /tasks/:taskId)
  {
    path: '/tasks/incoming-requests',
    label: 'Incoming requests',
    module: 'tasks',
    group: 'flyout',
    status: 'built',
    component: IncomingRequestsRoute,
    screenshot: 'screenshots/maintenance-save/07-incoming-saved.png',
  },
  {
    path: '/tasks/my-tasks',
    label: 'My tasks',
    module: 'tasks',
    group: 'flyout',
    status: 'built',
    component: MyTasksRoute,
  },
  {
    path: '/tasks/all',
    label: 'All tasks',
    module: 'tasks',
    group: 'flyout',
    status: 'built',
    component: AllTasksRoute,
    screenshot: 'screenshots/maintenance-save/08-all-tasks-saved.png',
  },
  {
    path: '/tasks/recurring-tasks',
    label: 'Recurring tasks',
    module: 'tasks',
    group: 'flyout',
    status: 'built',
    component: RecurringTasksPage,
  },
  {
    path: '/tasks/all-projects',
    label: 'All projects',
    module: 'tasks',
    group: 'flyout',
    status: 'built',
    component: ProjectsPage,
    screenshot: 'screenshots/task-project-calendar/06-project-empty.png',
  },
  {
    path: '/tasks/all-projects/new',
    label: 'Create project',
    module: 'tasks',
    group: 'sub-tab',
    status: 'built',
    component: CreateProjectPage,
    screenshot: 'screenshots/task-project-calendar/07-project-linked-before-save.png',
  },
  {
    path: '/tasks/all-projects/:projectId',
    label: 'Project detail',
    module: 'tasks',
    group: 'sub-tab',
    status: 'built',
    component: ProjectDetailPage,
    screenshot: 'screenshots/task-project-calendar/12-project-after-reload.png',
  },
  {
    path: '/tasks/add/to-do',
    label: 'Add to do',
    module: 'tasks',
    group: 'sub-tab',
    status: 'built',
    component: AddToDoRoute,
    screenshot: 'screenshots/task-project-calendar/01-task-ready.png',
  },
  {
    path: '/tasks/add/resident-request',
    label: 'Add resident request',
    module: 'tasks',
    group: 'sub-tab',
    status: 'built',
    component: AddResidentRequestRoute,
    screenshot: 'screenshots/maintenance-intake/06-resident-blocker.png',
  },
  {
    path: '/tasks/add/rental-owner-request',
    label: 'Add rental owner request',
    module: 'tasks',
    group: 'sub-tab',
    status: 'built',
    component: AddRentalOwnerRequestRoute,
  },
  {
    path: '/tasks/add/contact-request',
    label: 'Add contact request',
    module: 'tasks',
    group: 'sub-tab',
    status: 'built',
    component: AddContactRequestRoute,
    screenshot: 'screenshots/maintenance-save/05-contact-assignment-ready.png',
  },
  {
    path: '/tasks/:taskId',
    label: 'Task detail',
    module: 'tasks',
    group: 'sub-tab',
    status: 'built',
    component: TaskDetailPage,
    screenshot: 'screenshots/task-project-calendar/13-task-after-project.png',
  },

  // Calendars built route (Phase 5 separation)
  {
    path: '/calendars/community-calendar',
    label: 'Community calendar',
    module: 'calendars',
    group: 'flyout',
    status: 'built',
    component: CommunityCalendarPage,
    screenshot: 'screenshots/task-project-calendar/09-calendar-after-task-reload.png',
  },

  // Rental Owner Portal (Lessons 8 & 19)
  {
    path: '/owner-portal',
    label: 'Rental Owner Portal',
    module: 'owner-portal',
    group: 'sub-tab',
    status: 'built',
    component: OwnerPortalRedirect,
    screenshot: 'screenshots/role-views/08-owner-financials.png',
  },
  {
    path: '/owner-portal/:section',
    label: 'Rental Owner Portal',
    module: 'owner-portal',
    group: 'sub-tab',
    status: 'built',
    component: OwnerPortalPage,
    screenshot: 'screenshots/role-views/09-owner-documents.png',
  },

  // Resident Center (Lesson 19)
  {
    path: '/resident-center',
    label: 'Resident Center',
    module: 'resident-center',
    group: 'sub-tab',
    status: 'built',
    component: ResidentCenterIndexRedirect,
    screenshot: 'screenshots/role-views/05-resident-home.png',
  },
  {
    path: '/resident-center/:section',
    label: 'Resident Center',
    module: 'resident-center',
    group: 'sub-tab',
    status: 'built',
    component: ResidentCenterPage,
    screenshot: 'screenshots/role-views/06-resident-payment-history.png',
  },

  // Bottom sidebar utility routes, Settings & Billing (Phase 6)
  {
    path: '/help-support',
    label: 'Help & Support',
    module: 'utility',
    status: 'built',
    component: HelpSupportRoute,
  },
  {
    path: '/help-support/:topic',
    label: 'Help & Support',
    module: 'utility',
    status: 'built',
    component: HelpSupportRoute,
  },
  {
    path: '/settings',
    label: 'Settings',
    module: 'settings',
    status: 'built',
    component: SettingsIndexRedirect,
  },
  {
    path: '/settings/application-settings',
    label: 'Application settings',
    module: 'settings',
    group: 'flyout',
    status: 'built',
    component: SettingsAppRoute,
  },
  {
    path: '/settings/custom-fields',
    label: 'Custom fields',
    module: 'settings',
    group: 'flyout',
    status: 'built',
    component: SettingsCustomFieldsRoute,
  },
  {
    path: '/settings/workflows',
    label: 'Workflows',
    module: 'settings',
    group: 'flyout',
    status: 'built',
    component: SettingsWorkflowsRoute,
  },
  {
    path: '/settings/users',
    label: 'Users',
    module: 'settings',
    group: 'flyout',
    status: 'built',
    component: SettingsUsersRoute,
  },
  {
    path: '/settings/user-roles',
    label: 'User roles',
    module: 'settings',
    group: 'flyout',
    status: 'built',
    component: SettingsUserRolesRoute,
  },
  {
    path: '/settings/account-and-billing',
    label: 'Account and billing',
    module: 'settings',
    group: 'flyout',
    status: 'built',
    component: SettingsAccountBillingRoute,
  },
  {
    path: '/settings/import-data',
    label: 'Import data',
    module: 'settings',
    group: 'flyout',
    status: 'built',
    component: SettingsImportDataRoute,
  },
  {
    path: '/settings/export-data',
    label: 'Export data',
    module: 'settings',
    group: 'flyout',
    status: 'built',
    component: SettingsExportDataRoute,
  },
  {
    path: '/account',
    label: 'Account',
    module: 'account',
    status: 'built',
    component: AccountIndexRedirect,
  },
  {
    path: '/account/my-settings',
    label: 'My settings',
    module: 'account',
    group: 'flyout',
    status: 'built',
    component: AccountMySettingsRoute,
  },
  {
    path: '/account/sign-out',
    label: 'Sign out',
    module: 'account',
    group: 'flyout',
    status: 'built',
    component: AccountSignOutRoute,
  },
  {
    path: '/billing',
    label: 'Billing',
    module: 'utility',
    status: 'built',
    component: BillingPage,
  },
  {
    path: '/task-mode',
    label: "Pam's Accounting Task Mode",
    module: 'task-mode',
    status: 'built',
    component: TaskModeHubPage,
  },
];

// Automatically register every submenu/shortcut destination from NAVIGATION_MENUS
// that is not already covered by a built route (deduplicated by clean pathname).
const existingPaths = new Set(builtEntries.map((entry) => entry.path));
const menuPlaceholderEntries: ScreenEntry[] = [];

for (const [moduleId, items] of Object.entries(NAVIGATION_MENUS)) {
  for (const item of items) {
    if (item.isWorkingShortcut) continue;
    const cleanPath = item.path.split('?')[0];
    if (existingPaths.has(cleanPath)) continue;
    existingPaths.add(cleanPath);

    const isOfflineNotice = item.plannedPhase === 'Training Notice';
    menuPlaceholderEntries.push({
      path: cleanPath,
      label: item.label,
      module: moduleId,
      group: 'flyout',
      status: 'placeholder',
      component: makePlaceholder(
        item.label,
        item.plannedPhase,
        isOfflineNotice
          ? 'External links, support tickets, and account sign-out are disabled in this independent staff training simulator.'
          : undefined
      ),
    });
  }
}

export const screenRegistry: ScreenEntry[] = [...builtEntries, ...menuPlaceholderEntries];
