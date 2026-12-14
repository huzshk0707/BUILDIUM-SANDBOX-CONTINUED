import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  FILE_CATEGORY_OPTIONS,
  buildEmailDraftAttachmentFromPropertyFile,
  computeFileSharingDisplay,
  createEmptyEmailDraft,
  evaluateEmailSendAvailability,
  filterBuildiumAttachableFiles,
  formatEmailRecipientSummary,
  upsertEmailDraftInList,
  validateEmailAttachmentCandidate,
} from './emailDrafts';
import {
  computeResidentBalanceSummary,
  getOwnerVisiblePropertyFiles,
  getOwnerVisibleSharedReports,
  getResidentLeases,
  getResidentPaymentHistory,
  getResidentPropertyIds,
  getResidentVisibleCalendarEvents,
  getResidentVisibleFiles,
  getResidentVisibleRequests,
  resolveAuthorizedOwner,
  resolveAuthorizedResident,
} from './roleIsolation';
import { useAppStore } from '../store/useAppStore';
import {
  DATASET_PROVENANCE,
  importSanitizedPortfolioSnapshot,
} from './portfolioDatasetImporter';
import { PRACTICE_LESSONS } from '../data/practiceLessons';
import {
  PRACTICE_PRESETS,
  TRAINING_FILES_014_CONTENT,
  TRAINING_FILES_014_SHA256,
} from '../data/practicePresets';
import { isRouteAllowedForLesson } from './practiceValidator';
import { searchSandboxRecords } from './globalSearch';
import type { PropertyFile } from '../types/domain';

describe('Phase 6 — Communication, Email Drafts, Files & eSignatures, Role Isolation, Dataset Promotion', () => {
  beforeEach(async () => {
    useAppStore.getState().switchEnvironment('live');
    await useAppStore.getState().resetEnvironment('live');
  });

  it('enforces exact 7 Buildium file categories and computes sharing display accurately', () => {
    assert.deepEqual([...FILE_CATEGORY_OPTIONS], [
      'Applicant File',
      'Bill Files',
      'eSignature Documents',
      'Leases',
      'Mobile Uploads',
      'Shared Reports',
      'Uncategorized',
    ]);
    assert.equal(computeFileSharingDisplay({ sharedWithOwners: false, sharedWithTenants: false }), '');
    assert.equal(
      computeFileSharingDisplay({ sharedWithOwners: true, sharedWithTenants: false }),
      'Rental owners'
    );
    assert.equal(
      computeFileSharingDisplay({ sharedWithOwners: false, sharedWithTenants: true }),
      'Tenants'
    );
    assert.equal(
      computeFileSharingDisplay({ sharedWithOwners: true, sharedWithTenants: true }),
      'Rental owners, Tenants'
    );
  });

  it('evaluates property-only recipient (1 Property, 0 individuals) and always keeps Send disabled offline', () => {
    const props = useAppStore.getState().properties;
    const emptyDraft = createEmptyEmailDraft({
      id: 'draft-test-1',
      fromName: 'Training Staff Manager',
    });
    assert.equal(
      formatEmailRecipientSummary(emptyDraft, props).shortSummary,
      'No recipients selected'
    );
    const emptyEval = evaluateEmailSendAvailability(emptyDraft);
    assert.equal(emptyEval.canSend, false);

    const propertyOnlyDraft = {
      ...emptyDraft,
      recipientPropertyIds: ['prop-sample'],
    };
    const propSummary = formatEmailRecipientSummary(propertyOnlyDraft, props);
    assert.equal(propSummary.shortSummary, '1 Property');
    assert.equal(propSummary.isPropertyOnly, true);

    const propEval = evaluateEmailSendAvailability(propertyOnlyDraft);
    assert.equal(propEval.canSend, false);
    assert.equal(propEval.code, 'property-only-zero-individuals');
    assert.match(propEval.reason, /0 individual/i);

    const withIndividualDraft = {
      ...propertyOnlyDraft,
      individualRecipients: [
        { id: 'ind-1', category: 'Tenants' as const, name: 'TRAINING-05' },
      ],
    };
    assert.equal(
      formatEmailRecipientSummary(withIndividualDraft, props).shortSummary,
      '1 Property, 1 Individual'
    );
    const indEval = evaluateEmailSendAvailability(withIndividualDraft);
    assert.equal(indEval.canSend, false);
    assert.equal(indEval.code, 'offline-training-boundary');
    assert.match(indEval.reason, /offline/i);
  });

  it('filters Buildium attachable files by Account vs Rental and blocks metadata-only snapshots', () => {
    const props = useAppStore.getState().properties;
    const rentalFile: PropertyFile = {
      id: 'file-014',
      propertyId: 'prop-sample',
      locationType: 'Rental',
      title: 'TRAINING-FILES-014.txt',
      fileName: 'TRAINING-FILES-014.txt',
      description: '',
      category: 'Uncategorized',
      sharing: '',
      sharedWithOwners: false,
      sharedWithTenants: false,
      uploadedAt: '12/11/2026',
      uploadedBy: 'Training Staff Manager',
      mimeType: 'text/plain',
      sizeBytes: 124,
      sizeLabel: '124 B',
      artifactId: 'art-014',
      sha256: TRAINING_FILES_014_SHA256,
      isMetadataOnlySnapshot: false,
    };

    const metadataOnlyRow: PropertyFile = {
      id: 'F-9d7e7c22f860',
      propertyId: 'prop-sample',
      locationType: 'Rental',
      title: 'TRAINING-FILES-014.txt',
      fileName: 'TRAINING-FILES-014.txt',
      description: 'Imported metadata observation',
      category: 'Uncategorized',
      sharing: '',
      sharedWithOwners: false,
      sharedWithTenants: false,
      uploadedAt: '12/11/2026',
      uploadedBy: 'Imported Snapshot',
      mimeType: 'text/plain',
      sizeBytes: 0,
      sizeLabel: '0 B',
      isMetadataOnlySnapshot: true,
    };

    // Default Associated with = 'Account' returns 0 matches for Rental-located file (Lesson 17)
    assert.equal(
      filterBuildiumAttachableFiles([rentalFile, metadataOnlyRow], props, {
        associatedWith: 'Account',
        category: 'All',
        query: '',
      }).length,
      0
    );

    // Switching Associated with to 'Rental' reveals both rows (validation blocks metadata-only)
    const rentalMatches = filterBuildiumAttachableFiles([rentalFile, metadataOnlyRow], props, {
      associatedWith: 'Rental',
      category: 'All',
      query: 'TRAINING-FILES-014',
    });
    assert.equal(rentalMatches.length, 2);

    // Validation rejects metadata-only snapshot and accepts verified binary file
    assert.equal(validateEmailAttachmentCandidate(metadataOnlyRow).ok, false);
    assert.equal(validateEmailAttachmentCandidate(rentalFile).ok, true);

    const built = buildEmailDraftAttachmentFromPropertyFile(rentalFile, 'live');
    assert.equal(built.ok, true);
    if (built.ok) {
      assert.equal(built.attachment.fileName, 'TRAINING-FILES-014.txt');
      assert.equal(built.attachment.sizeBytes, 124);
      assert.equal(built.attachment.sha256, TRAINING_FILES_014_SHA256);
      assert.equal(built.attachment.source, 'buildium');
    }

    const rejected = buildEmailDraftAttachmentFromPropertyFile(metadataOnlyRow, 'portfolio-2026-12');
    assert.equal(rejected.ok, false);
  });

  it('verifies TRAINING-FILES-014.txt fixture bytes match exact 124-byte SHA-256 hash', () => {
    const buf = Buffer.from(TRAINING_FILES_014_CONTENT, 'utf8');
    assert.equal(buf.byteLength, 124);
    const digest = createHash('sha256').update(buf).digest('hex');
    assert.equal(digest, TRAINING_FILES_014_SHA256);
  });

  it('persists, updates, deduplicates, deletes email drafts, and enforces env/token race guards and imported read-only guards', () => {
    const store = useAppStore.getState();
    const draft = createEmptyEmailDraft({
      id: 'draft-comm-017',
      fromName: 'Training Staff Manager',
      initialPropertyIds: ['prop-sample'],
      initialSubject: '[TRAINING] COMM-017 | Juniper Workshop draft review',
    });

    const res1 = store.saveEmailDraft(draft);
    assert.equal(res1.ok, true);
    assert.equal(useAppStore.getState().emailDrafts.length, 1);

    // Upsert same ID updates without duplicating
    const updated = { ...draft, body: 'Draft autosave body' };
    const res2 = useAppStore.getState().saveEmailDraft(updated);
    assert.equal(res2.ok, true);
    assert.equal(useAppStore.getState().emailDrafts.length, 1);
    assert.equal(useAppStore.getState().emailDrafts[0].body, 'Draft autosave body');

    // Stale environment/token guard rejects out-of-date async save
    const staleRes = useAppStore.getState().saveEmailDraft(updated, {
      environmentId: 'practice',
      environmentSwitchToken: useAppStore.getState().environmentSwitchToken,
    });
    assert.equal(staleRes.ok, false);

    // Pure upsert helper preserves deduplication
    const listAfterUpsert = upsertEmailDraftInList([updated], {
      ...updated,
      subject: 'Updated subject',
    });
    assert.equal(listAfterUpsert.length, 1);
    assert.equal(listAfterUpsert[0].subject, 'Updated subject');

    // Delete works for user drafts
    useAppStore.getState().deleteEmailDraft(draft.id);
    assert.equal(useAppStore.getState().emailDrafts.length, 0);

    // Imported Portfolio 2026 email draft observation is strictly read-only
    useAppStore.getState().switchEnvironment('portfolio-2026-12');
    const importedDraft = useAppStore
      .getState()
      .emailDrafts.find((d) => d.id === 'EM-b99179a6aae2');
    assert.ok(importedDraft);
    assert.equal(importedDraft.isImportedObservation, true);

    const mutateImported = useAppStore.getState().saveEmailDraft({
      ...importedDraft,
      subject: 'Tampered subject',
    });
    assert.equal(mutateImported.ok, false);

    useAppStore.getState().deleteEmailDraft(importedDraft.id);
    assert.ok(useAppStore.getState().emailDrafts.some((d) => d.id === 'EM-b99179a6aae2'));
  });

  it('updates File Details metadata & sharing switches while locking immutable binary identity & blocking metadata-only sharing', () => {
    const store = useAppStore.getState();
    const uploaded: PropertyFile = {
      id: 'file-live-014',
      propertyId: 'prop-sample',
      locationType: 'Rental',
      title: 'TRAINING-FILES-014.txt',
      fileName: 'TRAINING-FILES-014.txt',
      description: 'Original desc',
      category: 'Uncategorized',
      sharing: '',
      sharedWithOwners: false,
      sharedWithTenants: false,
      uploadedAt: '12/11/2026',
      uploadedBy: 'Training Staff Manager',
      mimeType: 'text/plain',
      sizeBytes: 124,
      sizeLabel: '124 B',
      artifactId: 'art-live-014',
      sha256: TRAINING_FILES_014_SHA256,
      isMetadataOnlySnapshot: false,
    };
    store.addPropertyFile(uploaded);

    // Toggle sharing on for owners and update category
    const res = useAppStore.getState().updatePropertyFile(uploaded.id, {
      category: 'Leases',
      description: 'Updated desc',
      sharedWithOwners: true,
      sharedWithTenants: false,
    });
    assert.equal(res.ok, true);

    const after = useAppStore.getState().propertyFiles.find((f) => f.id === uploaded.id)!;
    assert.equal(after.category, 'Leases');
    assert.equal(after.description, 'Updated desc');
    assert.equal(after.sharedWithOwners, true);
    assert.equal(after.sharedWithTenants, false);
    assert.equal(after.sharing, 'Rental owners');
    // Immutable identity fields untouched
    assert.equal(after.fileName, 'TRAINING-FILES-014.txt');
    assert.equal(after.sha256, TRAINING_FILES_014_SHA256);
    assert.equal(after.artifactId, 'art-live-014');
    assert.equal(after.sizeBytes, 124);

    // Reject invalid category
    const badCat = useAppStore.getState().updatePropertyFile(uploaded.id, {
      category: 'Invented Category',
    });
    assert.equal(badCat.ok, false);

    // Block sharing on metadata-only snapshot in Portfolio 2026
    useAppStore.getState().switchEnvironment('portfolio-2026-12');
    const metaFile = useAppStore
      .getState()
      .propertyFiles.find((f) => f.isMetadataOnlySnapshot === true);
    assert.ok(metaFile);
    const shareMetaRes = useAppStore.getState().updatePropertyFile(metaFile.id, {
      sharedWithOwners: true,
    });
    assert.equal(shareMetaRes.ok, false);
  });

  it('enforces strict Resident Center live balance ($450.00), payment history order, Not invited preservation, and document isolation', () => {
    const state = useAppStore.getState();

    // No fallback for invalid resident or owner IDs
    assert.equal(resolveAuthorizedResident(state.tenants, 'non-existent-tenant'), null);
    assert.equal(resolveAuthorizedOwner(state.rentalOwners, 'non-existent-owner'), null);

    const resident = resolveAuthorizedResident(state.tenants, 'tenant-practice');
    assert.ok(resident);
    assert.equal(resident.residentCenterStatus ?? 'Not invited', 'Not invited');

    // Switching portalRole to resident does NOT mutate residentCenterStatus
    state.setPortalRole('resident', resident.id);
    assert.equal(useAppStore.getState().portalRole, 'resident');
    assert.equal(useAppStore.getState().activePortalResidentId, resident.id);
    const afterRoleSwitch = useAppStore
      .getState()
      .tenants.find((t) => t.id === resident.id)!;
    assert.equal(afterRoleSwitch.residentCenterStatus ?? 'Not invited', 'Not invited');

    // Live ledger balance for TRAINING-05 = $1,200 charge - $750 payment = $450.00
    const residentLeases = getResidentLeases(state.leases, resident.id);
    assert.equal(residentLeases.length, 1);
    const summary = computeResidentBalanceSummary(
      state.leases,
      state.properties,
      state.units,
      resident.id
    );
    assert.equal(summary.currentBalance, 450);
    assert.equal(summary.totalCharges, 1200);
    assert.equal(summary.totalPayments, 750);

    const history = getResidentPaymentHistory(state.leases, resident.id);
    assert.equal(history.length, 2);
    // Newest first (11/5/2026 payment before 11/1/2026 charge)
    assert.equal(history[0].type, 'payment');
    assert.equal(history[0].signedAmount, -750);
    assert.equal(history[0].runningBalance, 450);
    assert.equal(history[1].type, 'charge');
    assert.equal(history[1].signedAmount, 1200);

    // Document isolation: staff-only / unshared files and other properties' files are strictly hidden
    const propIds = getResidentPropertyIds(state.leases, resident.id);
    assert.deepEqual(propIds, ['prop-sample']);

    const files: PropertyFile[] = [
      {
        id: 'f-unshared',
        propertyId: 'prop-sample',
        locationType: 'Rental',
        title: 'Internal Staff File',
        fileName: 'staff.txt',
        description: '',
        category: 'Uncategorized',
        sharing: '',
        sharedWithOwners: false,
        sharedWithTenants: false,
        uploadedAt: '12/11/2026',
        uploadedBy: 'Staff',
        mimeType: 'text/plain',
        sizeBytes: 10,
        sizeLabel: '10 B',
        artifactId: 'a-1',
      },
      {
        id: 'f-owner-only',
        propertyId: 'prop-sample',
        locationType: 'Rental',
        title: 'Owner Only File',
        fileName: 'owner.txt',
        description: '',
        category: 'Shared Reports',
        sharing: 'Rental owners',
        sharedWithOwners: true,
        sharedWithTenants: false,
        uploadedAt: '12/11/2026',
        uploadedBy: 'Staff',
        mimeType: 'text/plain',
        sizeBytes: 10,
        sizeLabel: '10 B',
        artifactId: 'a-2',
      },
      {
        id: 'f-other-prop-shared',
        propertyId: 'prop-cedar-court',
        locationType: 'Rental',
        title: 'Cedar Resident Doc',
        fileName: 'cedar.txt',
        description: '',
        category: 'Leases',
        sharing: 'Tenants',
        sharedWithOwners: false,
        sharedWithTenants: true,
        uploadedAt: '12/11/2026',
        uploadedBy: 'Staff',
        mimeType: 'text/plain',
        sizeBytes: 10,
        sizeLabel: '10 B',
        artifactId: 'a-3',
      },
      {
        id: 'f-resident-visible',
        propertyId: 'prop-sample',
        locationType: 'Rental',
        title: 'Welcome Guide',
        fileName: 'welcome.txt',
        description: '',
        category: 'Leases',
        sharing: 'Tenants',
        sharedWithOwners: false,
        sharedWithTenants: true,
        uploadedAt: '12/11/2026',
        uploadedBy: 'Staff',
        mimeType: 'text/plain',
        sizeBytes: 10,
        sizeLabel: '10 B',
        artifactId: 'a-4',
      },
    ];

    const residentFiles = getResidentVisibleFiles(files, state.leases, resident.id);
    assert.deepEqual(
      residentFiles.map((f) => f.id),
      ['f-resident-visible']
    );

    // Owner isolation for Packet Test Owner (owns only prop-cedar-court)
    const owner = resolveAuthorizedOwner(state.rentalOwners, 'owner-packet-test');
    assert.ok(owner);
    const ownerFiles = getOwnerVisiblePropertyFiles(files, state.rentalOwners, owner.id);
    assert.equal(ownerFiles.length, 0); // f-owner-only belongs to prop-sample, NOT prop-cedar-court!

    const ownerReports = getOwnerVisibleSharedReports(
      state.sharedOwnerFiles,
      state.rentalOwners,
      owner.id
    );
    assert.ok(ownerReports.every((r) => r.ownerId === owner.id));

    // Resident requests only show resident's own requests (not staff to-dos or other tenants' requests)
    const visibleReqs = getResidentVisibleRequests(
      [
        {
          id: 't-staff',
          taskType: 'To do',
          subject: 'Internal staff checklist',
          description: '',
          propertyId: 'prop-sample',
          unitId: 'unit-training-05',
          category: 'General',
          subcategory: 'General',
          assigneeId: 'staff-training',
          status: 'New',
          priority: 'Normal',
          dueDate: null,
          createdDate: '12/11/2026',
          lastUpdatedDate: '12/11/2026',
          inIncomingQueue: false,
          comments: [],
        },
        {
          id: 't-own-res',
          taskType: 'Resident request',
          subject: 'Sink drip',
          description: '',
          propertyId: 'prop-sample',
          unitId: 'unit-training-05',
          category: 'Maintenance Request',
          subcategory: 'Plumbing',
          assigneeId: 'staff-training',
          requesterType: 'resident',
          requesterId: resident.id,
          requesterName: resident.name,
          status: 'New',
          priority: 'Normal',
          dueDate: null,
          createdDate: '12/11/2026',
          lastUpdatedDate: '12/11/2026',
          inIncomingQueue: true,
          comments: [],
        },
      ],
      state.leases,
      resident.id
    );
    assert.deepEqual(
      visibleReqs.map((r) => r.id),
      ['t-own-res']
    );

    // Community calendar events scoped to resident's properties
    const calEvents = getResidentVisibleCalendarEvents(
      [
        {
          id: 'ev-1',
          title: 'Sample property fire drill',
          date: '12/20/2026',
          propertyId: 'prop-sample',
        },
        {
          id: 'ev-2',
          title: 'Cedar Court landscaping',
          date: '12/21/2026',
          propertyId: 'prop-cedar-court',
        },
      ],
      state.leases,
      resident.id
    );
    assert.deepEqual(
      calEvents.map((e) => e.id),
      ['ev-1']
    );
  });

  it('promotes all remaining Phase 6 Portfolio 2026 dataset tables faithfully without fabricating missing values', () => {
    const imported = importSanitizedPortfolioSnapshot();
    const snap = imported.seedData;

    assert.equal(DATASET_PROVENANCE.expectedTableCount, 52);
    assert.equal(DATASET_PROVENANCE.expectedRowCount, 3810);
    assert.equal(imported.ok, true);

    // email-drafts.csv (1 read-only observation — sanitized fields remain unknown rather than fabricated)
    assert.equal(snap.emailDrafts.length, 1);
    assert.equal(snap.emailDrafts[0].id, 'EM-b99179a6aae2');
    assert.equal(snap.emailDrafts[0].isImportedObservation, true);
    assert.equal(snap.emailDrafts[0].attachmentsObservationNote, 'unknown');

    // announcements.csv (1 read-only observation)
    assert.equal(snap.announcements.length, 1);
    assert.equal(snap.announcements[0].id, 'AN-EXPORT-001');

    // resident-center-contacts.csv (2 read-only observations)
    assert.equal(snap.residentCenterContacts.length, 2);
    assert.deepEqual(
      snap.residentCenterContacts.map((c) => c.id),
      ['RC-EXPORT-001', 'RC-EXPORT-002']
    );

    // payment-coupon-fixtures.csv (40 rows, preserving 20 blank property/unit/lease IDs as null and exact payment_amount)
    assert.equal(snap.paymentCouponFixtures.length, 40);
    assert.equal(snap.paymentCouponFixtures[0].amount, 785);
    const unlinkedCoupons = snap.paymentCouponFixtures.filter(
      (c) => c.propertyId === null && c.unitId === null && c.leaseId === null
    );
    assert.equal(unlinkedCoupons.length, 20);

    // configuration-observations.csv (4 rows with exact feature, observed_status, and note preserved)
    assert.equal(snap.configurationObservations.length, 4);
    const analyticsObs = snap.configurationObservations.find((c) => c.id === 'analytics_hub');
    assert.ok(analyticsObs);
    assert.equal(analyticsObs.area, 'Analytics Hub');
    assert.equal(analyticsObs.status, 'blocked');
    assert.equal(analyticsObs.observedDetail, 'Upgrade to unlock data and insights!');

    // staff-roles.csv (10 roles: Accounts Payable Specialist has unknown permission summary; 9 preserve observed summaries verbatim)
    assert.equal(snap.staffRoles.length, 10);
    const apRole = snap.staffRoles.find((r) => r.name === 'Accounts Payable Specialist');
    assert.ok(apRole);
    assert.equal(apRole.permissionSummaryUnknown, true);
    assert.equal(apRole.permissionSummary, undefined);
    assert.equal(snap.staffRoles.filter((r) => !r.permissionSummaryUnknown && Boolean(r.permissionSummary)).length, 9);

    // file-metadata.csv (1 metadata-only observation, sharing strictly off)
    assert.equal(snap.propertyFiles.length, 1);
    assert.equal(snap.propertyFiles[0].id, 'F-9d7e7c22f860');
    assert.equal(snap.propertyFiles[0].isMetadataOnlySnapshot, true);
    assert.equal(snap.propertyFiles[0].sharedWithOwners, false);
    assert.equal(snap.propertyFiles[0].sharedWithTenants, false);

    // Global search indexes imported files and email drafts
    const fileHits = searchSandboxRecords(
      {
        properties: snap.properties,
        rentalOwners: snap.rentalOwners,
        units: snap.units,
        tenants: snap.tenants,
        leases: snap.leases,
        propertyFiles: snap.propertyFiles,
        emailDrafts: snap.emailDrafts,
      },
      'TRAINING-FILES-014',
      'files'
    );
    assert.equal(fileHits.length, 1);
  });

  it('preserves all 30 prior Practice Mode lessons and adds 3 Phase 6 Communication/Files/Roles lessons with valid presets and route guards', () => {
    assert.equal(PRACTICE_LESSONS.length, 33);
    const p6Lessons = PRACTICE_LESSONS.filter((l) => l.module === 'communication-roles');
    assert.equal(p6Lessons.length, 3);

    for (const lesson of p6Lessons) {
      const snap = PRACTICE_PRESETS[lesson.preset]();
      assert.ok(snap.properties.length > 0);
      assert.equal(isRouteAllowedForLesson(lesson.startingRoute, lesson), true);
      assert.equal(isRouteAllowedForLesson('/accounting/banking', lesson), false);
    }

    const commPreset = PRACTICE_PRESETS['juniper-comm-files-ready']();
    const file014 = commPreset.propertyFiles.find((f) => f.fileName === 'TRAINING-FILES-014.txt');
    assert.ok(file014);
    assert.equal(file014.sizeBytes, 124);
    assert.equal(file014.sha256, TRAINING_FILES_014_SHA256);
    assert.equal(file014.sharedWithOwners, false);
    assert.equal(file014.sharedWithTenants, false);
  });
});
