import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, ChevronDown, Plus } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  computeRentRollReport,
  type RentRollReportResult,
} from '../../utils/reportComputations';
import {
  ReportFilterCard,
  ReportPageHeader,
  type ReportExportFormat,
} from '../../components/domain/reports/ReportFilterCard';
import { ReportResultsCard } from '../../components/domain/reports/ReportResultsCard';
import { formatCurrency } from '../../utils/formatters';
import { exportFinancialReport, formatExportTimestamp } from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';

function formatPlainMoney(val: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const RentRollReportPage: React.FC = () => {
  const navigate = useNavigate();
  const leases = useAppStore((s) => s.leases);
  const units = useAppStore((s) => s.units);
  const tenants = useAppStore((s) => s.tenants);
  const properties = useAppStore((s) => s.properties);
  const reportSettings = useAppStore((s) => s.reportSettings);

  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [asOfMode, setAsOfMode] = useState<'Current date' | 'Custom date'>('Current date');
  const [asOfDate, setAsOfDate] = useState('12/9/2026');
  const [includeFixed, setIncludeFixed] = useState(true);
  const [includeAtWill, setIncludeAtWill] = useState(true);
  const [includeOutstanding, setIncludeOutstanding] = useState(true);
  const [includeZero, setIncludeZero] = useState(false);
  const [includeCredit, setIncludeCredit] = useState(false);
  const [reportMessage, setReportMessage] = useState('');

  const [hasRun, setHasRun] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'summary'>('details');
  const [result, setResult] = useState<RentRollReportResult | null>(null);
  const [ranMeta, setRanMeta] = useState<{
    propertyName: string;
    asOfLabel: string;
    leaseTypes: string;
    balances: string;
    reportMessage: string;
    generatedAt: string;
  } | null>(null);

  const handleRunReport = () => {
    const computed = computeRentRollReport(leases, units, tenants, properties, {
      propertyId: propertyFilter,
      includeFixed,
      includeAtWill,
      includeOutstanding,
      includeZero,
      includeCredit,
    });
    const frozenPropertyName =
      propertyFilter === 'all'
        ? 'All rentals'
        : properties.find((p) => p.id === propertyFilter)?.name ?? propertyFilter;
    const frozenLeaseTypes = [includeFixed ? 'Fixed' : '', includeAtWill ? 'At will' : '']
      .filter(Boolean)
      .join(', ');
    const frozenBalances = [
      includeOutstanding ? 'Outstanding' : '',
      includeZero ? 'Zero' : '',
      includeCredit ? 'Credit' : '',
    ]
      .filter(Boolean)
      .join(', ');
    setResult(computed);
    setRanMeta({
      propertyName: frozenPropertyName,
      asOfLabel: asOfMode === 'Current date' ? `Current date (${asOfDate})` : asOfDate,
      leaseTypes: frozenLeaseTypes || 'None',
      balances: frozenBalances || 'None',
      reportMessage: reportMessage.trim(),
      generatedAt: formatExportTimestamp(),
    });
    setHasRun(true);
  };

  const hasResults = Boolean(hasRun && result && result.rows.length > 0);

  const handleExport = (format: ReportExportFormat) => {
    if (!result || result.rows.length === 0 || !ranMeta) return;

    void exportFinancialReport(format, {
      fileBaseName: 'rent-roll-report',
      reportName: 'Rent roll',
      companyHeader: resolveHeaderCompany(reportSettings),
      generatedAt: ranMeta.generatedAt,
      filters: [
        { label: 'Property', value: ranMeta.propertyName },
        { label: 'As Of', value: ranMeta.asOfLabel },
        { label: 'Lease Types', value: ranMeta.leaseTypes },
        { label: 'Balances', value: ranMeta.balances },
      ],
      reportMessage: ranMeta.reportMessage,
      headers: [
        'Property',
        'Unit',
        'Tenant',
        'Lease Start',
        'Lease End',
        'Bed/Bath',
        'Rent',
        'Market Rent',
        'Balance Due',
      ],
      rows: result.rows.map((r) => [
        r.propertyName,
        r.unitLabel,
        r.tenantName,
        r.leaseStart,
        r.leaseEnd,
        r.bedBath,
        r.rent.toFixed(2),
        r.marketRent.toFixed(2),
        r.balanceDue.toFixed(2),
      ]),
      totalsRows: [
        [
          'Grand Total',
          `${result.rows.length} leases`,
          '',
          '',
          '',
          '',
          result.summary.rent.toFixed(2),
          result.summary.marketRent.toFixed(2),
          result.summary.balanceDue.toFixed(2),
        ],
      ],
    });
  };

  const summaryRows = useMemo(() => {
    if (!result) return [];
    return [
      {
        label: 'Market rent',
        amount: result.summary.marketRent,
        testId: 'reports.rent-roll.results.summary.market-rent',
      },
      {
        label: 'Rent',
        amount: result.summary.rent,
        testId: 'reports.rent-roll.results.summary.rent',
      },
      {
        label: 'Recurring charges',
        amount: result.summary.recurringCharges,
      },
      {
        label: 'Recurring credits',
        amount: result.summary.recurringCredits,
      },
      {
        label: 'Deposits held',
        amount: result.summary.depositsHeld,
      },
      {
        label: 'Prepayments',
        amount: result.summary.prepayments,
      },
      {
        label: 'Balance due',
        amount: result.summary.balanceDue,
      },
    ];
  }, [result]);

  return (
    <div className="px-7 pt-6 pb-12">
      <ReportPageHeader
        reportTitle="Rent roll"
        subtitle="Rent balance due by property and tenant, i.e. lease date, market rent, recurring rent, credit, and deposits held."
        breadcrumbTestId="reports.rent-roll.header.breadcrumb"
        subtitleTestId="reports.rent-roll.header.subtitle"
      />

      <ReportFilterCard
        reportMessage={reportMessage}
        onReportMessageChange={setReportMessage}
        onRunReport={handleRunReport}
        onExport={handleExport}
        hasResults={hasResults}
      >
        {/* Row 1: PROPERTIES, UNIT, AS OF */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-[184px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              PROPERTIES
            </label>
            <div className="relative">
              <select
                data-testid="reports.rent-roll.select.property"
                value={propertyFilter}
                onChange={(e) => setPropertyFilter(e.target.value)}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="all">All rentals</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="w-[184px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              UNIT
            </label>
            <div className="relative">
              <select
                data-testid="reports.rent-roll.select.unit"
                disabled
                value="all"
                onChange={() => {}}
                className="w-full appearance-none rounded-[3px] border border-[#dce1e6] bg-[#f8f9fa] py-2 pr-8 pl-3 text-[13px] text-[#8a96a3]"
              >
                <option value="all">All (2)</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#a0acb8]" />
            </div>
          </div>

          <div className="w-[216px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              AS OF
            </label>
            <div className="relative">
              <select
                data-testid="reports.rent-roll.select.as-of"
                value={asOfMode}
                onChange={(e) =>
                  setAsOfMode(e.target.value as 'Current date' | 'Custom date')
                }
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="Current date">Current date</option>
                <option value="Custom date">Custom date</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>
        </div>

        {/* Row 2: AS OF DATE, LEASE STATUS, CURRENT LEASE */}
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div className="relative w-[118px]">
            <input
              type="text"
              data-testid="reports.rent-roll.input.as-of-date"
              value={asOfDate}
              disabled={asOfMode === 'Current date'}
              onChange={(e) => setAsOfDate(e.target.value)}
              className={`w-full rounded-[3px] border py-2 pr-8 pl-3 text-[13px] ${
                asOfMode === 'Current date'
                  ? 'border-[#dce1e6] bg-[#f4f6f8] text-[#8a96a3]'
                  : 'border-[#cfd6dd] bg-white text-[#22292f] focus:border-[#2974a6] focus:outline-none'
              }`}
            />
            <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
          </div>

          <div className="w-[184px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              LEASE STATUS
            </label>
            <div className="relative">
              <select
                data-testid="reports.rent-roll.select.lease-status"
                defaultValue="all"
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="all">All (3)</option>
                <option value="Active">Active (1)</option>
                <option value="Future">Future (1)</option>
                <option value="Past">Past (1)</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="pb-1">
            <div className="mb-2 text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              CURRENT LEASE <span className="font-normal italic">(SELECT ONE OR BOTH)</span>
            </div>
            <div className="flex items-center gap-4 text-[13px] text-[#22292f]">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  data-testid="reports.rent-roll.checkbox.fixed"
                  checked={includeFixed}
                  onChange={(e) => setIncludeFixed(e.target.checked)}
                  className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                />
                <span>Fixed</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  data-testid="reports.rent-roll.checkbox.at-will"
                  checked={includeAtWill}
                  onChange={(e) => setIncludeAtWill(e.target.checked)}
                  className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                />
                <span>At will</span>
              </label>
            </div>
          </div>
        </div>

        {/* Row 3: BALANCES */}
        <div className="mt-4">
          <div className="mb-2 text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
            BALANCES <span className="font-normal italic">(SELECT ONE OR MORE)</span>
          </div>
          <div className="flex items-center gap-4 text-[13px] text-[#22292f]">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                data-testid="reports.rent-roll.checkbox.outstanding"
                checked={includeOutstanding}
                onChange={(e) => setIncludeOutstanding(e.target.checked)}
                className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
              />
              <span>Outstanding</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                data-testid="reports.rent-roll.checkbox.zero"
                checked={includeZero}
                onChange={(e) => setIncludeZero(e.target.checked)}
                className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
              />
              <span>Zero</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                data-testid="reports.rent-roll.checkbox.credit"
                checked={includeCredit}
                onChange={(e) => setIncludeCredit(e.target.checked)}
                className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
              />
              <span>Credit</span>
            </label>
          </div>
        </div>
      </ReportFilterCard>

      {/* Results */}
      {hasRun && result && (
        <div className="pdf-print-target">
        <ReportResultsCard
          showTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          detailsTabTestId="reports.rent-roll.results.tab.details"
          summaryTabTestId="reports.rent-roll.results.tab.summary"
        >
          {activeTab === 'details' ? (
            <div>
              <div className="px-5 pt-3 pb-2 text-[12px] text-[#5c6873]">
                {result.rows.length} {result.rows.length === 1 ? 'match' : 'matches'}
              </div>

              {result.rows.length === 0 ? (
                <div className="px-5 py-8 text-center text-[13px] text-[#6d7985]">
                  No leases match the selected filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table
                    data-testid="reports.rent-roll.results.table"
                    className="w-full min-w-[1160px] border-collapse text-[12.5px]"
                  >
                    <thead>
                      <tr>
                        <th colSpan={9} className="bg-white py-1" />
                        <th
                          colSpan={3}
                          className="bg-[#9aa1a8] px-3 py-1.5 text-center text-[11.5px] font-medium text-white"
                        >
                          Recurring
                        </th>
                        <th colSpan={3} className="bg-white py-1" />
                      </tr>
                      <tr className="border-y border-[#e2e7ec] bg-[#f7f9fa] text-[11.5px] font-semibold text-[#22292f]">
                        <th className="w-8 px-3 py-2.5 text-center text-[#8a96a3]">
                          <Plus className="mx-auto h-3.5 w-3.5" />
                        </th>
                        <th className="px-3 py-2.5 text-left">Unit ▲</th>
                        <th className="px-3 py-2.5 text-left">Tenants</th>
                        <th className="px-3 py-2.5 text-left">Lease Start</th>
                        <th className="px-3 py-2.5 text-left">Lease End</th>
                        <th className="px-3 py-2.5 text-left">Bed/Bath</th>
                        <th className="px-3 py-2.5 text-left">Rent Cycle</th>
                        <th className="px-3 py-2.5 text-left">Rent Start</th>
                        <th className="px-3 py-2.5 text-right">Rent</th>
                        <th className="px-3 py-2.5 text-right">Charges</th>
                        <th className="px-3 py-2.5 text-right">Credits</th>
                        <th className="px-3 py-2.5 text-right">Total</th>
                        <th className="px-3 py-2.5 text-right">Deposits Held</th>
                        <th className="px-3 py-2.5 text-right">Prepayments</th>
                        <th className="px-3 py-2.5 text-right">Balance Due</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-[#ebeff2] bg-white">
                        <td colSpan={15} className="px-4 py-2.5 font-semibold text-[#22292f]">
                          {result.rows[0].propertyName}
                        </td>
                      </tr>
                      {result.rows.map((row) => (
                        <tr
                          key={row.leaseId}
                          data-testid={`reports.rent-roll.results.row.${row.unitId}`}
                          className="border-b border-[#ebeff2] hover:bg-[#fafbfc]"
                        >
                          <td className="px-3 py-2.5 text-center text-[#8a96a3]">
                            <Plus className="mx-auto h-3.5 w-3.5" />
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[#2974a6]">
                            {row.unitLabel}
                          </td>
                          <td className="px-3 py-2.5 text-[#2974a6]">{row.tenantName}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-[#22292f]">
                            {row.leaseStart}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-[#22292f]">
                            {row.leaseEnd}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-[#22292f]">
                            {row.bedBath}
                          </td>
                          <td className="px-3 py-2.5 text-[#22292f]">{row.rentCycle}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-[#22292f]">
                            {row.rentStart}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/rentals/leases/${row.leaseId}/financials/ledger`)}
                              className="text-[#2974a6] hover:underline"
                            >
                              {formatPlainMoney(row.rent)}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/rentals/leases/${row.leaseId}/financials/ledger`)}
                              className="text-[#2974a6] hover:underline"
                            >
                              {formatPlainMoney(row.recurringCharges)}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/rentals/leases/${row.leaseId}/financials/ledger`)}
                              className="text-[#2974a6] hover:underline"
                            >
                              {formatPlainMoney(row.recurringCredits)}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/rentals/leases/${row.leaseId}/financials/ledger`)}
                              className="text-[#2974a6] hover:underline"
                            >
                              {formatPlainMoney(row.recurringTotal)}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/rentals/leases/${row.leaseId}/financials/ledger`)}
                              className="text-[#2974a6] hover:underline"
                            >
                              {formatPlainMoney(row.depositsHeld)}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/rentals/leases/${row.leaseId}/financials/ledger`)}
                              className="text-[#2974a6] hover:underline"
                            >
                              {formatPlainMoney(row.prepayments)}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/rentals/leases/${row.leaseId}/financials/ledger`)}
                              className="font-medium text-[#2974a6] hover:underline"
                            >
                              {formatPlainMoney(row.balanceDue)}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="px-5 py-5">
              <h3 className="mb-3 text-[14px] font-semibold text-[#22292f]">Grand totals</h3>
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[#4a5560]">
                    <th className="px-3 py-2 text-left font-medium" />
                    <th className="px-3 py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {summaryRows.map((item) => (
                    <tr
                      key={item.label}
                      data-testid={item.testId}
                      className="border-b border-[#ebeff2]"
                    >
                      <td className="px-3 py-2.5 text-[#22292f]">
                        {item.label}
                        {' '}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[#22292f]">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ReportResultsCard>
        </div>
      )}
    </div>
  );
};
