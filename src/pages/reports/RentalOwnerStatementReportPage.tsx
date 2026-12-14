import React, { useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  computeRentalOwnerStatement,
  type RentalOwnerStatementResult,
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

export const RentalOwnerStatementReportPage: React.FC = () => {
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
  const [fromDate, setFromDate] = useState<string>('11/1/2026');
  const [toDate, setToDate] = useState<string>('11/30/2026');
  const [basis, setBasis] = useState<'Cash' | 'Accrual'>('Cash');
  const [sortBy, setSortBy] = useState<'date' | 'type'>('date');
  const [reportMessage, setReportMessage] = useState('');
  const [hasRun, setHasRun] = useState(false);
  const [result, setResult] = useState<RentalOwnerStatementResult | null>(null);
  const [ranMeta, setRanMeta] = useState<{
    reportMessage: string;
    generatedAt: string;
  } | null>(null);

  const handleRunReport = () => {
    const computed = computeRentalOwnerStatement(
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      { propertyId, fromDate, toDate, basis },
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
      fileBaseName: `rental-owner-statement-${result.basis.toLowerCase()}`,
      reportName: 'Rental owner statement',
      companyHeader: resolveHeaderCompany(reportSettings),
      generatedAt: ranMeta.generatedAt,
      filters: [
        { label: 'Property', value: result.propertyName },
        { label: 'Owner', value: result.ownerName },
        { label: 'Period', value: `${result.fromDate} - ${result.toDate}` },
        { label: 'Accounting Basis', value: result.basis },
      ],
      reportMessage: ranMeta.reportMessage,
      headers: ['Date', 'Account', 'Unit', 'Payer/Payee', 'Memo', 'Amount'],
      rows: result.transactions.map((t) => [
        t.date,
        t.accountName,
        t.unitLabel,
        t.payerOrPayee,
        t.memo,
        (t.section === 'expense' ? -t.amount : t.amount).toFixed(2),
      ]),
      totalsRows: [
        ['Summary', 'Beginning cash', '', '', '', result.beginningCash.toFixed(2)],
        ['Summary', 'Additions (Income)', '', '', '', result.additions.toFixed(2)],
        ['Summary', 'Subtractions (Expenses)', '', '', '', (-result.subtractions).toFixed(2)],
        ['Summary', 'Ending cash', '', '', '', result.endingCash.toFixed(2)],
        ['Summary', 'Available for payment', '', '', '', result.availableForPayment.toFixed(2)],
      ],
    });
  };

  const displayedTransactions = result
    ? sortBy === 'type'
      ? [
          ...result.transactions.filter((t) => t.section === 'income'),
          ...result.transactions.filter((t) => t.section === 'expense'),
        ]
      : result.transactions
    : [];

  return (
    <div className="px-7 pt-6 pb-12" data-testid="reports.owner-statement.page">
      <ReportPageHeader
        reportTitle="Rental owner statement"
        subtitle="Beginning cash, additions, subtractions, adjustments, and funds available for owner distribution."
        breadcrumbTestId="reports.owner-statement.header.breadcrumb"
        subtitleTestId="reports.owner-statement.header.subtitle"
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
              PROPERTY
            </label>
            <div className="relative">
              <select
                data-testid="reports.owner-statement.select.property"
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

          <div className="w-[126px]">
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

          <div className="w-[126px]">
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

          <div className="w-[190px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              SORT TRANSACTIONS BY
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'date' | 'type')}
              className="w-full rounded-[3px] border border-[#cfd6dd] bg-white px-3 py-2 text-[13px] text-[#22292f]"
            >
              <option value="date">Date</option>
              <option value="type">Additions and subtractions</option>
            </select>
          </div>

          <div className="pb-1">
            <div className="mb-2 text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              ACCOUNTING BASIS
            </div>
            <div className="flex items-center gap-4 text-[13px] text-[#22292f]">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="owner-stmt-basis"
                  checked={basis === 'Cash'}
                  onChange={() => setBasis('Cash')}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Cash</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="owner-stmt-basis"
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
          <div className="px-6 py-6">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e2e7ec] pb-3">
              <div>
                <h2 className="text-[17px] font-semibold text-[#22292f]">
                  Rental owner statement — {result.propertyName}
                </h2>
                <p className="text-[12.5px] text-[#5c6873]">
                  Owner: {result.ownerName} · {result.fromDate} – {result.toDate} ({result.basis}{' '}
                  basis)
                </p>
              </div>
            </div>

            {/* Cash Summary Card */}
            <div className="mb-6 max-w-[480px] rounded-[4px] border border-[#dce1e6] bg-[#fafbfc] p-4 text-[13px]">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span>Beginning cash</span>
                  <span data-testid="reports.owner-statement.beginning-cash">
                    {formatCurrency(result.beginningCash)}
                  </span>
                </div>
                <div className="flex justify-between text-[#2c723c]">
                  <span>+ Additions</span>
                  <span>{formatCurrency(result.additions)}</span>
                </div>
                <div className="flex justify-between text-[#a32c20]">
                  <span>- Subtractions</span>
                  <span>{formatCurrency(result.subtractions)}</span>
                </div>
                <div className="flex justify-between border-t border-[#cfd6dd] pt-2 font-semibold text-[#22292f]">
                  <span>Ending cash</span>
                  <span data-testid="reports.owner-statement.ending-cash">
                    {formatCurrency(result.endingCash)}
                  </span>
                </div>

                <div className="pt-2 text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  Adjustments
                </div>
                <div className="flex justify-between pl-3 text-[#46535f]">
                  <span>- Tenant security deposits held</span>
                  <span>{formatCurrency(result.securityDepositsHeld)}</span>
                </div>
                <div className="flex justify-between pl-3 text-[#46535f]">
                  <span>- Property reserve</span>
                  <span>{formatCurrency(result.propertyReserve)}</span>
                </div>
                <div className="flex justify-between pl-3 text-[#46535f]">
                  <span>- Unpaid bills as of {result.toDate}</span>
                  <span>{formatCurrency(result.unpaidBillsAsOfEnd)}</span>
                </div>

                <div className="flex justify-between border-t-2 border-[#22292f] pt-2 text-[14px] font-semibold text-[#22292f]">
                  <span>Available for payment</span>
                  <span data-testid="reports.owner-statement.available">
                    {formatCurrency(result.availableForPayment)}
                  </span>
                </div>
              </div>
            </div>

            {/* Transaction Details */}
            <h3 className="mb-2.5 text-[14px] font-semibold text-[#22292f]">
              Transaction details
            </h3>
            <div className="overflow-x-auto">
              <table
                data-testid="reports.owner-statement.results.table"
                className="w-full border-collapse text-[12.5px]"
              >
                <thead>
                  <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[11px] font-semibold text-[#5c6873] uppercase">
                    <th className="px-3 py-2 text-left">Date</th>
                    <th className="px-3 py-2 text-left">Account</th>
                    <th className="px-3 py-2 text-left">Unit</th>
                    <th className="px-3 py-2 text-left">Payer / Payee</th>
                    <th className="px-3 py-2 text-left">Memo</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-[#6d7985]">
                        No transactions recorded for {result.propertyName} during {result.fromDate}{' '}
                        – {result.toDate}.
                      </td>
                    </tr>
                  ) : (
                    displayedTransactions.map((tx) => (
                      <tr key={tx.id} className="border-b border-[#ebeff2]">
                        <td className="px-3 py-2.5 text-[#2974a6]">{tx.date}</td>
                        <td className="px-3 py-2.5 text-[#22292f]">{tx.accountName}</td>
                        <td className="px-3 py-2.5 text-[#22292f]">{tx.unitLabel}</td>
                        <td className="px-3 py-2.5 text-[#22292f]">{tx.payerOrPayee}</td>
                        <td className="px-3 py-2.5 text-[#46535f]">{tx.memo}</td>
                        <td
                          className={`px-3 py-2.5 text-right font-medium ${
                            tx.section === 'expense' ? 'text-[#a32c20]' : 'text-[#22292f]'
                          }`}
                        >
                          {tx.section === 'expense' ? '-' : ''}
                          {formatCurrency(tx.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </ReportResultsCard>
      )}
    </div>
  );
};
