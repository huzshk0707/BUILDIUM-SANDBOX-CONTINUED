import React, { useState } from 'react';
import {
  AlertCircle,
  Download,
  FilePlus2,
  List,
  Maximize2,
  Menu,
  Minus,
  MoreVertical,
  PenLine,
  Plus,
  Printer,
  Redo2,
  RotateCw,
  Undo2,
  X,
} from 'lucide-react';
import {
  UnpaidBillsPdfPreview,
  type UnpaidBillsPdfPreviewProps,
} from './UnpaidBillsPdfPreview';
import { useAppStore } from '../../../store/useAppStore';
import { useTaskModeStore } from '../../../store/useTaskModeStore';

export interface ExportReportDialogProps {
  open: boolean;
  hasResults: boolean;
  initialOrientation?: 'Portrait' | 'Landscape';
  onClose: () => void;
  onDownloadPdf?: (orientation: 'Portrait' | 'Landscape') => void;
  previewProps: Omit<
    UnpaidBillsPdfPreviewProps,
    'showGridLines' | 'orientation'
  >;
}

export const ExportReportDialog: React.FC<ExportReportDialogProps> = ({
  open,
  hasResults,
  initialOrientation = 'Portrait',
  onClose,
  onDownloadPdf,
  previewProps,
}) => {
  const [orientation, setOrientation] = useState<'Portrait' | 'Landscape'>(initialOrientation);
  const [scale, setScale] = useState<string>('Fit to width');
  const [showGridLines, setShowGridLines] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(71);
  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const lastCaptureNotice = useTaskModeStore((s) => s.lastCaptureNotice);
  const captureNotice = activeEnvironmentId.startsWith('task-attempt:') ? lastCaptureNotice : null;

  if (!open) return null;

  const handleDownload = () => {
    if (!hasResults) return;
    onDownloadPdf?.(orientation);
  };

  const handlePrint = () => {
    if (!hasResults) return;
    window.print();
  };

  const handleExportAction = () => {
    if (!hasResults) return;
    onDownloadPdf?.(orientation);
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export report"
      data-testid="reports.export-modal"
      className="fixed inset-0 z-[55] flex items-center justify-center bg-black/45 p-6 pb-16"
    >
      <div className="flex max-h-[86vh] w-full max-w-[980px] flex-col overflow-hidden rounded-[4px] bg-white shadow-[0_14px_40px_rgba(0,0,0,0.28)]">
        {/* Title bar */}
        <div className="flex items-center justify-between border-b border-[#e2e7ec] px-6 py-4">
          <h2 className="text-[16px] font-semibold text-[#22292f]">Export report</h2>
          <button
            type="button"
            aria-label="Close export dialog"
            data-testid="reports.export-modal.action.close"
            onClick={onClose}
            className="rounded p-1 text-[#7a8692] hover:bg-[#f2f5f7] hover:text-[#22292f]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {!hasResults ? (
          <div className="p-6">
            <div
              data-testid="reports.export-modal.alert.no-results"
              className="mb-4 flex items-center gap-2.5 rounded-[4px] border border-[#e3a7a3] bg-[#fdeeed] px-4 py-3 text-[13px] text-[#22292f]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 fill-[#c93b2b] text-white" />
              <span>
                Your selection did not produce any results. Make sure that you&apos;ve selected a
                property and/or change your search criteria.
              </span>
            </div>

            <div className="flex min-h-[248px] rounded-[4px] bg-[#f4f6f8] p-5">
              <div className="w-[216px] shrink-0 space-y-4">
                <div>
                  <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#7a8692] uppercase">
                    ORIENTATION
                  </label>
                  <select
                    data-testid="reports.export-modal.select.orientation"
                    value={orientation}
                    disabled
                    onChange={(e) =>
                      setOrientation(e.target.value as 'Portrait' | 'Landscape')
                    }
                    className="w-full rounded-[3px] border border-[#d6dce2] bg-[#f8f9fa] px-3 py-2 text-[13px] text-[#8a96a3]"
                  >
                    <option value="Portrait">Portrait</option>
                    <option value="Landscape">Landscape</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#7a8692] uppercase">
                    SCALE
                  </label>
                  <select
                    data-testid="reports.export-modal.select.scale"
                    value={scale}
                    disabled
                    onChange={(e) => setScale(e.target.value)}
                    className="w-full rounded-[3px] border border-[#d6dce2] bg-[#f8f9fa] px-3 py-2 text-[13px] text-[#8a96a3]"
                  >
                    <option value="Fit to width">Fit to width</option>
                    <option value="100%">100%</option>
                    <option value="Fit to page">Fit to page</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-[11px] font-semibold tracking-wide text-[#9aa5b1] uppercase">
                  <input
                    type="checkbox"
                    data-testid="reports.export-modal.checkbox.show-grid-lines"
                    checked={showGridLines}
                    disabled
                    onChange={(e) => setShowGridLines(e.target.checked)}
                    className="h-4 w-4 rounded border-[#cfd6dd]"
                  />
                  <span>SHOW GRID LINES</span>
                </label>
              </div>

              {/* Empty right-hand gray preview frame matching 18b-unpaid-export-preview.jpg */}
              <div
                data-testid="reports.export-modal.empty-preview-frame"
                aria-hidden="true"
                className="ml-6 flex-1 rounded-[3px] bg-[#f4f6f8]"
              />
            </div>
          </div>
        ) : (
          <div className="flex min-h-[520px] flex-1 overflow-hidden">
            {/* Left settings pane */}
            <div className="w-[228px] shrink-0 border-r border-[#e2e7ec] bg-[#f4f6f8] p-5">
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
                    ORIENTATION
                  </label>
                  <select
                    data-testid="reports.export-modal.select.orientation"
                    value={orientation}
                    onChange={(e) =>
                      setOrientation(e.target.value as 'Portrait' | 'Landscape')
                    }
                    className="w-full rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                  >
                    <option value="Portrait">Portrait</option>
                    <option value="Landscape">Landscape</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
                    SCALE
                  </label>
                  <select
                    data-testid="reports.export-modal.select.scale"
                    value={scale}
                    onChange={(e) => setScale(e.target.value)}
                    className="w-full rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                  >
                    <option value="Fit to width">Fit to width</option>
                    <option value="100%">100%</option>
                    <option value="Fit to page">Fit to page</option>
                  </select>
                </div>

                <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11px] font-semibold tracking-wide text-[#4a5560] uppercase">
                  <input
                    type="checkbox"
                    data-testid="reports.export-modal.checkbox.show-grid-lines"
                    checked={showGridLines}
                    onChange={(e) => setShowGridLines(e.target.checked)}
                    className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                  />
                  <span>SHOW GRID LINES</span>
                </label>
              </div>
            </div>

            {/* Right embedded PDF viewer */}
            <div
              data-testid="reports.export-modal.preview"
              className="flex flex-1 flex-col overflow-hidden bg-[#525659]"
            >
              {/* Dark PDF viewer toolbar */}
              <div
                data-testid="reports.export-modal.preview.toolbar"
                className="flex h-[44px] shrink-0 items-center justify-between bg-[#323639] px-3 text-[#e8eaed]"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Toggle thumbnails"
                    onClick={() => {}}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <Menu className="h-4 w-4" />
                  </button>
                  <span className="text-[12px] text-[#d0d5da]">1 / 1</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    data-testid="reports.export-modal.preview.action.zoom-out"
                    onClick={() => setZoomPercent((z) => Math.max(50, z - 10))}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="rounded bg-[#1f2224] px-2 py-0.5 text-[12px] font-medium">
                    {zoomPercent}%
                  </span>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    data-testid="reports.export-modal.preview.action.zoom-in"
                    onClick={() => setZoomPercent((z) => Math.min(150, z + 10))}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>

                  <span className="mx-1 h-4 w-px bg-white/15" />

                  <button
                    type="button"
                    aria-label="Fit to page"
                    onClick={() => setZoomPercent(71)}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Rotate page"
                    onClick={() => {}}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>

                  <span className="mx-1 h-4 w-px bg-white/15" />

                  <button
                    type="button"
                    aria-label="Annotate"
                    onClick={() => {}}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <PenLine className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Undo"
                    onClick={() => {}}
                    className="rounded p-1 text-white/40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Redo"
                    onClick={() => {}}
                    className="rounded p-1 text-white/40"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Add page"
                    onClick={() => {}}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <FilePlus2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Download PDF"
                    data-testid="reports.export-modal.preview.action.download"
                    onClick={handleDownload}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Print PDF"
                    data-testid="reports.export-modal.preview.action.print"
                    onClick={handlePrint}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <Printer className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="More viewer options"
                    onClick={() => {}}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Viewer body: left thumbnail rail + centered PDF page */}
              <div className="flex flex-1 overflow-hidden">
                <div className="flex w-[112px] shrink-0 flex-col items-center gap-3 border-r border-black/30 bg-[#2b2e31] px-2.5 py-3">
                  <div className="flex w-full items-center justify-between text-[#9aa4ae]">
                    <span className="rounded bg-[#3c4858] p-1 text-[#8ab4f8]">
                      <List className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="h-[108px] w-[76px] rounded-[2px] border-2 border-[#8ab4f8] bg-white p-1.5 shadow">
                    <div className="h-2 w-10 rounded bg-[#66b376]/60" />
                    <div className="mt-1.5 h-1.5 w-full rounded bg-[#cfd3d7]" />
                    <div className="mt-1 h-1.5 w-4/5 rounded bg-[#e5e9ed]" />
                    <div className="mt-3 h-1.5 w-full rounded bg-[#cfd3d7]" />
                    <div className="mt-1 h-1.5 w-3/4 rounded bg-[#e5e9ed]" />
                  </div>
                </div>

                <div className="flex-1 overflow-auto bg-[#525659] p-5">
                  <div
                    className="pdf-print-zoom-wrapper"
                    style={{
                      transform: `scale(${zoomPercent / 100})`,
                      transformOrigin: 'top center',
                    }}
                  >
                    <UnpaidBillsPdfPreview
                      {...previewProps}
                      showGridLines={showGridLines}
                      orientation={orientation}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e7ec] bg-white px-6 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="reports.export-modal.action.export"
              disabled={!hasResults}
              onClick={handleExportAction}
              className={`rounded-[3px] px-4 py-2 text-[13px] font-medium transition-colors ${
                hasResults
                  ? 'bg-[#66b376] text-white hover:bg-[#56a366]'
                  : 'cursor-not-allowed border border-[#dce1e6] bg-[#f8f9fa] text-[#a0acb8]'
              }`}
            >
              Export
            </button>
            <button
              type="button"
              data-testid="reports.export-modal.action.cancel"
              onClick={onClose}
              className="px-2 py-2 text-[13px] font-medium text-[#22292f] hover:underline"
            >
              Cancel
            </button>
          </div>
          {captureNotice && (
            <span
              data-testid="reports.export-modal.task-capture-notice"
              className="rounded-[3px] border border-[#b9dfc2] bg-[#eef9f0] px-2.5 py-1 text-[11.5px] font-medium text-[#1f6b35]"
            >
              {captureNotice}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
