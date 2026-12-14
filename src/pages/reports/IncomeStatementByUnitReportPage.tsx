import React, { useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  computeIncomeStatementByUnit,
  type IncomeStatementByUnitResult,
} from '../../utils/trainingAccounting';
import {
  ReportFilterCard,
  ReportPageHeader,
  type ReportExportFormat,
} from '../../components/domain/reports/ReportFilterCard';
import { ReportResultsCard } from '../../components/domain/reports/ReportResultsCard';
import { formatCurrency } from '../../utils/formatters';
import { exportFinancialReport, formatExportTimestamp } from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';

export const IncomeStatementByUnitReportPage: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const reportSettings = useAppStore((s) => s.reportSettings);
  const scenarioContext = useAppStore((s) => s.scenarioContext);

  const [propertyId, setPropertyId] = useState<string>('prop-sample');
  const [unitFilter, setUnitFilter] = useState<string>('property-level');
  const [accountFilter, setAccountFilter] = useState<string>('repairs');
  const [fromDate, setFromDate] = useState<string>('11/1/2026');
  const [toDate, setToDate] = useState<string>('11/30/2026');
  const [basis, setBasis] = useState<'Cash' | 'Accrual'>('Cash');
  const [reportMessage, setReportMessage] = useState('');
  const [hasRun, setHasRun] = useState(false);
  const [result, setResult] = useState<IncomeStatementByUnitResult | null>(null);
  const [ranMeta, setRanMeta] = useState<{
    unitFilterLabel: string;
    accountFilterLabel: string;
    reportMessage: string;
    generatedAt: string;
  } | null>(null);

  const handleRunReport = () => {
    const computed = computeIncomeStatementByUnit(
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      {
        propertyId,
        unitIds: unitFilter === 'all' ? undefined : [unitFilter],
        accountIds: accountFilter === 'all' ? undefined : [accountFilter],
        fromDate,
        toDate,
        basis,
      },
      { scenarioContext }
    );
    const frozenUnitLabel =
      unitFilter === 'all'
        ? 'All units'
        : unitFilter === 'property-level'
          ? 'Property Level'
          : units.find((u) => u.id === unitFilter)?.label ?? unitFilter;
    setResult(computed);
    setRanMeta({
      unitFilterLabel: frozenUnitLabel,
      accountFilterLabel: accountFilter === 'all' ? 'All accounts' : accountFilter,
      reportMessage: reportMessage.trim(),
      generatedAt: formatExportTimestamp(),
    });
    setHasRun(true);
  };

  const handleExport = (format: ReportExportFormat) => {
    if (!result || !ranMeta) return;
    void exportFinancialReport(format, {
      fileBaseName: `income-statement-by-unit-${result.basis.toLowerCase()}`,
      reportName: `Income statement by unit (${result.basis} basis)`,
      companyHeader: resolveHeaderCompany(reportSettings),
      generatedAt: ranMeta.generatedAt,
      filters: [
        { label: 'Property', value: result.propertyLabel },
        { label: 'Unit Filter', value: ranMeta.unitFilterLabel },
        { label: 'Account Filter', value: ranMeta.accountFilterLabel },
        { label: 'Period', value: `${result.fromDate} - ${result.toDate}` },
        { label: 'Accounting Basis', value: result.basis },
      ],
      reportMessage: ranMeta.reportMessage,
      headers: ['Account', ...result.columns.map((c) => c.unitLabel), 'Total'],
      rows: result.accountRows.map((r) => [
        r.accountName,
        ...result.columns.map((c) => (r.valuesByUnit[c.unitId] ?? 0).toFixed(2)),
        r.rowTotal.toFixed(2),
      ]),
      totalsRows: [
        [
          'Net Income',
          ...result.columns.map((c) => c.netIncome.toFixed(2)),
          result.grandNetIncome.toFixed(2),
        ],
      ],
    });
  };

  return (
    <div className="px-7 pt-6 pb-12" data-testid="reports.income-by-unit.page">
      <ReportPageHeader
        reportTitle="Income statement by unit"
        subtitle="Income and expenses broken down by unit or property level for a specified time frame."
        breadcrumbTestId="reports.income-by-unit.header.breadcrumb"
        subtitleTestId="reports.income-by-unit.header.subtitle"
      />

      <ReportFilterCard
        reportMessage={reportMessage}
        onReportMessageChange={setReportMessage}
        onRunReport={handleRunReport}
        onExport={handleExport}
        hasResults={Boolean(hasRun && result)}
      >
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-[200px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              PROPERTIES OR COMPANY
            </label>
            <div className="relative">
              <select
                data-testid="reports.income-by-unit.select.property"
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f]"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="w-[170px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              UNIT
            </label>
            <div className="relative">
              <select
                data-testid="reports.income-by-unit.select.unit"
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f]"
              >
                <option value="all">All units</option>
                <option value="property-level">Property Level</option>
                {units
                  .filter((u) => u.propertyId === propertyId)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="w-[170px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              ACCOUNTS
            </label>
            <div className="relative">
              <select
                data-testid="reports.income-by-unit.select.account"
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f]"
              >
                <option value="all">All accounts</option>
                <option value="repairs">Repairs</option>
                <option value="rent-income">Rent Income</option>
                <option value="supplies">Supplies</option>
                <option value="legal">Legal and Other Professional Fees</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="w-[120px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              FROM
            </label>
            <div className="relative">
              <input
                type="text"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-7 pl-3 text-[13px] text-[#22292f]"
              />
              <Calendar className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
            </div>
          </div>

          <div className="w-[120px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              TO
            </label>
            <div className="relative">
              <input
                type="text"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-7 pl-3 text-[13px] text-[#22292f]"
              />
              <Calendar className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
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
                  name="unit-basis"
                  data-testid="reports.income-by-unit.radio.cash"
                  checked={basis === 'Cash'}
                  onChange={() => setBasis('Cash')}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Cash</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="unit-basis"
                  data-testid="reports.income-by-unit.radio.accrual"
                  checked={basis === 'Accrual'}
                  onChange={() => setBasis('Accrual')}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Accrual</span>
              </label>
            </div>
          </div>
        </div>
      </ReportFilterCard>

      {hasRun && result && (
        <ReportResultsCard>
          <div className="px-6 py-5">
            <h2 className="mb-3 text-[15px] font-semibold text-[#22292f]">
              {result.propertyLabel} — Income statement by unit ({result.basis} basis,{' '}
              {result.fromDate} – {result.toDate})
            </h2>

            <div className="overflow-x-auto">
              <table
                data-testid="reports.income-by-unit.results.table"
                className="w-full border-collapse text-[13px]"
              >
                <thead>
                  <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[11.5px] font-semibold text-[#22292f]">
                    <th className="px-3 py-2.5 text-left">Account</th>
                    {result.columns.map((c) => (
                      <th key={c.unitId} className="px-3 py-2.5 text-right">
                        {c.unitLabel}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {result.accountRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={result.columns.length + 2}
                        className="px-4 py-6 text-center text-[#6d7985]"
                      >
                        No matching account activity in this period.
                      </td>
                    </tr>
                  ) : (
                    result.accountRows.map((row) => (
                      <tr key={row.accountName} className="border-b border-[#ebeff2]">
                        <td className="px-3 py-2.5 text-[#22292f]">{row.accountName}</td>
                        {result.columns.map((c) => (
                          <td key={c.unitId} className="px-3 py-2.5 text-right text-[#22292f]">
                            {formatCurrency(row.valuesByUnit[c.unitId] ?? 0)}
                          </td>
                        ))}
                        <td className="px-3 py-2.5 text-right font-medium text-[#22292f]">
                          {formatCurrency(row.rowTotal)}
                        </td>
                      </tr>
                    ))
                  )}
                  <tr
                    data-testid="reports.income-by-unit.row.total-expense"
                    className="border-b border-[#dce1e6] bg-[#fafbfc] font-semibold text-[#22292f]"
                  >
                    <td className="px-3 py-2.5">Total Expense</td>
                    {result.columns.map((c) => (
                      <td key={c.unitId} className="px-3 py-2.5 text-right">
                        {formatCurrency(c.expenseTotal)}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-right">
                      {formatCurrency(result.grandExpense)}
                    </td>
                  </tr>
                  <tr
                    data-testid="reports.income-by-unit.row.net-income"
                    className="border-b-2 border-[#22292f] bg-[#eef5fa] font-semibold text-[#22292f]"
                  >
                    <td className="px-3 py-2.5">Net Income</td>
                    {result.columns.map((c) => (
                      <td key={c.unitId} className="px-3 py-2.5 text-right">
                        {formatCurrency(c.netIncome)}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-right">
                      {formatCurrency(result.grandNetIncome)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </ReportResultsCard>
      )}
    </div>
  );
};
