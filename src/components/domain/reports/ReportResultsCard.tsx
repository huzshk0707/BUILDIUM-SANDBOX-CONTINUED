import React from 'react';
import { Printer } from 'lucide-react';

export interface ReportResultsCardProps {
  activeTab?: 'details' | 'summary';
  onTabChange?: (tab: 'details' | 'summary') => void;
  showTabs?: boolean;
  showSummaryTab?: boolean;
  detailsTabTestId?: string;
  summaryTabTestId?: string;
  emptyBanner?: React.ReactNode;
  onPrint?: () => void;
  children?: React.ReactNode;
}

export const ReportResultsCard: React.FC<ReportResultsCardProps> = ({
  activeTab = 'details',
  onTabChange,
  showTabs = false,
  showSummaryTab = true,
  detailsTabTestId,
  summaryTabTestId,
  emptyBanner,
  onPrint,
  children,
}) => {
  if (emptyBanner) {
    return <div className="mt-4">{emptyBanner}</div>;
  }

  return (
    <section
      aria-label="Report results"
      className="mt-5 rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
    >
      {/* Top toolbar row with print icon */}
      <div className="flex items-center justify-end border-b border-[#ebeff2] px-4 py-2.5">
        <button
          type="button"
          aria-label="Print report"
          onClick={() => (onPrint ? onPrint() : window.print())}
          className="rounded p-1 text-[#7a8692] hover:bg-[#f2f5f7] hover:text-[#22292f]"
        >
          <Printer className="h-4 w-4" />
        </button>
      </div>

      {/* Optional Details / Summary tabs */}
      {showTabs && (
        <div role="tablist" className="flex items-center gap-6 border-b border-[#ebeff2] px-5 pt-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'details'}
            data-testid={detailsTabTestId}
            onClick={() => onTabChange?.('details')}
            className={`border-b-2 pb-2.5 text-[13.5px] font-medium transition-colors ${
              activeTab === 'details'
                ? 'border-[#66b376] text-[#22292f]'
                : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
            }`}
          >
            Details
          </button>

          {showSummaryTab && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'summary'}
              data-testid={summaryTabTestId}
              onClick={() => onTabChange?.('summary')}
              className={`border-b-2 pb-2.5 text-[13.5px] font-medium transition-colors ${
                activeTab === 'summary'
                  ? 'border-[#66b376] text-[#22292f]'
                  : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
              }`}
            >
              Summary
            </button>
          )}
        </div>
      )}

      {/* Results body */}
      <div className="p-0">{children}</div>
    </section>
  );
};
