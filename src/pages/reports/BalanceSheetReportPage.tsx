import React, { useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { computeBalanceSheet, type BalanceSheetResult } from '../../utils/trainingAccounting';
import {
  ReportFilterCard,
  ReportPageHeader,
  type ReportExportFormat,
} from '../../components/domain/reports/ReportFilterCard';
import { ReportResultsCard } from '../../components/domain/reports/ReportResultsCard';
import { formatCurrency } from '../../utils/formatters';
import { exportFinancialReport, formatExportTimestamp } from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';

export const BalanceSheetReportPage: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const bankDeposits = useAppStore((s) => s.bankDeposits);
  const reportSettings = useAppStore((s) => s.reportSettings);
  const scenarioContext = useAppStore((s) => s.scenarioContext);

  const [propertyId, setPropertyId] = useState<string>('prop-sample');
  const [asOfDate, setAsOfDate] = useState<string>('11/30/2026');
  const [basis, setBasis] = useState<'Cash' | 'Accrual'>('Accrual');
  const [reportMessage, setReportMessage] = useState('');
  const [hasRun, setHasRun] = useState(false);
  const [result, setResult] = useState<BalanceSheetResult | null>(null);
  const [ranMeta, setRanMeta] = useState<{
    reportMessage: string;
    generatedAt: string;
  } | null>(null);

  const handleRunReport = () => {
    const computed = computeBalanceSheet(
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      { propertyId, asOfDate, basis },
      { bankAccounts, bankDeposits, scenarioContext }
    );
    setResult(computed);
    setRanMeta({
      reportMessage: reportMessage.trim(),
      generatedAt: formatExportTimestamp(),
    });
    setHasRun(true);
  };

  const handleExport = (format: ReportExportFormat) => {
    if (!result || !ranMeta) return;
    void exportFinancialReport(format, {
      fileBaseName: `balance-sheet-${result.basis.toLowerCase()}`,
      reportName: `Balance sheet (${result.basis} basis)`,
      companyHeader: resolveHeaderCompany(reportSettings),
      generatedAt: ranMeta.generatedAt,
      filters: [
        { label: 'Property', value: result.propertyLabel },
        { label: 'As Of Date', value: result.asOfDate },
        { label: 'Accounting Basis', value: result.basis },
      ],
      reportMessage: ranMeta.reportMessage,
      headers: ['Section', 'Account', 'Amount'],
      rows: [
        ...result.assets.map((a) => ['Assets', a.label, a.amount.toFixed(2)]),
        ['Assets', 'Total Assets', result.totalAssets.toFixed(2)],
        ...result.liabilities.map((l) => ['Liabilities', l.label, l.amount.toFixed(2)]),
        ['Liabilities', 'Total Liabilities', result.totalLiabilities.toFixed(2)],
        ...result.equity.map((e) => ['Equity', e.label, e.amount.toFixed(2)]),
        ['Equity', 'Total Equity', result.totalEquity.toFixed(2)],
      ],
      totalsRows: [
        ['Summary', 'Total Liabilities & Equity', result.totalLiabilitiesAndEquity.toFixed(2)],
      ],
    });
  };

  return (
    <div className="px-7 pt-6 pb-12" data-testid="reports.balance-sheet.page">
      <ReportPageHeader
        reportTitle="Balance sheet"
        subtitle="Assets, liabilities, and equity by property as of a specific date."
        breadcrumbTestId="reports.balance-sheet.header.breadcrumb"
        subtitleTestId="reports.balance-sheet.header.subtitle"
      />

      <ReportFilterCard
        reportMessage={reportMessage}
        onReportMessageChange={setReportMessage}
        onRunReport={handleRunReport}
        onExport={handleExport}
        hasResults={Boolean(hasRun && result)}
      >
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-[220px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              PROPERTIES OR COMPANY
            </label>
            <div className="relative">
              <select
                data-testid="reports.balance-sheet.select.property"
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value="all">All properties</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="w-[140px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              AS OF DATE
            </label>
            <div className="relative">
              <input
                type="text"
                data-testid="reports.balance-sheet.input.as-of"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="w-full rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              />
              <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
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
                  name="balance-sheet-basis"
                  data-testid="reports.balance-sheet.radio.cash"
                  checked={basis === 'Cash'}
                  onChange={() => setBasis('Cash')}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Cash</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="balance-sheet-basis"
                  data-testid="reports.balance-sheet.radio.accrual"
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
        <div className="mx-auto max-w-[680px]">
          <ReportResultsCard>
            <div className="px-6 py-5">
              <div className="mb-4 text-center">
                <h2 className="text-[16px] font-semibold text-[#22292f]">
                  {result.propertyLabel}
                </h2>
                <p className="text-[12.5px] text-[#5c6873]">
                  Balance sheet as of {result.asOfDate} ({result.basis} basis)
                </p>
              </div>

              <table
                data-testid="reports.balance-sheet.results.table"
                className="w-full border-collapse text-[13px]"
              >
                <thead>
                  <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[#22292f]">
                    <th className="px-3 py-2 text-left font-semibold">Account</th>
                    <th className="px-3 py-2 text-right font-semibold">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-[#fafbfc] font-semibold text-[#22292f]">
                    <td colSpan={2} className="px-3 pt-3 pb-1.5">
                      Assets
                    </td>
                  </tr>
                  {result.assets.map((item) => (
                    <tr key={item.label} className="border-b border-[#f0f3f6]">
                      <td className="py-2 pr-3 pl-6 text-[#22292f]">{item.label}</td>
                      <td className="px-3 py-2 text-right text-[#22292f]">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr
                    data-testid="reports.balance-sheet.row.total-assets"
                    className="border-b-2 border-[#22292f] bg-[#f4f6f8] font-semibold text-[#22292f]"
                  >
                    <td className="px-3 py-2.5">Total Assets</td>
                    <td className="px-3 py-2.5 text-right">{formatCurrency(result.totalAssets)}</td>
                  </tr>

                  <tr className="bg-[#fafbfc] font-semibold text-[#22292f]">
                    <td colSpan={2} className="px-3 pt-4 pb-1.5">
                      Liabilities
                    </td>
                  </tr>
                  {result.liabilities.map((item) => (
                    <tr key={item.label} className="border-b border-[#f0f3f6]">
                      <td className="py-2 pr-3 pl-6 text-[#22292f]">{item.label}</td>
                      <td className="px-3 py-2 text-right text-[#22292f]">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr
                    data-testid="reports.balance-sheet.row.total-liabilities"
                    className="border-b border-[#cfd6dd] bg-[#fafbfc] font-semibold text-[#22292f]"
                  >
                    <td className="px-3 py-2">Total Liabilities</td>
                    <td className="px-3 py-2 text-right">
                      {formatCurrency(result.totalLiabilities)}
                    </td>
                  </tr>

                  <tr className="bg-[#fafbfc] font-semibold text-[#22292f]">
                    <td colSpan={2} className="px-3 pt-4 pb-1.5">
                      Equity
                    </td>
                  </tr>
                  {result.equity.map((item) => (
                    <tr key={item.label} className="border-b border-[#f0f3f6]">
                      <td className="py-2 pr-3 pl-6 text-[#22292f]">{item.label}</td>
                      <td className="px-3 py-2 text-right text-[#22292f]">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-b border-[#cfd6dd] bg-[#fafbfc] font-semibold text-[#22292f]">
                    <td className="px-3 py-2">Total Equity</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(result.totalEquity)}</td>
                  </tr>

                  <tr
                    data-testid="reports.balance-sheet.row.total-liabilities-equity"
                    className="border-b-2 border-[#22292f] bg-[#eef5fa] font-semibold text-[#22292f]"
                  >
                    <td className="px-3 py-2.5">Total Liabilities &amp; Equity</td>
                    <td className="px-3 py-2.5 text-right">
                      {formatCurrency(result.totalLiabilitiesAndEquity)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {!result.isBalanced && (
                <div
                  role="alert"
                  data-testid="reports.balance-sheet.out-of-balance-alert"
                  className="mt-3 rounded-[3px] border border-[#e3a7a3] bg-[#fdeeed] px-3 py-2 text-[12px] text-[#a32c20]"
                >
                  Out of balance by {formatCurrency(result.outOfBalanceAmount)} (Assets do not equal
                  Liabilities + Equity). Inspect journal entries.
                </div>
              )}

              <div className="mt-3 text-[12px] text-[#5c6873]">
                Live training balances as of {result.asOfDate}: Tenant AR{' '}
                <strong>{formatCurrency(result.liveAccountsReceivable)}</strong> · Unpaid Vendor
                Bills AP <strong>{formatCurrency(result.liveAccountsPayable)}</strong>
              </div>
            </div>
          </ReportResultsCard>
        </div>
      )}
    </div>
  );
};
