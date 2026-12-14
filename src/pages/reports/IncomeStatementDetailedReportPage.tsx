import React, { useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  computeIncomeStatementDetailed,
  type IncomeStatementDetailedResult,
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

export const IncomeStatementDetailedReportPage: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const reportSettings = useAppStore((s) => s.reportSettings);

  const [propertyId, setPropertyId] = useState<string>('prop-sample');
  const [fromDate, setFromDate] = useState<string>('11/1/2026');
  const [toDate, setToDate] = useState<string>('11/30/2026');
  const [basis, setBasis] = useState<'Cash' | 'Accrual'>('Cash');
  const [reportMessage, setReportMessage] = useState('');
  const [hasRun, setHasRun] = useState(false);
  const [result, setResult] = useState<IncomeStatementDetailedResult | null>(null);

  const handleRunReport = () => {
    const computed = computeIncomeStatementDetailed(
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      {
        propertyId,
        fromDate,
        toDate,
        basis,
      }
    );
    setResult(computed);
    setHasRun(true);
  };

  const handleExport = (format: ReportExportFormat) => {
    if (!result) return;
    const headers = ['Section', 'Account', 'Date', 'Unit', 'Payer/Payee', 'Memo', 'Amount'];
    const allLines = [
      ...result.incomeGroups.flatMap((g) => g.lines),
      ...result.expenseGroups.flatMap((g) => g.lines),
    ];
    const rows = allLines.map((l) => [
      l.section === 'income' ? 'Income' : 'Expense',
      l.accountName,
      l.date,
      l.unitLabel,
      l.payerOrPayee,
      l.memo,
      l.amount.toFixed(2),
    ]);
    rows.push(['Summary', 'Total Income', '', '', '', '', result.totalIncome.toFixed(2)]);
    rows.push(['Summary', 'Total Expense', '', '', '', '', result.totalExpense.toFixed(2)]);
    rows.push(['Summary', 'Net Income', '', '', '', '', result.netIncome.toFixed(2)]);

    if (format === 'csv') {
      downloadCsvReport(`income-statement-detailed-${basis.toLowerCase()}.csv`, headers, rows);
    } else if (format === 'excel') {
      downloadExcelHtmlReport(
        `income-statement-detailed-${basis.toLowerCase()}.xlsx`,
        `Income Statement Detailed (${basis})`,
        headers,
        rows
      );
    } else {
      const pdfBytes = generatePdfBytes([
        {
          title: `Income statement detailed (${basis} basis)`,
          subtitle: `${result.propertyLabel} | ${result.fromDate} - ${result.toDate}`,
          headerCompany: reportSettings.accountName || 'Buildium Training Sandbox',
          lines: [
            ...allLines.map(
              (l) =>
                `${l.date} | ${l.accountName} | ${l.unitLabel} | ${l.memo} | ${formatCurrency(l.amount)}`
            ),
            '',
            `Total Income: ${formatCurrency(result.totalIncome)}`,
            `Total Expense: ${formatCurrency(result.totalExpense)}`,
            `Net Income: ${formatCurrency(result.netIncome)}`,
          ],
        },
      ]);
      downloadBinaryFile(
        pdfBytes,
        `income-statement-detailed-${basis.toLowerCase()}.pdf`,
        'application/pdf'
      );
    }
  };

  return (
    <div className="px-7 pt-6 pb-12" data-testid="reports.income-detailed.page">
      <ReportPageHeader
        reportTitle="Income statement detailed"
        subtitle="Income and expense transaction details by property for a specified time frame."
        breadcrumbTestId="reports.income-detailed.header.breadcrumb"
        subtitleTestId="reports.income-detailed.header.subtitle"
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
                data-testid="reports.income-detailed.select.property"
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

          <div className="w-[130px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              FROM
            </label>
            <div className="relative">
              <input
                type="text"
                data-testid="reports.income-detailed.input.from"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              />
              <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
            </div>
          </div>

          <div className="w-[130px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              TO
            </label>
            <div className="relative">
              <input
                type="text"
                data-testid="reports.income-detailed.input.to"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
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
                  name="income-detailed-basis"
                  data-testid="reports.income-detailed.radio.cash"
                  checked={basis === 'Cash'}
                  onChange={() => setBasis('Cash')}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Cash</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="income-detailed-basis"
                  data-testid="reports.income-detailed.radio.accrual"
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
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e2e7ec] pb-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[#22292f]">
                  {result.propertyLabel} — Income statement detailed ({result.basis} basis)
                </h2>
                <p className="text-[12px] text-[#5c6873]">
                  {result.fromDate} – {result.toDate}
                </p>
              </div>
              <div
                data-testid="reports.income-detailed.training-delta"
                className="text-[12px] text-[#5c6873]"
              >
                Live training entries only: Income {formatCurrency(result.trainingOnlySummary.liveIncome)} ·
                Expense {formatCurrency(result.trainingOnlySummary.liveExpense)} · Net{' '}
                <strong>{formatCurrency(result.trainingOnlySummary.liveNetIncome)}</strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table
                data-testid="reports.income-detailed.results.table"
                className="w-full border-collapse text-[12.5px]"
              >
                <thead>
                  <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    <th className="px-3 py-2.5 text-left">Account / Date</th>
                    <th className="px-3 py-2.5 text-left">Unit</th>
                    <th className="px-3 py-2.5 text-left">Payer / Payee</th>
                    <th className="px-3 py-2.5 text-left">Memo</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-[#f8fafc] font-semibold text-[#22292f]">
                    <td colSpan={5} className="px-3 py-2">
                      Income
                    </td>
                  </tr>
                  {result.incomeGroups.map((grp) => (
                    <React.Fragment key={`inc-${grp.accountName}`}>
                      <tr className="border-t border-[#e8edf1] bg-[#fcfdfd] font-medium text-[#22292f]">
                        <td colSpan={5} className="px-4 py-2">
                          {grp.accountName}
                        </td>
                      </tr>
                      {grp.lines.map((line) => (
                        <tr key={line.id} className="border-b border-[#f0f3f6] hover:bg-[#fafbfc]">
                          <td className="py-2 pr-3 pl-7 text-[#2974a6]">{line.date}</td>
                          <td className="px-3 py-2 text-[#22292f]">{line.unitLabel}</td>
                          <td className="px-3 py-2 text-[#22292f]">{line.payerOrPayee}</td>
                          <td className="px-3 py-2 text-[#46535f]">{line.memo}</td>
                          <td className="px-3 py-2 text-right text-[#22292f]">
                            {formatCurrency(line.amount)}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-b border-[#dce1e6] bg-[#fafbfc] font-semibold text-[#22292f]">
                        <td colSpan={4} className="px-4 py-2">
                          Total for {grp.accountName}
                        </td>
                        <td className="px-3 py-2 text-right">{formatCurrency(grp.total)}</td>
                      </tr>
                    </React.Fragment>
                  ))}
                  <tr
                    data-testid="reports.income-detailed.row.total-income"
                    className="border-b border-[#cfd6dd] bg-[#f4f6f8] font-semibold text-[#22292f]"
                  >
                    <td colSpan={4} className="px-3 py-2.5">
                      Total Income
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {formatCurrency(result.totalIncome)}
                    </td>
                  </tr>

                  <tr className="bg-[#f8fafc] font-semibold text-[#22292f]">
                    <td colSpan={5} className="px-3 pt-4 pb-2">
                      Expense
                    </td>
                  </tr>
                  {result.expenseGroups.map((grp) => (
                    <React.Fragment key={`exp-${grp.accountName}`}>
                      <tr className="border-t border-[#e8edf1] bg-[#fcfdfd] font-medium text-[#22292f]">
                        <td colSpan={5} className="px-4 py-2">
                          {grp.accountName}
                        </td>
                      </tr>
                      {grp.lines.map((line) => (
                        <tr key={line.id} className="border-b border-[#f0f3f6] hover:bg-[#fafbfc]">
                          <td className="py-2 pr-3 pl-7 text-[#2974a6]">{line.date}</td>
                          <td className="px-3 py-2 text-[#22292f]">{line.unitLabel}</td>
                          <td className="px-3 py-2 text-[#22292f]">{line.payerOrPayee}</td>
                          <td className="px-3 py-2 text-[#46535f]">{line.memo}</td>
                          <td className="px-3 py-2 text-right text-[#22292f]">
                            {formatCurrency(line.amount)}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-b border-[#dce1e6] bg-[#fafbfc] font-semibold text-[#22292f]">
                        <td colSpan={4} className="px-4 py-2">
                          Total for {grp.accountName}
                        </td>
                        <td className="px-3 py-2 text-right">{formatCurrency(grp.total)}</td>
                      </tr>
                    </React.Fragment>
                  ))}
                  <tr
                    data-testid="reports.income-detailed.row.total-expense"
                    className="border-b border-[#cfd6dd] bg-[#f4f6f8] font-semibold text-[#22292f]"
                  >
                    <td colSpan={4} className="px-3 py-2.5">
                      Total Expense
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {formatCurrency(result.totalExpense)}
                    </td>
                  </tr>

                  <tr
                    data-testid="reports.income-detailed.row.net-income"
                    className="border-b-2 border-[#22292f] bg-[#eef5fa] text-[13.5px] font-semibold text-[#22292f]"
                  >
                    <td colSpan={4} className="px-3 py-3">
                      Net Income for {result.propertyLabel}
                    </td>
                    <td className="px-3 py-3 text-right">{formatCurrency(result.netIncome)}</td>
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
