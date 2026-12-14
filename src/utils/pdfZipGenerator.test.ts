import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import {
  buildBatchedReportPages,
  buildBatchedReportPdfBytes,
  buildBatchedReportZipBytes,
  buildOwnerScopedSharedArtifact,
  crc32,
  generateAndPersistImmutableBatch,
  generatePdfBytes,
  generateZipBytes,
  loadImmutableBatchPdfBytes,
  loadImmutableBatchZipBytes,
  loadImmutableSharedOwnerPdfBytes,
  loadVerifiedBatchPdfBytes,
  loadVerifiedBatchZipBytes,
  loadVerifiedSharedOwnerPdfBytes,
  validatePdfAttachmentBytes,
} from './pdfZipGenerator';
import {
  clearMemoryArtifactCache,
  computeSha256Hex,
  deleteArtifactBytes,
  loadArtifactBytes,
  saveArtifactBytes,
  setArtifactStorageTestHooks,
} from './documentBlobStore';
import { buildCsvContent, buildExcelHtmlTable, escapeCsvCell } from './reportExport';
import {
  buildPracticePresetSnapshot,
  hydrateFixedSharedOwnerPacketFixture,
} from '../data/practicePresets';
import { getMc101InvoiceBytes, MC101_INVOICE_FILENAME } from '../data/mc101InvoiceBytes';
import {
  getOwnerScopedProperties,
  getOwnerScopedSharedFiles,
  resolveAuthorizedOwnerFile,
} from './trainingAccounting';
import { useAppStore } from '../store/useAppStore';
import type { BatchedReportItem, RentalOwner, SharedOwnerFile } from '../types/domain';

describe('pdfZipGenerator — real %PDF-1.4 and .zip binary generation', () => {
  it('generates standards-compliant multi-page %PDF-1.4 bytes with xref and %%EOF', () => {
    const pdf = generatePdfBytes([
      {
        title: 'Rental owner statement',
        subtitle: 'Sample property | 11/1/2026 - 11/30/2026',
        headerCompany: 'Buildium Training Sandbox',
        lines: ['Beginning cash balance: $6,650.00', 'Ending cash balance: $8,745.95'],
      },
      {
        title: 'TRAINING SAMPLE / NOT PAYABLE - Repair Invoice MC-101',
        headerCompany: 'Buildium Training Sandbox',
        lines: ['Vendor: Sample vendor', 'Amount: $150.00'],
      },
    ]);

    const text = new TextDecoder('latin1').decode(pdf);
    assert.ok(text.startsWith('%PDF-1.4\n'), 'PDF must start with %PDF-1.4');
    assert.ok(text.includes('/Type /Catalog'), 'PDF must contain Catalog');
    assert.ok(text.includes('/Count 2'), 'PDF must list 2 pages');
    assert.ok(text.includes('xref\n'), 'PDF must include xref table');
    assert.ok(text.includes('startxref\n'), 'PDF must include startxref');
    assert.ok(text.trimEnd().endsWith('%%EOF'), 'PDF must terminate with %%EOF');
    assert.ok(text.includes('Rental owner statement'), 'PDF must embed live report title');
    assert.ok(text.includes('MC-101'), 'PDF must embed attachment text');
  });

  it('computes standard IEEE CRC-32 and creates valid PKZIP archives', () => {
    const sampleBytes = new TextEncoder().encode('123456789');
    assert.equal(crc32(sampleBytes), 0xcbf43926);

    const fileA = new TextEncoder().encode('Hello Buildium PDF A');
    const fileB = new TextEncoder().encode('Hello Buildium PDF B');
    const zip = generateZipBytes([
      { name: 'Report-A.pdf', data: fileA },
      { name: 'Report-B.pdf', data: fileB },
    ]);

    assert.equal(zip[0], 0x50);
    assert.equal(zip[1], 0x4b);
    assert.equal(zip[2], 0x03);
    assert.equal(zip[3], 0x04);

    const zipStr = new TextDecoder('latin1').decode(zip);
    assert.ok(zipStr.includes('PK\x01\x02'));
    assert.ok(zipStr.includes('PK\x05\x06'));
    assert.ok(zipStr.includes('Report-A.pdf'));
    assert.ok(zipStr.includes('Report-B.pdf'));
  });

  it('builds live owner packet PDF and Separate-PDFs ZIP from store data including MC-101 attachment', () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const batch: BatchedReportItem = {
      id: 'batch-test-1',
      createdAt: '12/10/2026 10:00 AM',
      sharedAt: null,
      sharedOwnerIds: [],
      entityType: 'Rental properties',
      propertyIds: ['prop-sample', 'prop-cedar-court'],
      reportSlugs: ['rental-owner-statement', 'income-statement-detailed'],
      fromDate: '11/1/2026',
      toDate: '11/30/2026',
      basis: 'Cash',
      includeTransactionDetails: true,
      attachments: [
        {
          id: 'att-mc101',
          name: MC101_INVOICE_FILENAME,
          placement: 'end',
          propertyId: 'prop-sample',
          kind: 'mc101-invoice',
        },
      ],
      exportMode: 'separate',
      status: 'Ready',
      expiresLabel: 'Expires in 7 days',
      fileName: 'Owner-Packet-November-2026.zip',
      pageCount: 9,
    };

    const ctx = {
      properties: snap.properties,
      units: snap.units,
      leases: snap.leases,
      vendorBills: snap.vendorBills,
      vendors: snap.vendors,
      bankTransactions: snap.bankTransactions,
      reportSettings: snap.reportSettings,
    };

    const pages = buildBatchedReportPages(batch, ctx);
    // Sample property: 4-page owner statement + 1-page income statement + 1 MC-101 = 6 pages
    // Cedar Court (0 cash txs): 2-page owner statement + 1-page income statement = 3 pages -> total 9 pages
    assert.equal(pages.length, 9);

    const pdfBytes = buildBatchedReportPdfBytes(batch, ctx);
    const pdfText = new TextDecoder('latin1').decode(pdfBytes);
    assert.ok(pdfText.startsWith('%PDF-1.4\n'));
    assert.ok(pdfText.includes('$6,020.95'));
    assert.ok(pdfText.includes('TRAINING SAMPLE / NOT PAYABLE'));

    const zipBytes = buildBatchedReportZipBytes(batch, ctx);
    const zipText = new TextDecoder('latin1').decode(zipBytes);
    assert.equal(zipBytes[0], 0x50);
    assert.equal(zipBytes[1], 0x4b);
    assert.ok(zipText.includes('Sample-property-Owner-Packet.pdf'));
    assert.ok(zipText.includes('Cedar-Court-TRAINING--Owner-Packet.pdf'));
  });
});

describe('pdfZipGenerator — Phase 3.1 Real PDF Merging, Immutability & Owner Document Isolation', () => {
  it('validates genuine PDF uploads and rejects non-PDF or corrupted files', async () => {
    const mc101Bytes = getMc101InvoiceBytes();
    const ok = await validatePdfAttachmentBytes(MC101_INVOICE_FILENAME, mc101Bytes);
    assert.equal(ok.valid, true);
    if (ok.valid) {
      assert.equal(ok.pageCount, 1);
      assert.equal(ok.sizeBytes, 2333);
    }

    const wrongExt = await validatePdfAttachmentBytes('notes.txt', new TextEncoder().encode('hello'));
    assert.equal(wrongExt.valid, false);

    const corruptPdf = await validatePdfAttachmentBytes(
      'fake.pdf',
      new TextEncoder().encode('NOT A REAL PDF FILE')
    );
    assert.equal(corruptPdf.valid, false);
  });

  it('produces the exact 6-page November Sample property packet with REAL embedded MC-101 PDF page and valid ZIP archive', async () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const mc101Bytes = getMc101InvoiceBytes();
    await saveArtifactBytes('test-upload-mc101', mc101Bytes);

    const draft: BatchedReportItem = {
      id: 'batch-nov-6page',
      createdAt: '12/10/2026 09:00 AM',
      sharedAt: null,
      sharedOwnerIds: [],
      entityType: 'Rental properties',
      propertyIds: ['prop-sample'],
      reportSlugs: ['rental-owner-statement', 'income-statement-detailed'],
      fromDate: '11/1/2026',
      toDate: '11/30/2026',
      basis: 'Cash',
      includeTransactionDetails: true,
      attachments: [
        {
          id: 'att-real-mc101',
          name: MC101_INVOICE_FILENAME,
          placement: 'end',
          propertyId: 'prop-sample',
          kind: 'mc101-invoice',
          artifactId: 'test-upload-mc101',
          mimeType: 'application/pdf',
          sizeBytes: mc101Bytes.length,
          pageCount: 1,
        },
      ],
      exportMode: 'consolidated',
      status: 'Ready',
      expiresLabel: 'Expires in 7 days',
      fileName: 'Sample-property-Owner-Packet-Nov-2026.pdf',
      pageCount: 6,
    };

    const ctx = {
      properties: snap.properties,
      units: snap.units,
      leases: snap.leases,
      vendorBills: snap.vendorBills,
      vendors: snap.vendors,
      bankTransactions: snap.bankTransactions,
      reportSettings: snap.reportSettings,
    };

    const persisted = await generateAndPersistImmutableBatch(draft, ctx);
    assert.equal(persisted.pageCount, 6);
    assert.ok(persisted.pdfArtifactId);
    assert.ok(persisted.zipArtifactId);
    assert.ok(persisted.pdfSha256);

    // Independent PDF parser check with pdf-lib
    const pdfBytes = await loadImmutableBatchPdfBytes(persisted);
    assert.ok(pdfBytes);
    assert.equal(new TextDecoder('latin1').decode(pdfBytes.subarray(0, 8)), '%PDF-1.4');
    const parsedPdf = await PDFDocument.load(pdfBytes);
    assert.equal(parsedPdf.getPageCount(), 6, 'Single-property November packet must have exactly 6 pages');

    // Pages 1-5: landscape reports (792x612); Page 6: portrait real MC-101 invoice (612x792)
    for (let i = 0; i < 5; i++) {
      const { width, height } = parsedPdf.getPage(i).getSize();
      assert.equal(Math.round(width), 792);
      assert.equal(Math.round(height), 612);
    }
    const page6Size = parsedPdf.getPage(5).getSize();
    assert.equal(Math.round(page6Size.width), 612, 'Page 6 must be genuine portrait MC-101 PDF page');
    assert.equal(Math.round(page6Size.height), 792);

    // Independent ZIP parser check with JSZip
    const zipBytes = await loadImmutableBatchZipBytes(persisted);
    assert.ok(zipBytes);
    const parsedZip = await JSZip.loadAsync(zipBytes);
    const zipFiles = Object.keys(parsedZip.files);
    assert.ok(zipFiles.includes('Sample-property-Owner-Packet.pdf'));
    const entryBytes = await parsedZip.files['Sample-property-Owner-Packet.pdf'].async('uint8array');
    const entryPdf = await PDFDocument.load(entryBytes);
    assert.equal(entryPdf.getPageCount(), 6);

    // IMMUTABILITY CHECK: mutate transactions + Report Settings and verify existing batch SHA-256 is UNCHANGED,
    // while a newly generated batch gets a DIFFERENT SHA-256!
    const hashBefore = await computeSha256Hex(pdfBytes);
    assert.equal(hashBefore, persisted.pdfSha256);

    const mutatedCtx = {
      ...ctx,
      reportSettings: {
        ...ctx.reportSettings,
        mode: 'custom' as const,
        lines: ['MUTATED PROPERTY GROUP LLC', '', '', '', ''] as [
          string,
          string,
          string,
          string,
          string,
        ],
      },
      bankTransactions: [
        ...ctx.bankTransactions,
        {
          id: 'bt-post-batch-mutation',
          bankAccountId: 'acct-trust',
          propertyId: 'prop-sample',
          offsetAccount: 'Other Income',
          date: '11/29/2026',
          num: '',
          paidBy: 'Late Fee Bonus',
          paidTo: 'Sample property',
          memo: 'Post-generation mutation',
          paymentAmount: null,
          depositAmount: 999,
          cleared: false,
          isReconciled: false,
        },
      ],
    };

    const existingAfterMutation = await loadImmutableBatchPdfBytes(persisted);
    assert.ok(existingAfterMutation);
    const hashAfterMutation = await computeSha256Hex(existingAfterMutation);
    assert.equal(
      hashAfterMutation,
      hashBefore,
      'Existing Ready batch PDF bytes MUST remain bit-for-bit identical after later transactions and Report Settings edits'
    );

    const regenerated = await generateAndPersistImmutableBatch(
      { ...draft, id: 'batch-nov-after-mutation' },
      mutatedCtx
    );
    assert.notEqual(
      regenerated.pdfSha256,
      hashBefore,
      'A newly generated batch after mutations must reflect the new data and have a different SHA-256 hash'
    );
  });

  it('enforces strict multi-property / two-owner isolation with parsed PDF verification and zero fallback', async () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const ownerCedar = snap.rentalOwners.find((o) => o.id === 'owner-packet-test')!;
    const ownerSample = snap.rentalOwners.find((o) => o.id === 'owner-sample-seeded')!;
    const ownerZeroProps: RentalOwner = {
      id: 'owner-no-props',
      name: 'Unassigned Owner [TRAINING]',
      email: 'none@training.invalid',
      phone: '',
      propertyIds: [],
      isActive: true,
    };

    const draft: BatchedReportItem = {
      id: 'batch-multi-prop-iso',
      createdAt: '12/10/2026 09:30 AM',
      sharedAt: null,
      sharedOwnerIds: [],
      entityType: 'Rental properties',
      propertyIds: ['prop-sample', 'prop-cedar-court'],
      reportSlugs: ['rental-owner-statement', 'income-statement-detailed'],
      fromDate: '11/1/2026',
      toDate: '11/30/2026',
      basis: 'Cash',
      includeTransactionDetails: true,
      attachments: [
        {
          id: 'att-sample-only',
          name: MC101_INVOICE_FILENAME,
          placement: 'end',
          propertyId: 'prop-sample',
          kind: 'mc101-invoice',
          pageCount: 1,
        },
      ],
      exportMode: 'consolidated',
      status: 'Ready',
      expiresLabel: 'Expires in 7 days',
      fileName: 'Multi-Property-Packet.pdf',
      pageCount: 9,
    };

    const persisted = await generateAndPersistImmutableBatch(draft, {
      properties: snap.properties,
      units: snap.units,
      leases: snap.leases,
      vendorBills: snap.vendorBills,
      vendors: snap.vendors,
      bankTransactions: snap.bankTransactions,
      reportSettings: snap.reportSettings,
    });

    // Build owner-scoped artifacts for BOTH owners + unassigned owner
    const cedarArtifact = await buildOwnerScopedSharedArtifact(persisted, ownerCedar);
    const sampleArtifact = await buildOwnerScopedSharedArtifact(persisted, ownerSample);
    const zeroArtifact = await buildOwnerScopedSharedArtifact(persisted, ownerZeroProps);

    assert.ok(cedarArtifact, 'Cedar owner must receive Cedar Court artifact');
    assert.ok(sampleArtifact, 'Sample owner must receive Sample property artifact');
    assert.equal(zeroArtifact, null, 'Owner with zero properties MUST NOT receive any artifact');

    assert.deepEqual(cedarArtifact.authorizedPropertyIds, ['prop-cedar-court']);
    assert.deepEqual(sampleArtifact.authorizedPropertyIds, ['prop-sample']);
    assert.equal(cedarArtifact.pageCount, 3, 'Cedar Court owner PDF must contain ONLY Cedar Court (3 pages, NO Sample property, NO MC-101)');
    assert.equal(sampleArtifact.pageCount, 6, 'Sample owner PDF must contain ONLY Sample property + MC-101 (6 pages)');

    const cedarFile: SharedOwnerFile = {
      id: 'osf-cedar',
      ownerId: ownerCedar.id,
      propertyId: 'prop-cedar-court',
      authorizedPropertyIds: cedarArtifact.authorizedPropertyIds,
      batchId: persisted.id,
      fileName: cedarArtifact.fileName,
      category: 'Shared Reports',
      uploadedAt: '12/10/2026 09:35 AM',
      sizeLabel: '12 KB',
      pageCount: cedarArtifact.pageCount,
      artifactId: cedarArtifact.artifactId,
      sha256: cedarArtifact.sha256,
      previewPages: cedarArtifact.previewPages,
    };
    const sampleFile: SharedOwnerFile = {
      id: 'osf-sample',
      ownerId: ownerSample.id,
      propertyId: 'prop-sample',
      authorizedPropertyIds: sampleArtifact.authorizedPropertyIds,
      batchId: persisted.id,
      fileName: sampleArtifact.fileName,
      category: 'Shared Reports',
      uploadedAt: '12/10/2026 09:35 AM',
      sizeLabel: '20 KB',
      pageCount: sampleArtifact.pageCount,
      artifactId: sampleArtifact.artifactId,
      sha256: sampleArtifact.sha256,
      previewPages: sampleArtifact.previewPages,
    };
    const staffOnlyFile: SharedOwnerFile = {
      ...cedarFile,
      id: 'osf-staff-only',
      fileName: 'Internal-Staff-Audit.pdf',
      isStaffOnly: true,
    };

    const allFiles = [cedarFile, sampleFile, staffOnlyFile];

    // Verify Cedar owner sees ONLY cedarFile (never sampleFile, never staffOnlyFile)
    const cedarVisible = getOwnerScopedSharedFiles(ownerCedar.id, allFiles, ownerCedar);
    assert.equal(cedarVisible.length, 1);
    assert.equal(cedarVisible[0].id, 'osf-cedar');
    assert.equal(resolveAuthorizedOwnerFile(ownerCedar, 'osf-sample', allFiles), null);
    assert.equal(resolveAuthorizedOwnerFile(ownerCedar, 'osf-staff-only', allFiles), null);
    assert.equal(resolveAuthorizedOwnerFile(ownerZeroProps, 'osf-cedar', allFiles), null);
    assert.equal(getOwnerScopedProperties(ownerZeroProps, snap.properties).length, 0);

    // Parse Cedar owner's actual PDF bytes with pdf-lib and verify page count + preview content isolation
    const cedarBytes = await loadImmutableSharedOwnerPdfBytes(cedarFile);
    assert.ok(cedarBytes);
    const cedarParsed = await PDFDocument.load(cedarBytes);
    assert.equal(cedarParsed.getPageCount(), 3);
    const cedarPreviewText = JSON.stringify(cedarFile.previewPages);
    assert.ok(cedarPreviewText.includes('Cedar Court [TRAINING]'));
    assert.equal(cedarPreviewText.includes('Sample property'), false);
    assert.equal(cedarPreviewText.includes('MC-101'), false);

    // Parse Sample owner's actual PDF bytes with pdf-lib and verify Sample property + MC-101 present, Cedar Court absent
    const sampleBytes = await loadImmutableSharedOwnerPdfBytes(sampleFile);
    assert.ok(sampleBytes);
    const sampleParsed = await PDFDocument.load(sampleBytes);
    assert.equal(sampleParsed.getPageCount(), 6);
    const samplePreviewText = JSON.stringify(sampleFile.previewPages);
    assert.ok(samplePreviewText.includes('Sample property'));
    assert.ok(samplePreviewText.includes('MC-101'));
    assert.equal(samplePreviewText.includes('Cedar Court'), false);
  });

  it('Phase 3.2: organizes separate export mode into per-property ZIP folders with real PDFs and returns null for missing immutable artifacts', async () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const draft: BatchedReportItem = {
      id: 'batch-p32-separate',
      createdAt: '12/10/2026 11:00 AM',
      sharedAt: null,
      sharedOwnerIds: [],
      entityType: 'Rental properties',
      propertyIds: ['prop-sample', 'prop-cedar-court'],
      reportSlugs: ['rental-owner-statement', 'income-statement-detailed'],
      fromDate: '11/1/2026',
      toDate: '11/30/2026',
      basis: 'Cash',
      includeTransactionDetails: true,
      attachments: [
        {
          id: 'att-p32-mc101',
          name: MC101_INVOICE_FILENAME,
          placement: 'end',
          propertyId: 'prop-sample',
          kind: 'mc101-invoice',
          pageCount: 1,
        },
      ],
      exportMode: 'separate',
      status: 'Ready',
      expiresLabel: 'Expires in 7 days',
      fileName: 'Separate-Folders-Packet.pdf',
      pageCount: 9,
    };

    const persisted = await generateAndPersistImmutableBatch(draft, {
      properties: snap.properties,
      units: snap.units,
      leases: snap.leases,
      vendorBills: snap.vendorBills,
      vendors: snap.vendors,
      bankTransactions: snap.bankTransactions,
      reportSettings: snap.reportSettings,
    });

    const zipBytes = await loadImmutableBatchZipBytes(persisted);
    assert.ok(zipBytes);
    const parsedZip = await JSZip.loadAsync(zipBytes);
    const paths = Object.keys(parsedZip.files);
    assert.ok(
      paths.includes('Sample-property/rental-owner-statement.pdf'),
      'Sample property folder must contain rental-owner-statement.pdf'
    );
    assert.ok(
      paths.includes(`Sample-property/${MC101_INVOICE_FILENAME}`),
      'Sample property folder must contain verbatim MC-101 PDF attachment'
    );
    assert.ok(
      paths.includes('Cedar-Court-TRAINING/income-statement-detailed.pdf'),
      'Cedar Court folder must contain income-statement-detailed.pdf'
    );

    // Verify missing persisted artifact IDs return null rather than silently regenerating
    const missingBatch: BatchedReportItem = {
      ...persisted,
      pdfArtifactId: 'artifact-nonexistent-pdf',
      zipArtifactId: 'artifact-nonexistent-zip',
    };
    assert.equal(await loadImmutableBatchPdfBytes(missingBatch), null);
    assert.equal(await loadImmutableBatchZipBytes(missingBatch), null);

    const missingShared: SharedOwnerFile = {
      id: 'osf-missing',
      ownerId: 'owner-packet-test',
      propertyId: 'prop-cedar-court',
      batchId: persisted.id,
      artifactId: 'artifact-nonexistent-shared',
      fileName: 'Missing.pdf',
      category: 'Shared Reports',
      uploadedAt: '12/10/2026 11:05 AM',
      sizeLabel: '10 KB',
      pageCount: 3,
    };
    assert.equal(await loadImmutableSharedOwnerPdfBytes(missingShared), null);
  });

  it('Phase 3.2: verifies missing artifact, corrupted/tampered SHA-256 mismatch, and ZIP hash immutability', async () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const draft: BatchedReportItem = {
      id: 'batch-p32-verify-hash',
      createdAt: '12/10/2026 11:15 AM',
      sharedAt: null,
      sharedOwnerIds: [],
      entityType: 'Rental properties',
      propertyIds: ['prop-sample', 'prop-cedar-court'],
      reportSlugs: ['rental-owner-statement', 'income-statement-detailed'],
      fromDate: '11/1/2026',
      toDate: '11/30/2026',
      basis: 'Cash',
      includeTransactionDetails: true,
      attachments: [],
      exportMode: 'consolidated',
      status: 'Ready',
      expiresLabel: 'Expires in 7 days',
      fileName: 'Verified-Packet.pdf',
      pageCount: 8,
    };

    const persisted = await generateAndPersistImmutableBatch(draft, {
      properties: snap.properties,
      units: snap.units,
      leases: snap.leases,
      vendorBills: snap.vendorBills,
      vendors: snap.vendors,
      bankTransactions: snap.bankTransactions,
      reportSettings: snap.reportSettings,
    });

    assert.ok(persisted.pdfSha256, 'pdfSha256 must be persisted');
    assert.ok(persisted.zipSha256, 'zipSha256 must be persisted');

    // Happy path verification for both PDF and ZIP
    const pdfRes = await loadVerifiedBatchPdfBytes(persisted);
    assert.equal(pdfRes.ok, true);
    const zipRes = await loadVerifiedBatchZipBytes(persisted);
    assert.equal(zipRes.ok, true);

    // Tamper stored PDF bytes -> MUST fail with hash-mismatch (never silently return tampered bytes)
    await saveArtifactBytes(persisted.pdfArtifactId!, new TextEncoder().encode('%PDF-1.4 TAMPERED'));
    const tamperedPdf = await loadVerifiedBatchPdfBytes(persisted);
    assert.equal(tamperedPdf.ok, false);
    if (!tamperedPdf.ok) {
      assert.equal(tamperedPdf.reason, 'hash-mismatch');
    }

    // Tamper stored ZIP bytes -> MUST fail with hash-mismatch
    await saveArtifactBytes(persisted.zipArtifactId!, new TextEncoder().encode('PK\x03\x04TAMPERED'));
    const tamperedZip = await loadVerifiedBatchZipBytes(persisted);
    assert.equal(tamperedZip.ok, false);
    if (!tamperedZip.ok) {
      assert.equal(tamperedZip.reason, 'hash-mismatch');
    }

    // Delete stored PDF bytes -> MUST fail with missing (never regenerate from live store)
    await deleteArtifactBytes(persisted.pdfArtifactId!);
    const missingPdf = await loadVerifiedBatchPdfBytes(persisted);
    assert.equal(missingPdf.ok, false);
    if (!missingPdf.ok) {
      assert.equal(missingPdf.reason, 'missing');
    }
  });

  it('Phase 3.2: rolls back partial artifacts on IndexedDB/persistence write failure and succeeds on retry', async () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const draft: BatchedReportItem = {
      id: 'batch-p32-write-fail',
      createdAt: '12/10/2026 11:20 AM',
      sharedAt: null,
      sharedOwnerIds: [],
      entityType: 'Rental properties',
      propertyIds: ['prop-sample', 'prop-cedar-court'],
      reportSlugs: ['rental-owner-statement'],
      fromDate: '11/1/2026',
      toDate: '11/30/2026',
      basis: 'Cash',
      includeTransactionDetails: true,
      attachments: [],
      exportMode: 'consolidated',
      status: 'Ready',
      expiresLabel: 'Expires in 7 days',
      fileName: 'Rollback-Test.pdf',
      pageCount: 6,
    };
    const ctx = {
      properties: snap.properties,
      units: snap.units,
      leases: snap.leases,
      vendorBills: snap.vendorBills,
      vendors: snap.vendors,
      bankTransactions: snap.bankTransactions,
      reportSettings: snap.reportSettings,
    };

    // Fail specifically when saving the final ZIP artifact after per-property + PDF artifacts were written
    setArtifactStorageTestHooks({
      failWriteMessage: 'Simulated IndexedDB QuotaExceededError',
      failWriteIdMatch: 'artifact-batch-batch-p32-write-fail-master-zip',
    });

    try {
      await assert.rejects(
        async () => {
          await generateAndPersistImmutableBatch(draft, ctx);
        },
        /Simulated IndexedDB QuotaExceededError/
      );

      // Partial per-property and PDF artifacts MUST have been rolled back
      assert.equal(await loadArtifactBytes('artifact-batch-batch-p32-write-fail-prop-prop-sample'), null);
      assert.equal(await loadArtifactBytes('artifact-batch-batch-p32-write-fail-prop-prop-cedar-court'), null);
      assert.equal(await loadArtifactBytes('artifact-batch-batch-p32-write-fail-master-pdf'), null);
      assert.equal(await loadArtifactBytes('artifact-batch-batch-p32-write-fail-master-zip'), null);
    } finally {
      setArtifactStorageTestHooks(null);
    }

    // Retry after storage recovers must succeed cleanly
    const persisted = await generateAndPersistImmutableBatch(draft, ctx);
    assert.equal((await loadVerifiedBatchPdfBytes(persisted)).ok, true);
    assert.equal((await loadVerifiedBatchZipBytes(persisted)).ok, true);
  });

  it('Phase 3.2: fails closed on missing source property artifact, rejects unauthorized artifact scopes, and preserves repeated share immutability', async () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const ownerCedar = snap.rentalOwners.find((o) => o.id === 'owner-packet-test')!;
    const ownerSample = snap.rentalOwners.find((o) => o.id === 'owner-sample-seeded')!;

    const draft: BatchedReportItem = {
      id: 'batch-p32-share-hardening',
      createdAt: '12/10/2026 11:30 AM',
      sharedAt: null,
      sharedOwnerIds: [],
      entityType: 'Rental properties',
      propertyIds: ['prop-sample', 'prop-cedar-court'],
      reportSlugs: ['rental-owner-statement', 'income-statement-detailed'],
      fromDate: '11/1/2026',
      toDate: '11/30/2026',
      basis: 'Cash',
      includeTransactionDetails: true,
      attachments: [],
      exportMode: 'consolidated',
      status: 'Ready',
      expiresLabel: 'Expires in 7 days',
      fileName: 'Share-Hardening-Packet.pdf',
      pageCount: 8,
    };

    const persisted = await generateAndPersistImmutableBatch(draft, {
      properties: snap.properties,
      units: snap.units,
      leases: snap.leases,
      vendorBills: snap.vendorBills,
      vendors: snap.vendors,
      bankTransactions: snap.bankTransactions,
      reportSettings: snap.reportSettings,
    });

    // Seed Zustand store with our persisted batch
    useAppStore.setState({
      ...snap,
      batchedReports: [persisted],
      sharedOwnerFiles: [],
    });

    // 1. Unauthorized artifact scope MUST be rejected (not silently narrowed)
    const cedarArtifact = await buildOwnerScopedSharedArtifact(persisted, ownerCedar);
    assert.ok(cedarArtifact);
    const overBroadResult = useAppStore.getState().shareBatchedReport(
      persisted.id,
      [ownerCedar.id],
      '12/10/2026 11:35 AM',
      {
        [ownerCedar.id]: {
          ...cedarArtifact,
          // Attempt to pass an over-broad artifact claiming both properties for Cedar-only owner
          authorizedPropertyIds: ['prop-cedar-court', 'prop-sample'],
        },
      }
    );
    assert.equal(overBroadResult.length, 0);
    assert.equal(useAppStore.getState().sharedOwnerFiles.length, 0);

    // Wrong batchId or ownerId or artifactId must also be rejected
    const wrongBatchResult = useAppStore.getState().shareBatchedReport(
      persisted.id,
      [ownerCedar.id],
      '12/10/2026 11:35 AM',
      {
        [ownerCedar.id]: {
          ...cedarArtifact,
          batchId: 'batch-other',
        },
      }
    );
    assert.equal(wrongBatchResult.length, 0);
    assert.equal(useAppStore.getState().sharedOwnerFiles.length, 0);

    // 2. Valid share for Cedar owner succeeds
    const validShare = useAppStore.getState().shareBatchedReport(
      persisted.id,
      [ownerCedar.id],
      '12/10/2026 11:36 AM',
      { [ownerCedar.id]: cedarArtifact }
    );
    assert.equal(validShare.length, 1);
    assert.equal(validShare[0].ownerId, ownerCedar.id);
    const firstSharedFile = useAppStore.getState().sharedOwnerFiles.find(
      (f) => f.ownerId === ownerCedar.id && f.batchId === persisted.id
    )!;
    assert.ok(firstSharedFile);
    assert.equal(firstSharedFile.sha256, cedarArtifact.sha256);
    assert.equal((await loadVerifiedSharedOwnerPdfBytes(firstSharedFile)).ok, true);

    // 3. Repeated sharing preserves the ORIGINAL historical SharedOwnerFile & SHA-256 without overwriting
    const repeatArtifact = await buildOwnerScopedSharedArtifact(
      persisted,
      ownerCedar,
      firstSharedFile
    );
    assert.ok(repeatArtifact);
    assert.equal(repeatArtifact.sha256, firstSharedFile.sha256);
    assert.equal(repeatArtifact.artifactId, firstSharedFile.artifactId);

    useAppStore.getState().shareBatchedReport(
      persisted.id,
      [ownerCedar.id],
      '12/10/2026 11:40 AM',
      {
        [ownerCedar.id]: {
          ...cedarArtifact,
          sha256: 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
        },
      }
    );
    const afterRepeat = useAppStore.getState().sharedOwnerFiles.find(
      (f) => f.ownerId === ownerCedar.id && f.batchId === persisted.id
    )!;
    assert.equal(afterRepeat.id, firstSharedFile.id);
    assert.equal(afterRepeat.sha256, firstSharedFile.sha256);

    // 4. Failed owner artifact generation when source per-property artifact is deleted
    await deleteArtifactBytes(persisted.propertyArtifacts!['prop-sample'].pdfArtifactId);
    const failedSampleArtifact = await buildOwnerScopedSharedArtifact(persisted, ownerSample);
    assert.equal(
      failedSampleArtifact,
      null,
      'Missing source property artifact must fail closed rather than silently regenerating'
    );
    // Sharing without an artifact for ownerSample must NOT mark ownerSample shared
    const missingArtifactShare = useAppStore.getState().shareBatchedReport(
      persisted.id,
      [ownerSample.id],
      '12/10/2026 11:45 AM',
      {}
    );
    assert.equal(missingArtifactShare.length, 0);
    assert.equal(
      useAppStore.getState().batchedReports[0].sharedOwnerIds.includes(ownerSample.id),
      false
    );

    // Reset store cleanly
    useAppStore.getState().resetState();
  });

  it('Phase 3.2: hydrates legacy with-shared-owner-packet fixture from fixed snapshot rather than live store', async () => {
    clearMemoryArtifactCache();
    const hydrated = await hydrateFixedSharedOwnerPacketFixture();
    const batch = hydrated.batchedReports[0];
    const sharedFile = hydrated.sharedOwnerFiles[0];

    assert.ok(batch?.pdfArtifactId);
    assert.ok(batch?.pdfSha256);
    assert.ok(batch?.zipArtifactId);
    assert.ok(batch?.zipSha256);
    assert.ok(sharedFile?.artifactId);
    assert.ok(sharedFile?.sha256);

    const pdfCheck = await loadVerifiedBatchPdfBytes(batch);
    const zipCheck = await loadVerifiedBatchZipBytes(batch);
    const ownerCheck = await loadVerifiedSharedOwnerPdfBytes(sharedFile);
    assert.equal(pdfCheck.ok, true);
    assert.equal(zipCheck.ok, true);
    assert.equal(ownerCheck.ok, true);
  });
});

describe('reportExport — CSV escaping and Excel HTML export', () => {
  it('properly escapes quotes, commas, and newlines in CSV cells', () => {
    assert.equal(escapeCsvCell('Sample property'), 'Sample property');
    assert.equal(escapeCsvCell('Repair, "urgent"'), '"Repair, ""urgent"""');
    assert.equal(escapeCsvCell(null), '');

    const csv = buildCsvContent(['Property', 'Amount'], [['Sample, Inc.', 150.5]]);
    assert.equal(csv, 'Property,Amount\r\n"Sample, Inc.",150.5\r\n');
  });

  it('produces escaped Excel-compatible HTML tables', () => {
    const html = buildExcelHtmlTable('Unpaid <Bills>', ['Vendor', 'Total'], [['A & B', '$75.00']]);
    assert.ok(html.includes('Unpaid &lt;Bills&gt;'));
    assert.ok(html.includes('A &amp; B'));
    assert.ok(html.includes('$75.00'));
  });
});
