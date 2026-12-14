import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { importSanitizedPortfolioSnapshot } from './portfolioDatasetImporter';
import {
  isAuthoritativePostingBill,
  validateBillPaymentRequest,
} from './billPayments';
import {
  computeIncomeStatementDetailed,
  computeRentalOwnerStatement,
} from './trainingAccounting';
import { computeUnpaidBillsByProperty } from './reportComputations';
import { buildDoubleEntryJournal, validateJournalEntries } from './doubleEntryLedger';
import {
  getNamespaceResetEpoch,
  loadAndVerifyArtifactBytes,
  loadArtifactBytes,
  saveArtifactBytes,
  saveVerifiedBinaryFile,
  setArtifactStorageTestHooks,
} from './documentBlobStore';
import { useAppStore } from '../store/useAppStore';

describe('Phase 4.2 — Zero Fabricated Dataset Associations & Accounting Safeguards', () => {
  it('marks all 18 imported vendor bills as non-posting incomplete observations with zero fabricated property/account/date/payment links', () => {
    const res = importSanitizedPortfolioSnapshot();
    const { properties, units, leases, vendorBills, vendors, bankTransactions } = res.seedData;

    assert.equal(vendorBills.length, 18);
    for (const bill of vendorBills) {
      assert.equal(bill.isIncompleteObservation, true);
      assert.equal(bill.billDateUnknown, true);
      assert.equal(bill.propertyAccountUnknown, true);
      assert.equal(bill.date, '', 'Bill date must remain empty/unknown when absent from bills.csv');
      assert.equal(
        bill.lineItems.length,
        0,
        'Incomplete bills must have 0 lineItems so no property or expense account is fabricated'
      );
      assert.equal(bill.paidTransactionId, undefined);
      assert.deepEqual(bill.payments ?? [], []);
      assert.equal(isAuthoritativePostingBill(bill), false);
    }

    // Attempt to pay an incomplete imported observation must be rejected cleanly
    const unpaidObs = vendorBills.find((b) => b.status !== 'Paid');
    assert.ok(unpaidObs);
    const payValidation = validateBillPaymentRequest(
      [
        {
          billId: unpaidObs.id,
          payDate: '12/13/2026',
          amount: 10,
          bankAccountId: 'acct-1',
        },
      ],
      vendorBills
    );
    assert.equal(payValidation.validPayments.length, 0);
    assert.ok(payValidation.errors.some((err) => /incomplete imported observation/i.test(err)));

    // Accounting reports & double-entry ledger must NOT post incomplete bills as property expenses or AP
    for (const prop of properties) {
      const cashPnl = computeIncomeStatementDetailed(
        properties,
        units,
        leases,
        vendorBills,
        vendors,
        bankTransactions,
        { propertyId: prop.id, fromDate: '1/1/2026', toDate: '12/31/2026', basis: 'Cash' }
      );
      const accrualPnl = computeIncomeStatementDetailed(
        properties,
        units,
        leases,
        vendorBills,
        vendors,
        bankTransactions,
        { propertyId: prop.id, fromDate: '1/1/2026', toDate: '12/31/2026', basis: 'Accrual' }
      );
      assert.equal(
        cashPnl.totalExpense,
        0,
        `Property ${prop.name} must not have fabricated cash bill expenses`
      );
      assert.equal(
        accrualPnl.totalExpense,
        0,
        `Property ${prop.name} must not have fabricated accrual bill expenses`
      );

      const ownerStmt = computeRentalOwnerStatement(
        properties,
        units,
        leases,
        vendorBills,
        vendors,
        bankTransactions,
        { propertyId: prop.id, fromDate: '1/1/2026', toDate: '12/31/2026', basis: 'Cash' }
      );
      assert.equal(ownerStmt.unpaidBillsAsOfEnd, 0);
    }

    const apReport = computeUnpaidBillsByProperty(vendorBills, vendors, properties, {
      propertyId: 'all',
      vendorIds: [],
      asOfDate: '12/31/2026',
    });
    assert.equal(apReport.rows.length, 0);
    assert.equal(apReport.grandTotal.total, 0);

    const journalEntries = buildDoubleEntryJournal({
      properties,
      leases,
      vendorBills,
      vendors,
      bankAccounts: res.seedData.bankAccounts,
      bankTransactions,
      includeSampleBaseline: false,
    });
    assert.equal(journalEntries.filter((e) => e.source === 'live-vendor-bill').length, 0);
    assert.equal(validateJournalEntries(journalEntries).length, 0);
  });

  it('preserves unknown values across leases, drafts, renewals, reconciliations, properties, applicants, prospects, move-outs, and files', () => {
    const res = importSanitizedPortfolioSnapshot();
    const {
      properties,
      leases,
      renewalOffers,
      reconciliations,
      applicants,
      prospects,
      moveOutRecords,
      propertyFiles,
    } = res.seedData;

    // Properties: never fabricate defaultBankAccountId or managerName
    assert.equal(properties.length, 15);
    for (const p of properties) {
      assert.equal(p.defaultBankAccountId, undefined);
      assert.equal(p.operatingBankAccountId, undefined);
      assert.equal(p.depositTrustBankAccountId, undefined);
      assert.equal(p.managerName, undefined);
    }

    // Primary leases (24): unknown signature/execution statuses, null rent when missing
    const primaryLeases = leases.filter((l) => l.status !== 'Draft');
    assert.equal(primaryLeases.length, 24);
    for (const l of primaryLeases) {
      assert.equal(l.isImportedObservation, true);
      assert.equal(l.signatureStatus, 'Unknown');
      assert.equal(l.eSignatureStatus, 'Unknown');
      assert.equal(l.leaseExecutionStatus, 'Unknown');
    }
    assert.ok(
      primaryLeases.some((l) => l.rentAmount === null),
      'Blank lease rent must remain null rather than coerced to 0'
    );

    // Draft leases (9): never copy unit market rent, never fabricate synthetic draft-party-* IDs
    const draftLeases = leases.filter((l) => l.status === 'Draft');
    assert.equal(draftLeases.length, 9);
    for (const d of draftLeases) {
      assert.equal(d.isImportedObservation, true);
      assert.equal(d.rentAmount, null, 'Draft lease rent must stay null (never copied from market rent)');
      assert.notEqual(d.signatureStatus, 'Signed');
      assert.notEqual(d.leaseExecutionStatus, 'Executed');
      assert.ok(
        d.signatureStatus === 'Unsigned' || d.signatureStatus === 'Unknown',
        'Draft lease signature status must reflect CSV observation or Unknown'
      );
      for (const appId of d.applicantIds ?? []) {
        assert.equal(
          appId.startsWith('draft-party-'),
          false,
          'Synthetic draft-party-* applicant IDs must never be fabricated'
        );
      }
    }
    assert.ok(
      draftLeases.some((d) => Boolean(d.unlinkedDraftPartyLabel)),
      'Unlinked draft party labels should be preserved transparently in unlinkedDraftPartyLabel'
    );

    // Renewal offer (1): expiration date must be null, never fabricated as 12/28/2026
    assert.equal(renewalOffers.length, 1);
    assert.equal(renewalOffers[0].offerExpirationDate, null);
    assert.equal(renewalOffers[0].isImportedObservation, true);

    // Bank reconciliations (2): omitted numeric fields must stay undefined, never 0
    assert.equal(reconciliations.length, 2);
    for (const r of reconciliations) {
      assert.equal(r.isImportedObservation, true);
      assert.equal(r.beginningBalance, undefined);
      assert.equal(r.clearedChecksTotal, undefined);
      assert.equal(r.clearedDepositsTotal, undefined);
      assert.equal(r.unclearedChecksTotal, undefined);
      assert.equal(r.unclearedDepositsTotal, undefined);
      assert.equal(r.bookBalance, undefined);
    }

    // Applicants, prospects, move-outs, files: zero invented 12/13/2026 or 12/31/2026 fallback dates
    for (const a of applicants) {
      assert.notEqual(a.createdAt, '12/13/2026');
    }
    for (const p of prospects) {
      assert.notEqual(p.createdAt, '12/13/2026');
    }
    for (const m of moveOutRecords) {
      assert.equal(m.moveOutDate, '12/31/2026'); // Verified observed CSV value from move-outs.csv
      assert.equal(m.createdAt, m.noticeGivenDate);
    }
    for (const f of propertyFiles) {
      assert.notEqual(f.uploadedAt, '12/13/2026');
    }

    // 4-bucket reconciliation summary must be populated and accurate
    const summary = res.validationReport.reconciliationSummary;
    assert.equal(summary.sourceObservations.totalRows, 3810);
    assert.equal(summary.sourceObservations.totalTables, 52);
    assert.equal(summary.validatedOperationalRecords.properties, 15);
    assert.equal(summary.validatedOperationalRecords.units, 46);
    assert.equal(summary.fullySupportedAccountingTransactions.bankTransactions, 4);
    assert.equal(summary.fullySupportedAccountingTransactions.authoritativeVendorBills, 0);
    assert.equal(summary.unresolvedOrNonPostingRecords.incompleteBillObservations, 18);
    assert.equal(summary.unresolvedOrNonPostingRecords.reconciliationObservations, 2);
  });
});

describe('Phase 4.2 — Environment Switch, Reset Serialization & IndexedDB Failure Hardening', () => {
  it('prevents stale in-flight artifact writes from resurrecting after an environment reset', async () => {
    try {
      useAppStore.getState().switchEnvironment('practice');
      await useAppStore.getState().resetEnvironment('practice');

      const epochBefore = getNamespaceResetEpoch('practice');
      setArtifactStorageTestHooks({ writeDelayMs: 60 });

      const staleBytes = new TextEncoder().encode('STALE-UPLOAD-BEFORE-RESET');
      // Kick off slow write BEFORE reset
      const pendingWrite = saveArtifactBytes('stale-race-artifact', staleBytes, 'practice');
      // Immediately reset practice while write is in flight
      const resetRes = await useAppStore.getState().resetEnvironment('practice');
      await assert.rejects(pendingWrite, /was reset while saving/i);

      assert.equal(resetRes.ok, true);
      assert.ok(getNamespaceResetEpoch('practice') > epochBefore);

      // The stale artifact must NOT exist after reset completes
      const afterReset = await loadArtifactBytes('stale-race-artifact', 'practice');
      assert.equal(afterReset, null);
    } finally {
      setArtifactStorageTestHooks(null);
      useAppStore.getState().switchEnvironment('live');
      await useAppStore.getState().resetEnvironment('live');
    }
  });

  it('switching away from an environment mid-reset clears only the targeted environment and leaves the newly active environment untouched', async () => {
    try {
      useAppStore.getState().switchEnvironment('live');
      await useAppStore.getState().resetEnvironment('live');
      const liveBytes = new TextEncoder().encode('LIVE-INTACT-DOC');
      const savedLive = await saveVerifiedBinaryFile('doc-shared-id', liveBytes, 'live');
      useAppStore.getState().addPropertyNote({
        id: 'live-note-keep',
        propertyId: 'prop-sample',
        body: 'Must survive practice reset',
        author: 'Staff',
        createdAt: '12/13/2026',
      });

      useAppStore.getState().switchEnvironment('practice');
      const practiceBytes = new TextEncoder().encode('PRACTICE-TEMP-DOC');
      await saveVerifiedBinaryFile('doc-shared-id', practiceBytes, 'practice');

      // Delay clear so we can switch back to 'live' while 'practice' reset is awaiting IndexedDB
      setArtifactStorageTestHooks({ clearDelayMs: 50 });
      const resetPracticePromise = useAppStore.getState().resetEnvironment('practice');
      useAppStore.getState().switchEnvironment('live');

      const resetRes = await resetPracticePromise;
      assert.equal(resetRes.ok, true);
      assert.equal(useAppStore.getState().activeEnvironmentId, 'live');
      // Live note & Live binary artifact MUST remain completely untouched
      assert.ok(
        useAppStore.getState().propertyNotes.some((n) => n.id === 'live-note-keep'),
        'Live state must not be overwritten when practice reset completes'
      );
      const verifiedLive = await loadAndVerifyArtifactBytes(
        'doc-shared-id',
        savedLive.sha256,
        'Live doc',
        'live'
      );
      assert.equal(verifiedLive.ok, true);

      // Practice artifact WAS cleared
      const practiceAfter = await loadArtifactBytes('doc-shared-id', 'practice');
      assert.equal(practiceAfter, null);
    } finally {
      setArtifactStorageTestHooks(null);
      useAppStore.getState().switchEnvironment('live');
      await useAppStore.getState().resetEnvironment('live');
    }
  });

  it('aborts reset cleanly with a visible retryable error when artifact cleanup fails, then succeeds on retry', async () => {
    try {
      useAppStore.getState().switchEnvironment('practice');
      await useAppStore.getState().resetEnvironment('practice');
      useAppStore.getState().addPropertyNote({
        id: 'note-before-failed-reset',
        propertyId: 'prop-sample',
        body: 'Should remain until reset actually succeeds',
        author: 'Staff',
        createdAt: '12/13/2026',
      });

      setArtifactStorageTestHooks({ failClearMessage: 'Simulated IndexedDB clear quota lock' });
      const failed = await useAppStore.getState().resetEnvironment('practice');
      assert.equal(failed.ok, false);
      assert.match(failed.error ?? '', /Simulated IndexedDB clear quota lock/);
      assert.match(
        useAppStore.getState().lastEnvironmentError ?? '',
        /Simulated IndexedDB clear quota lock/
      );
      // State was NOT wiped while artifact clear failed
      assert.ok(
        useAppStore.getState().propertyNotes.some((n) => n.id === 'note-before-failed-reset')
      );

      // Clear injected failure and retry
      setArtifactStorageTestHooks(null);
      const retried = await useAppStore.getState().resetEnvironment('practice');
      assert.equal(retried.ok, true);
      assert.equal(useAppStore.getState().lastEnvironmentError, null);
      assert.equal(useAppStore.getState().propertyNotes.length, 0);
    } finally {
      setArtifactStorageTestHooks(null);
      useAppStore.getState().switchEnvironment('live');
      await useAppStore.getState().resetEnvironment('live');
    }
  });
});
