import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  FileText,
  Filter,
  Info,
} from 'lucide-react';

export type ReportExportFormat = 'pdf-portrait' | 'pdf-landscape' | 'excel' | 'csv';

export interface ReportHeaderProps {
  reportTitle: string;
  subtitle: string;
  breadcrumbTestId: string;
  subtitleTestId: string;
}

export const ReportPageHeader: React.FC<ReportHeaderProps> = ({
  reportTitle,
  subtitle,
  breadcrumbTestId,
  subtitleTestId,
}) => {
  return (
    <div className="mb-4">
      <div
        data-testid={breadcrumbTestId}
        className="flex items-center gap-1.5 text-[15px] font-semibold text-[#22292f]"
      >
        <Link
          to="/reports"
          className="text-[#22292f] hover:text-[#2974a6] hover:underline"
        >
          Reports
        </Link>
        <span className="text-[#5c6873]">&gt;</span>
        <span>{reportTitle}</span>
      </div>
      <p
        data-testid={subtitleTestId}
        className="mt-1 text-[13px] text-[#3f4a54]"
      >
        {subtitle}{' '}
        <a
          href="#learn-more"
          onClick={(e) => e.preventDefault()}
          className="text-[#2974a6] hover:underline"
        >
          Learn more
        </a>
      </p>
    </div>
  );
};

export interface ReportFilterCardProps {
  children: React.ReactNode;
  reportMessage: string;
  onReportMessageChange: (value: string) => void;
  onRunReport: () => void;
  onExport: (format: ReportExportFormat) => void;
  hasResults: boolean;
  showAddFilters?: boolean;
  addFiltersPopover?: React.ReactNode;
  addFiltersOpen?: boolean;
  onToggleAddFilters?: () => void;
}

export const ReportFilterCard: React.FC<ReportFilterCardProps> = ({
  children,
  reportMessage,
  onReportMessageChange,
  onRunReport,
  onExport,
  hasResults,
  showAddFilters = false,
  addFiltersPopover,
  addFiltersOpen = false,
  onToggleAddFilters,
}) => {
  const [exportOpen, setExportOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportOpen]);

  const exportOptions: Array<{
    key: ReportExportFormat;
    label: string;
    testId: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'pdf-portrait',
      label: 'PDF - Portrait (.pdf)',
      testId: 'reports.common.export-option.pdf-portrait',
      icon: <FileText className="h-4 w-4 text-[#c84337]" />,
    },
    {
      key: 'pdf-landscape',
      label: 'PDF - Landscape (.pdf)',
      testId: 'reports.common.export-option.pdf-landscape',
      icon: <FileText className="h-4 w-4 text-[#c84337]" />,
    },
    {
      key: 'excel',
      label: 'Excel (.xlsx)',
      testId: 'reports.common.export-option.excel',
      icon: <FileText className="h-4 w-4 text-[#2e7d46]" />,
    },
    {
      key: 'csv',
      label: 'Comma-separated (.csv)',
      testId: 'reports.common.export-option.csv',
      icon: <FileText className="h-4 w-4 text-[#6d7985]" />,
    },
  ];

  return (
    <section
      aria-label="Report filters"
      className="relative rounded-[4px] border border-[#dce1e6] border-l-[3px] border-l-[#66b376] bg-white px-5 py-4 shadow-[0_1px_3px_rgba(16,24,40,0.06)]"
    >
      {/* Top filter controls row + optional Add filters trigger */}
      <div className="relative">
        {showAddFilters && (
          <div className="absolute top-0 right-0 z-20">
            <button
              type="button"
              data-testid="reports.common.action.add-filters"
              onClick={onToggleAddFilters}
              className={`inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                addFiltersOpen
                  ? 'border border-[#5c6873] bg-white text-[#22292f]'
                  : 'text-[#2974a6] hover:bg-[#f2f6f9]'
              }`}
            >
              <Filter className="h-3.5 w-3.5 fill-current" />
              <span>Add filters</span>
            </button>
            {addFiltersOpen && addFiltersPopover}
          </div>
        )}

        <div className={showAddFilters ? 'pr-28' : ''}>{children}</div>
      </div>

      {/* Report Message input */}
      <div className="mt-4">
        <label className="mb-1.5 flex items-center gap-1 text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
          <span>REPORT MESSAGE</span>
          <Info className="h-3.5 w-3.5 text-[#8a96a3]" aria-hidden="true" />
        </label>
        <input
          type="text"
          data-testid="reports.common.input.report-message"
          value={reportMessage}
          onChange={(e) => onReportMessageChange(e.target.value)}
          placeholder="Add a message to be included in the report"
          className="w-full max-w-[780px] rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-[13px] text-[#22292f] placeholder:text-[#8a96a3] focus:border-[#2974a6] focus:outline-none"
        />
      </div>

      {/* Footer action bar */}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-3 pt-1">
        <div className="flex items-center gap-2.5">
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              data-testid="reports.common.action.export"
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-[3px] border border-[#cfd6dd] bg-white px-3.5 py-2 text-[13px] font-medium text-[#3b4650] hover:bg-[#f7f9fa]"
            >
              <span>Export</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#7a8692]" />
            </button>

            {exportOpen && (
              <div
                role="menu"
                className="absolute right-0 z-30 mt-1 w-[216px] rounded-[4px] border border-[#cfd6dd] bg-white py-1.5 shadow-[0_6px_18px_rgba(16,24,40,0.14)]"
              >
                {exportOptions.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    role="menuitem"
                    data-testid={opt.testId}
                    disabled={!hasResults}
                    onClick={() => {
                      if (!hasResults) return;
                      setExportOpen(false);
                      onExport(opt.key);
                    }}
                    className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] transition-colors ${
                      hasResults
                        ? 'text-[#22292f] hover:bg-[#f2f6f9]'
                        : 'cursor-not-allowed text-[#5c6873] opacity-75'
                    }`}
                  >
                    {hasResults && <span className="shrink-0">{opt.icon}</span>}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            data-testid="reports.common.action.run-report"
            onClick={onRunReport}
            className="rounded-[3px] bg-[#66b376] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#56a366]"
          >
            Run report
          </button>
        </div>
      </div>
    </section>
  );
};
