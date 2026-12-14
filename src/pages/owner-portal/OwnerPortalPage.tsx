import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, FileText, Info } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  computeIncomeStatementDetailed,
  computeRentalOwnerStatement,
  getOwnerScopedProperties,
  getOwnerScopedSharedFiles,
  resolveAuthorizedOwnerFile,
} from '../../utils/trainingAccounting';
import { formatCurrency } from '../../utils/formatters';
import { BatchedReportPreviewModal } from '../../components/domain/reports/BatchedReportPreviewModal';
import {
  downloadBinaryFile,
  loadVerifiedSharedOwnerPdfBytes,
} from '../../utils/pdfZipGenerator';
import { loadAndVerifyArtifactBytes } from '../../utils/documentBlobStore';
import {
  captureAsyncAccessContext,
  getOwnerVisiblePropertyFiles,
  revalidateOwnerDocumentAfterAwait,
} from '../../utils/roleIsolation';
import type { BatchedReportItem, PropertyFile, SharedOwnerFile } from '../../types/domain';

export const OwnerPortalPage: React.FC = () => {
  const { section = 'financials' } = useParams<{ section?: string }>();
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const propertyFiles = useAppStore((s) => s.propertyFiles);
  const batchedReports = useAppStore((s) => s.batchedReports);
  const sharedOwnerFiles = useAppStore((s) => s.sharedOwnerFiles);
  const activePortalOwnerId = useAppStore((s) => s.activePortalOwnerId);

  // ZERO fallback to an unrelated owner or hardcoded property ID
  const activeOwner = useMemo(
    () => rentalOwners.find((o) => o.id === activePortalOwnerId),
    [rentalOwners, activePortalOwnerId]
  );

  // Strict owner-scoped isolation: ONLY properties owned by activeOwner
  const ownerProperties = useMemo(
    () => getOwnerScopedProperties(activeOwner, properties),
    [activeOwner, properties]
  );

  // Strict owner-scoped isolation: ONLY shared reports delivered to activeOwner
  // AND authorized for activeOwner's properties AND never staff-only
  const ownerSharedFiles = useMemo(
    () => getOwnerScopedSharedFiles(activeOwner?.id ?? '', sharedOwnerFiles, activeOwner),
    [activeOwner, sharedOwnerFiles]
  );

  // Strict owner-scoped isolation: property files explicitly toggled Shared with Rental owners
  const ownerSharedPropertyFiles = useMemo(
    () =>
      activeOwner
        ? getOwnerVisiblePropertyFiles(propertyFiles, rentalOwners, activeOwner.id)
        : [],
    [activeOwner, propertyFiles, rentalOwners]
  );

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    () => ownerProperties[0]?.id ?? ''
  );
  const [basis, setBasis] = useState<'Cash' | 'Accrual'>('Cash');
  const [fromDate, setFromDate] = useState<string>('11/1/2026');
  const [toDate, setToDate] = useState<string>('11/30/2026');
  const [previewFileId, setPreviewFileId] = useState<string | null>(null);
  const [accessNotice, setAccessNotice] = useState<string | null>(null);

  const effectivePropertyId = ownerProperties.some((p) => p.id === selectedPropertyId)
    ? selectedPropertyId
    : ownerProperties[0]?.id ?? null;

  const ownerStatement = useMemo(() => {
    if (!effectivePropertyId) return null;
    return computeRentalOwnerStatement(
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      {
        propertyId: effectivePropertyId,
        fromDate,
        toDate,
        basis,
      }
    );
  }, [
    properties,
    units,
    leases,
    vendorBills,
    vendors,
    bankTransactions,
    effectivePropertyId,
    fromDate,
    toDate,
    basis,
  ]);

  const ownerPnl = useMemo(() => {
    if (!effectivePropertyId) return null;
    return computeIncomeStatementDetailed(
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      {
        propertyId: effectivePropertyId,
        fromDate,
        toDate,
        basis,
      }
    );
  }, [
    properties,
    units,
    leases,
    vendorBills,
    vendors,
    bankTransactions,
    effectivePropertyId,
    fromDate,
    toDate,
    basis,
  ]);

  const previewFile: SharedOwnerFile | null = useMemo(() => {
    if (!previewFileId) return null;
    return resolveAuthorizedOwnerFile(activeOwner, previewFileId, sharedOwnerFiles);
  }, [activeOwner, previewFileId, sharedOwnerFiles]);

  const previewSourceBatch: BatchedReportItem | undefined = useMemo(() => {
    if (!previewFile) return undefined;
    return batchedReports.find((b) => b.id === previewFile.batchId);
  }, [batchedReports, previewFile]);

  const handleDownloadSharedFile = async (fileId: string) => {
    setAccessNotice(null);
    const authorized = resolveAuthorizedOwnerFile(activeOwner, fileId, sharedOwnerFiles);
    if (!authorized) {
      setAccessNotice('Access denied: this document is not authorized for the active owner.');
      return;
    }

    const capturedContext = captureAsyncAccessContext(useAppStore.getState());
    const verified = await loadVerifiedSharedOwnerPdfBytes(
      authorized,
      capturedContext.environmentId
    );
    const recheck = revalidateOwnerDocumentAfterAwait(
      capturedContext,
      useAppStore.getState(),
      authorized.id,
      'shared-report'
    );
    if (!recheck.ok) {
      setAccessNotice(recheck.reason);
      return;
    }
    if (!verified.ok) {
      setAccessNotice(verified.error);
      return;
    }
    downloadBinaryFile(verified.bytes, authorized.fileName, 'application/pdf');
  };

  const handleDownloadOwnerPropertyFile = async (file: PropertyFile) => {
    setAccessNotice(null);
    const allowed = ownerSharedPropertyFiles.some((f) => f.id === file.id);
    if (!allowed || !file.artifactId) {
      setAccessNotice('Access denied: this file is not shared with the active owner.');
      return;
    }
    const capturedContext = captureAsyncAccessContext(useAppStore.getState());
    const verified = await loadAndVerifyArtifactBytes(
      file.artifactId,
      file.sha256,
      file.title || file.fileName,
      capturedContext.environmentId
    );
    const recheck = revalidateOwnerDocumentAfterAwait(
      capturedContext,
      useAppStore.getState(),
      file.id,
      'property-file'
    );
    if (!recheck.ok) {
      setAccessNotice(recheck.reason);
      return;
    }
    if (!verified.ok) {
      setAccessNotice(verified.error);
      return;
    }
    downloadBinaryFile(verified.bytes, file.fileName, file.mimeType || 'application/octet-stream');
  };

  if (!activeOwner) {
    return (
      <div
        data-testid="owner-portal.empty-owner"
        className="rounded-[4px] border border-[#dce1e6] bg-white p-8 text-center shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
      >
        <h1 className="text-[20px] font-medium text-[#22292f]">No active rental owner account</h1>
        <p className="mt-2 text-[13px] text-[#5c6873]">
          The requested rental owner profile was not found. Return to Staff View and choose a valid
          rental owner.
        </p>
      </div>
    );
  }

  if (section === 'documents') {
    return (
      <div data-testid="owner-portal.documents.page" className="space-y-5">
        <div>
          <h1 className="text-[24px] font-normal text-[#22292f]">Documents</h1>
          <p className="mt-1 text-[13px] text-[#5c6873]">
            Shared Reports and documents made available to <strong>{activeOwner.name}</strong>.
          </p>
        </div>

        <div className="flex items-start gap-2 rounded-[4px] border border-[#cde0ee] bg-[#f3f8fc] px-4 py-2.5 text-[12px] text-[#35536b]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Client-side training simulator role scope: documents shown here are strictly isolated to{' '}
            <strong>{activeOwner.name}</strong>&apos;s assigned properties (not production
            server-side authentication).
          </span>
        </div>

        {accessNotice && (
          <div className="rounded-[4px] border border-[#e3a7a3] bg-[#fdeeed] px-4 py-2.5 text-[13px] text-[#a32c20]">
            {accessNotice}
          </div>
        )}

        <section className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
          <div className="border-b border-[#e2e7ec] bg-[#f8fafb] px-5 py-3 text-[13px] font-semibold text-[#22292f]">
            Shared Reports ({ownerSharedFiles.length})
          </div>
          <div className="overflow-x-auto">
            <table
              data-testid="owner-portal.documents.table"
              className="w-full border-collapse text-left text-[13px]"
            >
              <thead>
                <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  <th className="px-5 py-2.5">TITLE</th>
                  <th className="px-3 py-2.5">CATEGORY</th>
                  <th className="px-3 py-2.5">PROPERTY</th>
                  <th className="px-3 py-2.5">SHARED DATE</th>
                  <th className="px-5 py-2.5 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {ownerSharedFiles.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-[#6d7985]">
                      {ownerProperties.length === 0
                        ? 'No properties are assigned to this rental owner account, so no shared documents are available.'
                        : 'No shared reports have been delivered to this owner yet.'}
                    </td>
                  </tr>
                ) : (
                  ownerSharedFiles.map((file) => {
                    const propIds =
                      file.authorizedPropertyIds && file.authorizedPropertyIds.length > 0
                        ? file.authorizedPropertyIds
                        : [file.propertyId];
                    const propNames = propIds
                      .map((pid) => properties.find((p) => p.id === pid)?.name ?? pid)
                      .join(', ');
                    return (
                      <tr
                        key={file.id}
                        data-testid={`owner-portal.documents.row.${file.batchId}`}
                        className="border-b border-[#ebeff2] hover:bg-[#fafbfc]"
                      >
                        <td className="px-5 py-3">
                          <button
                            type="button"
                            data-testid={`owner-portal.documents.open.${file.batchId}`}
                            onClick={() => setPreviewFileId(file.id)}
                            className="inline-flex items-center gap-2 font-medium text-[#2974a6] hover:underline"
                          >
                            <FileText className="h-4 w-4 text-[#c84337]" />
                            <span>{file.fileName}</span>
                          </button>
                        </td>
                        <td className="px-3 py-3 text-[#22292f]">{file.category}</td>
                        <td className="px-3 py-3 text-[#22292f]">{propNames}</td>
                        <td className="px-3 py-3 text-[#5c6873]">{file.uploadedAt}</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            data-testid={`owner-portal.documents.download.${file.batchId}`}
                            onClick={() => void handleDownloadSharedFile(file.id)}
                            className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-1.5 text-[12px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Explicitly shared property files (Lesson 18/19 owner-toggle isolation) */}
        <section className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
          <div className="border-b border-[#e2e7ec] bg-[#f8fafb] px-5 py-3 text-[13px] font-semibold text-[#22292f]">
            Shared Property Files ({ownerSharedPropertyFiles.length})
          </div>
          <div className="overflow-x-auto">
            <table
              data-testid="owner-portal.property-files.table"
              className="w-full border-collapse text-left text-[13px]"
            >
              <thead>
                <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  <th className="px-5 py-2.5">TITLE</th>
                  <th className="px-3 py-2.5">CATEGORY</th>
                  <th className="px-3 py-2.5">PROPERTY</th>
                  <th className="px-3 py-2.5">UPDATED</th>
                  <th className="px-5 py-2.5 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {ownerSharedPropertyFiles.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-6 text-center text-[#6d7985]">
                      No property files have been shared with Rental owners for your assigned
                      properties.
                    </td>
                  </tr>
                ) : (
                  ownerSharedPropertyFiles.map((file) => {
                    const propName = file.propertyId
                      ? properties.find((p) => p.id === file.propertyId)?.name ?? file.propertyId
                      : '—';
                    return (
                      <tr
                        key={file.id}
                        data-testid={`owner-portal.property-files.row.${file.id}`}
                        className="border-b border-[#ebeff2] hover:bg-[#fafbfc]"
                      >
                        <td className="px-5 py-3 font-medium text-[#22292f]">
                          <span className="inline-flex items-center gap-2">
                            <FileText className="h-4 w-4 text-[#2974a6]" />
                            {file.title || file.fileName}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[#22292f]">{file.category}</td>
                        <td className="px-3 py-3 text-[#22292f]">{propName}</td>
                        <td className="px-3 py-3 text-[#5c6873]">
                          {file.updatedAt || file.uploadedAt || '—'}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDownloadOwnerPropertyFile(file)}
                            className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-1.5 text-[12px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {previewFile && (
          <BatchedReportPreviewModal
            sharedFile={previewFile}
            batch={previewSourceBatch}
            hideShare
            onClose={() => setPreviewFileId(null)}
          />
        )}
      </div>
    );
  }

  if (section !== 'financials') {
    const labelMap: Record<string, string> = {
      ledger: 'Rental owner ledger',
      esignatures: 'eSignatures Documents',
      requests: 'Requests',
      reports: 'Reports',
    };
    return (
      <div className="rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <h1 className="text-[22px] font-normal text-[#22292f]">
          {labelMap[section] ?? 'Owner Portal'}
        </h1>
        <p className="mt-2 text-[13px] text-[#5c6873]">
          {ownerProperties.length > 0 ? (
            <>
              Scoped exclusively to {ownerProperties.map((p) => p.name).join(', ')}. Use{' '}
              <strong>Financials</strong> and <strong>Documents</strong> for owner portal
              verification.
            </>
          ) : (
            'No properties are assigned to this rental owner account.'
          )}
        </p>
      </div>
    );
  }

  // Empty state when owner has zero assigned properties (NEVER fall back to an unrelated property!)
  if (ownerProperties.length === 0 || !ownerStatement || !ownerPnl) {
    return (
      <div data-testid="owner-portal.financials.page" className="space-y-5">
        <div>
          <h1 className="text-[24px] font-normal text-[#22292f]">Financials</h1>
          <p className="mt-1 text-[13px] text-[#5c6873]">
            Owner-scoped income, expense, and cash summary for {activeOwner.name}.
          </p>
        </div>
        <div
          data-testid="owner-portal.financials.empty-state"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-8 text-center text-[13.5px] text-[#5c6873]"
        >
          No properties are currently assigned to <strong>{activeOwner.name}</strong>. No financial
          records from other properties can be displayed here.
        </div>
      </div>
    );
  }

  // Financials view (matching role-views/08-owner-financials.png)
  return (
    <div data-testid="owner-portal.financials.page" className="space-y-5">
      <div>
        <h1 className="text-[24px] font-normal text-[#22292f]">Financials</h1>
        <p className="mt-1 text-[13px] text-[#5c6873]">
          Owner-scoped income, expense, and cash summary for your assigned properties.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-4 rounded-[4px] border border-[#dce1e6] bg-white p-4 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="w-[230px]">
          <label className="mb-1 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
            PROPERTY
          </label>
          <select
            data-testid="owner-portal.financials.select.property"
            value={effectivePropertyId ?? ''}
            onChange={(e) => setSelectedPropertyId(e.target.value)}
            className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-3 text-[13px]"
          >
            {ownerProperties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="w-[125px]">
          <label className="mb-1 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
            FROM
          </label>
          <input
            type="text"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 text-[13px]"
          />
        </div>

        <div className="w-[125px]">
          <label className="mb-1 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
            TO
          </label>
          <input
            type="text"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 text-[13px]"
          />
        </div>

        <div className="pb-1">
          <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
            BASIS
          </div>
          <div className="flex items-center gap-4 text-[13px]">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="owner-fin-basis"
                checked={basis === 'Cash'}
                onChange={() => setBasis('Cash')}
                className="h-4 w-4 accent-[#66b376]"
              />
              <span>Cash</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="owner-fin-basis"
                checked={basis === 'Accrual'}
                onChange={() => setBasis('Accrual')}
                className="h-4 w-4 accent-[#66b376]"
              />
              <span>Accrual</span>
            </label>
          </div>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[4px] border border-[#dce1e6] bg-white p-4">
          <div className="text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
            Total Income ({basis})
          </div>
          <div className="mt-1.5 text-[22px] font-semibold text-[#22292f]">
            {formatCurrency(ownerPnl.totalIncome)}
          </div>
        </div>
        <div className="rounded-[4px] border border-[#dce1e6] bg-white p-4">
          <div className="text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
            Total Expenses ({basis})
          </div>
          <div className="mt-1.5 text-[22px] font-semibold text-[#22292f]">
            {formatCurrency(ownerPnl.totalExpense)}
          </div>
        </div>
        <div className="rounded-[4px] border border-[#dce1e6] bg-white p-4">
          <div className="text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
            Ending Cash Balance
          </div>
          <div className="mt-1.5 text-[22px] font-semibold text-[#22292f]">
            {formatCurrency(ownerStatement.endingCash)}
          </div>
        </div>
      </div>

      {/* Owner financial activity table */}
      <section className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="border-b border-[#e2e7ec] bg-[#f8fafb] px-5 py-3 text-[13px] font-semibold text-[#22292f]">
          {ownerStatement.propertyName} — Activity ({fromDate} – {toDate})
        </div>
        <table
          data-testid="owner-portal.financials.table"
          className="w-full border-collapse text-left text-[13px]"
        >
          <thead>
            <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold text-[#5c6873] uppercase">
              <th className="px-5 py-2.5">DATE</th>
              <th className="px-3 py-2.5">ACCOUNT</th>
              <th className="px-3 py-2.5">MEMO</th>
              <th className="px-5 py-2.5 text-right">AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            {ownerStatement.transactions.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-[#6d7985]">
                  No {basis.toLowerCase()} transactions for {ownerStatement.propertyName} during{' '}
                  {fromDate} – {toDate}.
                </td>
              </tr>
            ) : (
              ownerStatement.transactions.map((tx) => (
                <tr key={tx.id} className="border-b border-[#ebeff2]">
                  <td className="px-5 py-3 text-[#2974a6]">{tx.date}</td>
                  <td className="px-3 py-3 text-[#22292f]">{tx.accountName}</td>
                  <td className="px-3 py-3 text-[#46535f]">{tx.memo}</td>
                  <td className="px-5 py-3 text-right font-medium text-[#22292f]">
                    {tx.section === 'expense' ? '-' : ''}
                    {formatCurrency(tx.amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
};
