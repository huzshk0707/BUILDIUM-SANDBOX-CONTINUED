import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Download, FileCheck2, Share2, X } from 'lucide-react';
import type {
  BatchedReportItem,
  ImmutablePdfPageSnapshot,
  SharedOwnerFile,
} from '../../../types/domain';
import {
  downloadBinaryFile,
  loadVerifiedBatchPdfBytes,
  loadVerifiedBatchZipBytes,
  loadVerifiedSharedOwnerPdfBytes,
} from '../../../utils/pdfZipGenerator';

interface BatchedReportPreviewModalProps {
  batch?: BatchedReportItem;
  sharedFile?: SharedOwnerFile;
  onClose: () => void;
  onOpenShare?: () => void;
  hideShare?: boolean;
}

export const BatchedReportPreviewModal: React.FC<BatchedReportPreviewModalProps> = ({
  batch,
  sharedFile,
  onClose,
  onOpenShare,
  hideShare = false,
}) => {
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [integrityStatus, setIntegrityStatus] = useState<
    { state: 'checking' } | { state: 'verified'; sha256: string } | { state: 'error'; error: string }
  >({ state: 'checking' });

  const fileName = sharedFile?.fileName ?? batch?.fileName ?? 'Owner-Packet.pdf';
  const sha256 = sharedFile?.sha256 ?? batch?.pdfSha256;

  // Verify the persisted immutable artifact's existence and SHA-256 hash on open so
  // preview, download, and sharing stay bound to the exact same verified immutable document.
  useEffect(() => {
    let active = true;
    const verify = async () => {
      setIntegrityStatus({ state: 'checking' });
      const res = sharedFile
        ? await loadVerifiedSharedOwnerPdfBytes(sharedFile)
        : batch
          ? await loadVerifiedBatchPdfBytes(batch)
          : {
              ok: false as const,
              reason: 'missing' as const,
              error: 'Document unavailable: no batch or shared file record was provided.',
            };
      if (!active) return;
      if (res.ok) {
        setIntegrityStatus({ state: 'verified', sha256: res.sha256 });
      } else {
        setIntegrityStatus({ state: 'error', error: res.error });
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [batch, sharedFile]);

  // STRICT immutability: use ONLY persisted preview snapshots captured when the document was generated.
  // NEVER regenerate preview pages from live mutable accounting store state!
  const pages: ImmutablePdfPageSnapshot[] = useMemo(() => {
    if (sharedFile) {
      return sharedFile.previewPages ?? [];
    }

    if (batch?.propertyArtifacts) {
      const immutablePages: ImmutablePdfPageSnapshot[] = [];
      for (const propId of batch.propertyIds) {
        const artifact = batch.propertyArtifacts[propId];
        if (artifact?.previewPages?.length) {
          immutablePages.push(...artifact.previewPages);
        }
      }
      return immutablePages;
    }

    return [];
  }, [sharedFile, batch]);

  const handleDownloadPdf = async () => {
    setDownloadError(null);
    if (sharedFile) {
      const verified = await loadVerifiedSharedOwnerPdfBytes(sharedFile);
      if (!verified.ok) {
        setDownloadError(verified.error);
        setIntegrityStatus({ state: 'error', error: verified.error });
        return;
      }
      downloadBinaryFile(verified.bytes, sharedFile.fileName, 'application/pdf');
      return;
    }

    if (!batch) {
      setDownloadError('Document unavailable: no batched report selected.');
      return;
    }

    const verified = await loadVerifiedBatchPdfBytes(batch);
    if (!verified.ok) {
      setDownloadError(verified.error);
      setIntegrityStatus({ state: 'error', error: verified.error });
      return;
    }
    downloadBinaryFile(verified.bytes, batch.fileName, 'application/pdf');
  };

  const handleDownloadZip = async () => {
    if (!batch || sharedFile) return;
    setDownloadError(null);
    const zipName = batch.fileName.replace(/\.pdf$/i, '.zip');

    const verified = await loadVerifiedBatchZipBytes(batch);
    if (!verified.ok) {
      setDownloadError(verified.error);
      return;
    }
    downloadBinaryFile(verified.bytes, zipName, 'application/zip');
  };

  const isUnavailable = integrityStatus.state === 'error';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${fileName}`}
      data-testid="reports.batched.preview-modal"
      className="fixed inset-0 z-[70] flex flex-col bg-[#1b242c]/95"
    >
      {/* Dark PDF Viewer Toolbar (matching role-views/10-owner-pdf-preview.png) */}
      <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-white/10 bg-[#141c23] px-5 text-white">
        <div className="flex items-center gap-3">
          <span className="text-[14px] font-medium">{fileName}</span>
          <span
            data-testid="reports.batched.preview.page-count"
            className="rounded bg-white/10 px-2 py-0.5 text-[11.5px] text-[#cfd9e2]"
          >
            {pages.length} {pages.length === 1 ? 'page' : 'pages'}
          </span>
          {sha256 && integrityStatus.state === 'verified' && (
            <span
              data-testid="reports.batched.preview.immutable-badge"
              title={`Verified Immutable SHA-256: ${sha256}`}
              className="hidden items-center gap-1 rounded bg-[#214732] px-2 py-0.5 text-[11px] text-[#b4e6c0] sm:inline-flex"
            >
              <FileCheck2 className="h-3 w-3" />
              <span>Verified immutable · {sha256.slice(0, 8)}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {!hideShare && !sharedFile && onOpenShare && (
            <button
              type="button"
              disabled={isUnavailable}
              data-testid="reports.batched.preview.action.share"
              onClick={onOpenShare}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-[3px] border border-white/25 bg-white/10 px-3 text-[12.5px] font-medium text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
          )}
          <button
            type="button"
            data-testid="reports.batched.preview.action.download-pdf"
            onClick={() => void handleDownloadPdf()}
            className="inline-flex h-[34px] items-center gap-1.5 rounded-[3px] bg-[#66b376] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#55a265]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download PDF</span>
          </button>
          {!hideShare && !sharedFile && (
            <button
              type="button"
              data-testid="reports.batched.preview.action.download-zip"
              onClick={() => void handleDownloadZip()}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-[3px] border border-white/25 bg-white/10 px-3 text-[12.5px] font-medium text-white hover:bg-white/20"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download batch (.zip)</span>
            </button>
          )}
          <button
            type="button"
            aria-label="Close preview"
            data-testid="reports.batched.preview.action.close"
            onClick={onClose}
            className="ml-2 rounded p-1.5 text-[#cfd9e2] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {downloadError && (
        <div
          role="alert"
          data-testid="reports.batched.preview.download-error"
          className="bg-[#a32c20] px-5 py-2.5 text-[12.5px] text-white"
        >
          {downloadError}
        </div>
      )}

      {/* Rendered Immutable PDF Pages or Explicit Document-Unavailable Error */}
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-7">
        {integrityStatus.state === 'error' ? (
          <div
            role="alert"
            data-testid="reports.batched.preview.unavailable-error"
            className="mx-auto max-w-[640px] rounded-[4px] border border-[#e3a7a3] bg-white p-7 text-[#22292f] shadow-[0_8px_28px_rgba(0,0,0,0.42)]"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#c84337]" />
              <div>
                <h3 className="text-[16px] font-semibold text-[#a32c20]">Document unavailable</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#46535f]">
                  {integrityStatus.error}
                </p>
                <p className="mt-2 text-[12px] text-[#6d7985]">
                  Historical batched reports and shared owner documents are never regenerated from
                  current live ledger transactions.
                </p>
              </div>
            </div>
          </div>
        ) : pages.length === 0 ? (
          <div
            role="alert"
            data-testid="reports.batched.preview.unavailable-error"
            className="mx-auto max-w-[640px] rounded-[4px] border border-[#dce1e6] bg-white p-7 text-[#46535f]"
          >
            No immutable preview snapshot is available for this document.
          </div>
        ) : (
          pages.map((page, index) => (
            <div
              key={`${page.title}-${index}`}
              data-testid={`reports.batched.preview.page-${index + 1}`}
              className="mx-auto max-w-[780px] rounded-[2px] bg-white px-10 py-9 text-[#22292f] shadow-[0_8px_28px_rgba(0,0,0,0.42)]"
            >
              <div className="flex items-start justify-between border-b border-[#dce1e6] pb-3">
                <div>
                  <div className="text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    {page.headerCompany}
                  </div>
                  <h3 className="mt-1 text-[18px] font-semibold text-[#102638]">{page.title}</h3>
                  {page.subtitle && (
                    <p className="mt-0.5 text-[12px] text-[#5c6873]">{page.subtitle}</p>
                  )}
                </div>
                <span className="text-[11px] text-[#7a8793]">
                  Page {index + 1} of {pages.length}
                </span>
              </div>

              {page.isEmbeddedAttachment && (
                <div className="mt-4 rounded-[3px] border border-[#b9d9c2] bg-[#eef9f1] px-3.5 py-2 text-[12px] text-[#245e32]">
                  Genuine PDF attachment embedded verbatim via pdf-lib ({page.attachmentName}).
                  Download PDF to inspect the exact merged document pages.
                </div>
              )}

              <div className="mt-5 space-y-1.5 font-mono text-[12px] leading-relaxed text-[#22292f]">
                {page.lines.map((line, i) =>
                  line === '' ? (
                    <div key={i} className="h-2.5" />
                  ) : (
                    <div
                      key={i}
                      className={
                        line.includes('TRAINING SAMPLE')
                          ? 'rounded bg-[#fdf7e2] px-2 py-1 font-bold text-[#7c5c12]'
                          : line.startsWith('Total') ||
                              line.startsWith('Net Income') ||
                              line.startsWith('Available for') ||
                              line.startsWith('Ending cash') ||
                              line.startsWith('Ending Cash')
                            ? 'font-bold text-[#102638]'
                            : ''
                      }
                    >
                      {line}
                    </div>
                  )
                )}
              </div>

              <div className="mt-8 border-t border-[#e8edf1] pt-3 text-[10.5px] text-[#7a8793]">
                Buildium Training Sandbox (Independent Training Simulator) · Immutable generated
                report snapshot
              </div>
            </div>
          ))
        )}
      </div>
    </div>,
    document.body
  );
};
