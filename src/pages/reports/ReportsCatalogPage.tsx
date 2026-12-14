import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, Star, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  ReportCatalogDirectory,
  type ReportDirectoryCategory,
} from '../../components/domain/reports/ReportCatalogDirectory';
import { BatchedReportsSection } from '../../components/domain/reports/BatchedReportsSection';
import {
  DATASET_PROVENANCE,
  importSanitizedPortfolioSnapshot,
} from '../../utils/portfolioDatasetImporter';

export const ReportsCatalogPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const reportCatalog = useAppStore((s) => s.reportCatalog);
  const reportFavorites = useAppStore((s) => s.reportFavorites);
  const toggleReportFavorite = useAppStore((s) => s.toggleReportFavorite);

  const initialTab: 'individual' | 'batched' | 'captured' =
    location.pathname === '/reports/batched' || location.search.includes('tab=batched')
      ? 'batched'
      : 'individual';

  const [activeTab, setActiveTab] = useState<'individual' | 'batched' | 'captured'>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<ReportDirectoryCategory>('Favorites');
  const [searchQuery, setSearchQuery] = useState('');

  const portfolioSnapshotInfo = useMemo(
    () => (activeEnvironmentId === 'portfolio-2026-12' ? importSanitizedPortfolioSnapshot() : null),
    [activeEnvironmentId]
  );

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  const visibleReports = useMemo(() => {
    if (isSearching) {
      return reportCatalog.filter(
        (item) =>
          item.title.toLowerCase().includes(trimmedQuery) ||
          item.description.toLowerCase().includes(trimmedQuery)
      );
    }

    if (selectedCategory === 'Favorites') {
      return reportCatalog.filter((item) => reportFavorites.includes(item.id));
    }

    if (selectedCategory === 'Custom reports') {
      return [];
    }

    return reportCatalog.filter((item) => item.category === selectedCategory);
  }, [reportCatalog, reportFavorites, isSearching, trimmedQuery, selectedCategory]);

  const rightPaneHeading = useMemo(() => {
    if (isSearching) return 'Results';
    if (selectedCategory === 'Favorites') return 'Favorite reports';
    if (selectedCategory === 'Custom reports') return 'Custom reports';
    return `${selectedCategory} reports`;
  }, [isSearching, selectedCategory]);

  return (
    <div className="px-7 pt-6 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1
          data-testid="reports.catalog.header.title"
          className="text-[24px] font-normal tracking-tight text-[#22292f]"
        >
          Reports
        </h1>
        <button
          type="button"
          data-testid="reports.catalog.action.settings"
          onClick={() => navigate('/reports/settings')}
          className="rounded-[3px] border border-[#cfd6dd] bg-white px-3.5 py-2 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
        >
          Report settings
        </button>
      </div>

      {/* Primary tabs */}
      <div role="tablist" className="mt-4 flex items-center gap-7 border-b border-[#e2e7ec]">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'individual'}
          data-testid="reports.catalog.tab.individual"
          onClick={() => setActiveTab('individual')}
          className={`border-b-2 pb-2.5 text-[13.5px] font-medium transition-colors ${
            activeTab === 'individual'
              ? 'border-[#66b376] text-[#22292f]'
              : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
          }`}
        >
          Individual reports
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'batched'}
          data-testid="reports.catalog.tab.batched"
          onClick={() => setActiveTab('batched')}
          className={`border-b-2 pb-2.5 text-[13.5px] font-medium transition-colors ${
            activeTab === 'batched'
              ? 'border-[#66b376] text-[#22292f]'
              : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
          }`}
        >
          Batched reports
        </button>
        {portfolioSnapshotInfo && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'captured'}
            data-testid="reports.catalog.tab.captured-snapshots"
            onClick={() => setActiveTab('captured')}
            className={`border-b-2 pb-2.5 text-[13.5px] font-medium transition-colors ${
              activeTab === 'captured'
                ? 'border-[#66b376] text-[#22292f]'
                : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
            }`}
          >
            Captured trial snapshots ({portfolioSnapshotInfo.capturedReports.reportRuns.length})
          </button>
        )}
      </div>

      {activeTab === 'captured' && portfolioSnapshotInfo ? (
        <div data-testid="reports.captured-snapshots.panel" className="mt-5 space-y-4">
          <div className="rounded-[4px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-3 text-[12.5px] text-[#284b68]">
            <strong>Read-only captured trial report observations ({DATASET_PROVENANCE.profileName}):</strong>{' '}
            {portfolioSnapshotInfo.capturedReports.safeguardNotice}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-[4px] border border-[#dce1e6] bg-white p-3.5">
              <div className="text-[11px] font-semibold text-[#6d7a87] uppercase">Tables / Rows</div>
              <div className="mt-1 text-[16px] font-semibold text-[#22292f]">
                {portfolioSnapshotInfo.validationReport.tableCount} /{' '}
                {portfolioSnapshotInfo.validationReport.totalRowCount.toLocaleString()}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#dce1e6] bg-white p-3.5">
              <div className="text-[11px] font-semibold text-[#6d7a87] uppercase">
                GL Lines (Read-Only)
              </div>
              <div className="mt-1 text-[16px] font-semibold text-[#22292f]">
                {portfolioSnapshotInfo.capturedReports.generalLedgerLineCount.toLocaleString()}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#dce1e6] bg-white p-3.5">
              <div className="text-[11px] font-semibold text-[#6d7a87] uppercase">
                Report Postings
              </div>
              <div className="mt-1 text-[16px] font-semibold text-[#22292f]">
                {portfolioSnapshotInfo.capturedReports.financialReportPostingCount.toLocaleString()}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#dce1e6] bg-white p-3.5">
              <div className="text-[11px] font-semibold text-[#6d7a87] uppercase">
                Applicant Export Note
              </div>
              <div className="mt-1 text-[13px] font-medium text-[#22292f]">
                11 export rows (10 UI visible)
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-[4px] border border-[#dce1e6] bg-white">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#dce1e6] bg-[#f7f9fa] text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  <th className="px-4 py-2.5">RUN ID</th>
                  <th className="px-4 py-2.5">REPORT TITLE</th>
                  <th className="px-4 py-2.5">BASIS</th>
                  <th className="px-4 py-2.5">DATE RANGE / AS OF</th>
                  <th className="px-4 py-2.5 text-right">OBSERVED ROWS</th>
                </tr>
              </thead>
              <tbody>
                {portfolioSnapshotInfo.capturedReports.reportRuns.map((run) => (
                  <tr
                    key={run.reportRunId}
                    data-testid={`reports.captured-snapshots.row.${run.reportRunId}`}
                    className="border-b border-[#eceff2]"
                  >
                    <td className="px-4 py-2.5 font-mono text-[12px] text-[#5c6873]">
                      {run.reportRunId}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#22292f]">
                      {run.title}
                      {run.activeFilters && (
                        <div className="text-[11.5px] font-normal text-[#6d7a87]">
                          {run.activeFilters}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[#3d4852]">{run.accountingBasis}</td>
                    <td className="px-4 py-2.5 text-[#3d4852]">
                      {run.rangeStart !== '—' && run.rangeEnd !== '—'
                        ? `${run.rangeStart} – ${run.rangeEnd}`
                        : `As of ${run.asOfDate}`}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-[#22292f]">
                      {run.linkedObservationRowCount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'batched' ? (
        <BatchedReportsSection />
      ) : (
        <div className="mt-5">
          {/* Search bar */}
          <div className="relative mb-4">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8a96a3]"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="reports.catalog.input.search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title or description to find a report"
              className="w-full rounded-[3px] border border-[#dce1e6] bg-white py-2.5 pr-9 pl-10 text-[13.5px] text-[#22292f] placeholder:text-[#8a96a3] focus:border-[#2974a6] focus:outline-none"
            />
            {isSearching && (
              <button
                type="button"
                aria-label="Clear search"
                data-testid="reports.catalog.input.search-clear"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-0.5 text-[#7a8692] hover:bg-[#eff2f4] hover:text-[#22292f]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Two-column directory + report list */}
          <div className="flex min-h-[540px] overflow-hidden rounded-[4px] border border-[#e2e7ec] bg-white">
            <ReportCatalogDirectory
              selectedCategory={selectedCategory}
              isSearching={isSearching}
              onSelectCategory={(cat) => {
                setSelectedCategory(cat);
                if (isSearching) setSearchQuery('');
              }}
            />

            <div className="flex-1 px-8 py-7">
              <h2
                title={isSearching ? 'Reports' : undefined}
                className="text-[16px] font-semibold text-[#22292f]"
              >
                {rightPaneHeading}
              </h2>

              {visibleReports.length === 0 ? (
                <p className="mt-5 text-[13px] text-[#6d7985]">
                  {isSearching
                    ? 'No reports match your search.'
                    : selectedCategory === 'Custom reports'
                      ? 'You have not saved any custom reports yet.'
                      : 'No reports available in this category.'}
                </p>
              ) : (
                <div className="mt-5 space-y-5">
                  {visibleReports.map((item) => {
                    const isFav = reportFavorites.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        data-testid={`reports.catalog.item.${item.slug}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/reports/${item.slug}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            navigate(`/reports/${item.slug}`);
                          }
                        }}
                        className="group flex max-w-[440px] cursor-pointer items-start gap-2.5 rounded-[3px] p-1.5 transition-colors hover:bg-[#f7f9fa]"
                      >
                        <button
                          type="button"
                          aria-label={
                            isFav
                              ? `Remove ${item.title} from favorites`
                              : `Add ${item.title} to favorites`
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleReportFavorite(item.id);
                          }}
                          className="mt-0.5 shrink-0 rounded p-0.5 hover:bg-[#eef2f5]"
                        >
                          <Star
                            className={`h-4 w-4 ${
                              isFav
                                ? 'fill-[#f2b824] text-[#f2b824]'
                                : 'text-[#9aa5b1] group-hover:text-[#5c6873]'
                            }`}
                          />
                        </button>
                        <div>
                          <div className="text-[13.5px] font-medium text-[#2974a6] group-hover:underline">
                            {item.title}
                          </div>
                          <p className="mt-0.5 text-[12.5px] leading-[1.45] text-[#4a5560]">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
