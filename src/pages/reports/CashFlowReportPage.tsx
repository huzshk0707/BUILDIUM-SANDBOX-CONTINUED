import React, { useEffect, useRef, useState } from 'react';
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
import { downloadCsvReport, downloadExcelHtmlReport } from '../../utils/reportExport';
import { downloadBinaryFile, generatePdfBytes } from '../../utils/pdfZipGenerator';

const DATE_RANGE_OPTIONS: CashFlowDateRangeOption[] = [
  'Year to Date',
  'Current Month',
  'Current Quarter',
  'Current Year',
  'Last Month',
  'Last Quarter',
];

const INTERVAL_OPTIONS: CashFlowIntervalOption[] = ['Month', 'Quarter', 'Year', 'None'];

export const CashFlowReportPage: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const cashFlowRecords = useAppStore((s) => s.cashFlowRecords);
  const reportSettings = useAppStore((s) => s.reportSettings);

  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [selectedUnits, setSelectedUnits] = useState<string[]>([
    'property-level',
    'unit-a',
    'unit-b',
    'unit-training-05',
  ]);
  const [dateRange, setDateRange] = useState<CashFlowDateRangeOption>('Year to Date');
  const [interval, setInterval] = useState<CashFlowIntervalOption>('Quarter');
  const [basis, setBasis] = useState<'Cash' | 'Accrual'>('Cash');
  const [showNetIncomeDetails, setShowNetIncomeDetails] = useState(false);
  const [reportMessage, setReportMessage] = useState('');

  const [openMenu, setOpenMenu] = useState<
    null | 'property' | 'unit' | 'dateRange' | 'interval'
  >(null);
  const [unitSearch, setUnitSearch] = useState('');

  const [hasRun, setHasRun] = useState(false);
  const [result, setResult] = useState<LiveCashFlowReportResult | null>(null);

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

  const resolvedRange = resolveDateRange(dateRange);

  const propertyLabel =
    propertyFilter === 'all'
      ? 'All'
      : propertyFilter === 'owner-hidden'
        ? 'Owner hidden'
        : properties.find((p) => p.id === propertyFilter)?.name ?? 'Sample property';

  const unitOptions = [
    { id: 'property-level', label: 'Property Level' },
    { id: 'unit-a', label: 'Unit A' },
    { id: 'unit-b', label: 'Unit B' },
    { id: 'unit-training-05', label: 'TRAINING-05' },
  ];

  const filteredUnitOptions = unitOptions.filter((u) =>
    u.label.toLowerCase().includes(unitSearch.trim().toLowerCase())
  );

  const unitTriggerLabel =
    selectedUnits.length === 0
      ? 'Select...'
      : selectedUnits.length === unitOptions.length
        ? `All (${unitOptions.length})`
        : `${
            unitOptions.find((u) => u.id === selectedUnits[0])?.label ?? 'Unit'
          } (${selectedUnits.length})`;

  const handleRunReport = () => {
    const computed = computeLiveCashFlowStatement(
      cashFlowRecords,
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      {
        propertyId: propertyFilter === 'owner-hidden' ? 'prop-sample' : propertyFilter,
        unitIds: selectedUnits,
        dateRange,
        interval,
        basis,
      }
    );
    setResult(computed);
    setHasRun(true);
  };

  const handleExport = (format: ReportExportFormat) => {
    if (!result || !result.hasResults) return;
    const headers = ['Line Item', result.periodLabel];
    const rows = [
      ['Net Income', result.netIncome.toFixed(2)],
      ['Net cash provided - Operating activities', result.netCashOperating.toFixed(2)],
      ['Net increase (decrease) in cash', result.netIncreaseInCash.toFixed(2)],
      ['Cash as of period start', result.cashPeriodStart.toFixed(2)],
      ['Cash as of period end', result.cashPeriodEnd.toFixed(2)],
    ];
    if (format === 'csv') {
      downloadCsvReport('cash-flow-statement.csv', headers, rows);
    } else if (format === 'excel') {
      downloadExcelHtmlReport('cash-flow-statement.xlsx', 'Cash Flow Statement', headers, rows);
    } else {
      const bytes = generatePdfBytes([
        {
          title: 'Cash flow statement',
          subtitle: `${result.propertyName} | ${result.fromDate} - ${result.toDate} | ${basis} basis`,
          headerCompany: reportSettings.accountName || 'Buildium Training Sandbox',
          lines: rows.map(([label, val]) => `${label}: $${val}`),
        },
      ]);
      downloadBinaryFile(bytes, 'cash-flow-statement.pdf', 'application/pdf');
    }
  };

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
                    RENTAL OWNERS
                  </div>
                  <button
                    type="button"
                    role="option"
                    aria-selected={propertyFilter === 'owner-hidden'}
                    onClick={() => {
                      setPropertyFilter('owner-hidden');
                      setOpenMenu(null);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-[13px] hover:bg-[#f2f6f9] ${
                      propertyFilter === 'owner-hidden' ? 'bg-[#eef4f8] font-medium' : ''
                    }`}
                  >
                    Owner hidden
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
                  className="absolute left-0 z-30 mt-1 w-[240px] rounded-[4px] border border-[#cfd6dd] bg-white shadow-[0_6px_18px_rgba(16,24,40,0.14)]"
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
                          <span>{u.label}</span>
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
                      onClick={() => {
                        setDateRange(opt);
                        setOpenMenu(null);
                      }}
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

          <div className="w-[116px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              FROM
            </label>
            <div className="relative">
              <input
                type="text"
                data-testid="reports.cash-flow.input.from-date"
                value={resolvedRange.fromDate}
                disabled
                readOnly
                className="w-full rounded-[3px] border border-[#dce1e6] bg-[#f4f6f8] py-2 pr-8 pl-3 text-[13px] text-[#8a96a3]"
              />
              <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#a0acb8]" />
            </div>
          </div>

          <div className="w-[116px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              TO
            </label>
            <div className="relative">
              <input
                type="text"
                data-testid="reports.cash-flow.input.to-date"
                value={resolvedRange.toDate}
                disabled
                readOnly
                className="w-full rounded-[3px] border border-[#dce1e6] bg-[#f4f6f8] py-2 pr-8 pl-3 text-[13px] text-[#8a96a3]"
              />
              <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#a0acb8]" />
            </div>
          </div>
        </div>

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

      {hasRun && result && (
        <div className="pdf-print-target">
          <div className="mx-auto max-w-[560px]">
            <ReportResultsCard>
              {!result.hasResults ? (
                <div className="px-6 py-8 text-center text-[13px] text-[#6d7985]">
                  No cash flow records match the selected criteria.
                </div>
              ) : (
                <div className="px-5 py-5">
                  <div className="mb-3 text-[12.5px] font-medium text-[#22292f]">
                    {result.propertyName}
                  </div>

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
                        className="cursor-pointer hover:bg-[#fafbfc]"
                      >
                        <td className="py-1.5 pr-3 pl-6 text-[#22292f]">Net Income</td>
                        <td className="px-3 py-1.5 text-right text-[#22292f]">
                          {formatCurrency(result.netIncome)}
                        </td>
                      </tr>
                      <tr
                        data-testid="reports.cash-flow.results.row.net-cash-operating"
                        className="border-b border-[#e2e7ec]"
                      >
                        <td className="px-3 pt-1.5 pb-3 font-medium text-[#22292f]">
                          Net cash provided - Operating activities
                        </td>
                        <td className="px-3 pt-1.5 pb-3 text-right font-medium text-[#22292f]">
                          {formatCurrency(result.netCashOperating)}
                        </td>
                      </tr>
                      <tr data-testid="reports.cash-flow.results.row.net-increase">
                        <td className="px-3 pt-3 pb-1.5 font-medium text-[#22292f]">
                          Net increase (decrease) in cash
                        </td>
                        <td className="px-3 pt-3 pb-1.5 text-right font-medium text-[#22292f]">
                          {formatCurrency(result.netIncreaseInCash)}
                        </td>
                      </tr>
                      <tr data-testid="reports.cash-flow.results.row.cash-start">
                        <td className="px-3 py-1.5 text-[#22292f]">Cash as of period start</td>
                        <td className="px-3 py-1.5 text-right text-[#22292f]">
                          {formatCurrency(result.cashPeriodStart)}
                        </td>
                      </tr>
                      <tr data-testid="reports.cash-flow.results.row.cash-end">
                        <td className="px-3 pt-1.5 pb-3 font-semibold text-[#22292f]">
                          Cash as of period end
                        </td>
                        <td className="px-3 pt-1.5 pb-3 text-right font-semibold text-[#22292f]">
                          {formatCurrency(result.cashPeriodEnd)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </ReportResultsCard>
          </div>
        </div>
      )}
    </div>
  );
};
