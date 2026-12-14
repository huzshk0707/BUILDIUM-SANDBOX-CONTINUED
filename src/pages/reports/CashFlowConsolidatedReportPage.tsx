import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  resolveDateRange,
  type CashFlowDateRangeOption,
} from '../../utils/reportComputations';
import { computeLiveCashFlowStatement } from '../../utils/trainingAccounting';
import {
  ReportFilterCard,
  ReportPageHeader,
  type ReportExportFormat,
} from '../../components/domain/reports/ReportFilterCard';
import { ReportResultsCard } from '../../components/domain/reports/ReportResultsCard';
import { formatCurrency } from '../../utils/formatters';
import { exportFinancialReport, formatExportTimestamp } from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';
import { isValidUsDate, parseUsDate } from '../../utils/ledger';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const DATE_RANGE_OPTIONS: CashFlowDateRangeOption[] = [
  'Year to Date',
  'Current Month',
  'Current Quarter',
  'Current Year',
  'Last Month',
  'Last Quarter',
  'Custom',
];

interface ConsolidatedPropertyCashFlowRow {
  propertyId: string;
  propertyName: string;
  netIncome: number;
  netCashOperating: number;
  netCashFinancing: number;
  netIncreaseInCash: number;
  cashPeriodStart: number;
  cashPeriodEnd: number;
}

interface ConsolidatedCashFlowResult {
  periodLabel: string;
  dateRange: CashFlowDateRangeOption;
  fromDate: string;
  toDate: string;
  basis: 'Cash' | 'Accrual';
  reportMessage: string;
  generatedAt: string;
  rows: ConsolidatedPropertyCashFlowRow[];
  totals: {
    netIncome: number;
    netCashOperating: number;
    netCashFinancing: number;
    netIncreaseInCash: number;
    cashPeriodStart: number;
    cashPeriodEnd: number;
  };
}

export const CashFlowConsolidatedReportPage: React.FC = () => {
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

  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>(() =>
    properties.map((p) => p.id)
  );
  const [dateRange, setDateRange] = useState<CashFlowDateRangeOption>('Last Month');
  const initialRange = resolveDateRange('Last Month');
  const [customFromDate, setCustomFromDate] = useState(initialRange.fromDate);
  const [customToDate, setCustomToDate] = useState(initialRange.toDate);
  const [dateError, setDateError] = useState<string | null>(null);
  const [basis, setBasis] = useState<'Cash' | 'Accrual'>('Cash');
  const [reportMessage, setReportMessage] = useState('');
  const [hasRun, setHasRun] = useState(false);
  const [result, setResult] = useState<ConsolidatedCashFlowResult | null>(null);

  const toggleProperty = (id: string) => {
    setSelectedPropertyIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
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

    const resolved = resolveDateRange(dateRange, undefined, customFromDate, customToDate);
    const activeIds =
      selectedPropertyIds.length > 0 ? selectedPropertyIds : properties.map((p) => p.id);

    const rows: ConsolidatedPropertyCashFlowRow[] = activeIds.map((pid) => {
      const prop = properties.find((p) => p.id === pid);
      const computed = computeLiveCashFlowStatement(
        cashFlowRecords,
        properties,
        units,
        leases,
        vendorBills,
        vendors,
        bankTransactions,
        {
          propertyId: pid,
          unitIds: [],
          dateRange,
          interval: 'Month',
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
      return {
        propertyId: pid,
        propertyName: prop?.name ?? computed.propertyName,
        netIncome: round2(computed.netIncome),
        netCashOperating: round2(computed.netCashOperating),
        netCashFinancing: round2(computed.netCashFinancing),
        netIncreaseInCash: round2(computed.netIncreaseInCash),
        cashPeriodStart: round2(computed.cashPeriodStart),
        cashPeriodEnd: round2(computed.cashPeriodEnd),
      };
    });

    const totals = {
      netIncome: round2(rows.reduce((s, r) => s + r.netIncome, 0)),
      netCashOperating: round2(rows.reduce((s, r) => s + r.netCashOperating, 0)),
      netCashFinancing: round2(rows.reduce((s, r) => s + r.netCashFinancing, 0)),
      netIncreaseInCash: round2(rows.reduce((s, r) => s + r.netIncreaseInCash, 0)),
      cashPeriodStart: round2(rows.reduce((s, r) => s + r.cashPeriodStart, 0)),
      cashPeriodEnd: round2(rows.reduce((s, r) => s + r.cashPeriodEnd, 0)),
    };

    setResult({
      periodLabel: resolved.periodLabel,
      dateRange,
      fromDate: resolved.fromDate,
      toDate: resolved.toDate,
      basis,
      reportMessage: reportMessage.trim(),
      generatedAt: formatExportTimestamp(),
      rows,
      totals,
    });
    setHasRun(true);
  };

  const handleExport = (format: ReportExportFormat) => {
    if (!result) return;
    void exportFinancialReport(format, {
      fileBaseName: `cash-flow-consolidated-${result.basis.toLowerCase()}`,
      reportName: `Cash flow statement consolidated (${result.basis} basis)`,
      companyHeader: resolveHeaderCompany(reportSettings),
      generatedAt: result.generatedAt,
      filters: [
        { label: 'Properties', value: `${result.rows.length} selected` },
        {
          label: 'Date Range',
          value: `${result.dateRange} (${result.fromDate} - ${result.toDate})`,
        },
        { label: 'Accounting Basis', value: result.basis },
      ],
      reportMessage: result.reportMessage,
      headers: [
        'Property',
        'Net Income',
        'Net Cash Operating',
        'Net Increase in Cash',
        'Beginning Cash',
        'Ending Cash',
      ],
      rows: result.rows.map((r) => [
        r.propertyName,
        r.netIncome.toFixed(2),
        r.netCashOperating.toFixed(2),
        r.netIncreaseInCash.toFixed(2),
        r.cashPeriodStart.toFixed(2),
        r.cashPeriodEnd.toFixed(2),
      ]),
      totalsRows: [
        [
          'Consolidated Total',
          result.totals.netIncome.toFixed(2),
          result.totals.netCashOperating.toFixed(2),
          result.totals.netIncreaseInCash.toFixed(2),
          result.totals.cashPeriodStart.toFixed(2),
          result.totals.cashPeriodEnd.toFixed(2),
        ],
      ],
    });
  };

  const resolvedPreview = resolveDateRange(dateRange, undefined, customFromDate, customToDate);

  return (
    <div className="px-7 pt-6 pb-12" data-testid="reports.cash-flow-consolidated.page">
      <div className="mb-1 flex items-center justify-between gap-2">
        <ReportPageHeader
          reportTitle="Cash flow statement consolidated"
          subtitle="Sandbox-only multi-property consolidated cash flow totals across selected properties."
          breadcrumbTestId="reports.cash-flow-consolidated.header.breadcrumb"
          subtitleTestId="reports.cash-flow-consolidated.header.subtitle"
        />
        <span className="shrink-0 rounded-[3px] border border-[#cde0ee] bg-[#eef6fc] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#1f5d87] uppercase">
          Sandbox-only
        </span>
      </div>

      <ReportFilterCard
        reportMessage={reportMessage}
        onReportMessageChange={setReportMessage}
        onRunReport={handleRunReport}
        onExport={handleExport}
        hasResults={Boolean(hasRun && result && result.rows.length > 0)}
      >
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              PROPERTIES TO CONSOLIDATE
            </div>
            <div className="flex flex-wrap gap-3">
              {properties.map((p) => (
                <label
                  key={p.id}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#dce1e6] bg-[#fafbfc] px-2.5 py-1.5 text-[12.5px] text-[#22292f]"
                >
                  <input
                    type="checkbox"
                    checked={selectedPropertyIds.includes(p.id)}
                    onChange={() => toggleProperty(p.id)}
                    className="h-3.5 w-3.5 accent-[#539e63]"
                  />
                  <span>{p.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div className="w-[180px]">
              <label
                htmlFor="cf-cons-range"
                className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
              >
                DATE RANGE
              </label>
              <div className="relative">
                <select
                  id="cf-cons-range"
                  data-testid="reports.cash-flow-consolidated.select.date-range"
                  value={dateRange}
                  onChange={(e) => {
                    const next = e.target.value as CashFlowDateRangeOption;
                    if (next !== 'Custom') {
                      const r = resolveDateRange(next);
                      setCustomFromDate(r.fromDate);
                      setCustomToDate(r.toDate);
                    }
                    setDateRange(next);
                    setDateError(null);
                  }}
                  className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f]"
                >
                  {DATE_RANGE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
              </div>
            </div>

            <div className="w-[120px]">
              <label
                htmlFor="cf-cons-from"
                className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
              >
                FROM
              </label>
              <input
                id="cf-cons-from"
                type="text"
                value={dateRange === 'Custom' ? customFromDate : resolvedPreview.fromDate}
                onChange={(e) => {
                  setCustomFromDate(e.target.value);
                  if (dateRange !== 'Custom') setDateRange('Custom');
                  setDateError(null);
                }}
                className="w-full rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-[13px] text-[#22292f]"
              />
            </div>

            <div className="w-[120px]">
              <label
                htmlFor="cf-cons-to"
                className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
              >
                TO
              </label>
              <input
                id="cf-cons-to"
                type="text"
                value={dateRange === 'Custom' ? customToDate : resolvedPreview.toDate}
                onChange={(e) => {
                  setCustomToDate(e.target.value);
                  if (dateRange !== 'Custom') setDateRange('Custom');
                  setDateError(null);
                }}
                className="w-full rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-[13px] text-[#22292f]"
              />
            </div>

            <div className="w-[160px]">
              <label
                htmlFor="cf-cons-basis"
                className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
              >
                ACCOUNTING BASIS
              </label>
              <div className="relative">
                <select
                  id="cf-cons-basis"
                  data-testid="reports.cash-flow-consolidated.select.basis"
                  value={basis}
                  onChange={(e) => setBasis(e.target.value as 'Cash' | 'Accrual')}
                  className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f]"
                >
                  <option value="Cash">Cash</option>
                  <option value="Accrual">Accrual</option>
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
              </div>
            </div>
          </div>

          {dateError && (
            <div
              role="alert"
              className="rounded-[3px] border border-[#f2c4c0] bg-[#fdf3f2] px-3 py-1.5 text-[12.5px] text-[#a93226]"
            >
              {dateError}
            </div>
          )}
        </div>
      </ReportFilterCard>

      {hasRun && result && (
        <ReportResultsCard>
          <div className="border-b border-[#ebeff2] px-4 py-3">
            <div className="text-[14px] font-semibold text-[#22292f]">
              Consolidated Cash Flow ({result.periodLabel} · {result.basis} basis)
            </div>
            <div className="text-[12px] text-[#5c6873]">
              {result.fromDate} – {result.toDate}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table
              data-testid="reports.cash-flow-consolidated.table"
              className="w-full border-collapse text-left text-[13px]"
            >
              <thead>
                <tr className="border-b border-[#dce1e6] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#46535f] uppercase">
                  <th className="px-4 py-2.5">Property</th>
                  <th className="px-4 py-2.5 text-right">Net Income</th>
                  <th className="px-4 py-2.5 text-right">Operating Cash Flow</th>
                  <th className="px-4 py-2.5 text-right">Net Increase in Cash</th>
                  <th className="px-4 py-2.5 text-right">Beginning Cash</th>
                  <th className="px-4 py-2.5 text-right">Ending Cash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1f4]">
                {result.rows.map((row) => (
                  <tr key={row.propertyId}>
                    <td className="px-4 py-2.5 font-medium text-[#22292f]">
                      {row.propertyName}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {formatCurrency(row.netIncome)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {formatCurrency(row.netCashOperating)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {formatCurrency(row.netIncreaseInCash)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {formatCurrency(row.cashPeriodStart)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#22292f]">
                      {formatCurrency(row.cashPeriodEnd)}
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 border-[#cfd6dd] bg-[#f4f6f8] font-semibold text-[#22292f]">
                  <td className="px-4 py-2.5">Consolidated Total</td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {formatCurrency(result.totals.netIncome)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {formatCurrency(result.totals.netCashOperating)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {formatCurrency(result.totals.netIncreaseInCash)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {formatCurrency(result.totals.cashPeriodStart)}
                  </td>
                  <td
                    data-testid="reports.cash-flow-consolidated.total.ending-cash"
                    className="px-4 py-2.5 text-right font-mono"
                  >
                    {formatCurrency(result.totals.cashPeriodEnd)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </ReportResultsCard>
      )}
    </div>
  );
};
