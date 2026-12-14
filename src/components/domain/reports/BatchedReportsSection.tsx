import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, MoreHorizontal } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import type { BatchedReportItem } from '../../../types/domain';
import { PopoverMenu } from '../../primitives/Dropdowns';
import { BatchedReportWizard } from './BatchedReportWizard';
import { BatchedReportPreviewModal } from './BatchedReportPreviewModal';
import { ShareBatchedReportModal } from './ShareBatchedReportModal';
import {
  downloadBinaryFile,
  loadVerifiedBatchPdfBytes,
  loadVerifiedBatchZipBytes,
} from '../../../utils/pdfZipGenerator';

export const BatchedReportsSection: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const batchedReports = useAppStore((s) => s.batchedReports);

  const [wizardOpen, setWizardOpen] = useState(false);
  const [previewBatchId, setPreviewBatchId] = useState<string | null>(null);
  const [shareBatchId, setShareBatchId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [recentExpanded, setRecentExpanded] = useState(true);
  const [templatesExpanded, setTemplatesExpanded] = useState(true);

  const previewBatch = useMemo(
    () => batchedReports.find((b) => b.id === previewBatchId) ?? null,
    [batchedReports, previewBatchId]
  );

  const shareBatch = useMemo(
    () => batchedReports.find((b) => b.id === shareBatchId) ?? null,
    [batchedReports, shareBatchId]
  );

  const handleDownloadPdf = async (batch: BatchedReportItem) => {
    setDownloadError(null);
    const capturedEnvId = useAppStore.getState().activeEnvironmentId;
    const verified = await loadVerifiedBatchPdfBytes(batch, capturedEnvId);
    if (!verified.ok) {
      setDownloadError(verified.error);
      return;
    }
    downloadBinaryFile(verified.bytes, batch.fileName, 'application/pdf');
  };

  const handleDownloadZip = async (batch: BatchedReportItem) => {
    setDownloadError(null);
    const zipName = batch.fileName.replace(/\.pdf$/i, '.zip');
    const capturedEnvId = useAppStore.getState().activeEnvironmentId;
    const verified = await loadVerifiedBatchZipBytes(batch, capturedEnvId);
    if (!verified.ok) {
      setDownloadError(verified.error);
      return;
    }
    downloadBinaryFile(verified.bytes, zipName, 'application/zip');
  };

  return (
    <div className="mt-4 space-y-5" data-testid="reports.batched.section">
      {/* Top subtitle + green Create v button matching screenshots/owner-packet/03-batched-report-list.jpg */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-[780px] text-[13px] text-[#5c6873]">
          Create and send multiple reports at once to your recipients.
        </p>

        <PopoverMenu
          align="right"
          trigger={({ toggle }) => (
            <button
              type="button"
              data-testid="reports.batched.action.create"
              onClick={toggle}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#55a265]"
            >
              <span>Create</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          )}
          items={[
            {
              label: 'New',
              testId: 'reports.batched.action.create-new',
              onClick: () => setWizardOpen(true),
            },
          ]}
        />
      </div>

      {downloadError && (
        <div
          role="alert"
          data-testid="reports.batched.download-error"
          className="flex items-center justify-between rounded-[4px] border border-[#e3a7a3] bg-[#fdeeed] px-4 py-2.5 text-[13px] text-[#a32c20]"
        >
          <span>{downloadError}</span>
          <button
            type="button"
            onClick={() => setDownloadError(null)}
            className="text-[12px] font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {statusBanner && (
        <div
          role="status"
          data-testid="reports.batched.status-banner"
          className="flex items-center justify-between rounded-[4px] border border-[#b8e0c2] bg-[#eef9f1] px-4 py-2.5 text-[13px] text-[#2c723c]"
        >
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4" />
            <span>{statusBanner}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-[12px] font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Collapsible Recent batched reports section matching 03-batched-report-list.jpg & 12-ready-unshared.jpg */}
      <section className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
        <div className="flex items-center justify-between border-b border-[#e5eaef] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Toggle Recent batched reports"
              onClick={() => setRecentExpanded((v) => !v)}
              className="flex items-center gap-1.5 text-[16px] font-medium text-[#22292f] hover:text-[#102638]"
            >
              {recentExpanded ? (
                <ChevronDown className="h-4 w-4 text-[#5c6873]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#5c6873]" />
              )}
              <span>Recent batched reports</span>
            </button>
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="text-[12.5px] font-medium text-[#2974a6] hover:underline"
            >
              Add
            </button>
          </div>
          <span className="text-[12px] text-[#6d7985]">
            Once ready, batched reports are available for 7 days.
          </span>
        </div>

        {recentExpanded && (
          <div className="overflow-x-auto">
            <table
              data-testid="reports.batched.table"
              className="w-full border-collapse text-left text-[13px]"
            >
              <thead>
                <tr className="border-b border-[#e2e7ec] bg-[#f8fafb] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  <th className="px-5 py-2.5">CREATED</th>
                  <th className="px-3 py-2.5">SHARED</th>
                  <th className="px-3 py-2.5">TYPE</th>
                  <th className="px-3 py-2.5">ENTITIES</th>
                  <th className="px-3 py-2.5">STATUS</th>
                  <th className="px-5 py-2.5 text-right" />
                </tr>
              </thead>
              <tbody>
                {batchedReports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-9 text-center text-[13px] text-[#6d7985]">
                      You have no recent batched reports. Click{' '}
                      <button
                        type="button"
                        onClick={() => setWizardOpen(true)}
                        className="font-medium text-[#2974a6] hover:underline"
                      >
                        Create &rarr; New
                      </button>{' '}
                      to generate one.
                    </td>
                  </tr>
                ) : (
                  batchedReports.map((batch) => {
                    const entityLabels = batch.propertyIds
                      .map((pid) => properties.find((p) => p.id === pid)?.name ?? pid)
                      .join(', ');
                    return (
                      <tr
                        key={batch.id}
                        data-testid={`reports.batched.row.${batch.id}`}
                        data-property-ids={batch.propertyIds.join(',')}
                        className="border-b border-[#ebeff2] last:border-b-0 hover:bg-[#fafbfc]"
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap text-[#22292f]">
                          {batch.createdAt}
                        </td>
                        <td
                          data-testid={`reports.batched.row.${batch.id}.shared`}
                          className="px-3 py-3.5 whitespace-nowrap text-[#22292f]"
                        >
                          {batch.sharedAt ? (
                            <span>{batch.sharedAt}</span>
                          ) : (
                            <span className="text-[#8a96a3]">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap text-[#22292f]">
                          {batch.entityType}
                        </td>
                        <td className="px-3 py-3.5 text-[#22292f]">
                          <div className="font-medium text-[#22292f]">{entityLabels}</div>
                          <div className="text-[11.5px] text-[#5c6873]">
                            {batch.fileName} · {batch.pageCount}{' '}
                            {batch.pageCount === 1 ? 'page' : 'pages'}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <div className="font-medium text-[#2c723c]">{batch.status}</div>
                          <div className="text-[11.5px] text-[#6d7985]">{batch.expiresLabel}</div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              data-testid={`reports.batched.row.${batch.id}.preview`}
                              onClick={() => setPreviewBatchId(batch.id)}
                              className="h-[30px] rounded-[3px] border border-[#cfd6dd] bg-white px-3 text-[12.5px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                            >
                              Preview
                            </button>

                            <PopoverMenu
                              align="right"
                              trigger={({ toggle }) => (
                                <button
                                  type="button"
                                  aria-label={`Actions for ${batch.fileName}`}
                                  data-testid={`reports.batched.row.${batch.id}.menu`}
                                  onClick={toggle}
                                  className="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-[#cfd7de] bg-white text-[#6d7a87] hover:bg-[#f4f6f8] hover:text-[#22292f]"
                                >
                                  <MoreHorizontal className="h-3.5 w-3.5" />
                                </button>
                              )}
                              items={[
                                {
                                  label: 'Download batch (.zip)',
                                  testId: `reports.batched.row.${batch.id}.download-zip`,
                                  onClick: () => void handleDownloadZip(batch),
                                },
                                {
                                  label: 'Download PDF',
                                  testId: `reports.batched.row.${batch.id}.download-pdf`,
                                  onClick: () => void handleDownloadPdf(batch),
                                },
                                {
                                  label: 'Share',
                                  testId: `reports.batched.row.${batch.id}.share`,
                                  onClick: () => setShareBatchId(batch.id),
                                },
                              ]}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Collapsible Batched reports templates section matching 03-batched-report-list.jpg */}
      <section className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
        <div className="flex items-center justify-between border-b border-[#e5eaef] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Toggle Batched reports templates"
              onClick={() => setTemplatesExpanded((v) => !v)}
              className="flex items-center gap-1.5 text-[16px] font-medium text-[#22292f] hover:text-[#102638]"
            >
              {templatesExpanded ? (
                <ChevronDown className="h-4 w-4 text-[#5c6873]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#5c6873]" />
              )}
              <span>Batched reports templates</span>
            </button>
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="text-[12.5px] font-medium text-[#2974a6] hover:underline"
            >
              Add
            </button>
          </div>
        </div>
        {templatesExpanded && (
          <div className="px-5 py-7 text-center text-[13px] text-[#6d7985]">
            You have no batched reports templates.
          </div>
        )}
      </section>

      {/* Modals */}
      {wizardOpen && (
        <BatchedReportWizard
          onClose={() => setWizardOpen(false)}
          onGenerated={(item) => {
            setWizardOpen(false);
            setStatusBanner(
              `Generated ${item.fileName} (${item.pageCount} pages). Ready for preview, download, or sharing.`
            );
          }}
        />
      )}

      {previewBatch && (
        <BatchedReportPreviewModal
          batch={previewBatch}
          onClose={() => setPreviewBatchId(null)}
          onOpenShare={() => {
            const id = previewBatch.id;
            setPreviewBatchId(null);
            setShareBatchId(id);
          }}
        />
      )}

      {shareBatch && (
        <ShareBatchedReportModal
          batch={shareBatch}
          onClose={() => setShareBatchId(null)}
          onShared={() => {
            setShareBatchId(null);
            setStatusBanner(
              'Batched report shared locally to Owner Files -> Shared Reports (no real email sent).'
            );
          }}
        />
      )}
    </div>
  );
};
