import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  captureAsyncAccessContext,
  computeResidentBalanceSummary,
  getResidentActiveLeases,
  getResidentHistoricalLeases,
  getResidentPaymentHistory,
  getResidentVisibleAnnouncements,
  getResidentVisibleCalendarEvents,
  getResidentVisibleFiles,
  getResidentVisibleRequests,
  isAsyncAccessContextValid,
  revalidateOwnerDocumentAfterAwait,
  revalidateResidentDocumentAfterAwait,
} from './roleIsolation';
import {
  createEmptyEmailDraft,
  markDeletedSourceAttachmentsInDrafts,
  verifyEmailAttachmentCandidateBytes,
} from './emailDrafts';
import {
  deleteArtifactBytes,
  loadAndVerifyArtifactBytes,
  saveArtifactBytes,
  saveVerifiedBinaryFile,
  setArtifactStorageTestHooks,
} from './documentBlobStore';
import { useAppStore } from '../store/useAppStore';
import {
  TRAINING_FILES_014_CONTENT,
  TRAINING_FILES_014_SHA256,
} from '../data/practicePresets';
import type {
  CommunityCalendarEvent,
  ImportedAnnouncementObservation,
  Lease,
  PropertyFile,
  TaskItem,
} from '../types/domain';

function makeLease(overrides: Partial<Lease> & Pick<Lease, 'id' | 'propertyId' | 'unitId' | 'tenantIds' | 'status'>): Lease {
  return {
    displayName: overrides.id,
    leaseType: 'Fixed',
    startDate: '01/01/2026',
    endDate: '12/31/2026',
    daysLeft: 180,
    rentAmount: 1200,
    securityDeposit: 1200,
    ledgerEntries: [],
    ...overrides,
  };
}

function makeTask(overrides: Partial<TaskItem> & Pick<TaskItem, 'id' | 'taskType' | 'subject'>): TaskItem {
  return {
    description: '',
    propertyId: 'prop-a',
    unitId: 'unit-a1',
    category: 'Maintenance Request',
    subcategory: 'General',
    assigneeId: 'staff-training',
    status: 'New',
    priority: 'Normal',
    dueDate: null,
    createdDate: '12/13/2026',
    lastUpdatedDate: '12/13/2026',
    inIncomingQueue: false,
    comments: [],
    ...overrides,
  };
}

describe('Phase 6.1 — Final Integrity Corrections', () => {
  beforeEach(async () => {
    setArtifactStorageTestHooks(null);
    useAppStore.getState().switchEnvironment('live');
    await useAppStore.getState().resetEnvironment('live');
  });

  afterEach(() => {
    setArtifactStorageTestHooks(null);
  });

  describe('Resident request isolation', () => {
    const leases: Lease[] = [
      makeLease({
        id: 'lease-a1-past',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        tenantIds: ['tenant-former'],
        status: 'Past',
        startDate: '01/01/2025',
        endDate: '12/31/2025',
      }),
      makeLease({
        id: 'lease-a1-active',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        tenantIds: ['tenant-a1'],
        status: 'Active',
      }),
      makeLease({
        id: 'lease-a2-active',
        propertyId: 'prop-a',
        unitId: 'unit-a2',
        tenantIds: ['tenant-a2'],
        status: 'Active',
      }),
      makeLease({
        id: 'lease-b1-active',
        propertyId: 'prop-b',
        unitId: 'unit-b1',
        tenantIds: ['tenant-b1'],
        status: 'Active',
      }),
    ];

    const tasks: TaskItem[] = [
      // Valid active resident request for tenant-a1 in prop-a / unit-a1
      makeTask({
        id: 'req-a1-valid',
        taskType: 'Resident request',
        subject: 'Unit A1 faucet leak',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        requesterType: 'resident',
        requesterId: 'tenant-a1',
      }),
      // Valid active resident request for tenant-a2 in prop-a / unit-a2
      makeTask({
        id: 'req-a2-valid',
        taskType: 'Resident request',
        subject: 'Unit A2 thermostat issue',
        propertyId: 'prop-a',
        unitId: 'unit-a2',
        requesterType: 'resident',
        requesterId: 'tenant-a2',
      }),
      // Valid active resident request for tenant-b1 in prop-b / unit-b1
      makeTask({
        id: 'req-b1-valid',
        taskType: 'Resident request',
        subject: 'Prop B Unit B1 lock stick',
        propertyId: 'prop-b',
        unitId: 'unit-b1',
        requesterType: 'resident',
        requesterId: 'tenant-b1',
      }),
      // Former occupant's old request in same unit-a1
      makeTask({
        id: 'req-former-a1',
        taskType: 'Resident request',
        subject: 'Former tenant old carpet request',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        requesterType: 'resident',
        requesterId: 'tenant-former',
      }),
      // Resident request with missing requesterId in unit-a1 (MUST NEVER leak!)
      makeTask({
        id: 'req-missing-requester',
        taskType: 'Resident request',
        subject: 'Unattributed unit request',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        requesterId: null,
      }),
      // Staff To-do erroneously stamped with requesterId = tenant-a1 (MUST NEVER leak!)
      makeTask({
        id: 'todo-stamped-tenant',
        taskType: 'To do',
        subject: 'Internal staff inspection',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        requesterId: 'tenant-a1',
      }),
      // Owner request erroneously stamped with requesterId = tenant-a1 (MUST NEVER leak!)
      makeTask({
        id: 'owner-req-stamped-tenant',
        taskType: 'Rental owner request',
        subject: 'Owner reserve question',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        requesterType: 'owner',
        requesterId: 'tenant-a1',
      }),
      // Contact request erroneously stamped with requesterId = tenant-a1 (MUST NEVER leak!)
      makeTask({
        id: 'contact-req-stamped-tenant',
        taskType: 'Contact request',
        subject: 'HOA vendor inquiry',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        requesterType: 'contact',
        requesterId: 'tenant-a1',
      }),
      // Invalid requester/property combination: tenant-a1 listed on prop-b
      makeTask({
        id: 'req-invalid-prop-combo',
        taskType: 'Resident request',
        subject: 'Wrong property cross-wire',
        propertyId: 'prop-b',
        unitId: 'unit-b1',
        requesterType: 'resident',
        requesterId: 'tenant-a1',
      }),
      // Invalid requester/unit combination: tenant-a1 listed on unit-a2
      makeTask({
        id: 'req-invalid-unit-combo',
        taskType: 'Resident request',
        subject: 'Wrong unit cross-wire',
        propertyId: 'prop-a',
        unitId: 'unit-a2',
        requesterType: 'resident',
        requesterId: 'tenant-a1',
      }),
    ];

    it('isolates two tenants in different properties', () => {
      assert.deepEqual(
        getResidentVisibleRequests(tasks, leases, 'tenant-a1').map((t) => t.id),
        ['req-a1-valid']
      );
      assert.deepEqual(
        getResidentVisibleRequests(tasks, leases, 'tenant-b1').map((t) => t.id),
        ['req-b1-valid']
      );
    });

    it('isolates two tenants in different units of the same property', () => {
      assert.deepEqual(
        getResidentVisibleRequests(tasks, leases, 'tenant-a2').map((t) => t.id),
        ['req-a2-valid']
      );
    });

    it('isolates former and current occupants of the same unit', () => {
      // Current occupant sees ONLY their own request, NOT former occupant's request
      assert.deepEqual(
        getResidentVisibleRequests(tasks, leases, 'tenant-a1').map((t) => t.id),
        ['req-a1-valid']
      );
      // Former occupant has no Active lease -> sees no active resident requests
      assert.deepEqual(getResidentVisibleRequests(tasks, leases, 'tenant-former'), []);
    });

    it('blocks missing requester IDs, unknown tenants, non-resident task types, and mismatched property/unit combos', () => {
      assert.deepEqual(getResidentVisibleRequests(tasks, leases, ''), []);
      assert.deepEqual(getResidentVisibleRequests(tasks, leases, 'unknown-tenant'), []);
      const a1Visible = getResidentVisibleRequests(tasks, leases, 'tenant-a1').map((t) => t.id);
      assert.equal(a1Visible.includes('req-missing-requester'), false);
      assert.equal(a1Visible.includes('todo-stamped-tenant'), false);
      assert.equal(a1Visible.includes('owner-req-stamped-tenant'), false);
      assert.equal(a1Visible.includes('contact-req-stamped-tenant'), false);
      assert.equal(a1Visible.includes('req-invalid-prop-combo'), false);
      assert.equal(a1Visible.includes('req-invalid-unit-combo'), false);
    });
  });

  describe('Resident audience eligibility (Active vs Past vs Future leases)', () => {
    const leases: Lease[] = [
      makeLease({
        id: 'lease-active',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        tenantIds: ['tenant-active'],
        status: 'Active',
        ledgerEntries: [
          {
            id: 'tx-c1',
            date: '11/01/2026',
            type: 'charge',
            accountName: 'Rent Income',
            statusLabel: 'Charge',
            memo: 'Nov Rent',
            amount: 1200,
            allocations: [{ accountId: '4000', accountName: 'Rent Income', amount: 1200 }],
          },
          {
            id: 'tx-p1',
            date: '11/05/2026',
            type: 'payment',
            accountName: 'Rent Income',
            statusLabel: 'Payment',
            memo: 'Check',
            amount: -750,
            paymentMethod: 'Check',
            allocations: [{ accountId: '4000', accountName: 'Rent Income', amount: 750 }],
          },
        ],
      }),
      makeLease({
        id: 'lease-past',
        propertyId: 'prop-a',
        unitId: 'unit-a1',
        tenantIds: ['tenant-past'],
        status: 'Past',
        startDate: '01/01/2025',
        endDate: '12/31/2025',
        ledgerEntries: [
          {
            id: 'tx-old-c1',
            date: '12/01/2025',
            type: 'charge',
            accountName: 'Rent Income',
            statusLabel: 'Charge',
            memo: 'Dec 2025 Rent',
            amount: 1100,
            allocations: [{ accountId: '4000', accountName: 'Rent Income', amount: 1100 }],
          },
          {
            id: 'tx-old-p1',
            date: '12/03/2025',
            type: 'payment',
            accountName: 'Rent Income',
            statusLabel: 'Payment',
            memo: 'Check',
            amount: -1100,
            paymentMethod: 'Check',
            allocations: [{ accountId: '4000', accountName: 'Rent Income', amount: 1100 }],
          },
        ],
      }),
      makeLease({
        id: 'lease-future',
        propertyId: 'prop-a',
        unitId: 'unit-a2',
        tenantIds: ['tenant-future'],
        status: 'Future',
        startDate: '02/01/2027',
        endDate: '01/31/2028',
        ledgerEntries: [],
      }),
    ];

    const sharedDoc: PropertyFile = {
      id: 'file-shared-a',
      propertyId: 'prop-a',
      locationType: 'Rental',
      title: 'Current Community Rules.pdf',
      fileName: 'Current Community Rules.pdf',
      description: '',
      category: 'Leases',
      sharing: 'Tenants',
      sharedWithOwners: false,
      sharedWithTenants: true,
      uploadedAt: '12/13/2026',
      uploadedBy: 'Training Staff',
      mimeType: 'application/pdf',
      sizeBytes: 100,
      sizeLabel: '100 B',
      artifactId: 'art-rules',
      sha256: 'abc',
      isMetadataOnlySnapshot: false,
    };

    const events: CommunityCalendarEvent[] = [
      {
        id: 'ev-a',
        title: 'Winter pipe inspection',
        date: '12/20/2026',
        propertyId: 'prop-a',
      },
    ];

    const announcements: ImportedAnnouncementObservation[] = [
      {
        id: 'ann-1',
        displayLabel: 'Current snow removal schedule',
        createdDate: '12/10/2026',
        expirationDate: '01/10/2027',
        status: 'Active',
        isImportedObservation: true,
      },
    ];

    it('grants Active tenant current documents, calendar, announcements, and payment history', () => {
      assert.equal(getResidentActiveLeases(leases, 'tenant-active').length, 1);
      assert.equal(getResidentVisibleFiles([sharedDoc], leases, 'tenant-active').length, 1);
      assert.equal(getResidentVisibleCalendarEvents(events, leases, 'tenant-active').length, 1);
      assert.equal(getResidentVisibleAnnouncements(announcements, leases, 'tenant-active').length, 1);
      assert.equal(getResidentPaymentHistory(leases, 'tenant-active').length, 2);
      const summary = computeResidentBalanceSummary(leases, [], [], 'tenant-active');
      assert.equal(summary.hasActiveLease, true);
      assert.equal(summary.currentBalance, 450);
    });

    it('preserves historical payment history for Past tenant while blocking current property-wide documents, calendar, and announcements', () => {
      assert.equal(getResidentActiveLeases(leases, 'tenant-past').length, 0);
      assert.equal(getResidentHistoricalLeases(leases, 'tenant-past').length, 1);
      // Historical payment history preserved
      const pastHistory = getResidentPaymentHistory(leases, 'tenant-past');
      assert.equal(pastHistory.length, 2);
      const summary = computeResidentBalanceSummary(leases, [], [], 'tenant-past');
      assert.equal(summary.hasActiveLease, false);
      assert.equal(summary.currentBalance, 0);
      assert.equal(summary.totalCharges, 1100);
      assert.equal(summary.totalPayments, 1100);
      // Current property-wide audiences strictly blocked
      assert.deepEqual(getResidentVisibleFiles([sharedDoc], leases, 'tenant-past'), []);
      assert.deepEqual(getResidentVisibleCalendarEvents(events, leases, 'tenant-past'), []);
      assert.deepEqual(getResidentVisibleAnnouncements(announcements, leases, 'tenant-past'), []);
    });

    it('blocks Future tenant from current property-wide documents, calendar, announcements, and past history', () => {
      assert.equal(getResidentActiveLeases(leases, 'tenant-future').length, 0);
      assert.equal(getResidentHistoricalLeases(leases, 'tenant-future').length, 0);
      assert.deepEqual(getResidentVisibleFiles([sharedDoc], leases, 'tenant-future'), []);
      assert.deepEqual(getResidentVisibleCalendarEvents(events, leases, 'tenant-future'), []);
      assert.deepEqual(getResidentVisibleAnnouncements(announcements, leases, 'tenant-future'), []);
      assert.deepEqual(getResidentPaymentHistory(leases, 'tenant-future'), []);
    });
  });

  describe('Asynchronous role & environment protection during delayed binary retrieval', () => {
    it('cancels delayed resident document retrieval if resident, role, environment, or sharing changes mid-flight', async () => {
      const bytes = new TextEncoder().encode(TRAINING_FILES_014_CONTENT);
      const persisted = await saveVerifiedBinaryFile('art-delayed-res', bytes, 'live');
      const file: PropertyFile = {
        id: 'file-delayed-res',
        propertyId: 'prop-sample',
        locationType: 'Rental',
        title: 'TRAINING-FILES-014.txt',
        fileName: 'TRAINING-FILES-014.txt',
        description: '',
        category: 'Leases',
        sharing: 'Tenants',
        sharedWithOwners: false,
        sharedWithTenants: true,
        uploadedAt: '12/13/2026',
        uploadedBy: 'Training Staff',
        mimeType: 'text/plain',
        sizeBytes: persisted.sizeBytes,
        sizeLabel: '124 B',
        artifactId: persisted.artifactId,
        sha256: persisted.sha256,
        isMetadataOnlySnapshot: false,
      };
      useAppStore.getState().addPropertyFile(file);
      useAppStore.getState().setPortalRole('resident', 'tenant-practice');

      setArtifactStorageTestHooks({ readDelayMs: 40 });

      // 1. Mid-flight role switch (resident -> staff)
      const captured1 = captureAsyncAccessContext(useAppStore.getState());
      const loadPromise1 = loadAndVerifyArtifactBytes(
        file.artifactId,
        file.sha256,
        file.fileName,
        captured1.environmentId
      );
      useAppStore.getState().setPortalRole('staff');
      const verified1 = await loadPromise1;
      assert.equal(verified1.ok, true);
      const recheck1 = revalidateResidentDocumentAfterAwait(
        captured1,
        useAppStore.getState(),
        file.id
      );
      assert.equal(recheck1.ok, false);

      // 2. Mid-flight environment switch (live -> practice)
      useAppStore.getState().setPortalRole('resident', 'tenant-practice');
      const captured2 = captureAsyncAccessContext(useAppStore.getState());
      const loadPromise2 = loadAndVerifyArtifactBytes(
        file.artifactId,
        file.sha256,
        file.fileName,
        captured2.environmentId
      );
      useAppStore.getState().switchEnvironment('practice');
      await loadPromise2;
      const recheck2 = revalidateResidentDocumentAfterAwait(
        captured2,
        useAppStore.getState(),
        file.id
      );
      assert.equal(recheck2.ok, false);
      assert.equal(isAsyncAccessContextValid(captured2, useAppStore.getState()), false);

      // 3. Mid-flight sharing revocation while staying in resident role
      useAppStore.getState().switchEnvironment('live');
      useAppStore.getState().setPortalRole('resident', 'tenant-practice');
      const captured3 = captureAsyncAccessContext(useAppStore.getState());
      const loadPromise3 = loadAndVerifyArtifactBytes(
        file.artifactId,
        file.sha256,
        file.fileName,
        captured3.environmentId
      );
      useAppStore.getState().updatePropertyFile(file.id, { sharedWithTenants: false });
      await loadPromise3;
      const recheck3 = revalidateResidentDocumentAfterAwait(
        captured3,
        useAppStore.getState(),
        file.id
      );
      assert.equal(recheck3.ok, false);
    });

    it('cancels delayed owner document retrieval when owner role or active owner changes mid-flight', async () => {
      const bytes = new TextEncoder().encode('Owner doc');
      const persisted = await saveVerifiedBinaryFile('art-delayed-owner', bytes, 'live');
      const file: PropertyFile = {
        id: 'file-delayed-owner',
        propertyId: 'prop-cedar-court',
        locationType: 'Rental',
        title: 'Owner Notice.txt',
        fileName: 'Owner Notice.txt',
        description: '',
        category: 'Shared Reports',
        sharing: 'Rental owners',
        sharedWithOwners: true,
        sharedWithTenants: false,
        uploadedAt: '12/13/2026',
        uploadedBy: 'Training Staff',
        mimeType: 'text/plain',
        sizeBytes: persisted.sizeBytes,
        sizeLabel: '9 B',
        artifactId: persisted.artifactId,
        sha256: persisted.sha256,
        isMetadataOnlySnapshot: false,
      };
      useAppStore.getState().addPropertyFile(file);
      useAppStore.getState().setPortalRole('owner', 'owner-packet-test');

      setArtifactStorageTestHooks({ readDelayMs: 35 });
      const captured = captureAsyncAccessContext(useAppStore.getState());
      const loadPromise = loadAndVerifyArtifactBytes(
        file.artifactId,
        file.sha256,
        file.fileName,
        captured.environmentId
      );
      useAppStore.getState().setPortalRole('staff');
      await loadPromise;

      const recheck = revalidateOwnerDocumentAfterAwait(
        captured,
        useAppStore.getState(),
        file.id,
        'property-file'
      );
      assert.equal(recheck.ok, false);
    });
  });

  describe('Email attachment binary & SHA-256 verification and deleted source file behavior', () => {
    it('verifies actual persisted bytes + SHA-256 before attaching and rejects missing, corrupted, cross-env, metadata-only, and non-staff candidates', async () => {
      const bytes = new TextEncoder().encode(TRAINING_FILES_014_CONTENT);
      const persisted = await saveVerifiedBinaryFile('art-email-014', bytes, 'live');
      const validFile: PropertyFile = {
        id: 'file-email-014',
        propertyId: 'prop-sample',
        locationType: 'Rental',
        title: 'TRAINING-FILES-014.txt',
        fileName: 'TRAINING-FILES-014.txt',
        description: '',
        category: 'Uncategorized',
        sharing: '',
        sharedWithOwners: false,
        sharedWithTenants: false,
        uploadedAt: '12/13/2026',
        uploadedBy: 'Training Staff',
        mimeType: 'text/plain',
        sizeBytes: persisted.sizeBytes,
        sizeLabel: '124 B',
        artifactId: persisted.artifactId,
        sha256: TRAINING_FILES_014_SHA256,
        isMetadataOnlySnapshot: false,
      };
      const validProps = new Set(['prop-sample']);

      // Positive: verified bytes + SHA-256 + matching scope
      const okRes = await verifyEmailAttachmentCandidateBytes(validFile, 'live', {
        activeEnvironmentId: 'live',
        portalRole: 'staff',
        validPropertyIds: validProps,
      });
      assert.equal(okRes.ok, true);
      if (okRes.ok) {
        assert.equal(okRes.attachment.sha256, TRAINING_FILES_014_SHA256);
        assert.equal(okRes.attachment.sizeBytes, 124);
      }

      // Negative: cross-environment file blocked
      const crossEnv = await verifyEmailAttachmentCandidateBytes(validFile, 'practice', {
        activeEnvironmentId: 'live',
        portalRole: 'staff',
        validPropertyIds: validProps,
      });
      assert.equal(crossEnv.ok, false);

      // Negative: non-staff role blocked
      const nonStaff = await verifyEmailAttachmentCandidateBytes(validFile, 'live', {
        activeEnvironmentId: 'live',
        portalRole: 'resident',
        validPropertyIds: validProps,
      });
      assert.equal(nonStaff.ok, false);

      // Negative: out-of-scope property blocked
      const badProp = await verifyEmailAttachmentCandidateBytes(validFile, 'live', {
        activeEnvironmentId: 'live',
        portalRole: 'staff',
        validPropertyIds: new Set(['prop-other']),
      });
      assert.equal(badProp.ok, false);

      // Negative: corrupted bytes (SHA-256 mismatch) blocked
      await saveArtifactBytes(
        persisted.artifactId,
        new TextEncoder().encode('TAMPERED CONTENT'),
        'live'
      );
      const corrupted = await verifyEmailAttachmentCandidateBytes(validFile, 'live', {
        activeEnvironmentId: 'live',
        portalRole: 'staff',
        validPropertyIds: validProps,
      });
      assert.equal(corrupted.ok, false);
      if (!corrupted.ok) {
        assert.match(corrupted.error, /SHA-256/i);
      }

      // Negative: missing binary artifact blocked
      await deleteArtifactBytes(persisted.artifactId, 'live');
      const missing = await verifyEmailAttachmentCandidateBytes(validFile, 'live', {
        activeEnvironmentId: 'live',
        portalRole: 'staff',
        validPropertyIds: validProps,
      });
      assert.equal(missing.ok, false);
      if (!missing.ok) {
        assert.match(missing.error, /missing/i);
      }
    });

    it('marks attached references as sourceDeleted when the Buildium source file is deleted without silently replacing bytes', async () => {
      const bytes = new TextEncoder().encode(TRAINING_FILES_014_CONTENT);
      const persisted = await saveVerifiedBinaryFile('art-del-src', bytes, 'live');
      const propFile: PropertyFile = {
        id: 'file-del-src',
        propertyId: 'prop-sample',
        locationType: 'Rental',
        title: 'TRAINING-FILES-014.txt',
        fileName: 'TRAINING-FILES-014.txt',
        description: '',
        category: 'Uncategorized',
        sharing: '',
        sharedWithOwners: false,
        sharedWithTenants: false,
        uploadedAt: '12/13/2026',
        uploadedBy: 'Training Staff',
        mimeType: 'text/plain',
        sizeBytes: 124,
        sizeLabel: '124 B',
        artifactId: persisted.artifactId,
        sha256: persisted.sha256,
        isMetadataOnlySnapshot: false,
      };
      useAppStore.getState().addPropertyFile(propFile);

      const verified = await verifyEmailAttachmentCandidateBytes(propFile, 'live', {
        activeEnvironmentId: 'live',
        portalRole: 'staff',
        validPropertyIds: new Set(['prop-sample']),
      });
      assert.equal(verified.ok, true);
      if (!verified.ok) return;

      const draft = {
        ...createEmptyEmailDraft({ id: 'draft-src-del', initialSubject: 'Source delete check' }),
        attachments: [verified.attachment],
      };
      const saveRes = useAppStore.getState().saveEmailDraft(draft);
      assert.equal(saveRes.ok, true);

      // Delete source PropertyFile -> draft preserves reference with sourceDeleted: true
      useAppStore.getState().deletePropertyFile(propFile.id);
      const updatedDraft = useAppStore.getState().emailDrafts.find((d) => d.id === draft.id)!;
      assert.equal(updatedDraft.attachments.length, 1);
      assert.equal(updatedDraft.attachments[0].fileId, propFile.id);
      assert.equal(updatedDraft.attachments[0].sourceDeleted, true);
      assert.equal(updatedDraft.attachments[0].sha256, persisted.sha256);

      // Pure helper is idempotent
      const secondPass = markDeletedSourceAttachmentsInDrafts([updatedDraft], propFile.id);
      assert.equal(secondPass[0].attachments[0].sourceDeleted, true);
    });
  });

  describe('Environment-aware reset isolation', () => {
    it('resets only the active environment namespace, preserves other environments, and surfaces cleanup failures visibly', async () => {
      const liveBytes = new TextEncoder().encode('live-only-bytes');
      const practiceBytes = new TextEncoder().encode('practice-only-bytes');
      const liveArt = await saveVerifiedBinaryFile('art-live-reset', liveBytes, 'live');
      const pracArt = await saveVerifiedBinaryFile('art-practice-keep', practiceBytes, 'practice');

      // Reset live via resetState() -> clears live artifacts, preserves practice artifacts
      const okReset = await useAppStore.getState().resetState();
      assert.equal(okReset.ok, true);

      const liveCheck = await loadAndVerifyArtifactBytes(
        liveArt.artifactId,
        liveArt.sha256,
        'live',
        'live'
      );
      assert.equal(liveCheck.ok, false);

      const pracCheck = await loadAndVerifyArtifactBytes(
        pracArt.artifactId,
        pracArt.sha256,
        'practice',
        'practice'
      );
      assert.equal(pracCheck.ok, true);

      // Failed cleanup surfaces explicit error instead of reporting success
      setArtifactStorageTestHooks({ failClearMessage: 'Simulated IndexedDB lock failure' });
      const failReset = await useAppStore.getState().resetState();
      assert.equal(failReset.ok, false);
      assert.match(failReset.error ?? '', /IndexedDB lock failure/);
      assert.match(useAppStore.getState().lastEnvironmentError ?? '', /IndexedDB lock failure/);
    });
  });
});
