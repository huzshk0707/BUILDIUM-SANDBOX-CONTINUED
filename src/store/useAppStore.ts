import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { createSeedSnapshot, DEFAULT_REPORT_SETTINGS } from '../data/seed';
import { emitTaskActionEvidence } from '../taskMode/engine/actionEvidenceBus';
import type {
  Applicant,
  BankAccount,
  BankDeposit,
  BankTransaction,
  BatchedReportItem,
  BillAttachment,
  EmailComposerSession,
  EmailDraft,
  Lease,
  LeaseTransaction,
  MoveOutRecord,
  PortalRole,
  Property,
  PropertyFile,
  PropertyGroup,
  PropertyNote,
  PropertyRequest,
  ProjectItem,
  Prospect,
  ReconciliationRecord,
  RenewalOffer,
  RenewalOfferStatus,
  RentalOwner,
  ReportSettingsState,
  SeedData,
  SharedOwnerFile,
  TaskComment,
  TaskItem,
  TaskProjectLink,
  Tenant,
  UndepositedPayment,
  Unit,
  Vendor,
  VendorBill,
  WorkOrderItem,
} from '../types/domain';
import {
  FILE_CATEGORY_OPTIONS,
  computeFileSharingDisplay,
  createEmptyEmailDraft,
  markDeletedSourceAttachmentsInDrafts,
  upsertEmailDraftInList,
} from '../utils/emailDrafts';
import { validateLeaseProposal } from '../utils/leasingLifecycle';
import { getNextTrustBankTxNumber } from '../utils/accounting';
import {
  computeBillStatus,
  getBillPayments,
  migrateVendorBill,
  validateBillPaymentRequest,
} from '../utils/billPayments';
import {
  clearEnvironmentStorageAndArtifacts,
  getPersistedActiveEnvironmentId,
  LIVE_STORAGE_KEY,
  readRawEnvironmentJson,
  setPersistedActiveEnvironmentId,
  writeRawEnvironmentJson,
  type SandboxEnvironmentId,
} from '../utils/sandboxEnvironments';
import { importSanitizedPortfolioSnapshot } from '../utils/portfolioDatasetImporter';
import {
  validateAddProject,
  validateAddTask,
  validateAddWorkOrder,
  validateLinkTaskToProject,
  validateUpdateProject,
  validateUpdateTask,
  validateUpdateWorkOrder,
} from '../utils/operationalValidation';
import {
  attachFilesToBillRecord,
  removeAttachmentFromBillRecord,
} from '../utils/billAttachments';
import {
  validateAndBuildTenantPayment,
  type ReceiveTenantPaymentInput,
} from '../utils/arAllocation';
import {
  createCleanScenarioContext,
  LEGACY_NOVEMBER_EXERCISE_SCENARIO,
  type ScenarioAccountingContext,
} from '../utils/scenarioAccounting';

export const STORAGE_KEY = LIVE_STORAGE_KEY;

export interface PayBillsByCheckInput {
  billPayments: Array<{
    billId: string;
    payDate: string;
    amount: number;
    checkNumber?: string;
    memo?: string;
    bankAccountId?: string;
  }>;
  bankAccountId: string;
  queueForPrinting: boolean;
  consolidateByVendor?: boolean;
}

export interface PayBillsResult {
  paidCount: number;
  partiallyPaidCount: number;
  skippedBillIds: string[];
  errors: string[];
  createdTransactionIds: string[];
}

export interface ShareBatchedReportResult {
  createdFiles: SharedOwnerFile[];
  rejectedOwnerIds: string[];
  errors: string[];
}

export interface CreateLeaseAtomicInput {
  lease: Lease;
  newApplicants?: Applicant[];
  newTenants?: Tenant[];
}

function migrateRenewalOfferStatus(status: string | undefined): RenewalOfferStatus {
  if (
    status === 'Waiting response' ||
    status === 'Not sent' ||
    status === 'Review needed' ||
    status === 'Accepted' ||
    status === 'Declined'
  ) {
    return status;
  }
  if (status === 'Pending') return 'Not sent';
  if (status === 'Expired') return 'Declined';
  return 'Not sent';
}

function migrateRenewalOffers(offers: RenewalOffer[] | undefined): RenewalOffer[] {
  if (!Array.isArray(offers)) return [];
  return offers.map((o) => ({
    ...o,
    status: migrateRenewalOfferStatus(o.status),
  }));
}

function buildInitialSeedForEnvironment(envId: SandboxEnvironmentId): SeedData {
  if (envId === 'portfolio-2026-12') {
    return importSanitizedPortfolioSnapshot().seedData;
  }
  return createSeedSnapshot();
}

const environmentAwareStorage: StateStorage = {
  getItem: () => readRawEnvironmentJson(getPersistedActiveEnvironmentId()),
  setItem: (_name, value) => {
    writeRawEnvironmentJson(getPersistedActiveEnvironmentId(), value);
  },
  removeItem: () => {
    if (typeof window !== 'undefined' && window.localStorage) {
      const envId = getPersistedActiveEnvironmentId();
      const key =
        envId === 'live' ? LIVE_STORAGE_KEY : `buildium-tutorial:env:${envId}:v1`;
      window.localStorage.removeItem(key);
    }
  },
};

function buildDefaultScenarioContext(envId: SandboxEnvironmentId): ScenarioAccountingContext {
  if (envId === 'portfolio-2026-12') {
    return createCleanScenarioContext({
      scenarioId: 'portfolio-2026-12',
      label: 'Portfolio 2026-12 Imported Dataset',
      controlledDate: '12/13/2026',
      openingBalanceDate: '12/1/2026',
    });
  }
  if (envId.startsWith('task-attempt:')) {
    return createCleanScenarioContext({
      scenarioId: envId,
      label: 'Task Mode Isolated Attempt',
      controlledDate: '11/30/2026',
      openingBalanceDate: '10/31/2026',
    });
  }
  return structuredClone(LEGACY_NOVEMBER_EXERCISE_SCENARIO);
}

export interface AppStoreState extends SeedData {
  scenarioContext: ScenarioAccountingContext;
  setScenarioContext: (context: ScenarioAccountingContext) => void;
  activeEnvironmentId: SandboxEnvironmentId;
  environmentSwitchToken: number;
  isResettingEnvironment: boolean;
  lastEnvironmentError: string | null;
  rentRollSortDir: 'asc' | 'desc';
  sidebarCollapsed: boolean;
  globalSearchQuery: string;
  globalSearchOpen: boolean;
  bankToastMessage: string | null;
  reportFavorites: string[];
  portalRole: PortalRole;
  activePortalOwnerId: string;
  activePortalResidentId: string;
  emailComposer: EmailComposerSession;
  clearEnvironmentError: () => void;
  toggleRentRollSortDir: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setGlobalSearchQuery: (query: string) => void;
  setGlobalSearchOpen: (open: boolean) => void;
  setBankToastMessage: (message: string | null) => void;
  toggleReportFavorite: (reportId: string) => void;
  addLedgerEntry: (leaseId: string, transaction: LeaseTransaction) => void;
  receiveTenantPayment: (
    input: ReceiveTenantPaymentInput
  ) => { ok: boolean; transaction?: LeaseTransaction; error?: string };
  addUndepositedPayment: (payment: UndepositedPayment) => void;
  addBankDeposit: (
    deposit: BankDeposit,
    bankTransaction: BankTransaction,
    removedPaymentIds: string[]
  ) => void;
  updateBankDeposit: (depositId: string, patch: Partial<BankDeposit>) => void;
  deleteBankDeposit: (depositId: string, restorePayments: UndepositedPayment[]) => void;
  addVendorBill: (bill: VendorBill) => void;
  addBillAttachments: (
    billId: string,
    attachments: BillAttachment[],
    guard?: { environmentId: SandboxEnvironmentId; environmentSwitchToken: number }
  ) => { ok: boolean; bill?: VendorBill; error?: string };
  removeBillAttachment: (
    billId: string,
    attachmentId: string
  ) => { ok: boolean; bill?: VendorBill; removed?: BillAttachment; error?: string };
  addBankAccount: (account: BankAccount) => void;
  recordBankTransaction: (tx: BankTransaction) => void;
  payBillsByCheck: (input: PayBillsByCheckInput) => PayBillsResult;
  completeManualReconciliation: (
    record: ReconciliationRecord,
    clearedTransactionIds: string[]
  ) => void;
  unreconcileRecord: (reconciliationId: string) => void;
  addPropertyGroup: (group: PropertyGroup) => void;
  deletePropertyGroup: (groupId: string) => void;
  createBatchedReport: (item: BatchedReportItem) => void;
  shareBatchedReport: (
    batchId: string,
    ownerIds: string[],
    sharedTimestamp: string,
    ownerArtifacts?: Record<
      string,
      {
        batchId?: string;
        ownerId?: string;
        artifactId: string;
        sha256: string;
        fileName: string;
        pageCount: number;
        sizeBytes: number;
        authorizedPropertyIds: string[];
        previewPages?: SharedOwnerFile['previewPages'];
      }
    >
  ) => SharedOwnerFile[];
  updateReportSettings: (patch: Partial<ReportSettingsState>) => void;
  setPortalRole: (role: PortalRole, entityId?: string) => void;
  // Phase 4 — Rentals, Properties, Units, Owners, Tenants, Leasing & Lease Management
  addPropertyWithInitialUnits: (property: Property, initialUnits: Unit[]) => void;
  updateProperty: (propertyId: string, patch: Partial<Property>) => void;
  togglePropertyActive: (propertyId: string) => void;
  addUnit: (unit: Unit) => void;
  updateUnit: (unitId: string, patch: Partial<Unit>) => void;
  addPropertyNote: (note: PropertyNote) => void;
  addPropertyFile: (file: PropertyFile) => void;
  updatePropertyFile: (
    fileId: string,
    patch: Partial<
      Pick<
        PropertyFile,
        | 'title'
        | 'description'
        | 'category'
        | 'sharedWithOwners'
        | 'sharedWithTenants'
        | 'updatedAt'
        | 'updatedBy'
      >
    >
  ) => { ok: boolean; file?: PropertyFile; error?: string };
  deletePropertyFile: (fileId: string) => void;
  addRentalOwner: (owner: RentalOwner) => void;
  updateRentalOwner: (ownerId: string, patch: Partial<RentalOwner>) => void;
  addTenant: (tenant: Tenant) => void;
  updateTenant: (tenantId: string, patch: Partial<Tenant>) => void;
  addLease: (lease: Lease) => { ok: boolean; error?: string; lease?: Lease };
  createLeaseAtomic: (
    input: CreateLeaseAtomicInput
  ) => { ok: boolean; error?: string; lease?: Lease };
  updateLease: (leaseId: string, patch: Partial<Lease>) => void;
  deleteLease: (leaseId: string) => void;
  addProspect: (prospect: Prospect, initialRequest?: PropertyRequest) => void;
  updateProspect: (prospectId: string, patch: Partial<Prospect>) => void;
  attachPropertyToRequest: (requestId: string, propertyId: string, unitId: string) => void;
  addApplicant: (applicant: Applicant) => void;
  updateApplicant: (applicantId: string, patch: Partial<Applicant>) => void;
  createRenewalOffer: (offer: RenewalOffer) => void;
  updateRenewalOfferStatus: (
    offerId: string,
    status: RenewalOffer['status'],
    comment?: string
  ) => void;
  updateRenewalOfferComment: (offerId: string, comment: string) => void;
  scheduleMoveOut: (record: MoveOutRecord) => void;
  undoMoveOut: (leaseId: string) => void;
  updateMoveOutComment: (recordId: string, comment: string) => void;
  setVacancyComment: (unitId: string, comment: string) => void;
  // Phase 5 — Maintenance, Tasks, Vendors, Work Orders & Projects
  addTask: (task: TaskItem) => { ok: boolean; task?: TaskItem; error?: string };
  updateTask: (
    taskId: string,
    patch: Partial<TaskItem>
  ) => { ok: boolean; task?: TaskItem; error?: string };
  addTaskComment: (taskId: string, comment: TaskComment) => void;
  addVendor: (vendor: Vendor) => { ok: boolean; vendor?: Vendor; error?: string };
  updateVendor: (vendorId: string, patch: Partial<Vendor>) => void;
  addWorkOrder: (workOrder: WorkOrderItem) => {
    ok: boolean;
    workOrder?: WorkOrderItem;
    error?: string;
  };
  updateWorkOrder: (
    workOrderId: string,
    patch: Partial<WorkOrderItem>
  ) => { ok: boolean; workOrder?: WorkOrderItem; error?: string };
  addProject: (
    project: ProjectItem,
    initialTaskIds?: string[]
  ) => { ok: boolean; project?: ProjectItem; error?: string };
  updateProject: (
    projectId: string,
    patch: Partial<ProjectItem>
  ) => { ok: boolean; project?: ProjectItem; error?: string };
  linkTaskToProject: (
    taskId: string,
    projectId: string
  ) => { ok: boolean; link?: TaskProjectLink; error?: string };
  unlinkTaskFromProject: (taskId: string, projectId: string) => void;
  // Phase 6 — Communication, Email Drafts & Composer Session
  openEmailComposer: (options?: {
    draftId?: string;
    initialPropertyIds?: string[];
    initialSubject?: string;
    initialBody?: string;
  }) => string;
  closeEmailComposer: () => void;
  setEmailComposerMode: (
    patch: Partial<Pick<EmailComposerSession, 'isMinimized' | 'isFullScreen'>>
  ) => void;
  saveEmailDraft: (
    draft: EmailDraft,
    guard?: { environmentId: SandboxEnvironmentId; environmentSwitchToken: number }
  ) => { ok: boolean; draft?: EmailDraft; error?: string };
  deleteEmailDraft: (draftId: string) => void;
  // Phase 4.1, 4.2 & 8A — Environment & Namespace Isolation
  switchEnvironment: (envId: SandboxEnvironmentId) => void;
  initializeTaskAttemptEnvironment: (
    envId: `task-attempt:${string}`,
    seedData: SeedData,
    scenarioContext: ScenarioAccountingContext
  ) => void;
  resetCurrentEnvironment: () => Promise<{ ok: boolean; error?: string }>;
  resetEnvironment: (envId: SandboxEnvironmentId) => Promise<{ ok: boolean; error?: string }>;
  resetState: () => Promise<{ ok: boolean; error?: string }>;
}

const DEFAULT_REPORT_FAVORITES = ['rep-rent-roll'];

function extractPersistedSlice(state: AppStoreState) {
  return {
    properties: state.properties,
    rentalOwners: state.rentalOwners,
    units: state.units,
    tenants: state.tenants,
    leases: state.leases,
    undepositedPayments: state.undepositedPayments,
    bankAccounts: state.bankAccounts,
    bankTransactions: state.bankTransactions,
    bankDeposits: state.bankDeposits,
    reconciliations: state.reconciliations,
    vendors: state.vendors,
    vendorBills: state.vendorBills,
    cashFlowRecords: state.cashFlowRecords,
    reportCatalog: state.reportCatalog,
    reportFavorites: state.reportFavorites,
    rentRollSortDir: state.rentRollSortDir,
    propertyGroups: state.propertyGroups,
    batchedReports: state.batchedReports,
    sharedOwnerFiles: state.sharedOwnerFiles,
    reportSettings: state.reportSettings,
    portalRole: state.portalRole,
    activePortalOwnerId: state.activePortalOwnerId,
    activePortalResidentId: state.activePortalResidentId,
    propertyNotes: state.propertyNotes,
    propertyFiles: state.propertyFiles,
    prospects: state.prospects,
    propertyRequests: state.propertyRequests,
    applicants: state.applicants,
    renewalOffers: state.renewalOffers,
    moveOutRecords: state.moveOutRecords,
    vacancyComments: state.vacancyComments,
    staffMembers: state.staffMembers,
    staffRoles: state.staffRoles,
    tasks: state.tasks,
    workOrders: state.workOrders,
    projects: state.projects,
    taskProjectLinks: state.taskProjectLinks,
    calendarEvents: state.calendarEvents,
    emailDrafts: state.emailDrafts,
    announcements: state.announcements,
    residentCenterContacts: state.residentCenterContacts,
    paymentCouponFixtures: state.paymentCouponFixtures,
    configurationObservations: state.configurationObservations,
    scenarioContext: state.scenarioContext,
  };
}

const DEFAULT_EMAIL_COMPOSER: EmailComposerSession = {
  isOpen: false,
  isMinimized: false,
  isFullScreen: false,
  draftId: null,
};

function hydrateEnvironmentState(
  envId: SandboxEnvironmentId,
  rawJson: string | null
): Partial<AppStoreState> {
  const baseSeed = buildInitialSeedForEnvironment(envId);
  const defaultState: Partial<AppStoreState> = {
    ...baseSeed,
    rentRollSortDir: 'asc',
    reportFavorites: [...DEFAULT_REPORT_FAVORITES],
    portalRole: 'staff',
    activePortalOwnerId: baseSeed.rentalOwners[0]?.id ?? 'owner-packet-test',
    activePortalResidentId: baseSeed.tenants[0]?.id ?? '',
    emailComposer: { ...DEFAULT_EMAIL_COMPOSER },
    scenarioContext: buildDefaultScenarioContext(envId),
  };

  if (!rawJson) return defaultState;
  try {
    const parsed = JSON.parse(rawJson) as { state?: Partial<AppStoreState> };
    const persisted = parsed?.state;
    if (!persisted || !Array.isArray(persisted.properties) || !Array.isArray(persisted.bankAccounts)) {
      return defaultState;
    }
    return {
      ...defaultState,
      ...persisted,
      vendorBills: Array.isArray(persisted.vendorBills)
        ? persisted.vendorBills.map((b) => migrateVendorBill(b))
        : baseSeed.vendorBills,
      renewalOffers: migrateRenewalOffers(persisted.renewalOffers),
      reportCatalog: baseSeed.reportCatalog,
      reportSettings: persisted.reportSettings ?? DEFAULT_REPORT_SETTINGS,
      portalRole:
        persisted.portalRole === 'owner' || persisted.portalRole === 'resident'
          ? persisted.portalRole
          : 'staff',
      activePortalOwnerId:
        persisted.activePortalOwnerId || baseSeed.rentalOwners[0]?.id || 'owner-packet-test',
      activePortalResidentId: persisted.activePortalResidentId || baseSeed.tenants[0]?.id || '',
      emailComposer: { ...DEFAULT_EMAIL_COMPOSER },
      staffMembers:
        Array.isArray(persisted.staffMembers) && persisted.staffMembers.length > 0
          ? persisted.staffMembers
          : baseSeed.staffMembers,
      staffRoles:
        Array.isArray(persisted.staffRoles) && persisted.staffRoles.length > 0
          ? persisted.staffRoles
          : baseSeed.staffRoles,
      tasks: Array.isArray(persisted.tasks) ? persisted.tasks : baseSeed.tasks,
      workOrders: Array.isArray(persisted.workOrders)
        ? persisted.workOrders
        : baseSeed.workOrders,
      projects: Array.isArray(persisted.projects) ? persisted.projects : baseSeed.projects,
      taskProjectLinks: Array.isArray(persisted.taskProjectLinks)
        ? persisted.taskProjectLinks
        : baseSeed.taskProjectLinks,
      calendarEvents: Array.isArray(persisted.calendarEvents)
        ? persisted.calendarEvents
        : baseSeed.calendarEvents,
      emailDrafts: Array.isArray(persisted.emailDrafts)
        ? persisted.emailDrafts
        : baseSeed.emailDrafts,
      announcements: Array.isArray(persisted.announcements)
        ? persisted.announcements
        : baseSeed.announcements,
      residentCenterContacts: Array.isArray(persisted.residentCenterContacts)
        ? persisted.residentCenterContacts
        : baseSeed.residentCenterContacts,
      paymentCouponFixtures: Array.isArray(persisted.paymentCouponFixtures)
        ? persisted.paymentCouponFixtures
        : baseSeed.paymentCouponFixtures,
      configurationObservations: Array.isArray(persisted.configurationObservations)
        ? persisted.configurationObservations
        : baseSeed.configurationObservations,
      scenarioContext:
        persisted.scenarioContext && typeof persisted.scenarioContext.scenarioId === 'string'
          ? persisted.scenarioContext
          : buildDefaultScenarioContext(envId),
    };
  } catch {
    return defaultState;
  }
}

const initialActiveEnv = getPersistedActiveEnvironmentId();

export const useAppStore = create<AppStoreState>()(
  persist(
    (set, get) => ({
      ...buildInitialSeedForEnvironment(initialActiveEnv),
      activeEnvironmentId: initialActiveEnv,
      environmentSwitchToken: 1,
      rentRollSortDir: 'asc',
      isResettingEnvironment: false,
      lastEnvironmentError: null,
      sidebarCollapsed: false,
      globalSearchQuery: '',
      globalSearchOpen: false,
      bankToastMessage: null,
      reportFavorites: [...DEFAULT_REPORT_FAVORITES],
      portalRole: 'staff',
      activePortalOwnerId:
        initialActiveEnv === 'portfolio-2026-12'
          ? buildInitialSeedForEnvironment('portfolio-2026-12').rentalOwners[0]?.id ??
            'owner-packet-test'
          : 'owner-packet-test',
      activePortalResidentId:
        buildInitialSeedForEnvironment(initialActiveEnv).tenants[0]?.id ?? '',
      emailComposer: { ...DEFAULT_EMAIL_COMPOSER },
      scenarioContext: buildDefaultScenarioContext(initialActiveEnv),
      setScenarioContext: (context) => set({ scenarioContext: context }),

      toggleRentRollSortDir: () =>
        set((state) => ({
          rentRollSortDir: state.rentRollSortDir === 'asc' ? 'desc' : 'asc',
        })),

      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

      setGlobalSearchQuery: (query) => set({ globalSearchQuery: query }),

      setGlobalSearchOpen: (open) => set({ globalSearchOpen: open }),

      setBankToastMessage: (message) => set({ bankToastMessage: message }),

      toggleReportFavorite: (reportId) =>
        set((state) => {
          const exists = state.reportFavorites.includes(reportId);
          return {
            reportFavorites: exists
              ? state.reportFavorites.filter((id) => id !== reportId)
              : [...state.reportFavorites, reportId],
          };
        }),

      addLedgerEntry: (leaseId, transaction) => {
        const envId = get().activeEnvironmentId;
        set((state) => ({
          leases: state.leases.map((lease) =>
            lease.id === leaseId
              ? { ...lease, ledgerEntries: [...lease.ledgerEntries, transaction] }
              : lease
          ),
        }));
        emitTaskActionEvidence({
          actionType: transaction.type === 'charge' ? 'enter-charge' : 'receive-payment',
          summary: `${transaction.type === 'charge' ? 'Entered charge' : 'Posted payment'} ($${Math.abs(transaction.amount).toFixed(2)}) on lease ${leaseId}`,
          entityIds: [leaseId, transaction.id],
          environmentId: envId,
        });
      },

      receiveTenantPayment: (input) => {
        const state = get();
        const result = validateAndBuildTenantPayment(state.leases, input);
        if (!result.ok) {
          return { ok: false, error: result.error };
        }
        const tx = result.transaction;
        const isCredit = tx.entryKind === 'credit';
        set((prev) => ({
          leases: prev.leases.map((lease) =>
            lease.id === input.leaseId
              ? { ...lease, ledgerEntries: [...lease.ledgerEntries, tx] }
              : lease
          ),
          undepositedPayments: isCredit
            ? prev.undepositedPayments
            : [
                ...prev.undepositedPayments,
                {
                  id: tx.id,
                  leaseId: input.leaseId,
                  date: tx.date,
                  method: input.paymentMethod,
                  amount: Math.abs(tx.amount),
                  memo: tx.memo,
                  depositId: null,
                },
              ],
        }));
        emitTaskActionEvidence({
          actionType: 'receive-payment',
          summary: `Recorded ${input.paymentMethod} receipt ($${Math.abs(tx.amount).toFixed(2)}) on lease ${input.leaseId}`,
          entityIds: [input.leaseId, tx.id],
          environmentId: state.activeEnvironmentId,
        });
        return { ok: true, transaction: tx };
      },

      addUndepositedPayment: (payment) =>
        set((state) => ({
          undepositedPayments: [...state.undepositedPayments, payment],
        })),

      addBankDeposit: (deposit, bankTransaction, removedPaymentIds) => {
        const envId = get().activeEnvironmentId;
        let didAdd = false;
        set((state) => {
          // Guard against duplicate depositing of already-removed undeposited payments
          const currentlyUndeposited = new Set(state.undepositedPayments.map((p) => p.id));
          const actuallyRemoved = removedPaymentIds.filter((id) => currentlyUndeposited.has(id));
          if (removedPaymentIds.length > 0 && actuallyRemoved.length === 0) {
            return state;
          }
          didAdd = true;
          const depositedIdSet = new Set(actuallyRemoved);
          return {
            bankDeposits: [...state.bankDeposits, deposit],
            bankTransactions: [...state.bankTransactions, bankTransaction],
            undepositedPayments: state.undepositedPayments.filter(
              (p) => !depositedIdSet.has(p.id)
            ),
            leases: state.leases.map((lease) => {
              const hasMatch = lease.ledgerEntries.some((entry) => depositedIdSet.has(entry.id));
              if (!hasMatch) return lease;
              return {
                ...lease,
                ledgerEntries: lease.ledgerEntries.map((entry) =>
                  depositedIdSet.has(entry.id) ? { ...entry, depositId: deposit.id } : entry
                ),
              };
            }),
          };
        });
        if (didAdd) {
          emitTaskActionEvidence({
            actionType: 'record-deposit',
            summary: `Recorded deposit ${deposit.id} ($${deposit.totalAmount.toFixed(2)}) in ${deposit.bankAccountId}`,
            entityIds: [deposit.id, ...deposit.paymentTransactionIds],
            environmentId: envId,
          });
        }
      },

      updateBankDeposit: (depositId, patch) =>
        set((state) => ({
          bankDeposits: state.bankDeposits.map((dep) =>
            dep.id === depositId ? { ...dep, ...patch } : dep
          ),
          bankTransactions: state.bankTransactions.map((tx) =>
            tx.linkedDepositId === depositId
              ? {
                  ...tx,
                  date: patch.date ?? tx.date,
                  memo: patch.memo ?? tx.memo,
                  bankAccountId: patch.bankAccountId ?? tx.bankAccountId,
                  depositAmount: patch.totalAmount ?? tx.depositAmount,
                }
              : tx
          ),
        })),

      deleteBankDeposit: (depositId, restorePayments) => {
        const envId = get().activeEnvironmentId;
        set((state) => {
          const existingIds = new Set(state.undepositedPayments.map((p) => p.id));
          const toRestore = restorePayments.filter((p) => !existingIds.has(p.id));
          return {
            bankDeposits: state.bankDeposits.filter((dep) => dep.id !== depositId),
            bankTransactions: state.bankTransactions.filter(
              (tx) => tx.linkedDepositId !== depositId
            ),
            undepositedPayments: [...state.undepositedPayments, ...toRestore],
            leases: state.leases.map((lease) => {
              const hasLinked = lease.ledgerEntries.some((entry) => entry.depositId === depositId);
              if (!hasLinked) return lease;
              return {
                ...lease,
                ledgerEntries: lease.ledgerEntries.map((entry) =>
                  entry.depositId === depositId ? { ...entry, depositId: null } : entry
                ),
              };
            }),
          };
        });
        emitTaskActionEvidence({
          actionType: 'delete-deposit',
          summary: `Deleted deposit ${depositId}`,
          entityIds: [depositId],
          environmentId: envId,
        });
      },

      addVendorBill: (bill) => {
        const envId = get().activeEnvironmentId;
        set((state) => ({
          vendorBills: [...state.vendorBills, bill],
        }));
        emitTaskActionEvidence({
          actionType: 'record-bill',
          summary: `Recorded vendor bill ${bill.referenceNumber || bill.id} ($${bill.totalAmount.toFixed(2)})`,
          entityIds: [bill.id],
          environmentId: envId,
        });
      },

      addBillAttachments: (billId, attachments, guard) => {
        const state = get();
        if (state.portalRole !== 'staff') {
          return {
            ok: false,
            error: 'Bill attachments can only be uploaded in Staff View.',
          };
        }
        if (
          guard &&
          (state.activeEnvironmentId !== guard.environmentId ||
            state.environmentSwitchToken !== guard.environmentSwitchToken)
        ) {
          return {
            ok: false,
            error: 'Environment changed before bill attachment save completed.',
          };
        }
        const target = state.vendorBills.find((b) => b.id === billId);
        if (!target) {
          return { ok: false, error: `Bill "${billId}" was not found.` };
        }
        for (const att of attachments) {
          if (att.environmentId !== state.activeEnvironmentId) {
            return {
              ok: false,
              error: `Attachment "${att.fileName}" belongs to a different environment.`,
            };
          }
        }
        const merged = attachFilesToBillRecord(target, attachments);
        if (!merged.ok) {
          return { ok: false, error: merged.error };
        }
        set((prev) => ({
          vendorBills: prev.vendorBills.map((b) => (b.id === billId ? merged.bill : b)),
        }));
        return { ok: true, bill: merged.bill };
      },

      removeBillAttachment: (billId, attachmentId) => {
        const state = get();
        if (state.portalRole !== 'staff') {
          return {
            ok: false,
            error: 'Bill attachments can only be removed in Staff View.',
          };
        }
        const target = state.vendorBills.find((b) => b.id === billId);
        if (!target) {
          return { ok: false, error: `Bill "${billId}" was not found.` };
        }
        const updated = removeAttachmentFromBillRecord(target, attachmentId);
        set((prev) => ({
          vendorBills: prev.vendorBills.map((b) => (b.id === billId ? updated.bill : b)),
        }));
        return { ok: true, bill: updated.bill, removed: updated.removed };
      },

      addBankAccount: (account) =>
        set((state) => ({
          bankAccounts: [...state.bankAccounts, account],
        })),

      recordBankTransaction: (tx) =>
        set((state) => ({
          bankTransactions: [...state.bankTransactions, tx],
        })),

      payBillsByCheck: ({
        billPayments,
        bankAccountId,
        queueForPrinting,
        consolidateByVendor = false,
      }) => {
        const state = get();
        const validation = validateBillPaymentRequest(billPayments, state.vendorBills);

        const createdTransactions: BankTransaction[] = [];
        const updatedBillsMap = new Map<string, VendorBill>();
        let partiallyPaidCount = 0;

        let nextSeq = getNextTrustBankTxNumber(state.bankTransactions, 'bt-chk-');

        if (consolidateByVendor && validation.validPayments.length > 1) {
          const groups = new Map<string, typeof validation.validPayments>();
          for (const vp of validation.validPayments) {
            const effBank = vp.bankAccountId || bankAccountId;
            const key = `${vp.bill.vendorId}|${vp.payDate}|${effBank}`;
            const list = groups.get(key) ?? [];
            list.push(vp);
            groups.set(key, list);
          }

          for (const group of groups.values()) {
            const first = group[0];
            const effBank = first.bankAccountId || bankAccountId;
            const vendor = state.vendors.find((v) => v.id === first.bill.vendorId);
            const txId = `bt-chk-${nextSeq++}`;
            const checkNum =
              first.checkNumber?.trim() || (queueForPrinting ? 'TO PRINT' : 'CHK');
            const combinedAmount =
              Math.round(group.reduce((s, item) => s + item.amount, 0) * 100) / 100;
            const refs = group
              .map((g) => g.bill.referenceNumber || g.bill.id)
              .join(', ');

            const tx: BankTransaction = {
              id: txId,
              bankAccountId: effBank,
              propertyId: first.bill.lineItems[0]?.propertyId ?? 'prop-sample',
              scope: 'property',
              offsetAccount: first.bill.lineItems[0]?.accountId ?? 'repairs',
              date: first.payDate,
              num: checkNum,
              paidBy: '',
              paidTo: vendor?.name ?? 'Sample vendor',
              memo: first.memo || `Consolidated bill payment (${refs})`,
              paymentAmount: combinedAmount,
              depositAmount: null,
              cleared: false,
              isReconciled: false,
              reconciliationId: null,
              linkedBillId: first.bill.id,
            };
            createdTransactions.push(tx);

            for (const vp of group) {
              const existingPayments = getBillPayments(vp.bill);
              const newPayment = {
                id: `bpay-${vp.bill.id}-${existingPayments.length + 1}-${txId}`,
                billId: vp.bill.id,
                date: vp.payDate,
                amount: vp.amount,
                bankAccountId: effBank,
                checkNumber: checkNum,
                bankTransactionId: txId,
                memo: vp.memo || vp.bill.memo,
                allocations: vp.allocations,
              };
              const nextPayments = [...existingPayments, newPayment];
              const nextStatus = computeBillStatus({ ...vp.bill, payments: nextPayments });
              if (nextStatus === 'Partially paid') partiallyPaidCount += 1;

              updatedBillsMap.set(vp.bill.id, {
                ...vp.bill,
                payments: nextPayments,
                status: nextStatus,
                paidDate: nextStatus === 'Paid' ? vp.payDate : undefined,
                paidBankAccountId: nextStatus === 'Paid' ? effBank : undefined,
                paidCheckNumber: nextStatus === 'Paid' ? checkNum : undefined,
                paidTransactionId: nextStatus === 'Paid' ? txId : undefined,
              });
            }
          }
        } else {
          for (const vp of validation.validPayments) {
            const effBank = vp.bankAccountId || bankAccountId;
            const vendor = state.vendors.find((v) => v.id === vp.bill.vendorId);
            const txId = `bt-chk-${nextSeq++}`;
            const checkNum =
              vp.checkNumber?.trim() || (queueForPrinting ? 'TO PRINT' : 'CHK');
            const primaryPropId = vp.bill.lineItems[0]?.propertyId ?? 'prop-sample';

            const tx: BankTransaction = {
              id: txId,
              bankAccountId: effBank,
              propertyId: primaryPropId,
              scope: 'property',
              offsetAccount: vp.bill.lineItems[0]?.accountId ?? 'repairs',
              date: vp.payDate,
              num: checkNum,
              paidBy: '',
              paidTo: vendor?.name ?? 'Sample vendor',
              memo: vp.memo || vp.bill.memo || `Bill payment ${vp.bill.referenceNumber}`.trim(),
              paymentAmount: vp.amount,
              depositAmount: null,
              cleared: false,
              isReconciled: false,
              reconciliationId: null,
              linkedBillId: vp.bill.id,
            };

            createdTransactions.push(tx);

            const existingPayments = getBillPayments(vp.bill);
            const newPayment = {
              id: `bpay-${vp.bill.id}-${existingPayments.length + 1}-${txId}`,
              billId: vp.bill.id,
              date: vp.payDate,
              amount: vp.amount,
              bankAccountId: effBank,
              checkNumber: checkNum,
              bankTransactionId: txId,
              memo: vp.memo || vp.bill.memo,
              allocations: vp.allocations,
            };
            const nextPayments = [...existingPayments, newPayment];
            const nextStatus = computeBillStatus({ ...vp.bill, payments: nextPayments });
            if (nextStatus === 'Partially paid') partiallyPaidCount += 1;

            updatedBillsMap.set(vp.bill.id, {
              ...vp.bill,
              payments: nextPayments,
              status: nextStatus,
              paidDate: nextStatus === 'Paid' ? vp.payDate : undefined,
              paidBankAccountId: nextStatus === 'Paid' ? effBank : undefined,
              paidCheckNumber: nextStatus === 'Paid' ? checkNum : undefined,
              paidTransactionId: nextStatus === 'Paid' ? txId : undefined,
            });
          }
        }

        if (createdTransactions.length > 0) {
          set((prev) => ({
            vendorBills: prev.vendorBills.map((b) => updatedBillsMap.get(b.id) ?? b),
            bankTransactions: [...prev.bankTransactions, ...createdTransactions],
          }));
          emitTaskActionEvidence({
            actionType: 'pay-bill',
            summary: `Issued check payment(s) for ${Array.from(updatedBillsMap.values())
              .map((b) => b.referenceNumber || b.id)
              .join(', ')}`,
            entityIds: [
              ...Array.from(updatedBillsMap.keys()),
              ...createdTransactions.map((t) => t.id),
            ],
            environmentId: state.activeEnvironmentId,
          });
        }

        return {
          paidCount: validation.validPayments.length,
          partiallyPaidCount,
          skippedBillIds: validation.skippedBillIds,
          errors: validation.errors,
          createdTransactionIds: createdTransactions.map((t) => t.id),
        };
      },

      completeManualReconciliation: (record, clearedTransactionIds) =>
        set((state) => {
          const clearedSet = new Set(clearedTransactionIds);
          return {
            reconciliations: [...state.reconciliations, record],
            bankTransactions: state.bankTransactions.map((tx) =>
              tx.bankAccountId === record.bankAccountId && clearedSet.has(tx.id)
                ? {
                    ...tx,
                    cleared: true,
                    isReconciled: true,
                    reconciliationId: record.id,
                  }
                : tx
            ),
          };
        }),

      unreconcileRecord: (reconciliationId) =>
        set((state) => ({
          reconciliations: state.reconciliations.filter((r) => r.id !== reconciliationId),
          bankTransactions: state.bankTransactions.map((tx) =>
            tx.reconciliationId === reconciliationId
              ? {
                  ...tx,
                  cleared: false,
                  isReconciled: false,
                  reconciliationId: null,
                }
              : tx
          ),
        })),

      addPropertyGroup: (group) =>
        set((state) => ({
          propertyGroups: [...state.propertyGroups, group],
        })),

      deletePropertyGroup: (groupId) =>
        set((state) => ({
          propertyGroups: state.propertyGroups.filter((g) => g.id !== groupId),
        })),

      createBatchedReport: (item) => {
        const envId = get().activeEnvironmentId;
        set((state) => ({
          batchedReports: [item, ...state.batchedReports],
        }));
        emitTaskActionEvidence({
          actionType: 'create-batched-report',
          summary: `Created batched report ${item.id}`,
          entityIds: [item.id],
          environmentId: envId,
        });
      },

      shareBatchedReport: (batchId, ownerIds, sharedTimestamp, ownerArtifacts) => {
        const state = get();
        const batch = state.batchedReports.find((b) => b.id === batchId);
        if (!batch) return [];

        const createdFiles: SharedOwnerFile[] = [];
        const acceptedOwnerIds: string[] = [];

        for (const ownerId of ownerIds) {
          const owner = state.rentalOwners.find((o) => o.id === ownerId);
          if (!owner || !Array.isArray(owner.propertyIds) || owner.propertyIds.length === 0) {
            continue;
          }

          const authorizedPropertyIds = batch.propertyIds.filter((pid) =>
            owner.propertyIds.includes(pid)
          );
          if (authorizedPropertyIds.length === 0) {
            continue;
          }

          const existingFile = state.sharedOwnerFiles.find(
            (f) => f.batchId === batchId && f.ownerId === ownerId
          );
          if (existingFile) {
            acceptedOwnerIds.push(ownerId);
            continue;
          }

          const provided = ownerArtifacts?.[ownerId];
          if (!provided || !provided.artifactId || !provided.sha256) {
            continue;
          }

          if (provided.batchId && provided.batchId !== batch.id) {
            continue;
          }
          if (provided.ownerId && provided.ownerId !== owner.id) {
            continue;
          }
          const expectedSharedPrefix = `artifact-shared-${batch.id}-${owner.id}`;
          const allowedSinglePropArtifact =
            authorizedPropertyIds.length === 1
              ? batch.propertyArtifacts?.[authorizedPropertyIds[0]]?.pdfArtifactId
              : undefined;
          if (
            provided.artifactId !== expectedSharedPrefix &&
            (!allowedSinglePropArtifact || provided.artifactId !== allowedSinglePropArtifact)
          ) {
            continue;
          }

          const providedProps = Array.isArray(provided.authorizedPropertyIds)
            ? provided.authorizedPropertyIds
            : [];
          const hasUnauthorizedProp = providedProps.some(
            (pid) => !authorizedPropertyIds.includes(pid)
          );
          const uniqueProvided = Array.from(new Set(providedProps));
          const exactScopeMatch =
            !hasUnauthorizedProp &&
            uniqueProvided.length === authorizedPropertyIds.length &&
            authorizedPropertyIds.every((pid) => uniqueProvided.includes(pid));
          if (!exactScopeMatch) {
            continue;
          }

          const primaryPropId = authorizedPropertyIds[0];
          acceptedOwnerIds.push(ownerId);

          createdFiles.push({
            id: `owner-file-${batchId}-${ownerId}`,
            ownerId,
            propertyId: primaryPropId,
            authorizedPropertyIds: [...authorizedPropertyIds],
            batchId,
            artifactId: provided.artifactId,
            sha256: provided.sha256,
            fileName: provided.fileName,
            category: 'Shared Reports',
            uploadedAt: sharedTimestamp,
            sizeLabel: provided.sizeBytes
              ? `${Math.max(1, Math.round(provided.sizeBytes / 1024))} KB`
              : `${Math.max(12, provided.pageCount * 8)} KB`,
            pageCount: provided.pageCount,
            previewPages: provided.previewPages,
            isStaffOnly: false,
          });
        }

        if (acceptedOwnerIds.length > 0 && createdFiles.length > 0) {
          set((prev) => ({
            batchedReports: prev.batchedReports.map((b) =>
              b.id === batchId
                ? {
                    ...b,
                    sharedAt: b.sharedAt ?? sharedTimestamp,
                    sharedOwnerIds: Array.from(
                      new Set([...b.sharedOwnerIds, ...acceptedOwnerIds])
                    ),
                  }
                : b
            ),
            sharedOwnerFiles: [...createdFiles, ...prev.sharedOwnerFiles],
          }));
          emitTaskActionEvidence({
            actionType: 'share-owner-report',
            summary: `Shared batched report ${batchId} with owner(s) ${acceptedOwnerIds.join(', ')}`,
            entityIds: [batchId, ...acceptedOwnerIds],
            environmentId: state.activeEnvironmentId,
          });
        }

        return createdFiles;
      },

      updateReportSettings: (patch) =>
        set((state) => ({
          reportSettings: {
            ...state.reportSettings,
            ...patch,
          },
        })),

      setPortalRole: (role, entityId) =>
        set((state) => ({
          portalRole: role,
          activePortalOwnerId:
            role === 'owner' && entityId ? entityId : state.activePortalOwnerId,
          activePortalResidentId:
            role === 'resident' && entityId ? entityId : state.activePortalResidentId,
        })),

      addPropertyWithInitialUnits: (property, initialUnits) =>
        set((state) => ({
          properties: [...state.properties, property],
          units: [...state.units, ...initialUnits],
          rentalOwners: property.ownerId
            ? state.rentalOwners.map((owner) =>
                owner.id === property.ownerId && !owner.propertyIds.includes(property.id)
                  ? { ...owner, propertyIds: [...owner.propertyIds, property.id] }
                  : owner
              )
            : state.rentalOwners,
          bankAccounts: state.bankAccounts.map((acct) => {
            const shouldLink =
              acct.id === property.defaultBankAccountId ||
              acct.id === property.operatingBankAccountId ||
              acct.id === property.depositTrustBankAccountId;
            if (shouldLink && !acct.propertyIds.includes(property.id)) {
              return { ...acct, propertyIds: [...acct.propertyIds, property.id] };
            }
            return acct;
          }),
        })),

      updateProperty: (propertyId, patch) =>
        set((state) => ({
          properties: state.properties.map((p) =>
            p.id === propertyId ? { ...p, ...patch } : p
          ),
        })),

      togglePropertyActive: (propertyId) =>
        set((state) => ({
          properties: state.properties.map((p) =>
            p.id === propertyId ? { ...p, isActive: !p.isActive } : p
          ),
        })),

      addUnit: (unit) =>
        set((state) => ({
          units: [...state.units, unit],
        })),

      updateUnit: (unitId, patch) =>
        set((state) => ({
          units: state.units.map((u) => (u.id === unitId ? { ...u, ...patch } : u)),
        })),

      addPropertyNote: (note) =>
        set((state) => ({
          propertyNotes: [note, ...state.propertyNotes],
        })),

      addPropertyFile: (file) =>
        set((state) => ({
          propertyFiles: [
            {
              ...file,
              sharedWithOwners: Boolean(file.sharedWithOwners),
              sharedWithTenants: Boolean(file.sharedWithTenants),
              sharing: computeFileSharingDisplay(file),
            },
            ...state.propertyFiles,
          ],
        })),

      updatePropertyFile: (fileId, patch) => {
        const state = get();
        const existing = state.propertyFiles.find((f) => f.id === fileId);
        if (!existing) {
          return { ok: false, error: 'File record not found.' };
        }
        if (
          existing.isMetadataOnlySnapshot &&
          (patch.sharedWithOwners === true || patch.sharedWithTenants === true)
        ) {
          return {
            ok: false,
            error:
              'Metadata-only snapshot observations have no stored binary bytes and cannot be shared to portals.',
          };
        }
        if (patch.category !== undefined) {
          const trimmedCat = patch.category.trim();
          if (!(FILE_CATEGORY_OPTIONS as readonly string[]).includes(trimmedCat)) {
            return {
              ok: false,
              error: `Unsupported file category "${trimmedCat}". Choose one of the 7 Buildium file categories.`,
            };
          }
        }
        const nextSharedOwners =
          patch.sharedWithOwners !== undefined
            ? Boolean(patch.sharedWithOwners)
            : Boolean(existing.sharedWithOwners);
        const nextSharedTenants =
          patch.sharedWithTenants !== undefined
            ? Boolean(patch.sharedWithTenants)
            : Boolean(existing.sharedWithTenants);

        // Preserve immutable artifact identity, fileName, hash, sizeBytes, and location
        const updated: PropertyFile = {
          ...existing,
          title: patch.title !== undefined ? patch.title.trim() || existing.fileName : existing.title,
          description: patch.description !== undefined ? patch.description.trim() : existing.description,
          category: patch.category !== undefined ? patch.category.trim() || 'Uncategorized' : existing.category,
          sharedWithOwners: nextSharedOwners,
          sharedWithTenants: nextSharedTenants,
          sharing: computeFileSharingDisplay({
            sharedWithOwners: nextSharedOwners,
            sharedWithTenants: nextSharedTenants,
          }),
          updatedAt: patch.updatedAt ?? '12/13/2026 10:35 AM',
          updatedBy: patch.updatedBy ?? 'Training Staff',
          // Explicitly lock immutable artifact fields
          id: existing.id,
          fileName: existing.fileName,
          propertyId: existing.propertyId,
          locationType: existing.locationType,
          artifactId: existing.artifactId,
          sha256: existing.sha256,
          sizeBytes: existing.sizeBytes,
          sizeLabel: existing.sizeLabel,
          isMetadataOnlySnapshot: existing.isMetadataOnlySnapshot,
        };

        set((s) => ({
          propertyFiles: s.propertyFiles.map((f) => (f.id === fileId ? updated : f)),
        }));
        return { ok: true, file: updated };
      },

      deletePropertyFile: (fileId) =>
        set((state) => ({
          propertyFiles: state.propertyFiles.filter((f) => f.id !== fileId),
          emailDrafts: markDeletedSourceAttachmentsInDrafts(state.emailDrafts, fileId),
        })),

      addRentalOwner: (owner) =>
        set((state) => ({
          rentalOwners: [...state.rentalOwners, owner],
        })),

      updateRentalOwner: (ownerId, patch) =>
        set((state) => ({
          rentalOwners: state.rentalOwners.map((o) =>
            o.id === ownerId ? { ...o, ...patch } : o
          ),
        })),

      addTenant: (tenant) =>
        set((state) => ({
          tenants: [...state.tenants, tenant],
        })),

      updateTenant: (tenantId, patch) =>
        set((state) => ({
          tenants: state.tenants.map((t) => (t.id === tenantId ? { ...t, ...patch } : t)),
        })),

      addLease: (lease) => {
        return get().createLeaseAtomic({ lease });
      },

      createLeaseAtomic: ({ lease, newApplicants = [], newTenants = [] }) => {
        const state = get();
        // Phase 4.1 Atomic validation BEFORE creating any tenant, applicant, or lease record!
        const validation = validateLeaseProposal(lease, {
          properties: state.properties,
          units: state.units,
          leases: state.leases,
        });
        if (!validation.valid) {
          return {
            ok: false,
            error: validation.error ?? 'Lease validation failed.',
          };
        }

        set((prev) => ({
          applicants:
            newApplicants.length > 0
              ? [
                  ...newApplicants.filter(
                    (na) => !prev.applicants.some((existing) => existing.id === na.id)
                  ),
                  ...prev.applicants,
                ]
              : prev.applicants,
          tenants:
            newTenants.length > 0
              ? [
                  ...prev.tenants,
                  ...newTenants.filter(
                    (nt) => !prev.tenants.some((existing) => existing.id === nt.id)
                  ),
                ]
              : prev.tenants,
          leases: [...prev.leases, lease],
          units:
            lease.status === 'Active'
              ? prev.units.map((u) =>
                  u.id === lease.unitId ? { ...u, occupancyStatus: 'Occupied' } : u
                )
              : prev.units,
        }));
        return { ok: true, lease };
      },

      updateLease: (leaseId, patch) =>
        set((state) => ({
          leases: state.leases.map((l) => (l.id === leaseId ? { ...l, ...patch } : l)),
        })),

      deleteLease: (leaseId) =>
        set((state) => ({
          leases: state.leases.filter((l) => l.id !== leaseId),
          renewalOffers: state.renewalOffers.filter((o) => o.leaseId !== leaseId),
          moveOutRecords: state.moveOutRecords.filter((m) => m.leaseId !== leaseId),
        })),

      addProspect: (prospect, initialRequest) =>
        set((state) => ({
          prospects: [prospect, ...state.prospects],
          propertyRequests: initialRequest
            ? [initialRequest, ...state.propertyRequests]
            : state.propertyRequests,
        })),

      updateProspect: (prospectId, patch) =>
        set((state) => ({
          prospects: state.prospects.map((p) =>
            p.id === prospectId ? { ...p, ...patch } : p
          ),
        })),

      attachPropertyToRequest: (requestId, propertyId, unitId) =>
        set((state) => ({
          propertyRequests: state.propertyRequests.map((req) =>
            req.id === requestId && !req.propertyId
              ? { ...req, propertyId, unitId }
              : req
          ),
        })),

      addApplicant: (applicant) =>
        set((state) => ({
          applicants: [applicant, ...state.applicants],
        })),

      updateApplicant: (applicantId, patch) =>
        set((state) => ({
          applicants: state.applicants.map((a) =>
            a.id === applicantId ? { ...a, ...patch } : a
          ),
        })),

      createRenewalOffer: (offer) =>
        set((state) => ({
          renewalOffers: [
            { ...offer, status: migrateRenewalOfferStatus(offer.status) },
            ...state.renewalOffers.filter((existing) => existing.leaseId !== offer.leaseId),
          ],
        })),

      updateRenewalOfferStatus: (offerId, status, comment) =>
        set((state) => ({
          renewalOffers: state.renewalOffers.map((o) =>
            o.id === offerId
              ? {
                  ...o,
                  status: migrateRenewalOfferStatus(status),
                  updatedAt: '12/13/2026',
                  comments: comment !== undefined ? comment : o.comments,
                  movedToAcceptedOffersQueue: o.movedToAcceptedOffersQueue ?? false,
                }
              : o
          ),
        })),

      updateRenewalOfferComment: (offerId, comment) =>
        set((state) => ({
          renewalOffers: state.renewalOffers.map((o) =>
            o.id === offerId ? { ...o, comments: comment } : o
          ),
        })),

      scheduleMoveOut: (record) =>
        set((state) => ({
          moveOutRecords: [
            {
              ...record,
              status: 'Notice given',
              queueComments: record.queueComments ?? '',
            },
            ...state.moveOutRecords.filter((m) => m.leaseId !== record.leaseId),
          ],
          tenants: state.tenants.map((t) =>
            record.tenantIds.includes(t.id)
              ? {
                  ...t,
                  movingOut: true,
                  moveOutDate: record.moveOutDate,
                  noticeGivenDate: record.noticeGivenDate,
                }
              : t
          ),
        })),

      undoMoveOut: (leaseId) =>
        set((state) => {
          const targetRecord = state.moveOutRecords.find((m) => m.leaseId === leaseId);
          const targetLease = state.leases.find((l) => l.id === leaseId);
          const tenantIds = new Set([
            ...(targetRecord?.tenantIds ?? []),
            ...(targetLease?.tenantIds ?? []),
          ]);
          return {
            moveOutRecords: state.moveOutRecords.filter((m) => m.leaseId !== leaseId),
            tenants: state.tenants.map((t) =>
              tenantIds.has(t.id)
                ? { ...t, movingOut: false, moveOutDate: null, noticeGivenDate: null }
                : t
            ),
          };
        }),

      updateMoveOutComment: (recordId, comment) =>
        set((state) => ({
          moveOutRecords: state.moveOutRecords.map((m) =>
            m.id === recordId ? { ...m, queueComments: comment } : m
          ),
        })),

      setVacancyComment: (unitId, comment) =>
        set((state) => ({
          vacancyComments: [
            ...state.vacancyComments.filter((c) => c.unitId !== unitId),
            { unitId, comment, updatedAt: '12/13/2026' },
          ],
        })),

      switchEnvironment: (targetEnvId) => {
        const current = get();
        if (current.activeEnvironmentId === targetEnvId) {
          setPersistedActiveEnvironmentId(targetEnvId);
          return;
        }
        // 1. Persist outgoing environment into its isolated storage slot
        const outgoingSlice = extractPersistedSlice(current);
        writeRawEnvironmentJson(
          current.activeEnvironmentId,
          JSON.stringify({ state: outgoingSlice, version: 0 })
        );

        // 2. Activate target environment + IndexedDB artifact namespace + bump monotonic token
        const nextToken = current.environmentSwitchToken + 1;
        setPersistedActiveEnvironmentId(targetEnvId);

        // 3. Hydrate target environment from its isolated storage slot (or clean seed/snapshot)
        const targetRaw = readRawEnvironmentJson(targetEnvId);
        const hydrated = hydrateEnvironmentState(targetEnvId, targetRaw);

        set({
          ...hydrated,
          activeEnvironmentId: targetEnvId,
          environmentSwitchToken: nextToken,
          lastEnvironmentError: null,
          globalSearchQuery: '',
          globalSearchOpen: false,
          bankToastMessage: null,
          emailComposer: { ...DEFAULT_EMAIL_COMPOSER },
        });
      },

      initializeTaskAttemptEnvironment: (targetEnvId, seedData, scenarioContext) => {
        const current = get();
        // 1. Persist outgoing environment cleanly so Live, Practice, Portfolio 2026, or prior attempts are untouched
        const outgoingSlice = extractPersistedSlice(current);
        writeRawEnvironmentJson(
          current.activeEnvironmentId,
          JSON.stringify({ state: outgoingSlice, version: 0 })
        );

        // 2. Activate isolated attempt namespace + bump monotonic token
        const nextToken = current.environmentSwitchToken + 1;
        setPersistedActiveEnvironmentId(targetEnvId);

        const freshSeed = structuredClone(seedData);
        const freshContext = structuredClone(scenarioContext);

        const nextState: Partial<AppStoreState> = {
          ...freshSeed,
          scenarioContext: freshContext,
          activeEnvironmentId: targetEnvId,
          environmentSwitchToken: nextToken,
          lastEnvironmentError: null,
          rentRollSortDir: 'asc',
          globalSearchQuery: '',
          globalSearchOpen: false,
          bankToastMessage: null,
          reportFavorites: [...DEFAULT_REPORT_FAVORITES],
          portalRole: 'staff',
          activePortalOwnerId: freshSeed.rentalOwners[0]?.id ?? 'owner-packet-test',
          activePortalResidentId: freshSeed.tenants[0]?.id ?? '',
          emailComposer: { ...DEFAULT_EMAIL_COMPOSER },
        };

        set(nextState);

        // 3. Immediately write the clean attempt state to its isolated storage slot for reload durability
        const persistedSlice = extractPersistedSlice(get());
        writeRawEnvironmentJson(
          targetEnvId,
          JSON.stringify({ state: persistedSlice, version: 0 })
        );
      },

      clearEnvironmentError: () => set({ lastEnvironmentError: null }),

      resetCurrentEnvironment: () => {
        return get().resetEnvironment(get().activeEnvironmentId);
      },

      resetEnvironment: async (envId) => {
        const startState = get();
        const startToken = startState.environmentSwitchToken;
        const wasActiveAtStart = startState.activeEnvironmentId === envId;

        if (wasActiveAtStart) {
          set({ isResettingEnvironment: true, lastEnvironmentError: null });
        }

        try {
          // Await durable artifact + storage cleanup BEFORE resetting in-memory state.
          // clearArtifactNamespace bumps the namespace reset epoch synchronously and serializes
          // against concurrent saves so new post-reset artifacts cannot be wiped by this reset.
          await clearEnvironmentStorageAndArtifacts(envId);
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : `Failed to reset environment "${envId}". Please retry.`;
          // Re-read current state after await; only display error in UI if still relevant
          set({
            isResettingEnvironment: false,
            lastEnvironmentError: message,
          });
          return { ok: false, error: message };
        }

        // CRITICAL: Re-read activeEnvironmentId and environmentSwitchToken AFTER awaiting cleanup!
        // Never use pre-await captured state to decide whether to overwrite the active store.
        const latest = get();
        if (
          latest.activeEnvironmentId === envId &&
          latest.environmentSwitchToken === startToken
        ) {
          const nextToken = latest.environmentSwitchToken + 1;
          const freshSeed = buildInitialSeedForEnvironment(envId);
          set({
            ...freshSeed,
            activeEnvironmentId: envId,
            environmentSwitchToken: nextToken,
            isResettingEnvironment: false,
            lastEnvironmentError: null,
            rentRollSortDir: 'asc',
            globalSearchQuery: '',
            globalSearchOpen: false,
            bankToastMessage: null,
            reportFavorites: [...DEFAULT_REPORT_FAVORITES],
            portalRole: 'staff',
            activePortalOwnerId: freshSeed.rentalOwners[0]?.id ?? 'owner-packet-test',
            activePortalResidentId: freshSeed.tenants[0]?.id ?? '',
            emailComposer: { ...DEFAULT_EMAIL_COMPOSER },
          });
        } else {
          // User switched away while reset was in flight: target environment storage is already
          // cleanly cleared for next switch, and the newly active environment remains untouched.
          set({ isResettingEnvironment: false });
        }

        return { ok: true };
      },

      // Phase 5 & 5.1 — Maintenance, Tasks, Vendors, Work Orders & Projects (atomic validation)
      addTask: (task) => {
        const state = get();
        if (state.tasks.some((t) => t.id === task.id)) {
          return { ok: true, task: state.tasks.find((t) => t.id === task.id) };
        }
        const normalized: TaskItem = {
          ...task,
          subject: (task.subject ?? '').trim(),
          propertyId: task.propertyId?.trim() || null,
          unitId: task.unitId?.trim() || null,
          assigneeId: task.assigneeId?.trim() || null,
          requesterId: task.requesterId?.trim() || null,
          requesterName: task.requesterName?.trim() || undefined,
          inIncomingQueue: Boolean(task.inIncomingQueue),
          comments: Array.isArray(task.comments) ? task.comments : [],
        };
        const check = validateAddTask(state, normalized);
        if (!check.ok) {
          return { ok: false, error: check.error };
        }
        set((s) => ({ tasks: [normalized, ...s.tasks] }));
        return { ok: true, task: normalized };
      },

      updateTask: (taskId, patch) => {
        const state = get();
        const normalizedPatch: Partial<TaskItem> = { ...patch };
        if (patch.subject !== undefined) normalizedPatch.subject = patch.subject.trim();
        if (patch.propertyId !== undefined) {
          normalizedPatch.propertyId = patch.propertyId?.trim() || null;
        }
        if (patch.unitId !== undefined) {
          normalizedPatch.unitId = patch.unitId?.trim() || null;
        }
        if (patch.assigneeId !== undefined) {
          normalizedPatch.assigneeId = patch.assigneeId?.trim() || null;
        }
        const check = validateUpdateTask(state, taskId, normalizedPatch);
        if (!check.ok) {
          return { ok: false, error: check.error };
        }
        let updated: TaskItem | undefined;
        set((s) => ({
          tasks: s.tasks.map((t) => {
            if (t.id === taskId) {
              updated = { ...t, ...normalizedPatch };
              return updated;
            }
            return t;
          }),
        }));
        return { ok: true, task: updated };
      },

      addTaskComment: (taskId, comment) =>
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  comments: t.comments.some((c) => c.id === comment.id)
                    ? t.comments
                    : [...t.comments, comment],
                }
              : t
          ),
        })),

      addVendor: (vendor) => {
        const state = get();
        const trimmedName = vendor.name.trim();
        if (!trimmedName) {
          return { ok: false, error: 'Vendor name is required.' };
        }
        if (state.vendors.some((v) => v.id === vendor.id)) {
          return { ok: true, vendor: state.vendors.find((v) => v.id === vendor.id) };
        }
        const normalized: Vendor = {
          ...vendor,
          name: trimmedName,
          isActive: vendor.isActive ?? true,
        };
        set((s) => ({ vendors: [...s.vendors, normalized] }));
        return { ok: true, vendor: normalized };
      },

      updateVendor: (vendorId, patch) =>
        set((state) => ({
          vendors: state.vendors.map((v) => (v.id === vendorId ? { ...v, ...patch } : v)),
        })),

      addWorkOrder: (workOrder) => {
        const state = get();
        if (state.workOrders.some((w) => w.id === workOrder.id)) {
          return { ok: true, workOrder: state.workOrders.find((w) => w.id === workOrder.id) };
        }
        const normalized: WorkOrderItem = {
          ...workOrder,
          taskId: (workOrder.taskId ?? '').trim(),
          vendorId: (workOrder.vendorId ?? '').trim(),
          propertyId: workOrder.propertyId?.trim() || null,
          unitId: workOrder.unitId?.trim() || null,
          assigneeId: workOrder.assigneeId?.trim() || null,
          subject: (workOrder.subject ?? '').trim(),
          status: workOrder.status || 'New',
          sendWorkOrderLinkToVendor: Boolean(workOrder.sendWorkOrderLinkToVendor),
          makeVendorPreferred: Boolean(workOrder.makeVendorPreferred),
          linkedWorkOrderIds: Array.isArray(workOrder.linkedWorkOrderIds)
            ? workOrder.linkedWorkOrderIds
            : [],
        };
        const check = validateAddWorkOrder(state, normalized);
        if (!check.ok) {
          return { ok: false, error: check.error };
        }
        set((s) => ({
          workOrders: [normalized, ...s.workOrders],
          // Optionally record preferred property on vendor ONLY if explicitly checked
          vendors:
            normalized.makeVendorPreferred && normalized.propertyId
              ? s.vendors.map((v) =>
                  v.id === normalized.vendorId
                    ? {
                        ...v,
                        preferredPropertyIds: Array.from(
                          new Set([...(v.preferredPropertyIds ?? []), normalized.propertyId!])
                        ),
                      }
                    : v
                )
              : s.vendors,
        }));
        return { ok: true, workOrder: normalized };
      },

      updateWorkOrder: (workOrderId, patch) => {
        const state = get();
        const normalizedPatch: Partial<WorkOrderItem> = { ...patch };
        if (patch.subject !== undefined) normalizedPatch.subject = patch.subject.trim();
        if (patch.propertyId !== undefined) {
          normalizedPatch.propertyId = patch.propertyId?.trim() || null;
        }
        if (patch.unitId !== undefined) {
          normalizedPatch.unitId = patch.unitId?.trim() || null;
        }
        if (patch.assigneeId !== undefined) {
          normalizedPatch.assigneeId = patch.assigneeId?.trim() || null;
        }
        const check = validateUpdateWorkOrder(state, workOrderId, normalizedPatch);
        if (!check.ok) {
          return { ok: false, error: check.error };
        }
        let updated: WorkOrderItem | undefined;
        set((s) => ({
          workOrders: s.workOrders.map((w) => {
            if (w.id === workOrderId) {
              updated = { ...w, ...normalizedPatch };
              return updated;
            }
            return w;
          }),
        }));
        return { ok: true, workOrder: updated };
      },

      addProject: (project, initialTaskIds = []) => {
        const state = get();
        if (state.projects.some((p) => p.id === project.id)) {
          return { ok: true, project: state.projects.find((p) => p.id === project.id) };
        }
        const normalized: ProjectItem = {
          ...project,
          name: (project.name ?? '').trim(),
          propertyId: (project.propertyId ?? '').trim(),
          unitId: project.unitId?.trim() || null,
          leadStaffId: project.leadStaffId?.trim() || null,
          category: project.category || 'Uncategorized',
        };
        const check = validateAddProject(state, normalized, initialTaskIds);
        if (!check.ok) {
          // Atomic rejection: neither the project nor any partial links are created
          return { ok: false, error: check.error };
        }
        const newLinks: TaskProjectLink[] = initialTaskIds.map((taskId) => ({
          id: `tpl-${normalized.id}-${taskId}`,
          taskId,
          projectId: normalized.id,
          linkedAt: normalized.createdDate,
        }));
        set((s) => ({
          projects: [normalized, ...s.projects],
          taskProjectLinks: [...s.taskProjectLinks, ...newLinks],
        }));
        return { ok: true, project: normalized };
      },

      updateProject: (projectId, patch) => {
        const state = get();
        const normalizedPatch: Partial<ProjectItem> = { ...patch };
        if (patch.name !== undefined) normalizedPatch.name = patch.name.trim();
        if (patch.propertyId !== undefined) {
          normalizedPatch.propertyId = patch.propertyId.trim();
        }
        if (patch.unitId !== undefined) {
          normalizedPatch.unitId = patch.unitId?.trim() || null;
        }
        if (patch.leadStaffId !== undefined) {
          normalizedPatch.leadStaffId = patch.leadStaffId?.trim() || null;
        }
        const check = validateUpdateProject(state, projectId, normalizedPatch);
        if (!check.ok) {
          return { ok: false, error: check.error };
        }
        let updated: ProjectItem | undefined;
        set((s) => ({
          projects: s.projects.map((p) => {
            if (p.id === projectId) {
              updated = { ...p, ...normalizedPatch };
              return updated;
            }
            return p;
          }),
        }));
        return { ok: true, project: updated };
      },

      linkTaskToProject: (taskId, projectId) => {
        const state = get();
        const check = validateLinkTaskToProject(state, taskId, projectId);
        if (!check.ok) {
          return { ok: false, error: check.error };
        }
        const link: TaskProjectLink = {
          id: `tpl-${projectId}-${taskId}`,
          taskId,
          projectId,
        };
        set((s) => ({
          taskProjectLinks: [...s.taskProjectLinks, link],
        }));
        return { ok: true, link };
      },

      unlinkTaskFromProject: (taskId, projectId) =>
        set((state) => ({
          taskProjectLinks: state.taskProjectLinks.filter(
            (l) => !(l.taskId === taskId && l.projectId === projectId)
          ),
        })),

      // Phase 6 — Communication, Email Drafts & Composer Session
      openEmailComposer: (options) => {
        const state = get();
        if (options?.draftId) {
          const existing = state.emailDrafts.find((d) => d.id === options.draftId);
          if (existing) {
            set({
              emailComposer: {
                isOpen: true,
                isMinimized: false,
                isFullScreen: false,
                draftId: existing.id,
              },
            });
            return existing.id;
          }
        }
        const newId = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const currentStaff =
          state.staffMembers.find((s) => s.isCurrentUser && !s.isImportedAlias) ??
          state.staffMembers.find((s) => s.isActive && !s.isImportedAlias);
        const draft = createEmptyEmailDraft({
          id: newId,
          fromName: currentStaff?.name || 'Training Staff',
          fromEmail: currentStaff?.email || 'training-staff@sandbox.local',
          createdBy: currentStaff?.name || 'Training Staff',
          initialPropertyIds: options?.initialPropertyIds,
          initialSubject: options?.initialSubject,
          initialBody: options?.initialBody,
        });
        set((s) => ({
          emailDrafts: upsertEmailDraftInList(s.emailDrafts, draft),
          emailComposer: {
            isOpen: true,
            isMinimized: false,
            isFullScreen: false,
            draftId: newId,
          },
        }));
        return newId;
      },

      closeEmailComposer: () =>
        set({
          emailComposer: { ...DEFAULT_EMAIL_COMPOSER },
        }),

      setEmailComposerMode: (patch) =>
        set((state) => ({
          emailComposer: {
            ...state.emailComposer,
            ...patch,
          },
        })),

      saveEmailDraft: (draft, guard) => {
        const state = get();
        if (state.portalRole !== 'staff') {
          return {
            ok: false,
            error: 'Email drafts can only be saved while in Staff View.',
          };
        }
        if (
          guard &&
          (state.activeEnvironmentId !== guard.environmentId ||
            state.environmentSwitchToken !== guard.environmentSwitchToken)
        ) {
          return {
            ok: false,
            error:
              'Draft save skipped because the active sandbox environment changed or reset.',
          };
        }
        const existing = state.emailDrafts.find((d) => d.id === draft.id);
        if (existing?.isImportedObservation) {
          return {
            ok: false,
            error: 'Imported snapshot email draft observations are read-only.',
          };
        }

        // Enforce attachment environment & artifact integrity before saving
        for (const att of draft.attachments) {
          if (att.environmentId && att.environmentId !== state.activeEnvironmentId) {
            return {
              ok: false,
              error: `Attachment "${att.fileName}" belongs to a different sandbox environment and cannot be saved to this draft.`,
            };
          }
          if (!att.artifactId || !att.sha256) {
            return {
              ok: false,
              error: `Attachment "${att.fileName}" is missing durable binary artifact metadata and cannot be saved.`,
            };
          }
        }

        // Validate property IDs
        const validPropertyIds = new Set(state.properties.map((p) => p.id));
        const filteredPropertyIds = Array.from(
          new Set(draft.recipientPropertyIds.filter((pid) => validPropertyIds.has(pid)))
        );
        const normalized: EmailDraft = {
          ...draft,
          recipientPropertyIds: filteredPropertyIds,
          status: 'Draft',
          isImportedObservation: false,
          lastEdited: draft.lastEdited || '12/13/2026',
        };
        try {
          set((s) => ({
            emailDrafts: upsertEmailDraftInList(s.emailDrafts, normalized),
          }));
        } catch (err) {
          return {
            ok: false,
            error: `Draft persistence failed: ${err instanceof Error ? err.message : String(err)}`,
          };
        }
        return { ok: true, draft: normalized };
      },

      deleteEmailDraft: (draftId) =>
        set((state) => {
          const target = state.emailDrafts.find((d) => d.id === draftId);
          if (target?.isImportedObservation) return state;
          return {
            emailDrafts: state.emailDrafts.filter((d) => d.id !== draftId),
            emailComposer:
              state.emailComposer.draftId === draftId
                ? { ...DEFAULT_EMAIL_COMPOSER }
                : state.emailComposer,
          };
        }),

      resetState: () => {
        return get().resetCurrentEnvironment();
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => environmentAwareStorage),
      partialize: (state) => extractPersistedSlice(state),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<AppStoreState> | undefined;
        const activeEnv = getPersistedActiveEnvironmentId();
        const isCustomDatasetEnv =
          activeEnv === 'portfolio-2026-12' || activeEnv.startsWith('task-attempt:');

        if (
          !persisted ||
          !Array.isArray(persisted.undepositedPayments) ||
          !Array.isArray(persisted.bankAccounts) ||
          persisted.bankAccounts.length === 0 ||
          !Array.isArray(persisted.reportCatalog) ||
          persisted.reportCatalog.length === 0 ||
          (!isCustomDatasetEnv &&
            (!Array.isArray(persisted.cashFlowRecords) ||
              persisted.cashFlowRecords.length === 0)) ||
          persisted.bankAccounts.some(
            (acct) => acct.id === 'acct-cedar' || acct.id === 'acct-reconcile'
          )
        ) {
          return currentState;
        }

        const mergedProperties = Array.isArray(persisted.properties)
          ? [...persisted.properties]
          : [...currentState.properties];
        const mergedUnits = Array.isArray(persisted.units)
          ? [...persisted.units]
          : [...currentState.units];
        const mergedOwners = Array.isArray(persisted.rentalOwners)
          ? [...persisted.rentalOwners]
          : [...currentState.rentalOwners];

        if (!isCustomDatasetEnv) {
          for (const seedProp of currentState.properties) {
            if (!mergedProperties.some((p) => p.id === seedProp.id)) {
              mergedProperties.push(seedProp);
            }
          }
          for (const seedUnit of currentState.units) {
            if (!mergedUnits.some((u) => u.id === seedUnit.id)) {
              mergedUnits.push(seedUnit);
            }
          }
          for (const seedOwner of currentState.rentalOwners) {
            if (!mergedOwners.some((o) => o.id === seedOwner.id)) {
              mergedOwners.push(seedOwner);
            }
          }
        }

        const migratedBills = Array.isArray(persisted.vendorBills)
          ? persisted.vendorBills.map((b) => migrateVendorBill(b))
          : currentState.vendorBills;

        return {
          ...currentState,
          ...persisted,
          activeEnvironmentId: activeEnv,
          properties: mergedProperties,
          units: mergedUnits,
          rentalOwners: mergedOwners,
          vendorBills: migratedBills,
          reportCatalog: currentState.reportCatalog,
          scenarioContext:
            persisted.scenarioContext && typeof persisted.scenarioContext.scenarioId === 'string'
              ? persisted.scenarioContext
              : buildDefaultScenarioContext(activeEnv),
          reportFavorites: Array.isArray(persisted.reportFavorites)
            ? persisted.reportFavorites
            : currentState.reportFavorites,
          propertyGroups: Array.isArray(persisted.propertyGroups)
            ? persisted.propertyGroups
            : [],
          batchedReports: Array.isArray(persisted.batchedReports)
            ? persisted.batchedReports
            : [],
          sharedOwnerFiles: Array.isArray(persisted.sharedOwnerFiles)
            ? persisted.sharedOwnerFiles
            : [],
          reportSettings: persisted.reportSettings ?? DEFAULT_REPORT_SETTINGS,
          portalRole:
            persisted.portalRole === 'owner' || persisted.portalRole === 'resident'
              ? persisted.portalRole
              : 'staff',
          activePortalOwnerId:
            persisted.activePortalOwnerId ||
            currentState.rentalOwners[0]?.id ||
            'owner-packet-test',
          activePortalResidentId:
            persisted.activePortalResidentId || currentState.tenants[0]?.id || '',
          emailComposer: { ...DEFAULT_EMAIL_COMPOSER },
          propertyNotes: Array.isArray(persisted.propertyNotes) ? persisted.propertyNotes : [],
          propertyFiles: Array.isArray(persisted.propertyFiles) ? persisted.propertyFiles : [],
          prospects: Array.isArray(persisted.prospects) ? persisted.prospects : [],
          propertyRequests: Array.isArray(persisted.propertyRequests)
            ? persisted.propertyRequests
            : [],
          applicants: Array.isArray(persisted.applicants) ? persisted.applicants : [],
          renewalOffers: migrateRenewalOffers(persisted.renewalOffers),
          moveOutRecords: Array.isArray(persisted.moveOutRecords) ? persisted.moveOutRecords : [],
          vacancyComments: Array.isArray(persisted.vacancyComments)
            ? persisted.vacancyComments
            : [],
          staffMembers:
            Array.isArray(persisted.staffMembers) && persisted.staffMembers.length > 0
              ? persisted.staffMembers
              : currentState.staffMembers,
          staffRoles:
            Array.isArray(persisted.staffRoles) && persisted.staffRoles.length > 0
              ? persisted.staffRoles
              : currentState.staffRoles,
          tasks: Array.isArray(persisted.tasks) ? persisted.tasks : currentState.tasks,
          workOrders: Array.isArray(persisted.workOrders)
            ? persisted.workOrders
            : currentState.workOrders,
          projects: Array.isArray(persisted.projects) ? persisted.projects : currentState.projects,
          taskProjectLinks: Array.isArray(persisted.taskProjectLinks)
            ? persisted.taskProjectLinks
            : currentState.taskProjectLinks,
          calendarEvents: Array.isArray(persisted.calendarEvents)
            ? persisted.calendarEvents
            : currentState.calendarEvents,
          emailDrafts: Array.isArray(persisted.emailDrafts)
            ? persisted.emailDrafts
            : currentState.emailDrafts,
          announcements: Array.isArray(persisted.announcements)
            ? persisted.announcements
            : currentState.announcements,
          residentCenterContacts: Array.isArray(persisted.residentCenterContacts)
            ? persisted.residentCenterContacts
            : currentState.residentCenterContacts,
          paymentCouponFixtures: Array.isArray(persisted.paymentCouponFixtures)
            ? persisted.paymentCouponFixtures
            : currentState.paymentCouponFixtures,
          configurationObservations: Array.isArray(persisted.configurationObservations)
            ? persisted.configurationObservations
            : currentState.configurationObservations,
        };
      },
    }
  )
);
