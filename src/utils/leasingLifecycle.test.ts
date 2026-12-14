import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFullUnitAddress,
  buildUnitStreetAddress,
  canSendOnlineApplicationLink,
  computeLeaseDaysLeft,
  computeNextDayUsDate,
  computeOfferEndDate,
  hasDuplicateDraftLease,
  matchesDaysLeftBucket,
  selectAcceptedOffersQueue,
  selectMoveInsQueue,
  selectMoveOutsQueue,
  selectNotStartedRenewals,
  selectRenewalOffersQueue,
  selectVacanciesQueue,
  validateProspectContact,
} from './leasingLifecycle';
import { createSeedSnapshot } from '../data/seed';
import { useAppStore } from '../store/useAppStore';
import type { Lease, MoveOutRecord, RenewalOffer } from '../types/domain';

describe('leasingLifecycle — pure Phase 4 rules & all 6 Lease Management queues', () => {
  it('auto-appends unit suffix to street address cleanly (Lesson 14)', () => {
    assert.equal(buildUnitStreetAddress('250 Juniper Lane', '2'), '250 Juniper Lane - 2');
    const snap = createSeedSnapshot();
    const cedar = snap.properties.find((p) => p.id === 'prop-cedar-court')!;
    assert.equal(buildFullUnitAddress(cedar, '2'), '1 Cedar Court - 2, Louisville, KY 40202');
  });

  it('validates prospect email/phone requirement and disables online app link when contact-free (Lesson 11)', () => {
    assert.equal(validateProspectContact('', '').valid, false);
    assert.equal(validateProspectContact('bad-email', '').valid, false);
    assert.equal(validateProspectContact('alex@training.invalid', '').valid, true);
    assert.equal(validateProspectContact('', '502-555-0199').valid, true);

    assert.equal(canSendOnlineApplicationLink('', ''), false);
    assert.equal(canSendOnlineApplicationLink('jordan@training.invalid', ''), true);
    assert.equal(canSendOnlineApplicationLink('', '502-555-0144'), true);
  });

  it('computes Days Left buckets and renewal offer end dates accurately (Fixed vs At-will)', () => {
    const ref = new Date(2026, 11, 9); // 12/9/2026
    assert.equal(
      computeLeaseDaysLeft({ endDate: '12/31/2026', leaseType: 'Fixed', daysLeft: null }, ref),
      22
    );
    assert.equal(
      computeLeaseDaysLeft({ endDate: '12/1/2026', leaseType: 'Fixed', daysLeft: null }, ref),
      -8
    );
    assert.equal(
      computeLeaseDaysLeft({ endDate: '', leaseType: 'At will', daysLeft: null }, ref),
      null
    );

    assert.equal(matchesDaysLeftBucket(-8, 'expired'), true);
    assert.equal(matchesDaysLeftBucket(22, '0-30'), true);
    assert.equal(matchesDaysLeftBucket(45, '31-60'), true);
    assert.equal(matchesDaysLeftBucket(75, '61-90'), true);
    assert.equal(matchesDaysLeftBucket(105, '91-120'), true);
    assert.equal(matchesDaysLeftBucket(180, '121-plus'), true);
    assert.equal(matchesDaysLeftBucket(null, 'no-end-date'), true);

    assert.equal(computeNextDayUsDate('12/31/2026'), '1/1/2027');
    assert.equal(computeOfferEndDate('1/1/2027', 'Fixed', 12), '12/31/2027');
    assert.equal(computeOfferEndDate('1/1/2027', 'At will', 12), '');
  });

  it('prevents duplicate unsigned Draft leases for the same unit, term, and tenants (PR #12)', () => {
    const existing: Lease[] = [
      {
        id: 'lease-draft-1',
        displayName: 'Cedar Court [TRAINING] - 1',
        status: 'Draft',
        leaseType: 'Fixed',
        startDate: '12/31/2026',
        endDate: '12/30/2027',
        daysLeft: null,
        rentAmount: 1250,
        signatureStatus: 'Unsigned',
        eSignatureStatus: 'Not sent',
        leaseExecutionStatus: 'Not executed',
        propertyId: 'prop-cedar-court',
        unitId: 'unit-cedar-1',
        tenantIds: ['tenant-incoming'],
        ledgerEntries: [],
      },
    ];

    assert.equal(
      hasDuplicateDraftLease(existing, {
        unitId: 'unit-cedar-1',
        startDate: '12/31/2026',
        endDate: '12/30/2027',
        tenantIds: ['tenant-incoming'],
      }),
      true
    );
    assert.equal(
      hasDuplicateDraftLease(existing, {
        unitId: 'unit-cedar-1',
        startDate: '1/1/2027',
        endDate: '12/31/2027',
        tenantIds: ['tenant-incoming'],
      }),
      false
    );
  });

  it('enforces exact PR #13 renewal offer status-only semantics and independent tabCount vs filteredMatchCount', () => {
    const snap = createSeedSnapshot();
    const offer: RenewalOffer = {
      id: 'ro-1',
      leaseId: 'lease-a',
      propertyId: 'prop-sample',
      unitId: 'unit-a',
      status: 'Accepted',
      offerExpirationDate: '12/31/2026',
      createdAt: '12/13/2026',
      offers: [
        {
          id: 'opt-1',
          label: 'Offer 1',
          leaseType: 'Fixed',
          durationMonths: 12,
          startDate: '1/1/2027',
          endDate: '12/31/2027',
          rentAmount: 1250,
        },
        {
          id: 'opt-2',
          label: 'Offer 2',
          leaseType: 'At will',
          durationMonths: null,
          startDate: '1/1/2027',
          endDate: '',
          rentAmount: 1350,
        },
      ],
      movedToAcceptedOffersQueue: false,
    };

    const notStarted = selectNotStartedRenewals(
      { ...snap, renewalOffers: [offer], moveOutRecords: [] },
      { propertyId: 'prop-cedar-court' }
    );
    // Unfiltered tabCount counts all Active leases without offers (lease-b + lease-training-05 = 2),
    // while filteredMatchCount for Cedar Court is 0!
    assert.equal(notStarted.tabCount, 2);
    assert.equal(notStarted.filteredMatchCount, 0);

    const renewalOffersQ = selectRenewalOffersQueue(
      { ...snap, renewalOffers: [offer] },
      { propertyId: 'all' }
    );
    assert.equal(renewalOffersQ.tabCount, 1);
    assert.equal(renewalOffersQ.rows[0].offer.status, 'Accepted');

    // PR #13: Accepted offers tab MUST remain at 0 matches after status-only Update offer status -> Accepted!
    const acceptedQ = selectAcceptedOffersQueue(
      { ...snap, renewalOffers: [offer] },
      { propertyId: 'all' }
    );
    assert.equal(acceptedQ.tabCount, 0);
    assert.equal(acceptedQ.filteredMatchCount, 0);
  });

  it('enforces exact PR #14 scheduled future move-out + incoming Draft lease coexistence semantics', () => {
    const snap = createSeedSnapshot();
    const draftIncoming: Lease = {
      id: 'lease-draft-incoming',
      displayName: 'Sample property - A',
      status: 'Draft',
      leaseType: 'Fixed',
      startDate: '12/31/2026',
      endDate: '12/30/2027',
      daysLeft: null,
      rentAmount: 1400,
      signatureStatus: 'Unsigned',
      eSignatureStatus: 'Not sent',
      leaseExecutionStatus: 'Not executed',
      propertyId: 'prop-sample',
      unitId: 'unit-a',
      tenantIds: ['tenant-practice'],
      ledgerEntries: [],
    };
    const moveOut: MoveOutRecord = {
      id: 'mo-1',
      leaseId: 'lease-a',
      propertyId: 'prop-sample',
      unitId: 'unit-a',
      tenantIds: ['tenant-practice'],
      status: 'Notice given',
      noticeGivenDate: '12/13/2026',
      moveOutDate: '12/31/2026',
      reason: 'Lease expiring',
      queueComments: '',
      createdAt: '12/13/2026',
    };

    const leases = [...snap.leases, draftIncoming];

    // Move outs: Notice given, blank Comments, blank Next lease (because incoming lease is Draft, not Future!)
    const moveOutsQ = selectMoveOutsQueue(
      { ...snap, leases, moveOutRecords: [moveOut] },
      { propertyId: 'all' }
    );
    assert.equal(moveOutsQ.tabCount, 1);
    assert.equal(moveOutsQ.rows[0].record.status, 'Notice given');
    assert.equal(moveOutsQ.rows[0].record.queueComments, '');
    assert.equal(moveOutsQ.rows[0].nextLeaseLabel, '');

    // Move ins: shows Dec 31, 2026 Draft lease
    const moveInsQ = selectMoveInsQueue({ ...snap, leases }, { propertyId: 'all' });
    assert.equal(moveInsQ.tabCount, 1);
    assert.equal(moveInsQ.rows[0].moveInDateLabel, 'Dec 31, 2026');
    assert.equal(moveInsQ.rows[0].statusLabel, 'Draft lease');

    // Vacancies: Unit A stays Occupied (does NOT enter Vacancies); only Cedar Court Unit 1 is Vacant
    const vacanciesQ = selectVacanciesQueue(
      { ...snap, vacancyComments: [] },
      { propertyId: 'all' }
    );
    assert.equal(vacanciesQ.tabCount, 1);
    assert.equal(vacanciesQ.rows[0].unit.id, 'unit-cedar-1');
  });

  it('store actions enforce PR #13 renewal isolation, PR #14 zero-accounting move-out, and Draft lease duplicate guard', () => {
    useAppStore.getState().resetState();
    const initialTxCount = useAppStore.getState().bankTransactions.length;

    // Schedule move-out on lease-training-05 -> unit stays Occupied, lease stays Active, tenant marked movingOut, 0 accounting entries
    useAppStore.getState().scheduleMoveOut({
      id: 'mo-store-1',
      leaseId: 'lease-training-05',
      propertyId: 'prop-sample',
      unitId: 'unit-training-05',
      tenantIds: ['tenant-practice'],
      status: 'Notice given',
      noticeGivenDate: '12/13/2026',
      moveOutDate: '12/31/2026',
      reason: 'Relocation',
      createdAt: '12/13/2026',
    });

    const stateAfterMoveOut = useAppStore.getState();
    assert.equal(stateAfterMoveOut.bankTransactions.length, initialTxCount);
    assert.equal(
      stateAfterMoveOut.leases.find((l) => l.id === 'lease-training-05')?.status,
      'Active'
    );
    assert.equal(
      stateAfterMoveOut.units.find((u) => u.id === 'unit-training-05')?.occupancyStatus,
      'Occupied'
    );
    assert.equal(
      stateAfterMoveOut.tenants.find((t) => t.id === 'tenant-practice')?.movingOut,
      true
    );

    // Undo move-out clears record and movingOut flag
    useAppStore.getState().undoMoveOut('lease-training-05');
    assert.equal(useAppStore.getState().moveOutRecords.length, 0);
    assert.equal(
      useAppStore.getState().tenants.find((t) => t.id === 'tenant-practice')?.movingOut,
      false
    );

    // Draft lease creation + duplicate guard
    const draftLease: Lease = {
      id: 'lease-draft-store-1',
      displayName: 'Cedar Court [TRAINING] - 1',
      status: 'Draft',
      leaseType: 'Fixed',
      startDate: '12/31/2026',
      endDate: '12/30/2027',
      daysLeft: null,
      rentAmount: 1250,
      signatureStatus: 'Unsigned',
      eSignatureStatus: 'Not sent',
      leaseExecutionStatus: 'Not executed',
      propertyId: 'prop-cedar-court',
      unitId: 'unit-cedar-1',
      tenantIds: ['tenant-practice'],
      ledgerEntries: [],
    };
    const firstAdd = useAppStore.getState().addLease(draftLease);
    assert.equal(firstAdd.ok, true);
    // Draft lease MUST NOT flip Vacant unit to Occupied!
    assert.equal(
      useAppStore.getState().units.find((u) => u.id === 'unit-cedar-1')?.occupancyStatus,
      'Vacant'
    );
    const duplicateAdd = useAppStore.getState().addLease({
      ...draftLease,
      id: 'lease-draft-store-2',
    });
    assert.equal(duplicateAdd.ok, false);

    useAppStore.getState().resetState();
  });
});
