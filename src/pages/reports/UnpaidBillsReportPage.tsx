import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Calendar, ChevronDown, Search, Trash2, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  computeUnpaidBillsAsOf,
  type UnpaidBillsAsOfResult,
} from '../../utils/trainingAccounting';
import {
  ReportFilterCard,
  ReportPageHeader,
  type ReportExportFormat,
} from '../../components/domain/reports/ReportFilterCard';
import { ReportResultsCard } from '../../components/domain/reports/ReportResultsCard';
import { ExportReportDialog } from '../../components/domain/reports/ExportReportDialog';
import { formatCurrency } from '../../utils/formatters';
import {
  exportFinancialReport,
  formatExportTimestamp,
  type FinancialReportExportSpec,
} from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';

const AS_OF_OPTIONS = [
  'Choose an option',
  'Current date',
  'Day of current month',
  'Day of previous month',
  'Last day of current quarter',
  'Last day of previous quarter',
  'Custom date',
];

const INCLUDE_OPTIONS = [
  { id: 'inactive-properties', label: 'Inactive properties' },
  {
    id: 'bills-exceed-cash',
    label: 'Only include properties where bills exceed ending cash balance',
  },
  { id: 'ending-cash', label: 'Ending cash balance' },
  { id: 'available-cash', label: 'Available cash balance' },
];

function formatPlainAmount(val: number): string {
  if (val === 0) return '';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const UnpaidBillsReportPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const properties = useAppStore((s) => s.properties);
  const propertyGroups = useAppStore((s) => s.propertyGroups);
  const addPropertyGroup = useAppStore((s) => s.addPropertyGroup);
  const deletePropertyGroup = useAppStore((s) => s.deletePropertyGroup);
  const vendors = useAppStore((s) => s.vendors);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const reportSettings = useAppStore((s) => s.reportSettings);

  const [propertyId, setPropertyId] = useState<string>('prop-sample');
  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>(['vnd-sample']);
  const [asOfMode, setAsOfMode] = useState<string>('Custom date');
  const [asOfDate, setAsOfDate] = useState<string>('11/30/2026');
  const [selectedIncludes, setSelectedIncludes] = useState<string[]>(['inactive-properties']);
  const [reportMessage, setReportMessage] = useState('');

  const [openMenu, setOpenMenu] = useState<
    null | 'vendor' | 'asOf' | 'include' | 'addFilters'
  >(null);
  const [vendorSearch, setVendorSearch] = useState('');
  const [includeSearch, setIncludeSearch] = useState('');
  const [addFilterSearch, setAddFilterSearch] = useState('');
  const [extraFilters, setExtraFilters] = useState<string[]>([]);

  // Manage property groups modal state
  const [manageGroupsOpen, setManageGroupsOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupPropertyIds, setNewGroupPropertyIds] = useState<string[]>([
    'prop-sample',
    'prop-cedar-court',
  ]);
  const [groupError, setGroupError] = useState<string | null>(null);

  const [hasRun, setHasRun] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'summary'>('details');
  const [result, setResult] = useState<UnpaidBillsAsOfResult | null>(null);
  const [ranMeta, setRanMeta] = useState<{
    propertyLabel: string;
    vendorLabel: string;
    asOfDate: string;
    reportMessage: string;
    generatedAt: string;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMenu]);

  const isExportModalOpen = searchParams.get('modal') === 'export';

  const handleRunReport = () => {
    const computed = computeUnpaidBillsAsOf(
      vendorBills,
      vendors,
      properties,
      propertyGroups,
      {
        propertySelection: propertyId,
        vendorIds: selectedVendorIds,
        asOfDate,
      }
    );
    const frozenPropertyLabel =
      propertyId === 'all'
        ? 'All properties'
        : propertyId.startsWith('group:')
          ? propertyGroups.find((g) => `group:${g.id}` === propertyId)?.name ?? 'Property group'
          : properties.find((p) => p.id === propertyId)?.name ?? 'Sample property';
    const frozenVendorLabel =
      selectedVendorIds.length === 0
        ? 'All vendors'
        : selectedVendorIds
            .map((id) => vendors.find((v) => v.id === id)?.name ?? id)
            .join(', ');
    setResult(computed);
    setRanMeta({
      propertyLabel: frozenPropertyLabel,
      vendorLabel: frozenVendorLabel,
      asOfDate,
      reportMessage: reportMessage.trim(),
      generatedAt: formatExportTimestamp(),
    });
    setHasRun(true);
    setOpenMenu(null);
  };

  const hasResults = Boolean(hasRun && result && result.rows.length > 0);

  const buildExportSpec = (): FinancialReportExportSpec | null => {
    if (!result || result.rows.length === 0 || !ranMeta) return null;
    return {
      fileBaseName: 'unpaid-bills-by-property',
      reportName: 'Unpaid bills by property',
      companyHeader: resolveHeaderCompany(reportSettings),
      generatedAt: ranMeta.generatedAt,
      filters: [
        { label: 'Property', value: ranMeta.propertyLabel },
        { label: 'Vendors', value: ranMeta.vendorLabel },
        { label: 'As Of Date', value: ranMeta.asOfDate },
      ],
      reportMessage: ranMeta.reportMessage,
      headers: [
        'Property',
        'Date',
        'Vendor',
        'Ref No',
        'Description',
        'Due Date',
        'Total',
        'Current',
        '1-30 Days',
        '31-60 Days',
        'Over 60',
      ],
      rows: result.rows.map((r) => [
        r.propertyName,
        r.date,
        r.vendorName,
        r.refNo,
        r.description,
        r.dueDate,
        r.total.toFixed(2),
        r.current.toFixed(2),
        r.days1To30.toFixed(2),
        r.days31To60.toFixed(2),
        r.over60.toFixed(2),
      ]),
      totalsRows: [
        [
          'Grand Total',
          '',
          '',
          '',
          '',
          '',
          result.grandTotal.total.toFixed(2),
          result.grandTotal.current.toFixed(2),
          result.grandTotal.days1To30.toFixed(2),
          result.grandTotal.days31To60.toFixed(2),
          result.grandTotal.over60.toFixed(2),
        ],
      ],
    };
  };

  const handleExport = (format: ReportExportFormat) => {
    if (format === 'pdf-portrait' || format === 'pdf-landscape') {
      const next = new URLSearchParams(searchParams);
      next.set('modal', 'export');
      next.set('orientation', format === 'pdf-landscape' ? 'landscape' : 'portrait');
      setSearchParams(next);
      return;
    }
    const spec = buildExportSpec();
    if (!spec) return;
    void exportFinancialReport(format, spec);
  };

  const closeExportDialog = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('modal');
    next.delete('orientation');
    setSearchParams(next);
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) {
      setGroupError('Enter a group name.');
      return;
    }
    if (newGroupPropertyIds.length === 0) {
      setGroupError('Select at least one property for this group.');
      return;
    }
    const id = `grp-${Date.now()}`;
    addPropertyGroup({
      id,
      name: trimmed,
      propertyIds: [...newGroupPropertyIds],
      isPrivate: true,
    });
    setPropertyId(`group:${id}`);
    setNewGroupName('');
    setGroupError(null);
    setManageGroupsOpen(false);
  };

  const vendorTriggerLabel =
    selectedVendorIds.length === 0
      ? 'All vendors'
      : selectedVendorIds.length === 1
        ? `${vendors.find((v) => v.id === selectedVendorIds[0])?.name ?? 'Vendor'} (1)`
        : `${vendors.find((v) => v.id === selectedVendorIds[0])?.name ?? 'Vendor'} (${selectedVendorIds.length})`;

  const includeTriggerLabel =
    selectedIncludes.length === 0
      ? 'Select...'
      : selectedIncludes.length === INCLUDE_OPTIONS.length
        ? `All (${INCLUDE_OPTIONS.length})`
        : selectedIncludes.includes('inactive-properties')
          ? `Inactive properti... (${selectedIncludes.length})`
          : `${selectedIncludes.length} selected`;

  const filteredVendors = vendors.filter((v) =>
    v.name.toLowerCase().includes(vendorSearch.trim().toLowerCase())
  );

  const filteredIncludes = INCLUDE_OPTIONS.filter((opt) =>
    opt.label.toLowerCase().includes(includeSearch.trim().toLowerCase())
  );

  const propertyLabel =
    propertyId === 'all'
      ? 'All properties'
      : propertyId.startsWith('group:')
        ? propertyGroups.find((g) => `group:${g.id}` === propertyId)?.name ?? 'Property group'
        : properties.find((p) => p.id === propertyId)?.name ?? 'Sample property';

  const getVendorOptionTestId = (vendorId: string) => {
    if (vendorId === 'vnd-buildium') {
      return 'reports.unpaid-bills.select.vendor.option-buildium';
    }
    if (vendorId === 'vnd-sample') {
      return 'reports.unpaid-bills.select.vendor.option-sample-vendor';
    }
    return `reports.unpaid-bills.select.vendor.option-${vendorId}`;
  };

  const handleSelectVendorOption = (vendorId: string) => {
    setSelectedVendorIds([vendorId]);
  };

  const addFiltersPopover = (
    <div className="absolute right-0 z-30 mt-1 w-[240px] rounded-[4px] border border-[#cfd6dd] bg-white p-2.5 shadow-[0_6px_18px_rgba(16,24,40,0.14)]">
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
        <input
          type="text"
          value={addFilterSearch}
          onChange={(e) => setAddFilterSearch(e.target.value)}
          placeholder="Search"
          className="w-full rounded-[3px] border border-[#dce1e6] py-1.5 pr-2 pl-8 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
        />
      </div>
      {['Aged amounts', 'Total amount']
        .filter((f) => f.toLowerCase().includes(addFilterSearch.trim().toLowerCase()))
        .map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => {
              if (!extraFilters.includes(opt)) {
                setExtraFilters((prev) => [...prev, opt]);
              }
              setOpenMenu(null);
            }}
            className="block w-full rounded px-2 py-2 text-left text-[13px] font-medium text-[#22292f] hover:bg-[#f2f6f9]"
          >
            {opt}
          </button>
        ))}
    </div>
  );

  return (
    <div ref={containerRef} className="px-7 pt-6 pb-12">
      <ReportPageHeader
        reportTitle="Unpaid bills by property"
        subtitle="Unpaid bills and unused credits by property as of a specific date."
        breadcrumbTestId="reports.unpaid-bills.header.breadcrumb"
        subtitleTestId="reports.unpaid-bills.header.subtitle"
      />

      <ReportFilterCard
        reportMessage={reportMessage}
        onReportMessageChange={setReportMessage}
        onRunReport={handleRunReport}
        onExport={handleExport}
        hasResults={hasResults}
        showAddFilters
        addFiltersOpen={openMenu === 'addFilters'}
        onToggleAddFilters={() =>
          setOpenMenu((prev) => (prev === 'addFilters' ? null : 'addFilters'))
        }
        addFiltersPopover={addFiltersPopover}
      >
        {/* Row 1: PROPERTIES OR COMPANY, VENDOR, AS OF */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-[270px]">
            <div className="mb-1.5 flex items-center justify-between gap-2 whitespace-nowrap">
              <label className="block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
                PROPERTIES OR COMPANY
              </label>
              <button
                type="button"
                data-testid="reports.unpaid-bills.action.manage-groups"
                onClick={() => {
                  setGroupError(null);
                  setManageGroupsOpen(true);
                }}
                className="text-[11px] font-medium text-[#2974a6] hover:underline"
              >
                Manage groups...
              </button>
            </div>
            <div className="relative">
              <select
                data-testid="reports.unpaid-bills.select.property"
                value={propertyId}
                onChange={(e) => {
                  if (e.target.value === '__manage_groups__') {
                    setGroupError(null);
                    setManageGroupsOpen(true);
                    return;
                  }
                  setPropertyId(e.target.value);
                }}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <optgroup label="RENTAL PROPERTIES">
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  <option value="all">All properties</option>
                </optgroup>
                {propertyGroups.length > 0 && (
                  <optgroup label="PROPERTY GROUPS">
                    {propertyGroups.map((g) => (
                      <option key={g.id} value={`group:${g.id}`}>
                        {g.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                <option value="__manage_groups__">Manage groups...</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          {/* VENDOR multi-select with search */}
          <div className="w-[216px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              VENDOR
            </label>
            <div className="relative">
              <button
                type="button"
                data-testid="reports.unpaid-bills.select.vendor"
                onClick={() =>
                  setOpenMenu((prev) => (prev === 'vendor' ? null : 'vendor'))
                }
                className="flex w-full items-center justify-between rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-left text-[13px] text-[#22292f] hover:border-[#adb7c2]"
              >
                <span className="truncate">{vendorTriggerLabel}</span>
                <div className="flex items-center gap-1">
                  {selectedVendorIds.length > 0 && (
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label="Clear vendor filter"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedVendorIds([]);
                      }}
                      className="rounded-full p-0.5 text-[#7a8692] hover:bg-[#eef2f5]"
                    >
                      <X className="h-3 w-3" />
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7a8692]" />
                </div>
              </button>

              {openMenu === 'vendor' && (
                <div
                  role="listbox"
                  className="absolute left-0 z-30 mt-1 w-[240px] rounded-[4px] border border-[#cfd6dd] bg-white shadow-[0_6px_18px_rgba(16,24,40,0.14)]"
                >
                  <div className="relative border-b border-[#e2e7ec] p-2">
                    <Search className="pointer-events-none absolute top-1/2 left-4 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
                    <input
                      type="text"
                      value={vendorSearch}
                      onChange={(e) => setVendorSearch(e.target.value)}
                      placeholder="Search..."
                      className="w-full rounded-[3px] border border-[#dce1e6] py-1 pr-6 pl-7 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
                    />
                    {vendorSearch && (
                      <button
                        type="button"
                        aria-label="Clear vendor search"
                        onClick={() => setVendorSearch('')}
                        className="absolute top-1/2 right-3.5 -translate-y-1/2 text-[#8a96a3]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  <div className="py-1">
                    {filteredVendors.map((v) => {
                      const isChecked = selectedVendorIds.includes(v.id);
                      return (
                        <button
                          key={v.id}
                          type="button"
                          role="option"
                          aria-selected={isChecked}
                          data-testid={getVendorOptionTestId(v.id)}
                          onClick={() => handleSelectVendorOption(v.id)}
                          className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] text-[#22292f] hover:bg-[#f2f6f9]"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            readOnly
                            tabIndex={-1}
                            className="pointer-events-none h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                          />
                          <span>{v.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* AS OF dropdown */}
          <div className="w-[216px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              AS OF
            </label>
            <div className="relative">
              <button
                type="button"
                data-testid="reports.unpaid-bills.select.as-of"
                onClick={() => setOpenMenu((prev) => (prev === 'asOf' ? null : 'asOf'))}
                className="flex w-full items-center justify-between rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-left text-[13px] text-[#22292f] hover:border-[#adb7c2]"
              >
                <span className="truncate">{asOfMode}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7a8692]" />
              </button>

              {openMenu === 'asOf' && (
                <div
                  role="listbox"
                  className="absolute left-0 z-30 mt-1 max-h-[220px] w-[240px] overflow-y-auto rounded-[4px] border border-[#cfd6dd] bg-white py-1 shadow-[0_6px_18px_rgba(16,24,40,0.14)]"
                >
                  {AS_OF_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      role="option"
                      aria-selected={asOfMode === opt}
                      onClick={() => {
                        setAsOfMode(opt);
                        if (opt === 'Current date') setAsOfDate('12/9/2026');
                        if (opt === 'Custom date') setAsOfDate('11/30/2026');
                        setOpenMenu(null);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-[13px] hover:bg-[#f2f6f9] ${
                        asOfMode === opt ? 'bg-[#eef4f8] font-medium' : ''
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: AS OF DATE, INCLUDE */}
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div className="relative w-[124px]">
            <input
              type="text"
              data-testid="reports.unpaid-bills.input.as-of-date"
              value={asOfDate}
              disabled={asOfMode !== 'Custom date'}
              onChange={(e) => setAsOfDate(e.target.value)}
              className={`w-full rounded-[3px] border py-2 pr-8 pl-3 text-[13px] ${
                asOfMode !== 'Custom date'
                  ? 'border-[#dce1e6] bg-[#f4f6f8] text-[#8a96a3]'
                  : 'border-[#cfd6dd] bg-white text-[#22292f] focus:border-[#2974a6] focus:outline-none'
              }`}
            />
            <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
          </div>

          {/* INCLUDE multi-select */}
          <div className="w-[216px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              INCLUDE
            </label>
            <div className="relative">
              <button
                type="button"
                data-testid="reports.unpaid-bills.select.include"
                onClick={() =>
                  setOpenMenu((prev) => (prev === 'include' ? null : 'include'))
                }
                className="flex w-full items-center justify-between rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-left text-[13px] text-[#22292f] hover:border-[#adb7c2]"
              >
                <span className="truncate">{includeTriggerLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7a8692]" />
              </button>

              {openMenu === 'include' && (
                <div
                  role="listbox"
                  className="absolute left-0 z-30 mt-1 w-[380px] rounded-[4px] border border-[#cfd6dd] bg-white shadow-[0_6px_18px_rgba(16,24,40,0.14)]"
                >
                  <div className="relative border-b border-[#e2e7ec] p-2">
                    <Search className="pointer-events-none absolute top-1/2 left-4 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
                    <input
                      type="text"
                      value={includeSearch}
                      onChange={(e) => setIncludeSearch(e.target.value)}
                      placeholder="Search..."
                      className="w-full rounded-[3px] border border-[#dce1e6] py-1 pr-2 pl-7 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
                    />
                  </div>
                  <div className="py-1">
                    <label className="flex cursor-pointer items-center gap-2.5 border-b border-[#eff2f4] px-3 py-2 text-[13px] hover:bg-[#f2f6f9]">
                      <input
                        type="checkbox"
                        checked={selectedIncludes.length === INCLUDE_OPTIONS.length}
                        onChange={(e) =>
                          setSelectedIncludes(
                            e.target.checked ? INCLUDE_OPTIONS.map((o) => o.id) : []
                          )
                        }
                        className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                      />
                      <span>All (4)</span>
                    </label>
                    {filteredIncludes.map((opt) => (
                      <label
                        key={opt.id}
                        className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] hover:bg-[#f2f6f9]"
                      >
                        <input
                          type="checkbox"
                          checked={selectedIncludes.includes(opt.id)}
                          onChange={() =>
                            setSelectedIncludes((prev) =>
                              prev.includes(opt.id)
                                ? prev.filter((id) => id !== opt.id)
                                : [...prev, opt.id]
                            )
                          }
                          className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {extraFilters.map((f) => (
            <div key={f} className="w-[160px]">
              <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
                {f}
              </label>
              <input
                type="text"
                placeholder="Any"
                className="w-full rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-[13px] text-[#22292f]"
              />
            </div>
          ))}
        </div>
      </ReportFilterCard>

      {/* Results or No-results alert */}
      {hasRun && result && (
        <ReportResultsCard
          showTabs={result.rows.length > 0}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          detailsTabTestId="reports.unpaid-bills.results.tab.details"
          summaryTabTestId="reports.unpaid-bills.results.tab.summary"
          emptyBanner={
            result.rows.length === 0 ? (
              <div
                data-testid="reports.unpaid-bills.alert.no-results"
                role="alert"
                className="flex cursor-pointer items-center gap-2.5 rounded-[4px] border border-[#e3a7a3] bg-[#fdeeed] px-4 py-3 text-[13px] text-[#22292f]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 fill-[#c93b2b] text-white" />
                <span>
                  Your selection did not produce any results. Make sure that you&apos;ve selected a
                  property and/or change your search criteria.
                </span>
              </div>
            ) : undefined
          }
        >
          {result.rows.length > 0 &&
            (activeTab === 'details' ? (
              <div>
                <div className="flex items-center justify-between px-5 pt-4 pb-2">
                  <div className="text-[12.5px] font-medium text-[#22292f]">
                    {propertyLabel} — As of {asOfDate}
                  </div>
                  <div className="text-[12px] text-[#5c6873]">
                    {result.rows.length} {result.rows.length === 1 ? 'match' : 'matches'}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table
                    data-testid="reports.unpaid-bills.results.table"
                    className="w-full border-collapse text-[12.5px]"
                  >
                    <thead>
                      <tr className="border-t border-[#e2e7ec] bg-[#eff1f3] text-[#4a5560]">
                        <th colSpan={6} className="py-1.5" />
                        <th
                          colSpan={4}
                          className="border-l border-[#dce1e6] px-3 py-1.5 text-center text-[11.5px] font-semibold"
                        >
                          Aged Amounts
                        </th>
                      </tr>
                      <tr className="border-y border-[#e2e7ec] bg-white text-[11.5px] font-semibold text-[#22292f]">
                        <th className="px-4 py-2.5 text-left">Date ▲</th>
                        <th className="px-3 py-2.5 text-left">Vendor</th>
                        <th className="px-3 py-2.5 text-left">Ref. No</th>
                        <th className="px-3 py-2.5 text-left">Description</th>
                        <th className="px-3 py-2.5 text-left">Due Date</th>
                        <th className="px-3 py-2.5 text-right">Total</th>
                        <th className="px-3 py-2.5 text-right">Current</th>
                        <th className="px-3 py-2.5 text-right">1-30 Days</th>
                        <th className="px-3 py-2.5 text-right">31-60 Days</th>
                        <th className="px-4 py-2.5 text-right">Over 60 Days</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.groupedByProperty.map((grp) => (
                        <React.Fragment key={grp.propertyId}>
                          {result.groupedByProperty.length > 1 && (
                            <tr className="border-b border-[#e2e7ec] bg-[#f6f8fa]">
                              <td
                                colSpan={10}
                                className="px-4 py-2 text-[12.5px] font-semibold text-[#22292f]"
                              >
                                {grp.propertyName}
                              </td>
                            </tr>
                          )}
                          {grp.rows.map((row) => (
                            <tr
                              key={row.billId}
                              data-testid={`reports.unpaid-bills.results.row.${row.billId}`}
                              className="border-b border-[#ebeff2] hover:bg-[#fafbfc]"
                            >
                              <td className="px-4 py-3 whitespace-nowrap text-[#2974a6]">
                                {row.date}
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap text-[#22292f]">
                                {row.vendorName}
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap text-[#22292f]">
                                {row.refNo}
                              </td>
                              <td className="px-3 py-3 text-[#22292f]">{row.description}</td>
                              <td className="px-3 py-3 whitespace-nowrap text-[#2974a6]">
                                {row.dueDate}
                              </td>
                              <td className="px-3 py-3 text-right whitespace-nowrap text-[#22292f]">
                                {formatCurrency(row.total)}
                              </td>
                              <td className="px-3 py-3 text-right whitespace-nowrap text-[#22292f]">
                                {formatPlainAmount(row.current)}
                              </td>
                              <td className="px-3 py-3 text-right whitespace-nowrap text-[#22292f]">
                                {formatPlainAmount(row.days1To30)}
                              </td>
                              <td className="px-3 py-3 text-right whitespace-nowrap text-[#22292f]">
                                {formatPlainAmount(row.days31To60)}
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap text-[#22292f]">
                                {formatPlainAmount(row.over60)}
                              </td>
                            </tr>
                          ))}
                          <tr className="border-b border-[#dce1e6] bg-[#fafbfc] font-semibold text-[#22292f]">
                            <td colSpan={5} className="px-4 py-2.5">
                              Total for {grp.propertyName}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {formatCurrency(grp.subtotal.total)}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {formatCurrency(grp.subtotal.current)}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {formatCurrency(grp.subtotal.days1To30)}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {formatCurrency(grp.subtotal.days31To60)}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              {formatCurrency(grp.subtotal.over60)}
                            </td>
                          </tr>
                        </React.Fragment>
                      ))}

                      {result.groupedByProperty.length > 1 && (
                        <tr className="border-b-2 border-[#22292f] bg-[#eef3f7] font-semibold text-[#22292f]">
                          <td colSpan={5} className="px-4 py-2.5">
                            Grand total
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {formatCurrency(result.grandTotal.total)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {formatCurrency(result.grandTotal.current)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {formatCurrency(result.grandTotal.days1To30)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {formatCurrency(result.grandTotal.days31To60)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {formatCurrency(result.grandTotal.over60)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto px-5 py-5">
                <table
                  data-testid="reports.unpaid-bills.results.table"
                  className="w-full border-collapse text-[12.5px]"
                >
                  <thead>
                    <tr className="border-t border-[#e2e7ec] bg-[#eff1f3] text-[#4a5560]">
                      <th colSpan={2} className="py-1.5" />
                      <th
                        colSpan={4}
                        className="border-l border-[#dce1e6] px-3 py-1.5 text-center text-[11.5px] font-semibold"
                      >
                        Aged Amounts
                      </th>
                    </tr>
                    <tr className="border-y border-[#e2e7ec] bg-white text-[11.5px] font-semibold text-[#22292f]">
                      <th className="w-[40%] px-3 py-2.5 text-left">Property or Company</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5 text-right">Current</th>
                      <th className="px-3 py-2.5 text-right">1-30 Days</th>
                      <th className="px-3 py-2.5 text-right">31-60 Days</th>
                      <th className="px-3 py-2.5 text-right">Over 60 Days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.summaryRows.map((s) => (
                      <tr key={s.propertyId} className="border-b border-[#ebeff2]">
                        <td className="px-3 py-2.5 text-[#22292f]">{s.propertyName}</td>
                        <td className="px-3 py-2.5 text-right">{formatCurrency(s.total)}</td>
                        <td className="px-3 py-2.5 text-right">{formatCurrency(s.current)}</td>
                        <td className="px-3 py-2.5 text-right">{formatCurrency(s.days1To30)}</td>
                        <td className="px-3 py-2.5 text-right">{formatCurrency(s.days31To60)}</td>
                        <td className="px-3 py-2.5 text-right">{formatCurrency(s.over60)}</td>
                      </tr>
                    ))}
                    <tr className="border-b-2 border-[#22292f] bg-[#fafbfc] font-semibold text-[#22292f]">
                      <td className="px-3 py-2.5">Grand total</td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(result.grandTotal.total)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(result.grandTotal.current)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(result.grandTotal.days1To30)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(result.grandTotal.days31To60)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(result.grandTotal.over60)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ))}
        </ReportResultsCard>
      )}

      {/* Manage Property Groups Modal */}
      {manageGroupsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manage property groups"
          data-testid="reports.property-groups.modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102638]/50 p-4"
        >
          <div className="w-full max-w-[520px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.22)]">
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <h2 className="text-[17px] font-semibold text-[#22292f]">Property groups</h2>
              <button
                type="button"
                aria-label="Close property groups modal"
                onClick={() => setManageGroupsOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 px-6 py-5">
              {propertyGroups.length > 0 && (
                <div>
                  <div className="mb-2 text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    Existing Private Groups
                  </div>
                  <div className="space-y-2">
                    {propertyGroups.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between rounded-[3px] border border-[#e2e7ec] bg-[#fafbfc] px-3 py-2 text-[13px]"
                      >
                        <div>
                          <div className="font-medium text-[#22292f]">{g.name}</div>
                          <div className="text-[11.5px] text-[#5c6873]">
                            {g.propertyIds
                              .map((pid) => properties.find((p) => p.id === pid)?.name ?? pid)
                              .join(', ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete group ${g.name}`}
                          onClick={() => {
                            deletePropertyGroup(g.id);
                            if (propertyId === `group:${g.id}`) {
                              setPropertyId('prop-sample');
                            }
                          }}
                          className="rounded p-1.5 text-[#7a8793] hover:bg-[#fdeeed] hover:text-[#c93b2b]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleCreateGroup} className="space-y-3.5 border-t border-[#e8edf1] pt-4">
                <div className="text-[13px] font-semibold text-[#22292f]">Add group</div>
                {groupError && (
                  <div className="rounded-[3px] border border-[#e3a7a3] bg-[#fdeeed] px-3 py-2 text-[12.5px] text-[#a32c20]">
                    {groupError}
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    GROUP NAME*
                  </label>
                  <input
                    type="text"
                    data-testid="reports.property-groups.input.name"
                    placeholder="e.g. November Aging [TRAINING]"
                    value={newGroupName}
                    onChange={(e) => {
                      setNewGroupName(e.target.value);
                      setGroupError(null);
                    }}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    PROPERTIES IN GROUP (PRIVATE)
                  </div>
                  <div className="space-y-1.5 rounded-[3px] border border-[#e2e7ec] p-3">
                    {properties.map((p) => {
                      const checked = newGroupPropertyIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#22292f]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setNewGroupPropertyIds((prev) =>
                                prev.includes(p.id)
                                  ? prev.filter((id) => id !== p.id)
                                  : [...prev, p.id]
                              )
                            }
                            className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                          />
                          <span>{p.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setManageGroupsOpen(false)}
                    className="h-[36px] rounded-[4px] border border-[#d4dbe1] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    data-testid="reports.property-groups.action.save"
                    className="h-[36px] rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white hover:bg-[#55a265]"
                  >
                    Save group
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Export PDF Dialog */}
      <ExportReportDialog
        open={isExportModalOpen}
        hasResults={hasResults}
        key={searchParams.get('orientation') ?? 'portrait'}
        initialOrientation={
          searchParams.get('orientation') === 'landscape' ? 'Landscape' : 'Portrait'
        }
        onClose={closeExportDialog}
        onDownloadPdf={(orient) => {
          const spec = buildExportSpec();
          if (!spec) return;
          void exportFinancialReport(
            orient === 'Landscape' ? 'pdf-landscape' : 'pdf-portrait',
            spec
          );
        }}
        previewProps={{
          propertyName: ranMeta?.propertyLabel ?? propertyLabel,
          asOfDate: ranMeta?.asOfDate ?? asOfDate,
          rows: result?.rows ?? [],
          summaryRows: result?.summaryRows ?? [],
          grandTotal: result?.grandTotal ?? {
            total: 0,
            current: 0,
            days1To30: 0,
            days31To60: 0,
            over60: 0,
          },
          reportMessage: ranMeta?.reportMessage || undefined,
        }}
      />
    </div>
  );
};
