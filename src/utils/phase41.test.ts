import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DAYS_LEFT_BUCKET_OPTIONS,
  EIGHT_DAYS_LEFT_BUCKETS,
  RENEWAL_OFFER_STATUS_OPTIONS,
  hasDuplicateDraftLease,
  matchesDaysLeftBucket,
  parseStrictUsDate,
  resolveLeaseParticipantNames,
  selectRenewalOffersQueue,
  validateLeaseProposal,
} from './leasingLifecycle';
import {
  DATASET_PROVENANCE,
  TABLE_CLASSIFICATIONS,
  importSanitizedPortfolioSnapshot,
} from './portfolioDatasetImporter';
import {
  computeSha256Hex,
  deleteArtifactBytes,
  getActiveArtifactNamespace,
  loadAndVerifyArtifactBytes,
  saveVerifiedBinaryFile,
  setActiveArtifactNamespace,
} from './documentBlobStore';
import {
  createTaskAttemptEnvironmentId,
  getEnvironmentStorageKey,
  getPersistedActiveEnvironmentId,
  isValidEnvironmentId,
  setPersistedActiveEnvironmentId,
} from './sandboxEnvironments';
import { useAppStore } from '../store/useAppStore';
import { PRACTICE_LESSONS } from '../data/practiceLessons';
import { PRACTICE_PRESETS, buildPracticePresetSnapshot } from '../data/practicePresets';
import { computeIncomeStatementDetailed } from './trainingAccounting';
import type { Applicant, Lease } from '../types/domain';

describe('Phase 4.1 — Renewal offer statuses & 8 Buildium Days left buckets', () => {
  it('exposes the exact 5 observed Buildium renewal offer statuses (no Pending)', () => {
    assert.deepEqual(
      [...RENEWAL_OFFER_STATUS_OPTIONS],
      ['Waiting response', 'Not sent', 'Review needed', 'Accepted', 'Declined']
    );
    assert.equal(
      (RENEWAL_OFFER_STATUS_OPTIONS as readonly string[]).includes('Pending'),
      false
    );
  });

  it('exposes the exact 8 observed Buildium Days left buckets and classifies boundary dates accurately', () => {
    assert.deepEqual(
      EIGHT_DAYS_LEFT_BUCKETS.map((b) => b.value),
      [
        '241-plus',
        '181-240',
        '121-180',
        '91-120',
        '61-90',
        '31-60',
        '0-30',
        'expired',
      ]
    );
    assert.equal(DAYS_LEFT_BUCKET_OPTIONS[0]?.value, 'all');
    assert.ok(DAYS_LEFT_BUCKET_OPTIONS[0]?.label.includes('(8) 241+ days'));

    assert.equal(matchesDaysLeftBucket(300, '241-plus'), true);
    assert.equal(matchesDaysLeftBucket(241, '241-plus'), true);
    assert.equal(matchesDaysLeftBucket(240, '241-plus'), false);
    assert.equal(matchesDaysLeftBucket(240, '181-240'), true);
    assert.equal(matchesDaysLeftBucket(181, '181-240'), true);
    assert.equal(matchesDaysLeftBucket(180, '121-180'), true);
    assert.equal(matchesDaysLeftBucket(121, '121-180'), true);
    assert.equal(matchesDaysLeftBucket(120, '91-120'), true);
    assert.equal(matchesDaysLeftBucket(91, '91-120'), true);
    assert.equal(matchesDaysLeftBucket(90, '61-90'), true);
    assert.equal(matchesDaysLeftBucket(61, '61-90'), true);
    assert.equal(matchesDaysLeftBucket(60, '31-60'), true);
    assert.equal(matchesDaysLeftBucket(31, '31-60'), true);
    assert.equal(matchesDaysLeftBucket(30, '0-30'), true);
    assert.equal(matchesDaysLeftBucket(0, '0-30'), true);
    assert.equal(matchesDaysLeftBucket(-1, 'expired'), true);
    assert.equal(matchesDaysLeftBucket(null, 'all'), true);
    assert.equal(matchesDaysLeftBucket(null, '0-30'), false);
  });

  it('saves renewal offers as Not sent and filters Renewal offers queue by status', async () => {
    useAppStore.getState().switchEnvironment('live');
    await useAppStore.getState().resetCurrentEnvironment();

    const preset = buildPracticePresetSnapshot('juniper-unit1-renewal');
    useAppStore.setState({ ...preset });

    const offerId = 'offer-juniper-u1-test';
    useAppStore.getState().createRenewalOffer({
      id: offerId,
      leaseId: 'lease-juniper-u1',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-1',
      status: 'Not sent',
      offerExpirationDate: '12/28/2026',
      createdAt: '12/13/2026',
      offers: [
        {
          id: 'opt-1',
          label: 'Offer 1',
          leaseType: 'Fixed',
          durationMonths: 12,
          startDate: '2/1/2027',
          endDate: '1/31/2028',
          rentAmount: 925,
        },
        {
          id: 'opt-2',
          label: 'Offer 2',
          leaseType: 'At will',
          durationMonths: null,
          startDate: '2/1/2027',
          endDate: '',
          rentAmount: 975,
        },
      ],
      movedToAcceptedOffersQueue: false,
    });

    const saved = useAppStore.getState().renewalOffers.find((o) => o.id === offerId);
    assert.ok(saved);
    assert.equal(saved.status, 'Not sent');

    const state = useAppStore.getState();
    assert.equal(
      selectRenewalOffersQueue(
        {
          leases: state.leases,
          properties: state.properties,
          units: state.units,
          tenants: state.tenants,
          renewalOffers: state.renewalOffers,
        },
        { propertyId: 'all', offerStatus: 'Not sent' }
      ).rows.length,
      1
    );
    assert.equal(
      selectRenewalOffersQueue(
        {
          leases: state.leases,
          properties: state.properties,
          units: state.units,
          tenants: state.tenants,
          renewalOffers: state.renewalOffers,
        },
        { propertyId: 'all', offerStatus: 'Accepted' }
      ).rows.length,
      0
    );

    // Update status to Accepted: original active lease & Accepted offers queue stay unchanged
    useAppStore.getState().updateRenewalOfferStatus(offerId, 'Accepted', 'Training acceptance');
    const updated = useAppStore.getState().renewalOffers.find((o) => o.id === offerId);
    assert.equal(updated?.status, 'Accepted');
    assert.equal(updated?.movedToAcceptedOffersQueue, false);
    const activeLease = useAppStore.getState().leases.find((l) => l.id === 'lease-juniper-u1');
    assert.equal(activeLease?.rentAmount, 0);
    assert.equal(activeLease?.endDate, '1/31/2027');

    await useAppStore.getState().resetCurrentEnvironment();
  });
});

describe('Phase 4.1 — Atomic lease validation & same-name applicant/tenant isolation', () => {
  it('validates strict calendar dates and rejects invalid leases atomically with zero orphan records', async () => {
    assert.equal(parseStrictUsDate('2/30/2026'), null);
    assert.equal(parseStrictUsDate('2/29/2026'), null);
    assert.ok(parseStrictUsDate('2/29/2028') instanceof Date);

    useAppStore.getState().switchEnvironment('live');
    await useAppStore.getState().resetCurrentEnvironment();

    const beforeApplicants = useAppStore.getState().applicants.length;
    const beforeTenants = useAppStore.getState().tenants.length;
    const beforeLeases = useAppStore.getState().leases.length;

    const baseDraft: Lease = {
      id: 'lease-atomic-1',
      displayName: 'Cedar Court [TRAINING] - 1 | Orphan',
      status: 'Draft',
      leaseType: 'Fixed',
      signatureStatus: 'Unsigned',
      eSignatureStatus: 'Not sent',
      leaseExecutionStatus: 'Not executed',
      startDate: '2/30/2026',
      endDate: '12/31/2026',
      daysLeft: null,
      rentAmount: 1400,
      propertyId: 'prop-cedar-court',
      unitId: 'unit-cedar-1',
      tenantIds: [],
      applicantIds: ['app-orphan-1'],
      ledgerEntries: [],
    };

    const orphanApplicant: Applicant = {
      id: 'app-orphan-1',
      firstName: 'Orphan',
      lastName: 'ShouldNotExist',
      name: 'Orphan ShouldNotExist',
      email: 'orphan@example.com',
      propertyId: 'prop-cedar-court',
      unitId: 'unit-cedar-1',
      decisionStatus: 'Undecided',
      applicationStatus: 'Not started',
      onlineApplicationInviteSent: false,
      screeningStatus: 'Not requested',
      createdAt: '12/13/2026',
    };

    // 1. Invalid calendar date (2/30/2026) with an inline applicant must create ZERO orphans
    const res1 = useAppStore.getState().createLeaseAtomic({
      lease: baseDraft,
      newApplicants: [orphanApplicant],
    });
    assert.equal(res1.ok, false);
    assert.equal(useAppStore.getState().applicants.length, beforeApplicants);
    assert.equal(useAppStore.getState().tenants.length, beforeTenants);
    assert.equal(useAppStore.getState().leases.length, beforeLeases);

    // 2. End date before start date must fail atomically with zero orphans
    const res2 = useAppStore.getState().createLeaseAtomic({
      lease: {
        ...baseDraft,
        id: 'lease-atomic-2',
        status: 'Active',
        signatureStatus: 'Signed',
        startDate: '12/31/2026',
        endDate: '1/1/2026',
        tenantIds: ['tenant-orphan-1'],
        applicantIds: [],
      },
      newTenants: [
        {
          id: 'tenant-orphan-1',
          name: 'OrphanTenant ShouldNotExist',
          firstName: 'OrphanTenant',
          lastName: 'ShouldNotExist',
          status: 'Active',
          movingOut: false,
          email: 'orphan.tenant@example.com',
        },
      ],
    });
    assert.equal(res2.ok, false);
    assert.equal(useAppStore.getState().tenants.length, beforeTenants);
    assert.equal(useAppStore.getState().leases.length, beforeLeases);

    // 3. Property/unit mismatch must fail atomically
    const res3 = useAppStore.getState().createLeaseAtomic({
      lease: {
        ...baseDraft,
        id: 'lease-atomic-3',
        propertyId: 'prop-cedar-court',
        unitId: 'unit-a', // belongs to prop-sample!
        startDate: '1/1/2027',
        endDate: '12/31/2027',
      },
      newApplicants: [orphanApplicant],
    });
    assert.equal(res3.ok, false);
    assert.equal(useAppStore.getState().applicants.length, beforeApplicants);
    assert.equal(useAppStore.getState().leases.length, beforeLeases);

    // 4. Overlapping active lease on occupied unit-a must fail atomically
    const state = useAppStore.getState();
    const overlapCheck = validateLeaseProposal(
      {
        ...baseDraft,
        id: 'lease-atomic-overlap',
        status: 'Active',
        signatureStatus: 'Signed',
        propertyId: 'prop-sample',
        unitId: 'unit-a',
        startDate: '5/1/2026',
        endDate: '12/31/2026',
        rentAmount: 1200,
        tenantIds: ['tenant-practice'],
        applicantIds: [],
      },
      {
        properties: state.properties,
        units: state.units,
        leases: state.leases,
      }
    );
    assert.equal(overlapCheck.valid, false);
  });

  it('isolates two same-name applicants by ID without name collision or merging', async () => {
    useAppStore.getState().switchEnvironment('live');
    await useAppStore.getState().resetCurrentEnvironment();

    const app1Id = 'app-alex-1';
    const app2Id = 'app-alex-2';
    useAppStore.getState().addApplicant({
      id: app1Id,
      firstName: 'Alex',
      lastName: 'Morgan',
      name: 'Alex Morgan',
      email: 'alex.morgan.1@example.com',
      propertyId: 'prop-cedar-court',
      unitId: 'unit-cedar-1',
      decisionStatus: 'Approved',
      applicationStatus: 'Manual',
      onlineApplicationInviteSent: false,
      screeningStatus: 'Not requested',
      createdAt: '12/13/2026',
    });
    useAppStore.getState().addApplicant({
      id: app2Id,
      firstName: 'Alex',
      lastName: 'Morgan',
      name: 'Alex Morgan',
      email: 'alex.morgan.2@example.com',
      propertyId: 'prop-cedar-court',
      unitId: 'unit-cedar-1',
      decisionStatus: 'Approved',
      applicationStatus: 'Manual',
      onlineApplicationInviteSent: false,
      screeningStatus: 'Not requested',
      createdAt: '12/13/2026',
    });

    const draft1 = useAppStore.getState().createLeaseAtomic({
      lease: {
        id: 'lease-alex-1',
        displayName: 'Cedar Court [TRAINING] - 1 | Alex Morgan',
        status: 'Draft',
        leaseType: 'Fixed',
        signatureStatus: 'Unsigned',
        eSignatureStatus: 'Not sent',
        leaseExecutionStatus: 'Not executed',
        startDate: '1/1/2027',
        endDate: '12/31/2027',
        daysLeft: null,
        rentAmount: 1500,
        propertyId: 'prop-cedar-court',
        unitId: 'unit-cedar-1',
        tenantIds: [],
        applicantIds: [app1Id],
        ledgerEntries: [],
      },
    });
    assert.equal(draft1.ok, true);

    // Same name, DIFFERENT applicant ID on same unit/dates is NOT treated as duplicate
    assert.equal(
      hasDuplicateDraftLease(useAppStore.getState().leases, {
        unitId: 'unit-cedar-1',
        startDate: '1/1/2027',
        endDate: '12/31/2027',
        tenantIds: [],
        applicantIds: [app2Id],
      }),
      false
    );
    // Exact SAME applicant ID on same unit/dates IS caught as duplicate
    assert.equal(
      hasDuplicateDraftLease(useAppStore.getState().leases, {
        unitId: 'unit-cedar-1',
        startDate: '1/1/2027',
        endDate: '12/31/2027',
        tenantIds: [],
        applicantIds: [app1Id],
      }),
      true
    );

    const draft2 = useAppStore.getState().createLeaseAtomic({
      lease: {
        id: 'lease-alex-2',
        displayName: 'Cedar Court [TRAINING] - 1 | Alex Morgan',
        status: 'Draft',
        leaseType: 'Fixed',
        signatureStatus: 'Unsigned',
        eSignatureStatus: 'Not sent',
        leaseExecutionStatus: 'Not executed',
        startDate: '1/1/2027',
        endDate: '12/31/2027',
        daysLeft: null,
        rentAmount: 1500,
        propertyId: 'prop-cedar-court',
        unitId: 'unit-cedar-1',
        tenantIds: [],
        applicantIds: [app2Id],
        ledgerEntries: [],
      },
    });
    assert.equal(draft2.ok, true);

    const state = useAppStore.getState();
    const l1 = state.leases.find((l) => l.id === draft1.lease?.id)!;
    const l2 = state.leases.find((l) => l.id === draft2.lease?.id)!;
    assert.deepEqual(l1.applicantIds, [app1Id]);
    assert.deepEqual(l2.applicantIds, [app2Id]);
    assert.deepEqual(l1.tenantIds, []);
    assert.deepEqual(l2.tenantIds, []);
    assert.deepEqual(
      resolveLeaseParticipantNames(l1, state.tenants, state.applicants),
      ['Alex Morgan']
    );

    await useAppStore.getState().resetCurrentEnvironment();
  });
});

describe('Phase 4.1 — Environment & IndexedDB artifact namespace isolation + Practice presets', () => {
  it('supports live, practice, portfolio-2026-12, and future task-attempt:* namespaces cleanly', async () => {
    const taskEnv = createTaskAttemptEnvironmentId('attempt-42');
    assert.equal(taskEnv, 'task-attempt:attempt-42');
    assert.equal(isValidEnvironmentId(taskEnv), true);
    assert.notEqual(
      getEnvironmentStorageKey('live'),
      getEnvironmentStorageKey('practice')
    );
    assert.notEqual(
      getEnvironmentStorageKey('portfolio-2026-12'),
      getEnvironmentStorageKey(taskEnv)
    );

    // Verify artifact namespace isolation for identical artifact IDs
    const bytesLive = new TextEncoder().encode('LIVE-BINARY-BYTES');
    const bytesPractice = new TextEncoder().encode('PRACTICE-BINARY-BYTES');
    const sharedId = 'propfile-namespace-test';

    setActiveArtifactNamespace('live');
    const savedLive = await saveVerifiedBinaryFile(sharedId, bytesLive);
    setActiveArtifactNamespace('practice');
    const savedPractice = await saveVerifiedBinaryFile(sharedId, bytesPractice);

    assert.notEqual(savedLive.sha256, savedPractice.sha256);

    // Reading in practice returns practice bytes
    const loadedPractice = await loadAndVerifyArtifactBytes(
      sharedId,
      savedPractice.sha256,
      'Practice test'
    );
    assert.equal(loadedPractice.ok, true);
    if (loadedPractice.ok) {
      assert.equal(new TextDecoder().decode(loadedPractice.bytes), 'PRACTICE-BINARY-BYTES');
    }

    // Deleting in practice leaves live intact
    await deleteArtifactBytes(sharedId);
    setActiveArtifactNamespace('live');
    const loadedLive = await loadAndVerifyArtifactBytes(
      sharedId,
      savedLive.sha256,
      'Live test'
    );
    assert.equal(loadedLive.ok, true);
    if (loadedLive.ok) {
      assert.equal(new TextDecoder().decode(loadedLive.bytes), 'LIVE-BINARY-BYTES');
    }

    // Corrupted hash check fails closed
    const mismatch = await loadAndVerifyArtifactBytes(sharedId, '0'.repeat(64), 'Tampered test');
    assert.equal(mismatch.ok, false);
    if (!mismatch.ok) {
      assert.equal(mismatch.reason, 'hash-mismatch');
    }

    await deleteArtifactBytes(sharedId);
    setPersistedActiveEnvironmentId('live');
    assert.equal(getPersistedActiveEnvironmentId(), 'live');
    assert.equal(getActiveArtifactNamespace(), 'live');
  });

  it('preserves all 19 prior Practice lessons, adds 7 Phase 4 leasing lessons, and keeps TRAINING-05 untouched', () => {
    const priorLessons = PRACTICE_LESSONS.filter(
      (l) => l.module === 'rentals' || l.module === 'accounting' || l.module === 'reports'
    );
    const phase4Lessons = PRACTICE_LESSONS.filter((l) => l.module === 'leasing');
    assert.equal(priorLessons.length, 19);
    assert.equal(phase4Lessons.length, 7);

    // Verify all Phase 4 presets preserve TRAINING-05 lease ledger untouched
    for (const presetName of [
      'leasing-pipeline-ready',
      'juniper-property-ready',
      'juniper-unit1-renewal',
      'juniper-unit2-lifecycle',
    ] as const) {
      const snap = PRACTICE_PRESETS[presetName]();
      const t05 = snap.leases.find((l) => l.id === 'lease-training-05');
      assert.ok(t05);
      assert.equal(t05.ledgerEntries.length, 2);
      assert.equal(t05.rentAmount, 1200);
    }
  });
});

describe('Phase 4.1 — December 2026 Sanitized Portfolio Dataset (52 tables / 3,810 rows)', () => {
  it('validates all 52 tables, exact row counts, PK/FK integrity, idempotency, immutability, unknown-value preservation, and accounting safeguards', async () => {
    const res1 = importSanitizedPortfolioSnapshot();
    const res2 = importSanitizedPortfolioSnapshot();

    // 1. Provenance & full 52-table classification
    assert.equal(Object.keys(TABLE_CLASSIFICATIONS).length, 52);
    assert.equal(res1.validationReport.tableCount, 52);
    assert.equal(res1.validationReport.totalRowCount, 3810);
    assert.equal(
      res1.validationReport.tables.reduce((sum, t) => sum + t.duplicatePrimaryKeys, 0),
      0
    );
    assert.equal(res1.validationReport.errors.length, 0);
    assert.equal(res1.ok, true);
    assert.equal(
      DATASET_PROVENANCE.archiveSha256,
      '0cda5a5dfd82cc4a729a12396a52252c8a6b90c87feac18080c97b2059cb52f3'
    );

    // 2. Exact entity counts matching verified sanitized archive
    assert.equal(res1.seedData.properties.length, 15);
    assert.equal(res1.seedData.units.length, 46);
    assert.equal(res1.seedData.tenants.length, 27);
    assert.equal(res1.seedData.rentalOwners.length, 7);
    assert.equal(res1.seedData.applicants.length, 11);
    assert.equal(res1.seedData.prospects.length, 18);
    assert.equal(res1.seedData.leases.filter((l) => l.status !== 'Draft').length, 24);
    assert.equal(res1.seedData.leases.filter((l) => l.status === 'Draft').length, 9);
    assert.equal(res1.seedData.renewalOffers.length, 1);
    assert.equal(res1.seedData.moveOutRecords.length, 1);
    assert.equal(res1.seedData.bankAccounts.length, 11);
    assert.equal(res1.seedData.vendors.length, 33);
    assert.equal(res1.seedData.vendorBills.length, 18);
    assert.equal(res1.seedData.reconciliations.length, 2);

    // 3. Accounting safeguards: NEVER post 2,458 GL lines or captured reports as live bank transactions
    assert.equal(res1.seedData.bankTransactions.length, 4);
    assert.equal(res1.capturedReports.reportRuns.length, 13);
    assert.equal(res1.capturedReports.generalLedgerLineCount, 2458);

    // 4. Unknown values preserved as unknown (never fabricated or coerced to 0)
    const unknownOccUnits = res1.seedData.units.filter((u) => u.occupancyStatus === 'Unknown');
    assert.equal(unknownOccUnits.length, 1);
    const unlinkedProperties = res1.seedData.properties.filter((p) => !p.ownerId);
    assert.equal(unlinkedProperties.length, 5);
    const metadataOnlyFiles = res1.seedData.propertyFiles.filter((f) => f.isMetadataOnlySnapshot);
    assert.equal(metadataOnlyFiles.length, 1);
    assert.equal(metadataOnlyFiles[0].fileName, 'TRAINING-FILES-014.txt');
    assert.equal(metadataOnlyFiles[0].artifactId, undefined);

    // 5. Read-only normalized source is frozen; writable exploration copies are independent
    assert.equal(Object.isFrozen(res1.normalizedSource), true);
    assert.equal(Object.isFrozen(res1.normalizedSource.properties), true);
    assert.equal(Object.isFrozen(res1.capturedReports), true);

    // 6. Idempotent import
    assert.deepEqual(
      res1.seedData.properties.map((p) => p.id),
      res2.seedData.properties.map((p) => p.id)
    );
    assert.deepEqual(
      res1.seedData.units.map((u) => u.id),
      res2.seedData.units.map((u) => u.id)
    );

    // 7. Switching to portfolio-2026-12 and back to live preserves Live Mode November accounting tie-out
    useAppStore.getState().switchEnvironment('live');
    await useAppStore.getState().resetCurrentEnvironment();
    const liveBefore = useAppStore.getState();
    const novPnlBefore = computeIncomeStatementDetailed(
      liveBefore.properties,
      liveBefore.units,
      liveBefore.leases,
      liveBefore.vendorBills,
      liveBefore.vendors,
      liveBefore.bankTransactions,
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Accrual',
      }
    );

    useAppStore.getState().switchEnvironment('portfolio-2026-12');
    assert.equal(useAppStore.getState().activeEnvironmentId, 'portfolio-2026-12');
    assert.equal(useAppStore.getState().properties.length, 15);
    assert.equal(useAppStore.getState().units.length, 46);

    // Mutating inside portfolio-2026-12 and resetting restores exact 15 properties cleanly
    useAppStore.getState().addPropertyNote({
      id: 'note-temp-1',
      propertyId: 'P-27c635e37067',
      body: 'Temporary exploration note',
      createdAt: '12/13/2026',
      author: 'Staff',
    });
    assert.equal(useAppStore.getState().propertyNotes.length, 1);
    await useAppStore.getState().resetCurrentEnvironment();
    assert.equal(useAppStore.getState().propertyNotes.length, 0);
    assert.equal(useAppStore.getState().properties.length, 15);

    // Returning to Live Mode restores exact November accounting tie-out untouched
    useAppStore.getState().switchEnvironment('live');
    const liveAfter = useAppStore.getState();
    const novPnlAfter = computeIncomeStatementDetailed(
      liveAfter.properties,
      liveAfter.units,
      liveAfter.leases,
      liveAfter.vendorBills,
      liveAfter.vendors,
      liveAfter.bankTransactions,
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Accrual',
      }
    );
    assert.equal(novPnlAfter.netIncome, novPnlBefore.netIncome);
    assert.equal(liveAfter.properties.length, liveBefore.properties.length);

    // Verify real public/samples/TRAINING-FILES-014.txt asset bytes (124 B) and exact SHA-256 digest
    const sample14Bytes = new Uint8Array(
      fs.readFileSync(path.resolve(process.cwd(), 'public/samples/TRAINING-FILES-014.txt'))
    );
    assert.equal(sample14Bytes.byteLength, 124);
    assert.equal(
      await computeSha256Hex(sample14Bytes),
      '78cced8ce7b45674bc6f70326404b09db450665849dd937b2100960e1ba14df2'
    );
  });
});
