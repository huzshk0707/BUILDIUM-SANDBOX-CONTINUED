import type { ReportSettingsState, SeedData, StaffMember, StaffRole } from '../types/domain';
import { propertiesSeed } from './properties';
import { rentalOwnersSeed } from './rentalOwners';
import { unitsSeed } from './units';
import { tenantsSeed } from './tenants';
import { leasesSeed } from './leases';
import { undepositedPayments } from './undepositedPayments';
import { bankAccounts } from './bankAccounts';
import { bankTransactions } from './bankTransactions';
import { reconciliations } from './reconciliations';
import { vendors } from './vendors';
import { vendorBills } from './vendorBills';
import { cashFlowRecords } from './cashFlowRecords';
import { reportCatalog } from './reportCatalog';

export const DEFAULT_REPORT_SETTINGS: ReportSettingsState = {
  mode: 'account',
  accountName: 'Buildium Training Sandbox',
  lines: ['Buildium Training Sandbox', '', '', '', ''],
  showLogo: true,
  lastSavedAt: null,
};

export const DEFAULT_STAFF_MEMBERS: StaffMember[] = [
  {
    id: 'staff-training',
    name: 'Training Staff',
    role: 'Administrator',
    isCurrentUser: true,
    isActive: true,
    isImportedAlias: false,
    verificationStatus: 'verified-fictional-staff',
  },
  {
    id: 'staff-maintenance',
    name: 'Maintenance Lead',
    role: 'Maintenance Manager',
    isCurrentUser: false,
    isActive: true,
    isImportedAlias: false,
    verificationStatus: 'verified-fictional-staff',
  },
];

export const DEFAULT_STAFF_ROLES: StaffRole[] = [
  {
    id: 'role-admin',
    name: 'Administrator',
    displayedUsers: 1,
    permissionSummary: 'Has access to all application features (role not editable)',
  },
  {
    id: 'role-maintenance',
    name: 'Maintenance Manager',
    displayedUsers: 1,
    permissionSummary: 'Tasks only',
  },
];

export const seedData: SeedData = {
  properties: propertiesSeed,
  rentalOwners: rentalOwnersSeed,
  units: unitsSeed,
  tenants: tenantsSeed,
  leases: leasesSeed,
  undepositedPayments,
  bankAccounts,
  bankTransactions,
  bankDeposits: [],
  reconciliations,
  vendors,
  vendorBills,
  cashFlowRecords,
  reportCatalog,
  propertyGroups: [],
  batchedReports: [],
  sharedOwnerFiles: [],
  reportSettings: DEFAULT_REPORT_SETTINGS,
  propertyNotes: [],
  propertyFiles: [],
  prospects: [],
  propertyRequests: [],
  applicants: [],
  renewalOffers: [],
  moveOutRecords: [],
  vacancyComments: [],
  staffMembers: DEFAULT_STAFF_MEMBERS,
  staffRoles: DEFAULT_STAFF_ROLES,
  tasks: [],
  workOrders: [],
  projects: [],
  taskProjectLinks: [],
  calendarEvents: [],
  emailDrafts: [],
  announcements: [],
  residentCenterContacts: [],
  paymentCouponFixtures: [],
  configurationObservations: [],
};

export function createSeedSnapshot(): SeedData {
  return structuredClone(seedData);
}
