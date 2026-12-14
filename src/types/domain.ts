export interface Property {
  id: string;
  name: string;
  ownerName: string;
  ownerId?: string;
  propertyType?: string;
  propertySubType?: 'Single-Family' | 'Multi-Family' | 'Condo/Townhome' | 'Commercial';
  managerName?: string;
  streetAddress?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  address?: string;
  yearBuilt?: string;
  listingDescription?: string;
  listingAmenities?: string[];
  propertyReserve?: number;
  isActive: boolean;
  defaultBankAccountId?: string;
  operatingBankAccountId?: string;
  depositTrustBankAccountId?: string;
}

export interface PropertyNote {
  id: string;
  propertyId: string;
  unitId?: string;
  leaseId?: string;
  tenantId?: string;
  body: string;
  author: string;
  createdAt: string;
}

export type FileLocationType = 'Rental' | 'Account' | 'Rental owner' | 'Tenant';

export interface PropertyFile {
  id: string;
  propertyId: string | null;
  unitId?: string;
  locationType?: FileLocationType;
  fileName: string;
  title?: string;
  description?: string;
  category: string;
  sharing?: string;
  sharedWithOwners?: boolean;
  sharedWithTenants?: boolean;
  sizeBytes?: number;
  sizeLabel: string;
  sha256?: string;
  artifactId?: string;
  /** True for metadata-only rows imported from sanitized CSV snapshots where raw bytes are absent */
  isMetadataOnlySnapshot?: boolean;
  uploadedBy: string;
  uploadedAt: string;
  updatedAt?: string;
  updatedBy?: string;
  mimeType?: string;
}

export interface RentalOwner {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  companyName?: string;
  propertyIds: string[];
  isActive: boolean;
}

export type UnitListingStatus = 'Unlisted' | 'Listed';

export interface Unit {
  id: string;
  label: string;
  bedBath: string;
  bedrooms?: string;
  bathrooms?: string;
  squareFeet?: number | null;
  streetAddress?: string;
  address?: string;
  occupancyStatus?: 'Vacant' | 'Occupied' | 'Unknown';
  listingStatus?: UnitListingStatus;
  /** Independent unit-level listing rent (may differ from marketRent and active Lease.rentAmount) */
  listingRent?: number | null;
  listingDescription?: string;
  listingAmenities?: string[];
  listedAt?: string | null;
  marketRent: number | null;
  propertyId: string;
}

export interface Tenant {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  status: 'Active' | 'Future' | 'Past';
  residentCenterStatus?: 'Not invited' | 'Invited' | 'Active';
  movingOut?: boolean;
  moveOutDate?: string | null;
  noticeGivenDate?: string | null;
  phone?: string;
  mobilePhone?: string;
  email?: string;
  alternateEmail?: string;
  dateOfBirth?: string;
  emergencyContactName?: string;
  emergencyContactRelation?: string;
  emergencyContactPhone?: string;
  emergencyContactEmail?: string;
  rentersInsuranceProvider?: string;
  rentersInsurancePolicyNumber?: string;
  searchAliases?: string[];
}

export type LeaseStatus = 'Active' | 'Future' | 'Past' | 'Draft';
export type LeaseType = 'Fixed' | 'Fixed w/rollover' | 'At will' | 'Unknown';
export type LeaseSignatureStatus = 'Signed' | 'Unsigned' | 'Unknown';
export type LeaseESignatureStatus = 'Not sent' | 'Sent' | 'Signed' | 'Unknown';
export type LeaseExecutionStatus = 'Executed' | 'Not executed' | 'Unknown';

export type PaymentMethod = 'Check' | 'Cash' | 'Money Order' | 'EFT';

export interface LedgerAllocation {
  accountId: string;
  accountName: string;
  amount: number;
}

export interface ChargeAllocationLink {
  chargeId: string;
  amount: number;
  accountId: string;
  accountName: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  type: 'charge' | 'payment';
  /** Optional explicit entry kind distinguishing tenant credits from cash/check payments */
  entryKind?: 'charge' | 'payment' | 'credit';
  accountName?: string;
  statusLabel: string;
  memo: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  checkNumber?: string;
  receivedFrom?: string;
  allocations: LedgerAllocation[];
  /** Explicit charge-level AR allocation links for payments and credits */
  chargeAllocations?: ChargeAllocationLink[];
  /** Unapplied portion of a payment or credit held on the lease until future charges exist */
  unappliedAmount?: number;
  /** Optional idempotency token preventing duplicate payment posting */
  idempotencyKey?: string;
  depositId?: string | null;
}

export type LeaseTransaction = LedgerEntry;

export interface UndepositedPayment {
  id: string;
  leaseId: string;
  date: string;
  method: PaymentMethod;
  amount: number;
  memo: string;
  depositId: string | null;
}

export interface LeaseParticipantRef {
  kind: 'tenant' | 'applicant' | 'cosigner';
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

export interface Lease {
  id: string;
  displayName: string;
  status: LeaseStatus;
  leaseType: LeaseType;
  startDate: string;
  endDate: string;
  daysLeft: number | null;
  /** Lease contractual recurring rent (null when unknown in imported observations; independent of Unit.marketRent and Unit.listingRent) */
  rentAmount: number | null;
  securityDeposit?: number;
  signatureStatus?: LeaseSignatureStatus;
  eSignatureStatus?: LeaseESignatureStatus;
  leaseExecutionStatus?: LeaseExecutionStatus;
  autoMoveOutAtEnd?: boolean;
  evictionPending?: boolean;
  comments?: string;
  createdAt?: string;
  propertyId: string;
  unitId: string;
  tenantIds: string[];
  /** Explicit linked applicant IDs (never matched by display name) */
  applicantIds?: string[];
  /** Explicit linked cosigner IDs */
  cosignerIds?: string[];
  /** Authoritative participant references preserved when reopening draft leases */
  participants?: LeaseParticipantRef[];
  /** Observed draft party label when source snapshot has no verified applicant link */
  unlinkedDraftPartyLabel?: string;
  /** True for non-fabricated historical snapshot observations */
  isImportedObservation?: boolean;
  ledgerEntries: LedgerEntry[];
}

export interface Prospect {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email?: string;
  phone?: string;
  leadSource?: string;
  notes?: string;
  createdAt: string;
}

export interface PropertyRequest {
  id: string;
  prospectId: string;
  status: 'New' | 'Contacted' | 'Showing scheduled' | 'Application sent' | 'Closed';
  propertyId: string | null;
  unitId: string | null;
  moveInDate?: string;
  maxRent?: number | null;
  notes?: string;
  createdAt: string;
}

export type ApplicantDecisionStatus = 'Undecided' | 'Approved' | 'Rejected' | 'Deferred';
export type ApplicantApplicationStatus = 'Not started' | 'In progress' | 'Submitted' | 'Manual';

export interface Applicant {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email?: string;
  phone?: string;
  propertyId: string;
  unitId: string;
  decisionStatus: ApplicantDecisionStatus;
  applicationStatus: ApplicantApplicationStatus;
  onlineApplicationInviteSent: boolean;
  manualApplicationAcknowledged?: boolean;
  screeningStatus: 'Not requested' | 'Manual acknowledgement recorded';
  moveInDate?: string;
  notes?: string;
  createdAt: string;
}

/** Observed Buildium trial offer statuses (PR #13 screenshots 08 & 10) */
export type RenewalOfferStatus =
  | 'Waiting response'
  | 'Not sent'
  | 'Review needed'
  | 'Accepted'
  | 'Declined';

export interface RenewalOfferOption {
  id: string;
  label: string;
  leaseType: LeaseType;
  durationMonths: number | null;
  startDate: string;
  endDate: string;
  rentAmount: number;
}

export interface RenewalOffer {
  id: string;
  leaseId: string;
  propertyId: string;
  unitId: string;
  status: RenewalOfferStatus;
  offerExpirationDate: string | null;
  createdAt: string;
  updatedAt?: string;
  comments?: string;
  offers: RenewalOfferOption[];
  selectedOfferId?: string | null;
  /** True only when a separate explicit Renew Lease conversion completes (PR #13 semantics) */
  movedToAcceptedOffersQueue?: boolean;
  isImportedObservation?: boolean;
}

export interface MoveOutRecord {
  id: string;
  leaseId: string;
  propertyId: string;
  unitId: string;
  tenantIds: string[];
  status: 'Notice given' | 'Moved out';
  noticeGivenDate: string;
  moveOutDate: string;
  reason?: string;
  /** PR #14 observed readback: Move outs list leaves Comments blank unless added via queue row */
  queueComments?: string;
  submissionNote?: string;
  createdAt: string;
}

export interface VacancyComment {
  unitId: string;
  comment: string;
  updatedAt: string;
}

export interface BankAccount {
  id: string;
  name: string;
  accountType: 'Checking' | 'Savings';
  maskedNumber?: string;
  propertyIds: string[];
  isActive: boolean;
  isUnlinkedTrainingAccount?: boolean;
}

export interface BankTransaction {
  id: string;
  bankAccountId: string;
  propertyId?: string;
  scope?: 'property' | 'company';
  offsetAccount?: string;
  date: string;
  num: string;
  paidBy: string;
  paidTo: string;
  memo: string;
  paymentAmount?: number | null;
  depositAmount?: number | null;
  cleared: boolean;
  isReconciled?: boolean;
  reconciliationId?: string | null;
  linkedDepositId?: string;
  linkedBillId?: string;
}

export interface OtherDepositItem {
  id: string;
  description: string;
  amount: number;
}

export interface BankDeposit {
  id: string;
  bankAccountId: string;
  date: string;
  memo: string;
  printDepositSlips?: boolean;
  paymentTransactionIds: string[];
  otherItems?: OtherDepositItem[];
  totalAmount: number;
}

export interface ReconciliationRecord {
  id: string;
  bankAccountId: string;
  statementEndingDate: string;
  statementEndingBalance: number;
  fileCount: number;
  beginningBalance?: number;
  clearedChecksTotal?: number;
  clearedDepositsTotal?: number;
  unclearedChecksTotal?: number;
  unclearedDepositsTotal?: number;
  bookBalance?: number;
  clearedTransactionIds?: string[];
  unclearedTransactionIds?: string[];
  completedAt?: string;
  /** True for imported reconciliation observations lacking opening/cleared breakdown */
  isImportedObservation?: boolean;
}

export interface Vendor {
  id: string;
  name: string;
  isActive: boolean;
  isCompany?: boolean;
  companyName?: string;
  firstName?: string;
  lastName?: string;
  category?: string;
  primaryEmail?: string;
  primaryPhone?: string;
  insuranceStatus?: 'Active' | 'Missing';
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  insuranceExpirationDate?: string;
  notes?: string;
  preferredPropertyIds?: string[];
  isImportedObservation?: boolean;
}

export interface BillLineItem {
  id: string;
  propertyId: string;
  unitId: string;
  accountId: string;
  description: string;
  amount: number;
}

export interface BillPaymentAllocation {
  lineItemId: string;
  propertyId: string;
  unitId: string;
  accountId: string;
  amount: number;
}

export interface VendorBillPayment {
  id: string;
  billId: string;
  date: string;
  amount: number;
  bankAccountId: string;
  checkNumber?: string;
  bankTransactionId: string;
  memo?: string;
  allocations?: BillPaymentAllocation[];
}

export interface BillAttachment {
  id: string;
  billId: string;
  artifactId: string;
  environmentId: string;
  fileName: string;
  title?: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  sha256: string;
  propertyId?: string | null;
  unitId?: string | null;
  uploadedAt: string;
  uploadedBy: string;
}

export interface VendorBill {
  id: string;
  date: string;
  dueDate: string;
  vendorId: string;
  referenceNumber: string;
  memo: string;
  applyMarkups: boolean;
  status: 'Overdue' | 'Due' | 'Partially paid' | 'Paid';
  hasAlert: boolean;
  lineItems: BillLineItem[];
  totalAmount: number;
  payments?: VendorBillPayment[];
  paidDate?: string;
  paidBankAccountId?: string;
  paidCheckNumber?: string;
  paidTransactionId?: string;
  /** Durable bill-level file attachments stored in IndexedDB with SHA-256 verification */
  attachments?: BillAttachment[];
  /** True when imported from a source observation without verified bill date / property / GL account allocation */
  isIncompleteObservation?: boolean;
  /** Original displayed status from source CSV (e.g. 'Unpaid', 'Paid') */
  sourceObservationStatus?: string;
  billDateUnknown?: boolean;
  propertyAccountUnknown?: boolean;
}

export interface PropertyGroup {
  id: string;
  name: string;
  propertyIds: string[];
  isPrivate: boolean;
}

export interface BatchedReportAttachment {
  id: string;
  name: string;
  placement: 'beginning' | 'end';
  propertyId: string;
  kind: 'mc101-invoice' | 'custom';
  artifactId?: string;
  mimeType?: string;
  sizeBytes?: number;
  pageCount?: number;
  summary?: string;
}

export interface BatchedPerReportFilter {
  dateRange: 'Last Month' | 'This Month' | 'Custom';
  fromDate: string;
  toDate: string;
  basis: 'Cash' | 'Accrual';
  includeTransactionDetails: boolean;
  displayBy?: 'Date' | 'Additions and subtractions';
  reportMessage?: string;
}

export interface ImmutablePdfPageSnapshot {
  title: string;
  subtitle?: string;
  headerCompany: string;
  lines: string[];
  footerNote?: string;
  isEmbeddedAttachment?: boolean;
  attachmentName?: string;
}

export interface BatchedPropertyArtifact {
  propertyId: string;
  propertyName: string;
  pdfArtifactId: string;
  fileName: string;
  pageCount: number;
  sha256: string;
  sizeBytes: number;
  reportSlugs: string[];
  attachmentNames: string[];
  previewPages: ImmutablePdfPageSnapshot[];
}

export interface BatchedReportItem {
  id: string;
  createdAt: string;
  sharedAt: string | null;
  sharedOwnerIds: string[];
  entityType: 'Rental properties' | 'Rental owners';
  propertyIds: string[];
  reportSlugs: string[];
  fromDate: string;
  toDate: string;
  basis: 'Cash' | 'Accrual';
  includeTransactionDetails: boolean;
  reportConfigs?: Record<string, BatchedPerReportFilter>;
  attachments: BatchedReportAttachment[];
  exportMode: 'consolidated' | 'separate';
  status: 'Ready';
  expiresLabel: string;
  fileName: string;
  pageCount: number;
  pdfArtifactId?: string;
  zipArtifactId?: string;
  pdfSha256?: string;
  zipSha256?: string;
  sizeBytes?: number;
  propertyArtifacts?: Record<string, BatchedPropertyArtifact>;
}

export interface SharedOwnerFile {
  id: string;
  ownerId: string;
  propertyId: string;
  authorizedPropertyIds?: string[];
  batchId: string;
  artifactId?: string;
  sha256?: string;
  fileName: string;
  category: 'Shared Reports';
  uploadedAt: string;
  sizeLabel: string;
  pageCount: number;
  previewPages?: ImmutablePdfPageSnapshot[];
  isStaffOnly?: boolean;
}

export interface ReportSettingsState {
  mode: 'account' | 'custom';
  accountName: string;
  lines: [string, string, string, string, string];
  showLogo: boolean;
  lastSavedAt: string | null;
}

export type PortalRole = 'staff' | 'owner' | 'resident';

export interface CashFlowPeriodRecord {
  id: string;
  propertyId: string;
  unitIds: string[];
  periodLabel: string;
  fromDate: string;
  toDate: string;
  basis: 'Cash' | 'Accrual';
  netIncome: number;
  cashPeriodStart: number;
  cashPeriodEnd: number;
}

export interface ReportCatalogItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  category:
    | 'Financial'
    | 'Rental'
    | 'Property'
    | 'Transaction'
    | 'Compliance'
    | 'Task'
    | 'Administrative';
  isFavorite: boolean;
  isImplemented: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  role?: string;
  email?: string;
  isCurrentUser?: boolean;
  isActive: boolean;
  /** True for sanitized staff-identity-aliases.csv rows whose active/role status is unverified */
  isImportedAlias?: boolean;
  verificationStatus?: 'verified-fictional-staff' | 'alias-observation';
}

export interface StaffRole {
  id: string;
  name: string;
  displayedUsers?: number;
  permissionSummary?: string;
  permissionSummaryUnknown?: boolean;
}

export type TaskType =
  | 'To do'
  | 'Resident request'
  | 'Rental owner request'
  | 'Contact request'
  | 'Unknown';

export type TaskStatus = 'New' | 'In progress' | 'Deferred' | 'Completed' | 'Closed' | 'Unknown';
export type TaskPriority = 'Low' | 'Normal' | 'High' | 'Unknown';

export interface TaskComment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  trainingReference?: string;
  subject: string;
  description?: string;
  taskType: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  rawObservedTaskType?: string;
  rawObservedStatus?: string;
  rawObservedPriority?: string;
  category: string;
  subcategory?: string;
  propertyId: string | null;
  unitId: string | null;
  assigneeId: string | null;
  /** Explicit Incoming Requests queue membership — NEVER auto-derived from taskType */
  inIncomingQueue: boolean;
  requesterType?: 'resident' | 'owner' | 'contact' | 'staff';
  requesterId?: string | null;
  requesterName?: string;
  requesterEmail?: string;
  requesterPhone?: string;
  createdDate: string;
  dueDate: string | null;
  lastUpdatedDate?: string;
  estimatedAmount?: number | null;
  staffNotificationDisclosed?: boolean;
  comments: TaskComment[];
  isImportedObservation?: boolean;
}

export type WorkOrderStatus = 'New' | 'In progress' | 'Completed' | 'Cancelled' | 'Unknown';

export interface WorkOrderItem {
  id: string;
  taskId: string;
  trainingReference?: string;
  propertyId: string | null;
  unitId: string | null;
  vendorId: string;
  assigneeId: string | null;
  subject: string;
  workToBePerformed?: string;
  vendorNotes?: string;
  entryAllowed?: 'Yes' | 'No' | 'Unknown';
  entryNotes?: string;
  entryContactName?: string;
  entryContactPhone?: string;
  status: WorkOrderStatus;
  rawObservedStatus?: string;
  rawObservedPriority?: string;
  vendorStatus?: string;
  priority: TaskPriority;
  createdDate: string;
  dueDate: string | null;
  estimatedAmount?: number | null;
  makeVendorPreferred?: boolean;
  sendWorkOrderLinkToVendor?: boolean;
  /** Separate work-order-to-work-order links (empty by default; distinct from parent taskId) */
  linkedWorkOrderIds?: string[];
  isImportedObservation?: boolean;
}

export type ProjectStatus = 'In progress' | 'Not started' | 'Completed' | 'On hold' | 'Unknown';

export interface ProjectItem {
  id: string;
  name: string;
  category: string;
  propertyId: string;
  unitId: string | null;
  status: ProjectStatus;
  rawObservedStatus?: string;
  leadStaffId: string | null;
  createdDate: string;
  dueDate: string | null;
  closedDate?: string | null;
  budget: number | null;
  description?: string;
  isImportedObservation?: boolean;
}

export interface TaskProjectLink {
  id: string;
  taskId: string;
  projectId: string;
  linkedAt?: string;
}

export interface CommunityCalendarEvent {
  id: string;
  title: string;
  date: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  allDay?: boolean;
  repeat?: string;
  location?: string;
  invitees?: string;
  propertyId: string | null;
  description?: string;
  isPreviewOnly?: boolean;
}

export type EmailRecipientCategory =
  | 'Tenants'
  | 'Rental owners'
  | 'Vendors'
  | 'Staff'
  | 'Applicants';

export interface EmailIndividualRecipient {
  id: string;
  category: EmailRecipientCategory;
  name: string;
  email?: string;
  propertyId?: string | null;
}

export interface EmailDraftAttachment {
  id: string;
  fileId: string;
  artifactId: string;
  environmentId: string;
  fileName: string;
  title?: string;
  category: string;
  locationType: FileLocationType;
  propertyId: string | null;
  sizeBytes: number;
  sizeLabel: string;
  sha256?: string;
  mimeType: string;
  source: 'buildium' | 'upload';
  /** True when the referenced Buildium PropertyFile was deleted after being attached to this draft */
  sourceDeleted?: boolean;
}

export interface EmailDraft {
  id: string;
  fromName: string;
  fromEmail: string;
  recipientPropertyIds: string[];
  individualRecipients: EmailIndividualRecipient[];
  alternateReplyTo?: string;
  bccAddresses?: string[];
  subject: string;
  templateName?: string;
  body: string;
  attachments: EmailDraftAttachment[];
  createdBy: string;
  createdAt: string;
  lastEdited: string;
  status: 'Draft';
  /** True for sanitized Portfolio 2026 email-drafts.csv observations where content/recipients are redacted */
  isImportedObservation?: boolean;
  recipientSelectionNote?: string;
  attachmentsObservationNote?: string;
}

export interface EmailComposerSession {
  isOpen: boolean;
  isMinimized: boolean;
  isFullScreen: boolean;
  draftId: string | null;
}

export interface ImportedAnnouncementObservation {
  id: string;
  displayLabel: string;
  createdDate: string;
  expirationDate: string;
  status: string;
  isImportedObservation: true;
}

export interface ImportedResidentContactObservation {
  id: string;
  category: string;
  displayLabel: string;
  isImportedObservation: true;
}

export interface ImportedPaymentCouponObservation {
  id: string;
  propertyId: string | null;
  unitId: string | null;
  leaseId: string | null;
  frequency: string;
  amount: number | null;
  isImportedObservation: true;
}

export interface ImportedConfigurationObservation {
  id: string;
  area: string;
  status: string;
  observedDetail: string;
  isImportedObservation: true;
}

export interface SeedData {
  properties: Property[];
  rentalOwners: RentalOwner[];
  units: Unit[];
  tenants: Tenant[];
  leases: Lease[];
  undepositedPayments: UndepositedPayment[];
  bankAccounts: BankAccount[];
  bankTransactions: BankTransaction[];
  bankDeposits: BankDeposit[];
  reconciliations: ReconciliationRecord[];
  vendors: Vendor[];
  vendorBills: VendorBill[];
  cashFlowRecords: CashFlowPeriodRecord[];
  reportCatalog: ReportCatalogItem[];
  propertyGroups: PropertyGroup[];
  batchedReports: BatchedReportItem[];
  sharedOwnerFiles: SharedOwnerFile[];
  reportSettings: ReportSettingsState;
  propertyNotes: PropertyNote[];
  propertyFiles: PropertyFile[];
  prospects: Prospect[];
  propertyRequests: PropertyRequest[];
  applicants: Applicant[];
  renewalOffers: RenewalOffer[];
  moveOutRecords: MoveOutRecord[];
  vacancyComments: VacancyComment[];
  // Phase 5 — Maintenance, Tasks, Work Orders, Projects & Calendar Separation
  staffMembers: StaffMember[];
  staffRoles: StaffRole[];
  tasks: TaskItem[];
  workOrders: WorkOrderItem[];
  projects: ProjectItem[];
  taskProjectLinks: TaskProjectLink[];
  calendarEvents: CommunityCalendarEvent[];
  // Phase 6 — Communication, Files, eSignatures, Resident Center & Settings Observations
  emailDrafts: EmailDraft[];
  announcements: ImportedAnnouncementObservation[];
  residentCenterContacts: ImportedResidentContactObservation[];
  paymentCouponFixtures: ImportedPaymentCouponObservation[];
  configurationObservations: ImportedConfigurationObservation[];
}
