import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Info, Search, X } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import type { BatchedReportItem, ImmutablePdfPageSnapshot } from '../../../types/domain';
import { formatSandboxToday } from '../../../utils/accounting';
import { getOwnerAuthorizedBatchProperties } from '../../../utils/trainingAccounting';
import { buildOwnerScopedSharedArtifact } from '../../../utils/pdfZipGenerator';

interface ShareBatchedReportModalProps {
  batch: BatchedReportItem;
  onClose: () => void;
  onShared: () => void;
}

export const ShareBatchedReportModal: React.FC<ShareBatchedReportModalProps> = ({
  batch,
  onClose,
  onShared,
}) => {
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const properties = useAppStore((s) => s.properties);
  const sharedOwnerFiles = useAppStore((s) => s.sharedOwnerFiles);
  const shareBatchedReport = useAppStore((s) => s.shareBatchedReport);

  // Strictly owners who own at least one property present in this batch
  const eligibleOwners = useMemo(() => {
    return rentalOwners.filter(
      (owner) => getOwnerAuthorizedBatchProperties(owner, batch).length > 0
    );
  }, [rentalOwners, batch]);

  const [step, setStep] = useState<1 | 2>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [selectedOwnerIds, setSelectedOwnerIds] = useState<string[]>(() =>
    eligibleOwners.map((o) => o.id)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredOwners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return eligibleOwners.filter((owner) => {
      const authProps = getOwnerAuthorizedBatchProperties(owner, batch);
      if (propertyFilter !== 'all' && !authProps.includes(propertyFilter)) {
        return false;
      }
      if (!q) return true;
      const propNames = authProps
        .map((pid) => properties.find((p) => p.id === pid)?.name ?? pid)
        .join(' ')
        .toLowerCase();
      return (
        owner.name.toLowerCase().includes(q) ||
        (owner.email ?? '').toLowerCase().includes(q) ||
        propNames.includes(q)
      );
    });
  }, [eligibleOwners, batch, propertyFilter, searchQuery, properties]);

  const toggleOwner = (ownerId: string) => {
    setSelectedOwnerIds((prev) =>
      prev.includes(ownerId) ? prev.filter((id) => id !== ownerId) : [...prev, ownerId]
    );
    setError(null);
  };

  const handleConfirmShare = async () => {
    if (selectedOwnerIds.length === 0) {
      setError('Select at least one rental owner recipient.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    const { activeEnvironmentId: capturedEnvId, environmentSwitchToken: capturedToken } =
      useAppStore.getState();
    try {
      const ownerArtifacts: Record<
        string,
        {
          batchId: string;
          ownerId: string;
          artifactId: string;
          sha256: string;
          fileName: string;
          pageCount: number;
          sizeBytes: number;
          authorizedPropertyIds: string[];
          previewPages: ImmutablePdfPageSnapshot[];
        }
      > = {};
      const failedOwnerNames: string[] = [];
      let alreadySharedCount = 0;

      for (const ownerId of selectedOwnerIds) {
        const owner = rentalOwners.find((o) => o.id === ownerId);
        if (!owner) continue;
        const existingShared = sharedOwnerFiles.find(
          (f) => f.batchId === batch.id && f.ownerId === owner.id
        );
        if (existingShared) {
          alreadySharedCount += 1;
        }
        const scopedArtifact = await buildOwnerScopedSharedArtifact(
          batch,
          owner,
          existingShared,
          capturedEnvId
        );
        if (!scopedArtifact) {
          failedOwnerNames.push(owner.name);
          continue;
        }
        ownerArtifacts[owner.id] = {
          batchId: scopedArtifact.batchId,
          ownerId: scopedArtifact.ownerId,
          artifactId: scopedArtifact.artifactId,
          sha256: scopedArtifact.sha256,
          fileName: scopedArtifact.fileName,
          pageCount: scopedArtifact.pageCount,
          sizeBytes: scopedArtifact.sizeBytes,
          authorizedPropertyIds: scopedArtifact.authorizedPropertyIds,
          previewPages: scopedArtifact.previewPages,
        };
      }

      const latest = useAppStore.getState();
      if (
        latest.activeEnvironmentId !== capturedEnvId ||
        latest.environmentSwitchToken !== capturedToken
      ) {
        setError('Sharing cancelled because the active sandbox environment changed.');
        setIsSubmitting(false);
        return;
      }

      if (failedOwnerNames.length > 0) {
        setError(
          `Unable to build verified immutable owner PDF for: ${failedOwnerNames.join(', ')}. Ensure the original batch artifacts are intact in browser storage and retry.`
        );
        setIsSubmitting(false);
        return;
      }

      const timestamp = `${formatSandboxToday()} 9:15 AM`;
      const createdFiles = shareBatchedReport(batch.id, selectedOwnerIds, timestamp, ownerArtifacts);
      if (createdFiles.length === 0 && alreadySharedCount === 0) {
        setError('No selected owners passed scope and artifact verification for this batch.');
        setIsSubmitting(false);
        return;
      }
      onShared();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to durably persist owner-scoped PDF artifacts to browser storage. You can retry safely.'
      );
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share batched reports"
      data-testid="reports.batched.share-modal"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-[820px] flex-col overflow-hidden rounded-[4px] bg-white shadow-[0_14px_38px_rgba(16,38,56,0.28)]">
        {/* Top Header with centered 1 — 2 stepper matching recipient.jpg & 14-share-review-not-sent.jpg */}
        <div className="relative flex h-[58px] shrink-0 items-center justify-between border-b border-[#e2e7ec] bg-white px-6">
          <h2 className="text-[16px] font-medium text-[#22292f]">Share batched reports</h2>

          <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3">
            {[1, 2].map((num, idx) => {
              const done = num < step;
              const active = num === step;
              return (
                <React.Fragment key={num}>
                  {idx > 0 && (
                    <span
                      className={`h-[1.5px] w-10 ${done || active ? 'bg-[#66b376]' : 'bg-[#d4dbe1]'}`}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (num <= step) setStep(num as 1 | 2);
                    }}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold ${
                      active
                        ? 'bg-[#66b376] text-white'
                        : done
                          ? 'bg-[#66b376] text-white'
                          : 'border border-[#cfd6dd] bg-white text-[#7a8793]'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : num}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Close share modal"
            onClick={onClose}
            className="rounded p-1.5 text-[#7a8793] hover:bg-[#edf1f4] hover:text-[#22292f]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto px-7 py-6">
          <div className="space-y-4">
          {/* Blue Info Banner matching 14-share-review-not-sent.jpg */}
          <div className="flex items-start gap-2.5 rounded-[4px] border border-[#b9d7ec] bg-[#edf6fc] px-4 py-3 text-[13px] text-[#1e4969]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
            <span>
              Each rental owner receives an isolated PDF containing <strong>only</strong> reports
              and attachments for properties assigned to that owner. Local training simulation only
              — updates <strong>Owner Files &rarr; Shared Reports</strong> and the Rental Owner
              Portal without sending real email.
            </span>
          </div>

          {error && (
            <div
              data-testid="reports.batched.share.error"
              className="rounded-[3px] border border-[#e3a7a3] bg-[#fdeeed] px-4 py-2.5 text-[13px] text-[#a32c20]"
            >
              {error}
            </div>
          )}

          {step === 1 ? (
            <div data-testid="reports.batched.share.step-1" className="space-y-4">
              <div className="text-center">
                <h3 className="text-[22px] font-normal text-[#22292f]">Select recipients</h3>
                <p className="mt-1 text-[13px] text-[#5c6873]">
                  Select rental owners who will receive their property-scoped batched reports.
                </p>
              </div>

              <div className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white">
                <div className="border-b border-[#e5eaef] px-5 py-3.5 text-[15px] font-medium text-[#22292f]">
                  Rental owners
                </div>

                {/* Search + Property Filter Row */}
                <div className="flex flex-wrap items-center gap-3 border-b border-[#e5eaef] px-5 py-3">
                  <div className="relative min-w-[240px] flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8793]" />
                    <input
                      type="text"
                      placeholder="Search rental owner"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-[34px] w-full rounded-[3px] border border-[#cfd6dd] pr-3 pl-8 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Filter recipients by property"
                    value={propertyFilter}
                    onChange={(e) => setPropertyFilter(e.target.value)}
                    className="h-[34px] min-w-[200px] rounded-[3px] border border-[#cfd6dd] bg-white px-3 text-[13px] text-[#22292f]"
                  >
                    <option value="all">All properties</option>
                    {batch.propertyIds.map((pid) => (
                      <option key={pid} value={pid}>
                        {properties.find((p) => p.id === pid)?.name ?? pid}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Blue selection bar matching recipient.jpg */}
                {selectedOwnerIds.length > 0 && (
                  <div className="flex items-center gap-4 bg-[#2c7fb8] px-5 py-2 text-[13px] font-medium text-white">
                    <span>{selectedOwnerIds.length} selected</span>
                    <button
                      type="button"
                      onClick={() => setSelectedOwnerIds([])}
                      className="underline hover:text-[#d9ecf8]"
                    >
                      Clear
                    </button>
                  </div>
                )}

                {eligibleOwners.length === 0 ? (
                  <div className="px-6 py-8 text-center text-[13px] text-[#5c6873]">
                    No configured rental owner accounts are linked to the properties in this batch (
                    {batch.propertyIds
                      .map((pid) => properties.find((p) => p.id === pid)?.name ?? pid)
                      .join(', ')}
                    ).
                  </div>
                ) : (
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#e2e7ec] bg-[#f8fafb] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                        <th className="w-[46px] px-5 py-2.5" />
                        <th className="px-3 py-2.5">RENTAL OWNER</th>
                        <th className="px-3 py-2.5">PROPERTIES</th>
                        <th className="px-5 py-2.5">REPORTS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOwners.map((owner) => {
                        const checked = selectedOwnerIds.includes(owner.id);
                        const authProps = getOwnerAuthorizedBatchProperties(owner, batch);
                        const propNames = authProps
                          .map((pid) => properties.find((p) => p.id === pid)?.name ?? pid)
                          .join(', ');
                        const pageTotal = authProps.reduce(
                          (sum, pid) => sum + (batch.propertyArtifacts?.[pid]?.pageCount ?? 0),
                          0
                        );
                        return (
                          <tr
                            key={owner.id}
                            className={`border-b border-[#ebeff2] last:border-b-0 ${
                              checked ? 'bg-[#f4f9fd]' : 'hover:bg-[#fafbfc]'
                            }`}
                          >
                            <td className="px-5 py-3">
                              <input
                                type="checkbox"
                                aria-label={`Select ${owner.name}`}
                                data-testid={`reports.batched.share.owner.${owner.id}`}
                                checked={checked}
                                onChange={() => toggleOwner(owner.id)}
                                className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                              />
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-medium text-[#22292f]">{owner.name}</div>
                              <div className="text-[11.5px] text-[#5c6873]">
                                {owner.email || 'Local training portal recipient'}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-[#22292f]">{propNames}</td>
                            <td className="px-5 py-3 text-[#5c6873]">
                              {batch.reportSlugs.length} report
                              {batch.reportSlugs.length === 1 ? '' : 's'}
                              {pageTotal > 0 ? ` (${pageTotal} pages)` : ''}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : (
            <div data-testid="reports.batched.share.step-2" className="space-y-4">
              <div className="text-center">
                <h3 className="text-[22px] font-normal text-[#22292f]">Review and share</h3>
                <p className="mt-1 text-[13px] text-[#5c6873]">
                  Confirm the recipients and isolated property packets to publish locally.
                </p>
              </div>

              <div className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#e2e7ec] bg-[#f8fafb] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                      <th className="px-5 py-2.5">RECIPIENT</th>
                      <th className="px-3 py-2.5">AUTHORIZED PROPERTIES</th>
                      <th className="px-5 py-2.5">DELIVERY DESTINATION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOwnerIds.map((id) => {
                      const owner = rentalOwners.find((o) => o.id === id);
                      if (!owner) return null;
                      const authProps = getOwnerAuthorizedBatchProperties(owner, batch);
                      const propNames = authProps
                        .map((pid) => properties.find((p) => p.id === pid)?.name ?? pid)
                        .join(', ');
                      return (
                        <tr key={id} className="border-b border-[#ebeff2] last:border-b-0">
                          <td className="px-5 py-3 font-medium text-[#22292f]">{owner.name}</td>
                          <td className="px-3 py-3 text-[#22292f]">{propNames}</td>
                          <td className="px-5 py-3 text-[#5c6873]">
                            Owner Files &rarr; Shared Reports (Local Sandbox)
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          </div>
        </div>

        {/* White Modal Footer matching recipient.jpg & 14-share-review-not-sent.jpg */}
        <div className="flex shrink-0 items-center justify-between border-t border-[#e2e7ec] bg-white px-7 py-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onClose}
              className="px-2 py-1.5 text-[13px] font-medium text-[#46535f] hover:text-[#22292f]"
            >
              Cancel
            </button>
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="h-[36px] rounded-[4px] border border-[#cfd6dd] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
              >
                Back
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {step === 1 ? (
              <button
                type="button"
                disabled={selectedOwnerIds.length === 0}
                data-testid="reports.batched.share.action.next"
                onClick={() => setStep(2)}
                className={`h-[36px] rounded-[4px] px-6 text-[13px] font-medium text-white ${
                  selectedOwnerIds.length === 0
                    ? 'cursor-not-allowed bg-[#66b376]/50'
                    : 'bg-[#66b376] hover:bg-[#55a265]'
                }`}
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                data-testid="reports.batched.share.action.confirm"
                onClick={() => void handleConfirmShare()}
                className="h-[36px] rounded-[4px] bg-[#66b376] px-6 text-[13px] font-medium text-white hover:bg-[#55a265] disabled:opacity-60"
              >
                {isSubmitting ? 'Sharing…' : 'Share batched reports'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
