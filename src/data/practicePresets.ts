import type { SeedData } from '../types/domain';
import { createSeedSnapshot } from './seed';
import { CHARGE_1, PAYMENT_1 } from './leases';
import { UNDEP_PAYMENT_1 } from './undepositedPayments';
import { useAppStore } from '../store/useAppStore';
import {
  buildOwnerScopedSharedArtifact,
  generateAndPersistImmutableBatch,
} from '../utils/pdfZipGenerator';
import { saveArtifactBytes } from '../utils/documentBlobStore';

export const TRAINING_FILES_014_SHA256 =
  '78cced8ce7b45674bc6f70326404b09db450665849dd937b2100960e1ba14df2';
export const TRAINING_FILES_014_CONTENT =
  '[TRAINING] Property file verification\nReference: FILES-014\nFictional staff training file. No resident or owner information.\n';

export type PracticePresetName =
  | 'default'
  | 'empty-ledger'
  | 'after-charge'
  | 'after-payment'
  | 'banking-after-deposit'
  | 'bills-empty'
  | 'with-mc101-unpaid'
  | 'with-two-property-bills'
  | 'with-shared-owner-packet'
  | 'reconciliation-ready'
  | 'leasing-pipeline-ready'
  | 'juniper-property-ready'
  | 'juniper-unit1-renewal'
  | 'juniper-unit2-lifecycle'
  | 'juniper-unit2-vacant-maintenance'
  | 'juniper-task-project-ready'
  | 'juniper-comm-files-ready';

const TRAINING_LEASE_ID = 'lease-training-05';

export function buildPracticePresetSnapshot(preset: PracticePresetName): SeedData {
  const snapshot = createSeedSnapshot();

  if (preset === 'default') {
    return snapshot;
  }

  if (preset === 'empty-ledger') {
    snapshot.leases = snapshot.leases.map((lease) =>
      lease.id === TRAINING_LEASE_ID ? { ...lease, ledgerEntries: [] } : lease
    );
    snapshot.undepositedPayments = [];
    return snapshot;
  }

  if (preset === 'after-charge') {
    snapshot.leases = snapshot.leases.map((lease) =>
      lease.id === TRAINING_LEASE_ID
        ? { ...lease, ledgerEntries: [structuredClone(CHARGE_1)] }
        : lease
    );
    snapshot.undepositedPayments = [];
    return snapshot;
  }

  if (preset === 'after-payment') {
    snapshot.leases = snapshot.leases.map((lease) =>
      lease.id === TRAINING_LEASE_ID
        ? {
            ...lease,
            ledgerEntries: [structuredClone(CHARGE_1), structuredClone(PAYMENT_1)],
          }
        : lease
    );
    snapshot.undepositedPayments = [structuredClone(UNDEP_PAYMENT_1)];
    return snapshot;
  }

  if (preset === 'banking-after-deposit') {
    snapshot.bankTransactions = [
      ...snapshot.bankTransactions,
      {
        id: 'bt-trust-1',
        bankAccountId: 'acct-trust',
        propertyId: 'prop-sample',
        date: '11/6/2026',
        num: 'DEPS',
        paidBy: 'TRAINING-05',
        paidTo: '',
        memo: 'Lesson 5 deposit of offline rent receipt',
        paymentAmount: null,
        depositAmount: 750,
        cleared: false,
        linkedDepositId: 'dep-1',
      },
    ];
    snapshot.bankDeposits = [
      {
        id: 'dep-1',
        bankAccountId: 'acct-trust',
        date: '11/6/2026',
        memo: 'Lesson 5 deposit of offline rent receipt',
        printDepositSlips: false,
        paymentTransactionIds: ['tx-payment-1'],
        otherItems: [],
        totalAmount: 750,
      },
    ];
    snapshot.undepositedPayments = [];
    return snapshot;
  }

  if (preset === 'with-mc101-unpaid') {
    snapshot.vendorBills = [
      ...snapshot.vendorBills,
      {
        id: 'bill-mc101',
        date: '11/8/2026',
        dueDate: '11/15/2026',
        vendorId: 'vnd-sample',
        referenceNumber: 'MC-101',
        memo: 'Buildium training sample - paid repair',
        applyMarkups: false,
        status: 'Overdue',
        hasAlert: false,
        lineItems: [
          {
            id: 'bl-mc101-1',
            propertyId: 'prop-sample',
            unitId: 'property-level',
            accountId: 'repairs',
            description: 'Practice repair - pay by check',
            amount: 150,
          },
        ],
        totalAmount: 150,
      },
    ];
    return snapshot;
  }

  if (preset === 'with-two-property-bills' || preset === 'with-shared-owner-packet') {
    snapshot.vendorBills = [
      ...snapshot.vendorBills,
      {
        id: 'bill-mc101',
        date: '11/8/2026',
        dueDate: '11/15/2026',
        vendorId: 'vnd-sample',
        referenceNumber: 'MC-101',
        memo: 'Buildium training sample - paid repair',
        applyMarkups: false,
        status: 'Paid',
        hasAlert: false,
        paidDate: '11/12/2026',
        paidBankAccountId: 'acct-trust',
        paidCheckNumber: '1001',
        paidTransactionId: 'bt-trust-mc101',
        lineItems: [
          {
            id: 'bl-mc101-1',
            propertyId: 'prop-sample',
            unitId: 'property-level',
            accountId: 'repairs',
            description: 'Practice repair - paid by check',
            amount: 150,
          },
        ],
        totalAmount: 150,
      },
      {
        id: 'bill-cc201',
        date: '10/10/2026',
        dueDate: '10/20/2026',
        vendorId: 'vnd-sample',
        referenceNumber: 'CC-201',
        memo: 'Cedar Court October repair - unpaid aging sample',
        applyMarkups: false,
        status: 'Overdue',
        hasAlert: false,
        lineItems: [
          {
            id: 'bl-cc201-1',
            propertyId: 'prop-cedar-court',
            unitId: 'property-level',
            accountId: 'repairs',
            description: 'Cedar Court exterior maintenance',
            amount: 90,
          },
        ],
        totalAmount: 90,
      },
    ];
    snapshot.bankTransactions = [
      ...snapshot.bankTransactions,
      {
        id: 'bt-trust-1',
        bankAccountId: 'acct-trust',
        propertyId: 'prop-sample',
        scope: 'property',
        date: '11/6/2026',
        num: 'DEPS',
        paidBy: 'TRAINING-05',
        paidTo: '',
        memo: 'Lesson 5 deposit of offline rent receipt',
        paymentAmount: null,
        depositAmount: 750,
        cleared: false,
        linkedDepositId: 'dep-1',
      },
      {
        id: 'bt-trust-mc101',
        bankAccountId: 'acct-trust',
        propertyId: 'prop-sample',
        scope: 'property',
        offsetAccount: 'Repairs',
        date: '11/12/2026',
        num: '1001',
        paidBy: '',
        paidTo: 'Sample vendor',
        memo: 'Bill payment - MC-101',
        paymentAmount: 150,
        depositAmount: null,
        cleared: false,
        linkedBillId: 'bill-mc101',
      },
    ];
    snapshot.undepositedPayments = [];

    if (preset === 'with-shared-owner-packet') {
      snapshot.batchedReports = [
        {
          id: 'batch-cedar-demo',
          createdAt: '12/10/2026 09:30 AM',
          sharedAt: '12/10/2026 09:35 AM',
          sharedOwnerIds: ['owner-packet-test'],
          entityType: 'Rental properties',
          propertyIds: ['prop-cedar-court'],
          reportSlugs: ['rental-owner-statement', 'income-statement-detailed'],
          fromDate: '11/1/2026',
          toDate: '11/30/2026',
          basis: 'Cash',
          includeTransactionDetails: true,
          attachments: [],
          exportMode: 'consolidated',
          status: 'Ready',
          expiresLabel: 'Expires in 90 days',
          fileName: 'Cedar-Court-November-2026-Owner-Packet.pdf',
          pageCount: 3,
        },
      ];
      snapshot.sharedOwnerFiles = [
        {
          id: 'osf-cedar-demo',
          ownerId: 'owner-packet-test',
          propertyId: 'prop-cedar-court',
          batchId: 'batch-cedar-demo',
          fileName: 'Cedar-Court-November-2026-Owner-Packet.pdf',
          category: 'Shared Reports',
          uploadedAt: '12/10/2026 09:35 AM',
          sizeLabel: '14 KB',
          pageCount: 3,
        },
      ];
    }

    return snapshot;
  }

  if (preset === 'reconciliation-ready') {
    snapshot.bankAccounts = [
      ...snapshot.bankAccounts,
      {
        id: 'acct-recon-practice',
        name: 'Reconciliation Practice [TRAINING]',
        accountType: 'Checking',
        maskedNumber: '****9012',
        propertyIds: [],
        isActive: true,
        isUnlinkedTrainingAccount: true,
      },
    ];
    snapshot.bankTransactions = [
      ...snapshot.bankTransactions,
      {
        id: 'bt-recon-open',
        bankAccountId: 'acct-recon-practice',
        scope: 'company',
        offsetAccount: 'Opening Balance Equity',
        date: '12/1/2026',
        num: 'DEPS',
        paidBy: 'Opening Balance Equity',
        paidTo: '',
        memo: 'Opening balance deposit [TRAINING]',
        paymentAmount: null,
        depositAmount: 1000,
        cleared: true,
        isReconciled: true,
        reconciliationId: 'rec-practice-open',
      },
      {
        id: 'bt-recon-dep-750',
        bankAccountId: 'acct-recon-practice',
        scope: 'company',
        offsetAccount: 'Other Income',
        date: '12/3/2026',
        num: 'DEPS',
        paidBy: 'Other Income',
        paidTo: '',
        memo: 'December practice deposit',
        paymentAmount: null,
        depositAmount: 750,
        cleared: false,
      },
      {
        id: 'bt-recon-chk-9001',
        bankAccountId: 'acct-recon-practice',
        scope: 'company',
        offsetAccount: 'Repairs',
        date: '12/4/2026',
        num: '9001',
        paidBy: '',
        paidTo: 'Sample vendor',
        memo: 'Cleared training check 9001',
        paymentAmount: 150,
        depositAmount: null,
        cleared: false,
      },
      {
        id: 'bt-recon-chk-9002',
        bankAccountId: 'acct-recon-practice',
        scope: 'company',
        offsetAccount: 'Repairs',
        date: '12/7/2026',
        num: '9002',
        paidBy: '',
        paidTo: 'Sample vendor',
        memo: 'Outstanding training check 9002',
        paymentAmount: 50,
        depositAmount: null,
        cleared: false,
      },
    ];
    snapshot.reconciliations = [
      ...snapshot.reconciliations,
      {
        id: 'rec-practice-open',
        bankAccountId: 'acct-recon-practice',
        statementEndingDate: '12/1/2026',
        statementEndingBalance: 1000,
        fileCount: 0,
        beginningBalance: 0,
        clearedChecksTotal: 0,
        clearedDepositsTotal: 1000,
        unclearedChecksTotal: 0,
        unclearedDepositsTotal: 0,
        bookBalance: 1000,
        clearedTransactionIds: ['bt-recon-open'],
        unclearedTransactionIds: [],
        completedAt: '12/1/2026',
      },
    ];
    return snapshot;
  }

  if (preset === 'leasing-pipeline-ready') {
    return snapshot;
  }

  if (
    preset === 'juniper-property-ready' ||
    preset === 'juniper-unit1-renewal' ||
    preset === 'juniper-unit2-lifecycle' ||
    preset === 'juniper-unit2-vacant-maintenance' ||
    preset === 'juniper-task-project-ready' ||
    preset === 'juniper-comm-files-ready'
  ) {
    snapshot.properties = [
      ...snapshot.properties,
      {
        id: 'prop-juniper',
        name: 'Juniper Workshop [TRAINING]',
        ownerName: 'Packet Test Owner [TRAINING]',
        ownerId: 'owner-packet-test',
        propertyType: 'Residential - Multi-Family',
        propertySubType: 'Multi-Family',
        managerName: 'Training Staff Manager',
        streetAddress: '250 Juniper Lane',
        city: 'Boston',
        state: 'MA',
        postalCode: '02116',
        country: 'United States',
        address: '250 Juniper Lane, Boston, MA 02116',
        yearBuilt: '1995',
        listingDescription: '',
        propertyReserve: 0,
        isActive: true,
        defaultBankAccountId: 'acct-trust',
        operatingBankAccountId: 'acct-trust',
        depositTrustBankAccountId: 'acct-trust',
      },
    ];

    snapshot.units = [
      ...snapshot.units,
      {
        id: 'unit-juniper-1',
        label: '1',
        bedBath: '1 Bed / 1 Bath',
        bedrooms: '1 Bed',
        bathrooms: '1 Bath',
        streetAddress: '250 Juniper Lane - 1',
        address: '250 Juniper Lane - 1, Boston, MA 02116',
        occupancyStatus: preset === 'juniper-unit1-renewal' ? 'Occupied' : 'Vacant',
        listingStatus: 'Unlisted',
        listingRent: null,
        listingDescription: '',
        marketRent: 1550,
        propertyId: 'prop-juniper',
      },
    ];

    if (preset === 'juniper-unit1-renewal') {
      snapshot.tenants = [
        ...snapshot.tenants,
        {
          id: 'tenant-juniper-renewal',
          name: 'Renewal Fixture [TRAINING]',
          firstName: 'Renewal',
          lastName: 'Fixture [TRAINING]',
          status: 'Active',
          movingOut: false,
          email: '',
          phone: '',
        },
      ];
      snapshot.leases = [
        ...snapshot.leases,
        {
          id: 'lease-juniper-u1',
          displayName: 'Juniper Workshop [TRAINING] / 1 / Renewal Fixture [TRAINING]',
          status: 'Active',
          leaseType: 'Fixed',
          signatureStatus: 'Signed',
          eSignatureStatus: 'Not sent',
          leaseExecutionStatus: 'Executed',
          startDate: '1/1/2026',
          endDate: '1/31/2027',
          daysLeft: 49,
          rentAmount: 0,
          propertyId: 'prop-juniper',
          unitId: 'unit-juniper-1',
          tenantIds: ['tenant-juniper-renewal'],
          ledgerEntries: [],
        },
      ];
      return snapshot;
    }

    if (preset === 'juniper-unit2-lifecycle') {
      snapshot.units = [
        ...snapshot.units,
        {
          id: 'unit-juniper-2',
          label: '2',
          bedBath: '2 Bed / 1 Bath',
          bedrooms: '2 Bed',
          bathrooms: '1 Bath',
          streetAddress: '250 Juniper Lane - 2',
          address: '250 Juniper Lane - 2, Boston, MA 02116',
          occupancyStatus: 'Occupied',
          listingStatus: 'Unlisted',
          listingRent: null,
          listingDescription: '',
          marketRent: 1625,
          propertyId: 'prop-juniper',
        },
      ];
      snapshot.tenants = [
        ...snapshot.tenants,
        {
          id: 'tenant-juniper-u2-out',
          name: 'Outgoing Lifecycle [TRAINING]',
          firstName: 'Outgoing',
          lastName: 'Lifecycle [TRAINING]',
          status: 'Active',
          movingOut: false,
          email: '',
          phone: '',
        },
      ];
      snapshot.applicants = [
        ...snapshot.applicants,
        {
          id: 'app-juniper-u2-in',
          firstName: 'Incoming',
          lastName: 'Lifecycle [TRAINING]',
          name: 'Incoming Lifecycle [TRAINING]',
          email: '',
          phone: '',
          propertyId: 'prop-juniper',
          unitId: 'unit-juniper-2',
          decisionStatus: 'Approved',
          applicationStatus: 'Manual',
          onlineApplicationInviteSent: false,
          manualApplicationAcknowledged: true,
          screeningStatus: 'Manual acknowledgement recorded',
          moveInDate: '1/3/2027',
          createdAt: '12/12/2026',
        },
      ];
      snapshot.leases = [
        ...snapshot.leases,
        {
          id: 'lease-juniper-u2-out',
          displayName: 'Juniper Workshop [TRAINING] / 2 / Outgoing Lifecycle [TRAINING]',
          status: 'Active',
          leaseType: 'Fixed',
          signatureStatus: 'Signed',
          eSignatureStatus: 'Not sent',
          leaseExecutionStatus: 'Executed',
          startDate: '1/1/2026',
          endDate: '12/31/2026',
          daysLeft: 18,
          rentAmount: 1600,
          propertyId: 'prop-juniper',
          unitId: 'unit-juniper-2',
          tenantIds: ['tenant-juniper-u2-out'],
          ledgerEntries: [],
        },
        {
          id: 'lease-juniper-u2-in',
          displayName: 'Juniper Workshop [TRAINING] / 2 / Incoming Lifecycle [TRAINING]',
          status: 'Draft',
          leaseType: 'Fixed',
          signatureStatus: 'Unsigned',
          eSignatureStatus: 'Not sent',
          leaseExecutionStatus: 'Not executed',
          startDate: '1/3/2027',
          endDate: '12/31/2027',
          daysLeft: null,
          rentAmount: 1625,
          propertyId: 'prop-juniper',
          unitId: 'unit-juniper-2',
          tenantIds: [],
          applicantIds: ['app-juniper-u2-in'],
          ledgerEntries: [],
        },
      ];
      return snapshot;
    }

    if (
      preset === 'juniper-unit2-vacant-maintenance' ||
      preset === 'juniper-task-project-ready' ||
      preset === 'juniper-comm-files-ready'
    ) {
      snapshot.units = [
        ...snapshot.units,
        {
          id: 'unit-juniper-2',
          label: '2',
          bedBath: '2 Bed / 1 Bath',
          bedrooms: '2 Bed',
          bathrooms: '1 Bath',
          streetAddress: '250 Juniper Lane - 2',
          address: '250 Juniper Lane - 2, Boston, MA 02116',
          occupancyStatus: 'Vacant',
          listingStatus: 'Unlisted',
          listingRent: null,
          listingDescription: '',
          marketRent: 1625,
          propertyId: 'prop-juniper',
        },
      ];

      if (preset === 'juniper-task-project-ready') {
        snapshot.vendors = [
          ...snapshot.vendors,
          {
            id: 'vendor-juniper-test-repairs',
            name: 'Juniper Test Repairs [TRAINING]',
            isActive: true,
            isCompany: true,
            companyName: 'Juniper Test Repairs [TRAINING]',
            category: 'Uncategorized',
            primaryEmail: '',
            primaryPhone: '',
            insuranceProvider: '',
            insurancePolicyNumber: '',
            insuranceExpirationDate: '',
            preferredPropertyIds: [],
          },
        ];
        snapshot.tasks = [
          ...snapshot.tasks,
          {
            id: 'task-practice-maint-015',
            trainingReference: 'MAINT-015',
            taskType: 'Contact request',
            subject: '[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch',
            description:
              'Fictional vacant Unit 2 inspection finding. Adjust the closet strike plate and confirm the latch engages three times. No resident contact or vendor dispatch.',
            propertyId: 'prop-juniper',
            unitId: 'unit-juniper-2',
            category: 'Maintenance Request',
            subcategory: 'General',
            assigneeId: 'staff-training',
            requesterType: 'contact',
            requesterName: 'Training Reporter',
            requesterEmail: '',
            requesterPhone: '',
            status: 'New',
            priority: 'Normal',
            dueDate: null,
            createdDate: '12/11/2026',
            lastUpdatedDate: '12/11/2026',
            inIncomingQueue: false,
            staffNotificationDisclosed: true,
            comments: [],
          },
        ];
        snapshot.workOrders = [
          ...snapshot.workOrders,
          {
            id: 'wo-practice-maint-015',
            trainingReference: 'WO-015',
            taskId: 'task-practice-maint-015',
            propertyId: 'prop-juniper',
            unitId: 'unit-juniper-2',
            vendorId: 'vendor-juniper-test-repairs',
            assigneeId: 'staff-training',
            subject: '[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch',
            workToBePerformed:
              'Fictional training only. At Juniper Workshop Unit 2, inspect and adjust the closet-door strike plate. Verify that the latch engages on three consecutive tries. Do not dispatch or contact anyone.',
            vendorNotes: 'Unit 2 is vacant; confirm key access at office.',
            entryNotes: 'Key in office lockbox',
            entryAllowed: 'Yes',
            status: 'New',
            priority: 'Normal',
            dueDate: null,
            createdDate: '12/11/2026',
            makeVendorPreferred: false,
            sendWorkOrderLinkToVendor: false,
            linkedWorkOrderIds: [],
          },
        ];
      }

      if (preset === 'juniper-comm-files-ready') {
        snapshot.propertyFiles = [
          ...snapshot.propertyFiles,
          {
            id: 'file-practice-014',
            propertyId: 'prop-juniper',
            locationType: 'Rental',
            title: 'TRAINING-FILES-014.txt',
            fileName: 'TRAINING-FILES-014.txt',
            description: 'Juniper Workshop property-level training file fixture',
            category: 'Uncategorized',
            sharing: 'Not shared',
            sharedWithOwners: false,
            sharedWithTenants: false,
            uploadedAt: '12/11/2026',
            uploadedBy: 'Training Staff Manager',
            updatedAt: '12/11/2026',
            updatedBy: 'Training Staff Manager',
            mimeType: 'text/plain',
            sizeBytes: 124,
            sizeLabel: '124 B',
            artifactId: 'artifact-practice-training-files-014',
            sha256: TRAINING_FILES_014_SHA256,
            isMetadataOnlySnapshot: false,
          },
        ];
      }

      return snapshot;
    }

    return snapshot;
  }

  // 'bills-empty'
  snapshot.vendorBills = [];
  return snapshot;
}

export const PRACTICE_PRESETS: Record<PracticePresetName, () => SeedData> = {
  default: () => buildPracticePresetSnapshot('default'),
  'empty-ledger': () => buildPracticePresetSnapshot('empty-ledger'),
  'after-charge': () => buildPracticePresetSnapshot('after-charge'),
  'after-payment': () => buildPracticePresetSnapshot('after-payment'),
  'banking-after-deposit': () => buildPracticePresetSnapshot('banking-after-deposit'),
  'bills-empty': () => buildPracticePresetSnapshot('bills-empty'),
  'with-mc101-unpaid': () => buildPracticePresetSnapshot('with-mc101-unpaid'),
  'with-two-property-bills': () => buildPracticePresetSnapshot('with-two-property-bills'),
  'with-shared-owner-packet': () => buildPracticePresetSnapshot('with-shared-owner-packet'),
  'reconciliation-ready': () => buildPracticePresetSnapshot('reconciliation-ready'),
  'leasing-pipeline-ready': () => buildPracticePresetSnapshot('leasing-pipeline-ready'),
  'juniper-property-ready': () => buildPracticePresetSnapshot('juniper-property-ready'),
  'juniper-unit1-renewal': () => buildPracticePresetSnapshot('juniper-unit1-renewal'),
  'juniper-unit2-lifecycle': () => buildPracticePresetSnapshot('juniper-unit2-lifecycle'),
  'juniper-unit2-vacant-maintenance': () =>
    buildPracticePresetSnapshot('juniper-unit2-vacant-maintenance'),
  'juniper-task-project-ready': () => buildPracticePresetSnapshot('juniper-task-project-ready'),
  'juniper-comm-files-ready': () => buildPracticePresetSnapshot('juniper-comm-files-ready'),
};


/**
 * Generates and durably persists immutable PDF/ZIP/owner artifacts for the legacy
 * `with-shared-owner-packet` Practice Mode fixture strictly from the fixed documented
 * fixture snapshot (NEVER from mutable live accounting state).
 */
export async function hydrateFixedSharedOwnerPacketFixture(): Promise<SeedData> {
  const fixedSnapshot = buildPracticePresetSnapshot('with-shared-owner-packet');
  const legacyBatch = fixedSnapshot.batchedReports[0];
  const owner = fixedSnapshot.rentalOwners.find((o) => o.id === 'owner-packet-test');
  if (!legacyBatch || !owner) {
    return fixedSnapshot;
  }

  const persistedBatch = await generateAndPersistImmutableBatch(legacyBatch, {
    properties: fixedSnapshot.properties,
    units: fixedSnapshot.units,
    leases: fixedSnapshot.leases,
    vendorBills: fixedSnapshot.vendorBills,
    vendors: fixedSnapshot.vendors,
    bankTransactions: fixedSnapshot.bankTransactions,
    reportSettings: fixedSnapshot.reportSettings,
  });

  const ownerArtifact = await buildOwnerScopedSharedArtifact(persistedBatch, owner);
  fixedSnapshot.batchedReports = [persistedBatch];

  if (ownerArtifact) {
    fixedSnapshot.sharedOwnerFiles = [
      {
        id: 'osf-cedar-demo',
        ownerId: owner.id,
        propertyId: 'prop-cedar-court',
        authorizedPropertyIds: ownerArtifact.authorizedPropertyIds,
        batchId: persistedBatch.id,
        artifactId: ownerArtifact.artifactId,
        sha256: ownerArtifact.sha256,
        fileName: persistedBatch.fileName,
        category: 'Shared Reports',
        uploadedAt: '12/10/2026 09:35 AM',
        sizeLabel: `${Math.max(1, Math.round(ownerArtifact.sizeBytes / 1024))} KB`,
        pageCount: ownerArtifact.pageCount,
        previewPages: ownerArtifact.previewPages,
        isStaffOnly: false,
      },
    ];
  } else {
    fixedSnapshot.sharedOwnerFiles = [];
  }

  return fixedSnapshot;
}

export function applyPracticePreset(preset: PracticePresetName): void {
  const nextSnapshot = PRACTICE_PRESETS[preset]();
  const prevState = useAppStore.getState();
  const expectedToken = prevState.environmentSwitchToken + 1;
  useAppStore.setState({
    ...nextSnapshot,
    environmentSwitchToken: expectedToken,
    rentRollSortDir: 'asc',
    globalSearchQuery: '',
    bankToastMessage: null,
  });

  if (preset === 'with-shared-owner-packet') {
    void hydrateFixedSharedOwnerPacketFixture().then((hydrated) => {
      const current = useAppStore.getState();
      // Abort if user switched environments or started another preset/reset while hydrating
      if (
        current.environmentSwitchToken !== expectedToken ||
        current.activeEnvironmentId !== 'practice'
      ) {
        return;
      }
      if (current.batchedReports.some((b) => b.id === 'batch-cedar-demo')) {
        useAppStore.setState({
          batchedReports: hydrated.batchedReports,
          sharedOwnerFiles: hydrated.sharedOwnerFiles,
        });
      }
    });
  }

  if (preset === 'juniper-comm-files-ready') {
    const bytes = new TextEncoder().encode(TRAINING_FILES_014_CONTENT);
    void saveArtifactBytes('artifact-practice-training-files-014', bytes, 'practice').catch(
      () => {
        // Ignore in non-IndexedDB environments if unavailable
      }
    );
  }
}
