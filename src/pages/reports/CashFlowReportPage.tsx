import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, Search, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  resolveDateRange,
  type CashFlowDateRangeOption,
  type CashFlowIntervalOption,
} from '../../utils/reportComputations';
import {
  computeLiveCashFlowStatement,
  type LiveCashFlowReportResult,
} from '../../utils/trainingAccounting';
import {
  ReportFilterCard,
  ReportPageHeader,
  type ReportExportFormat,
} from '../../components/domain/reports/ReportFilterCard';
import { ReportResultsCard } from '../../components/domain/reports/ReportResultsCard';
import { formatCurrency } from '../../utils/formatters';
import {
  exportFinancialReport,
  formatExportTimestamp,
  type FinancialReportFilterEntry,
} from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';
import { isValidUsDate, parseUsDate } from '../../utils/ledger';

const DATE_RANGE_OPTIONS: CashFlowDateRangeOption[] = [
  'Year to Date',
  'Current Month',
  'Current Quarter',
  'Current Year',
  'Last Month',
  'Last Quarter',
  'Custom',
];

const INTERVAL_OPTIONS: CashFlowIntervalOption[] = ['Month', 'Quarter', 'Year', 'None'];

interface FrozenCashFlowRunSnapshot {
  result: LiveCashFlowReportResult;
  basis: 'Cash' | 'Accrual';
  dateRange: CashFlowDateRangeOption;
  interval: CashFlowIntervalOption;
  unitSummary: string;
  showNetIncomeDetails: boolean;
  reportMessage: string;
  generatedAt: string;
  filters: FinancialReportFilterEntry[];
}

function buildCashFlowExportRows(
  res: LiveCashFlowReportResult,
  showNetIncomeDetails: boolean
): { rows: Array<[string, string]>; totalsRows: Array<[string, string]> } {
  const rows: Array<[string, string]> = [];
  rows.push(['Net Income', res.netIncome.toFixed(2)]);
  if (showNetIncomeDetails) {
    rows.push(['  Operating cash receipts', res.operatingCashReceipts.toFixed(2)]);
    rows.push(['  Operating cash disbursements', (-res.operatingCashDisbursements).toFixed(2)]);
  }
  for (const adj of res.operatingAdjustments) {
    rows.push([`  ${adj.label}`, adj.amount.toFixed(2)]);
  }
  rows.push(['Net cash provided - Operating activities', res.netCashOperating.toFixed(2)]);

  if (res.investingActivities.length > 0) {
    for (const item of res.investingActivities) {
      rows.push([`  ${item.label}`, item.amount.toFixed(2)]);
    }
    rows.push(['Net cash provided - Investing activities', res.netCashInvesting.toFixed(2)]);
  }

  if (res.financingActivities.length > 0) {
    for (const item of res.financingActivities) {
      rows.push([`  ${item.label}`, item.amount.toFixed(2)]);
    }
    rows.push(['Net cash provided - Financing activities', res.netCashFinancing.toFixed(2)]);
  }

  rows.push(['Net increase (decrease) in cash', res.netIncreaseInCash.toFixed(2)]);
  rows.push(['Cash as of period start', res.cashPeriodStart.toFixed(2)]);

  const totalsRows: Array<[string, string]> = [
    ['Cash as of period end', res.cashPeriodEnd.toFixed(2)],
  ];
  if (Math.abs(res.undepositedFundsEnding) >= 0.005) {
    totalsRows.push(['  Undeposited Funds (included in ending cash)', res.undepositedFundsEnding.toFixed(2)]);
    totalsRows.push(['  Bank Accounts Cash (included in ending cash)', res.bankCashEnding.toFixed(2)]);
  }

  return { rows, totalsRows };
}

export const CashFlowReportPage: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const bankDeposits = useAppStore((s) => s.bankDeposits);
  const cashFlowRecords = useAppStore((s) => s.cashFlowRecords);
  const reportSettings = useAppStore((s) => s.reportSettings);
  const scenarioContext = useAppStore((s) => s.scenarioContext);

  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<CashFlowDateRangeOption>('Year to Date');
  const initialResolved = resolveDateRange('Year to Date');
  const [customFromDate, setCustomFromDate] = useState<string>(initialResolved.fromDate);
  const [customToDate, setCustomToDate] = useState<string>(initialResolved.toDate);
  const [interval, setInterval] = useState<CashFlowIntervalOption>('Quarter');
  const [basis, setBasis] = useState<'Cash' | 'Accrual'>('Cash');
  const [showNetIncomeDetails, setShowNetIncomeDetails] = useState(false);
  const [reportMessage, setReportMessage] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);

  const [openMenu, setOpenMenu] = useState<
    null | 'property' | 'unit' | 'dateRange' | 'interval'
  >(null);
  const [unitSearch, setUnitSearch] = useState('');

  const [hasRun, setHasRun] = useState(false);
  const [ranSnapshot, setRanSnapshot] = useState<FrozenCashFlowRunSnapshot | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Dynamically derive available units for the active property selection + Property Level
  const unitOptions = useMemo(() => {
    if (propertyFilter === 'company') {
      return [{ id: 'property-level', label: 'Company Level' }];
    }
    const matchingUnits =
      propertyFilter === 'all'
        ? units
        : units.filter((u) => u.propertyId === propertyFilter);
    const propNameById = new Map(properties.map((p) => [p.id, p.name]));
    return [
      { id: 'property-level', label: 'Property Level' },
      ...matchingUnits.map((u) => ({
        id: u.id,
        label:
          propertyFilter === 'all' && properties.length > 1
            ? `${propNameById.get(u.propertyId) ?? u.propertyId} - ${u.label}`
            : u.label,
      })),
    ];
  }, [propertyFilter, properties, units]);

  const [selectedUnits, setSelectedUnits] = useState<string[]>(() =>
    unitOptions.map((u) => u.id)
  );

  // Keep selectedUnits aligned when property selection or unit list changes
  useEffect(() => {
    setSelectedUnits(unitOptions.map((u) => u.id));
  }, [unitOptions]);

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

  const resolvedRange = resolveDateRange(dateRange, undefined, customFromDate, customToDate);
  const displayFromDate = dateRange === 'Custom' ? customFromDate : resolvedRange.fromDate;
  const displayToDate = dateRange === 'Custom' ? customToDate : resolvedRange.toDate;

  const propertyLabel =
    propertyFilter === 'all'
      ? 'All'
      : propertyFilter === 'company'
        ? 'Company'
        : properties.find((p) => p.id === propertyFilter)?.name ?? 'Property';

  const filteredUnitOptions = unitOptions.filter((u) =>
    u.label.toLowerCase().includes(unitSearch.trim().toLowerCase())
  );

  const unitTriggerLabel =
    selectedUnits.length === 0
      ? 'Select...'
      : selectedUnits.length === unitOptions.length
        ? `All (${unitOptions.length})`
        : selectedUnits.length === 1
          ? unitOptions.find((u) => u.id === selectedUnits[0])?.label ?? '1 unit'
          : `${unitOptions.find((u) => u.id === selectedUnits[0])?.label ?? 'Unit'} (+${
              selectedUnits.length - 1
            })`;

  const handleSelectDateRange = (opt: CashFlowDateRangeOption) => {
    if (opt !== 'Custom') {
      const next = resolveDateRange(opt);
      setCustomFromDate(next.fromDate);
      setCustomToDate(next.toDate);
    }
    setDateRange(opt);
    setDateError(null);
    setOpenMenu(null);
  };

  const handleRunReport = () => {
    if (dateRange === 'Custom') {
      if (!isValidUsDate(customFromDate) || !isValidUsDate(customToDate)) {
        setDateError('Enter valid From and To dates in MM/DD/YYYY format.');
        return;
      }
      if (parseUsDate(customFromDate) > parseUsDate(customToDate)) {
        setDateError('From date must be on or before To date.');
        return;
      }
    }
    setDateError(null);

    const isAllUnitsSelected =
      selectedUnits.length === 0 || selectedUnits.length === unitOptions.length;

    const computed = computeLiveCashFlowStatement(
      cashFlowRecords,
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      {
        propertyId: propertyFilter,
        unitIds: isAllUnitsSelected ? [] : selectedUnits,
        explicitUnitFilter: !isAllUnitsSelected,
        dateRange,
        interval,
        basis,
        customFromDate: dateRange === 'Custom' ? customFromDate.trim() : undefined,
        customToDate: dateRange === 'Custom' ? customToDate.trim() : undefined,
      },
      {
        bankAccounts,
        bankDeposits,
        scenarioContext,
      }
    );

    if (computed.validationError) {
      setDateError(computed.validationError);
      return;
    }

    const frozenFilters: FinancialReportFilterEntry[] = [
      { label: 'Property', value: computed.propertyName },
      { label: 'Units', value: unitTriggerLabel },
      { label: 'Period', value: `${computed.fromDate} - ${computed.toDate} (${dateRange})` },
      { label: 'Basis', value: basis },
    ];

    setRanSnapshot({
      result: computed,
      basis,
      dateRange,
      interval,
      unitSummary: unitTriggerLabel,
      showNetIncomeDetails,
      reportMessage: reportMessage.trim(),
      generatedAt: formatExportTimestamp(),
      filters: frozenFilters,
    });
    setHasRun(true);
  };

  const handleExport = (format: ReportExportFormat) => {
    if (!ranSnapshot || !ranSnapshot.result.hasResults) return;
    const { result: snapResult, basis: snapBasis, showNetIncomeDetails: snapShowDetails } =
      ranSnapshot;
    const { rows, totalsRows } = buildCashFlowExportRows(snapResult, snapShowDetails);
    void exportFinancialReport(format, {
      fileBaseName: `cash-flow-statement-${snapBasis.toLowerCase()}`,
      reportName: 'Cash flow statement',
      companyHeader: resolveHeaderCompany(reportSettings),
      generatedAt: ranSnapshot.generatedAt,
      filters: ranSnapshot.filters,
      reportMessage: ranSnapshot.reportMessage,
      headers: ['Line Item', snapResult.periodLabel],
      rows,
      totalsRows,
    });
  };

  const result = ranSnapshot?.result ?? null;
  const isExtendedSandboxBreakdown =
    ranSnapshot != null &&
    (ranSnapshot.dateRange === 'Custom' ||
      ranSnapshot.result.operatingAdjustments.length > 0 ||
      ranSnapshot.result.financingActivities.length > 0 ||
      ranSnapshot.result.investingActivities.length > 0 ||
      ranSnapshot.showNetIncomeDetails);

  return (
    <div ref={containerRef} className="px-7 pt-6 pb-12">
      <ReportPageHeader
        reportTitle="Cash flow statement"
        subtitle="Changes in cash by property during a specified time frame."
        breadcrumbTestId="reports.cash-flow.header.breadcrumb"
        subtitleTestId="reports.cash-flow.header.subtitle"
      />

      <ReportFilterCard
        reportMessage={reportMessage}
        onReportMessageChange={setReportMessage}
        onRunReport={handleRunReport}
        onExport={handleExport}
        hasResults={Boolean(hasRun && result?.hasResults)}
      >
        {/* Row 1: PROPERTIES OR COMPANY, UNIT, DATE RANGE, FROM, TO */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-[186px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              PROPERTIES OR COMPANY
            </label>
            <div className="relative">
              <button
                type="button"
                data-testid="reports.cash-flow.select.property"
                onClick={() =>
                  setOpenMenu((prev) => (prev === 'property' ? null : 'property'))
                }
                className="flex w-full items-center justify-between rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-left text-[13px] text-[#22292f] hover:border-[#adb7c2]"
              >
                <span className="truncate">{propertyLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7a8692]" />
              </button>

              {openMenu === 'property' && (
                <div
                  role="listbox"
                  className="absolute left-0 z-30 mt-1 w-[240px] rounded-[4px] border border-[#cfd6dd] bg-white py-1.5 shadow-[0_6px_18px_rgba(16,24,40,0.14)]"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={propertyFilter === 'all'}
                    onClick={() => {
                      setPropertyFilter('all');
                      setOpenMenu(null);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-[13px] hover:bg-[#f2f6f9] ${
                      propertyFilter === 'all' ? 'bg-[#eef4f8] font-medium' : ''
                    }`}
                  >
                    All
                  </button>
                  <div className="px-3.5 pt-2 pb-1 text-[10px] font-semibold tracking-wider text-[#7a8692] uppercase">
                    RENTAL PROPERTIES
                  </div>
                  {properties.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={propertyFilter === p.id}
                      onClick={() => {
                        setPropertyFilter(p.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-[13px] hover:bg-[#f2f6f9] ${
                        propertyFilter === p.id ? 'bg-[#eef4f8] font-medium' : ''
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                  <div className="px-3.5 pt-2 pb-1 text-[10px] font-semibold tracking-wider text-[#7a8692] uppercase">
                    COMPANY
                  </div>
                  <button
                    type="button"
                    role="option"
                    aria-selected={propertyFilter === 'company'}
                    onClick={() => {
                      setPropertyFilter('company');
                      setOpenMenu(null);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-[13px] hover:bg-[#f2f6f9] ${
                      propertyFilter === 'company' ? 'bg-[#eef4f8] font-medium' : ''
                    }`}
                  >
                    Company
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="w-[186px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              UNIT
            </label>
            <div className="relative">
              <button
                type="button"
                data-testid="reports.cash-flow.select.unit"
                onClick={() => setOpenMenu((prev) => (prev === 'unit' ? null : 'unit'))}
                className="flex w-full items-center justify-between rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-left text-[13px] text-[#22292f] hover:border-[#adb7c2]"
              >
                <span className="truncate">{unitTriggerLabel}</span>
                <div className="flex items-center gap-1">
                  {selectedUnits.length > 0 && (
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label="Clear units"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedUnits([]);
                      }}
                      className="rounded-full p-0.5 text-[#7a8692] hover:bg-[#eef2f5]"
                    >
                      <X className="h-3 w-3" />
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7a8692]" />
                </div>
              </button>

              {openMenu === 'unit' && (
                <div
                  role="listbox"
                  className="absolute left-0 z-30 mt-1 w-[260px] rounded-[4px] border border-[#cfd6dd] bg-white shadow-[0_6px_18px_rgba(16,24,40,0.14)]"
                >
                  <div className="relative border-b border-[#e2e7ec] p-2">
                    <Search className="pointer-events-none absolute top-1/2 left-4 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
                    <input
                      type="text"
                      value={unitSearch}
                      onChange={(e) => setUnitSearch(e.target.value)}
                      placeholder="Search..."
                      className="w-full rounded-[3px] border border-[#dce1e6] py-1 pr-2 pl-7 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
                    />
                  </div>
                  <div className="max-h-[210px] overflow-y-auto py-1">
                    <label className="flex cursor-pointer items-center gap-2.5 border-b border-[#eff2f4] px-3 py-2 text-[13px] hover:bg-[#f2f6f9]">
                      <input
                        type="checkbox"
                        checked={selectedUnits.length === unitOptions.length}
                        onChange={(e) =>
                          setSelectedUnits(
                            e.target.checked ? unitOptions.map((u) => u.id) : []
                          )
                        }
                        className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                      />
                      <span>All ({unitOptions.length})</span>
                    </label>
                    {filteredUnitOptions.map((u) => {
                      const checked = selectedUnits.includes(u.id);
                      return (
                        <label
                          key={u.id}
                          className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] hover:bg-[#f2f6f9]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedUnits((prev) =>
                                prev.includes(u.id)
                                  ? prev.filter((id) => id !== u.id)
                                  : [...prev, u.id]
                              )
                            }
                            className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                          />
                          <span className="truncate">{u.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="w-[144px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              DATE RANGE
            </label>
            <div className="relative">
              <button
                type="button"
                data-testid="reports.cash-flow.select.date-range"
                onClick={() =>
                  setOpenMenu((prev) => (prev === 'dateRange' ? null : 'dateRange'))
                }
                className="flex w-full items-center justify-between rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-left text-[13px] text-[#22292f] hover:border-[#adb7c2]"
              >
                <span className="truncate">{dateRange}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7a8692]" />
              </button>

              {openMenu === 'dateRange' && (
                <div
                  role="listbox"
                  className="absolute left-0 z-30 mt-1 w-[184px] rounded-[4px] border border-[#cfd6dd] bg-white py-1 shadow-[0_6px_18px_rgba(16,24,40,0.14)]"
                >
                  {DATE_RANGE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      role="option"
                      aria-selected={dateRange === opt}
                      onClick={() => handleSelectDateRange(opt)}
                      className={`w-full px-3.5 py-2 text-left text-[13px] hover:bg-[#f2f6f9] ${
                        dateRange === opt
                          ? 'bg-[#eef4f8] font-medium text-[#22292f]'
                          : 'text-[#22292f]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="w-[120px]">
            <label
              htmlFor="cash-flow-from-date"
              className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              FROM
            </label>
            <div className="relative">
              <input
                id="cash-flow-from-date"
                type="text"
                data-testid="reports.cash-flow.input.from-date"
                value={displayFromDate}
                onChange={(e) => {
                  setCustomFromDate(e.target.value);
                  if (dateRange !== 'Custom') setDateRange('Custom');
                  setDateError(null);
                }}
                placeholder="MM/DD/YYYY"
                className={`w-full rounded-[3px] border py-2 pr-8 pl-3 text-[13px] focus:border-[#2974a6] focus:outline-none ${
                  dateRange === 'Custom'
                    ? 'border-[#cfd6dd] bg-white text-[#22292f]'
                    : 'border-[#dce1e6] bg-[#fafbfc] text-[#46535f]'
                }`}
              />
              <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
            </div>
          </div>

          <div className="w-[120px]">
            <label
              htmlFor="cash-flow-to-date"
              className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              TO
            </label>
            <div className="relative">
              <input
                id="cash-flow-to-date"
                type="text"
                data-testid="reports.cash-flow.input.to-date"
                value={displayToDate}
                onChange={(e) => {
                  setCustomToDate(e.target.value);
                  if (dateRange !== 'Custom') setDateRange('Custom');
                  setDateError(null);
                }}
                placeholder="MM/DD/YYYY"
                className={`w-full rounded-[3px] border py-2 pr-8 pl-3 text-[13px] focus:border-[#2974a6] focus:outline-none ${
                  dateRange === 'Custom'
                    ? 'border-[#cfd6dd] bg-white text-[#22292f]'
                    : 'border-[#dce1e6] bg-[#fafbfc] text-[#46535f]'
                }`}
              />
              <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
            </div>
          </div>
        </div>

        {dateError && (
          <div
            role="alert"
            data-testid="reports.cash-flow.error.date-range"
            className="mt-2.5 rounded-[3px] border border-[#f2c4c0] bg-[#fdf3f2] px-3 py-1.5 text-[12.5px] text-[#a93226]"
          >
            {dateError}
          </div>
        )}

        {/* Row 2: INTERVAL, ACCOUNTING BASIS, INCLUDE */}
        <div className="mt-4 flex flex-wrap items-end gap-5">
          <div className="w-[216px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              INTERVAL
            </label>
            <div className="relative">
              <button
                type="button"
                data-testid="reports.cash-flow.select.interval"
                onClick={() =>
                  setOpenMenu((prev) => (prev === 'interval' ? null : 'interval'))
                }
                className="flex w-full items-center justify-between rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-left text-[13px] text-[#22292f] hover:border-[#adb7c2]"
              >
                <span>{interval}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7a8692]" />
              </button>

              {openMenu === 'interval' && (
                <div
                  role="listbox"
                  className="absolute left-0 z-30 mt-1 w-[216px] rounded-[4px] border border-[#cfd6dd] bg-white py-1 shadow-[0_6px_18px_rgba(16,24,40,0.14)]"
                >
                  {INTERVAL_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      role="option"
                      aria-selected={interval === opt}
                      onClick={() => {
                        setInterval(opt);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-[13px] hover:bg-[#f2f6f9] ${
                        interval === opt
                          ? 'bg-[#eef4f8] font-medium text-[#22292f]'
                          : 'text-[#22292f]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="pb-1">
            <div className="mb-2 text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              ACCOUNTING BASIS
            </div>
            <div className="flex items-center gap-4 text-[13px] text-[#22292f]">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="cash-flow-basis"
                  data-testid="reports.cash-flow.radio.cash"
                  checked={basis === 'Cash'}
                  onChange={() => setBasis('Cash')}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Cash</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="cash-flow-basis"
                  data-testid="reports.cash-flow.radio.accrual"
                  checked={basis === 'Accrual'}
                  onChange={() => setBasis('Accrual')}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Accrual</span>
              </label>
            </div>
          </div>

          <div className="pb-1">
            <div className="mb-2 text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              INCLUDE
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#22292f]">
              <input
                type="checkbox"
                data-testid="reports.cash-flow.checkbox.show-net-income"
                checked={showNetIncomeDetails}
                onChange={(e) => setShowNetIncomeDetails(e.target.checked)}
                className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
              />
              <span>Show net income details</span>
            </label>
          </div>
        </div>
      </ReportFilterCard>

      {hasRun && result && ranSnapshot && (
        <div className="pdf-print-target">
          <div className="mx-auto max-w-[640px]">
            <ReportResultsCard>
              {!result.hasResults ? (
                <div className="px-6 py-8 text-center text-[13px] text-[#6d7985]">
                  No cash flow records match the selected criteria.
                </div>
              ) : (
                <div className="px-5 py-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[13px] font-semibold text-[#22292f]">
                        {result.propertyName}
                      </div>
                      <div className="text-[11.5px] text-[#5c6873]">
                        {result.fromDate} – {result.toDate} · {ranSnapshot.basis} basis ·{' '}
                        {ranSnapshot.unitSummary}
                      </div>
                    </div>
                    {isExtendedSandboxBreakdown && (
                      <span
                        data-testid="reports.cash-flow.badge.sandbox-only"
                        className="shrink-0 rounded-[3px] border border-[#cde0ee] bg-[#eef6fc] px-2 py-0.5 text-[10.5px] font-semibold tracking-wide text-[#1f5d87] uppercase"
                      >
                        Sandbox-only extended view
                      </span>
                    )}
                  </div>

                  {ranSnapshot.reportMessage && (
                    <div className="mb-3 rounded-[3px] border border-[#e2e7ec] bg-[#f8fafb] px-3 py-2 text-[12px] text-[#3f4a54]">
                      {ranSnapshot.reportMessage}
                    </div>
                  )}

                  <table
                    data-testid="reports.cash-flow.results.table"
                    className="w-full border-collapse text-[13px]"
                  >
                    <thead>
                      <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[#22292f]">
                        <th className="px-3 py-2.5 text-left font-medium" />
                        <th className="px-3 py-2.5 text-right font-semibold">
                          {result.periodLabel}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td colSpan={2} className="px-3 pt-4 pb-1.5 font-medium text-[#22292f]">
                          Operating activities
                        </td>
                      </tr>
                      <tr
                        data-testid="reports.cash-flow.results.row.net-income"
                        className="hover:bg-[#fafbfc]"
                      >
                        <td className="py-1.5 pr-3 pl-6 text-[#22292f]">Net Income</td>
                        <td className="px-3 py-1.5 text-right font-mono text-[#22292f]">
                          {formatCurrency(result.netIncome)}
                        </td>
                      </tr>

                      {ranSnapshot.showNetIncomeDetails && (
                        <>
                          <tr
                            data-testid="reports.cash-flow.results.row.cash-receipts"
                            className="text-[12.5px] text-[#46535f]"
                          >
                            <td className="py-1 pr-3 pl-9">Operating cash receipts</td>
                            <td className="px-3 py-1 text-right font-mono">
                              {formatCurrency(result.operatingCashReceipts)}
                            </td>
                          </tr>
                          <tr
                            data-testid="reports.cash-flow.results.row.cash-disbursements"
                            className="text-[12.5px] text-[#46535f]"
                          >
                            <td className="py-1 pr-3 pl-9">Operating cash disbursements</td>
                            <td className="px-3 py-1 text-right font-mono">
                              {formatCurrency(-result.operatingCashDisbursements)}
                            </td>
                          </tr>
                        </>
                      )}

                      {result.operatingAdjustments.map((adj) => (
                        <tr
                          key={adj.id}
                          data-testid={`reports.cash-flow.results.row.${adj.id}`}
                          className="text-[12.5px] text-[#3f4a54]"
                        >
                          <td className="py-1 pr-3 pl-6">{adj.label}</td>
                          <td className="px-3 py-1 text-right font-mono">
                            {formatCurrency(adj.amount)}
                          </td>
                        </tr>
                      ))}

                      <tr
                        data-testid="reports.cash-flow.results.row.net-cash-operating"
                        className="border-b border-[#e2e7ec]"
                      >
                        <td className="px-3 pt-1.5 pb-3 font-medium text-[#22292f]">
                          Net cash provided - Operating activities
                        </td>
                        <td className="px-3 pt-1.5 pb-3 text-right font-mono font-medium text-[#22292f]">
                          {formatCurrency(result.netCashOperating)}
                        </td>
                      </tr>

                      {result.investingActivities.length > 0 && (
                        <>
                          <tr>
                            <td colSpan={2} className="px-3 pt-3 pb-1 font-medium text-[#22292f]">
                              Investing activities
                            </td>
                          </tr>
                          {result.investingActivities.map((item) => (
                            <tr key={item.id}>
                              <td className="py-1 pr-3 pl-6 text-[#22292f]">{item.label}</td>
                              <td className="px-3 py-1 text-right font-mono text-[#22292f]">
                                {formatCurrency(item.amount)}
                              </td>
                            </tr>
                          ))}
                          <tr
                            data-testid="reports.cash-flow.results.row.net-cash-investing"
                            className="border-b border-[#e2e7ec]"
                          >
                            <td className="px-3 pt-1.5 pb-3 font-medium text-[#22292f]">
                              Net cash provided - Investing activities
                            </td>
                            <td className="px-3 pt-1.5 pb-3 text-right font-mono font-medium text-[#22292f]">
                              {formatCurrency(result.netCashInvesting)}
                            </td>
                          </tr>
                        </>
                      )}

                      {result.financingActivities.length > 0 && (
                        <>
                          <tr>
                            <td colSpan={2} className="px-3 pt-3 pb-1 font-medium text-[#22292f]">
                              Financing activities
                            </td>
                          </tr>
                          {result.financingActivities.map((item) => (
                            <tr key={item.id}>
                              <td className="py-1 pr-3 pl-6 text-[#22292f]">{item.label}</td>
                              <td className="px-3 py-1 text-right font-mono text-[#22292f]">
                                {formatCurrency(item.amount)}
                              </td>
                            </tr>
                          ))}
                          <tr
                            data-testid="reports.cash-flow.results.row.net-cash-financing"
                            className="border-b border-[#e2e7ec]"
                          >
                            <td className="px-3 pt-1.5 pb-3 font-medium text-[#22292f]">
                              Net cash provided - Financing activities
                            </td>
                            <td className="px-3 pt-1.5 pb-3 text-right font-mono font-medium text-[#22292f]">
                              {formatCurrency(result.netCashFinancing)}
                            </td>
                          </tr>
                        </>
                      )}

                      <tr data-testid="reports.cash-flow.results.row.net-increase">
                        <td className="px-3 pt-3 pb-1.5 font-medium text-[#22292f]">
                          Net increase (decrease) in cash
                        </td>
                        <td className="px-3 pt-3 pb-1.5 text-right font-mono font-medium text-[#22292f]">
                          {formatCurrency(result.netIncreaseInCash)}
                        </td>
                      </tr>
                      <tr data-testid="reports.cash-flow.results.row.cash-start">
                        <td className="px-3 py-1.5 text-[#22292f]">Cash as of period start</td>
                        <td className="px-3 py-1.5 text-right font-mono text-[#22292f]">
                          {formatCurrency(result.cashPeriodStart)}
                        </td>
                      </tr>
                      <tr data-testid="reports.cash-flow.results.row.cash-end">
                        <td className="px-3 pt-1.5 pb-3 font-semibold text-[#22292f]">
                          Cash as of period end
                        </td>
                        <td className="px-3 pt-1.5 pb-3 text-right font-mono font-semibold text-[#22292f]">
                          {formatCurrency(result.cashPeriodEnd)}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {Math.abs(result.undepositedFundsEnding) >= 0.005 && (
                    <div
                      data-testid="reports.cash-flow.note.undeposited-funds"
                      className="mt-3 rounded-[3px] border border-[#dce6ef] bg-[#f5f9fc] px-3 py-2 text-[12px] text-[#355166]"
                    >
                      Ending cash includes{' '}
                      <span className="font-mono font-semibold">
                        {formatCurrency(result.undepositedFundsEnding)}
                      </span>{' '}
                      in Undeposited Funds and{' '}
                      <span className="font-mono font-semibold">
                        {formatCurrency(result.bankCashEnding)}
                      </span>{' '}
                      in Bank Accounts. Recording a bank deposit reclassifies funds without
                      duplicating income.
                    </div>
                  )}
                </div>
              )}
            </ReportResultsCard>
          </div>
        </div>
      )}
    </div>
  );
};
