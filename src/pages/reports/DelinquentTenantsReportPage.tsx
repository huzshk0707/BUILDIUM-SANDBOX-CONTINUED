import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, ChevronDown } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  computeDelinquentTenants,
  type DelinquentTenantsReportResult,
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

function formatPlainNumber(val: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const DelinquentTenantsReportPage: React.FC = () => {
  const navigate = useNavigate();
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const tenants = useAppStore((s) => s.tenants);
  const leases = useAppStore((s) => s.leases);
  const reportSettings = useAppStore((s) => s.reportSettings);

  const [propertyId, setPropertyId] = useState<string>('prop-sample');
  const [unitFilter, setUnitFilter] = useState<string>('unit-training-05');
  const [asOfMode, setAsOfMode] = useState<'Custom date' | 'Current date'>('Custom date');
  const [asOfDate, setAsOfDate] = useState<string>('11/30/2026');
  const [tenantStatus, setTenantStatus] = useState<'Active' | 'All'>('Active');
  const [showPhone, setShowPhone] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [showBalanceDetails, setShowBalanceDetails] = useState(false);
  const [reportMessage, setReportMessage] = useState('');

  const [hasRun, setHasRun] = useState(false);
  const [result, setResult] = useState<DelinquentTenantsReportResult | null>(null);
  const [ranMeta, setRanMeta] = useState<{
    propertyName: string;
    unitLabel: string;
    asOfDate: string;
    tenantStatus: string;
    reportMessage: string;
    generatedAt: string;
  } | null>(null);

  const handleRunReport = () => {
    const computed = computeDelinquentTenants(leases, units, tenants, properties, {
      propertyId,
      unitIds: unitFilter === 'all' ? [] : [unitFilter],
      asOfDate,
      tenantStatuses: tenantStatus === 'Active' ? ['Active'] : ['Active', 'Future', 'Past'],
    });
    const frozenPropertyName =
      propertyId === 'all'
        ? 'All properties'
        : properties.find((p) => p.id === propertyId)?.name ?? propertyId;
    const frozenUnitLabel =
      unitFilter === 'all'
        ? 'All units'
        : units.find((u) => u.id === unitFilter)?.label ?? unitFilter;
    setResult(computed);
    setRanMeta({
      propertyName: frozenPropertyName,
      unitLabel: frozenUnitLabel,
      asOfDate,
      tenantStatus,
      reportMessage: reportMessage.trim(),
      generatedAt: formatExportTimestamp(),
    });
    setHasRun(true);
  };

  const hasResults = Boolean(hasRun && result && result.rows.length > 0);

  const handleExport = (format: ReportExportFormat) => {
    if (!result || result.rows.length === 0 || !ranMeta) return;

    void exportFinancialReport(format, {
      fileBaseName: 'delinquent-tenants-report',
      reportName: 'Delinquent tenants',
      companyHeader: resolveHeaderCompany(reportSettings),
      generatedAt: ranMeta.generatedAt,
      filters: [
        { label: 'Property', value: ranMeta.propertyName },
        { label: 'Unit', value: ranMeta.unitLabel },
        { label: 'As Of Date', value: ranMeta.asOfDate },
        { label: 'Tenant Status', value: ranMeta.tenantStatus },
      ],
      reportMessage: ranMeta.reportMessage,
      headers: [
        'Property',
        'Unit',
        'Tenant',
        'Last Payment',
        'Total Due',
        '0-30 Days',
        '31-60 Days',
        '61-90 Days',
        '91+ Days',
      ],
      rows: result.rows.map((r) => [
        r.propertyName,
        r.unitLabel,
        r.tenantName,
        r.lastPaymentAmount !== null
          ? `${formatCurrency(r.lastPaymentAmount)} (${r.lastPaymentDate ?? ''})`
          : 'None',
        r.total.toFixed(2),
        r.days0To30.toFixed(2),
        r.days31To60.toFixed(2),
        r.days61To90.toFixed(2),
        r.days91Plus.toFixed(2),
      ]),
      totalsRows: [
        [
          `Total for ${result.propertyTotals.propertyName}`,
          '',
          '',
          '',
          result.propertyTotals.total.toFixed(2),
          result.propertyTotals.days0To30.toFixed(2),
          result.propertyTotals.days31To60.toFixed(2),
          result.propertyTotals.days61To90.toFixed(2),
          result.propertyTotals.days91Plus.toFixed(2),
        ],
      ],
    });
  };

  return (
    <div className="px-7 pt-6 pb-12">
      <ReportPageHeader
        reportTitle="Delinquent tenants"
        subtitle="Tenants with outstanding ledger balances as of a specific date."
        breadcrumbTestId="reports.delinquent.header.breadcrumb"
        subtitleTestId="reports.delinquent.header.subtitle"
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
          <div className="w-[186px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              PROPERTIES
            </label>
            <div className="relative">
              <select
                data-testid="reports.delinquent.select.property"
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

          <div className="w-[186px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              UNIT
            </label>
            <div className="relative">
              <select
                data-testid="reports.delinquent.select.unit"
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="unit-training-05">TRAINING-05 (1)</option>
                <option value="all">All (3)</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="w-[216px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              AS OF
            </label>
            <div className="relative">
              <select
                data-testid="reports.delinquent.select.as-of"
                value={asOfMode}
                onChange={(e) => {
                  const val = e.target.value as 'Custom date' | 'Current date';
                  setAsOfMode(val);
                  if (val === 'Current date') setAsOfDate('12/9/2026');
                  if (val === 'Custom date') setAsOfDate('11/30/2026');
                }}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="Custom date">Custom date</option>
                <option value="Current date">Current date</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>
        </div>

        {/* Row 2: AS OF DATE, TENANT STATUS, TENANT DETAILS, INCLUDE */}
        <div className="mt-4 flex flex-wrap items-end gap-5">
          <div className="relative w-[118px]">
            <input
              type="text"
              data-testid="reports.delinquent.input.as-of-date"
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

          <div className="w-[186px]">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              TENANT STATUS
            </label>
            <div className="relative">
              <select
                data-testid="reports.delinquent.select.tenant-status"
                value={tenantStatus}
                onChange={(e) => setTenantStatus(e.target.value as 'Active' | 'All')}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="Active">Active (1)</option>
                <option value="All">All (3)</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="pb-1">
            <div className="mb-2 text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase">
              TENANT DETAILS
            </div>
            <div className="flex items-center gap-4 text-[13px] text-[#22292f]">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  data-testid="reports.delinquent.checkbox.phone"
                  checked={showPhone}
                  onChange={(e) => setShowPhone(e.target.checked)}
                  className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                />
                <span>Phone #</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  data-testid="reports.delinquent.checkbox.email"
                  checked={showEmail}
                  onChange={(e) => setShowEmail(e.target.checked)}
                  className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                />
                <span>Email</span>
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
                data-testid="reports.delinquent.checkbox.balance-details"
                checked={showBalanceDetails}
                onChange={(e) => setShowBalanceDetails(e.target.checked)}
                className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
              />
              <span>Balance details</span>
            </label>
          </div>
        </div>
      </ReportFilterCard>

      {/* Results */}
      {hasRun && result && (
        <div className="pdf-print-target">
        <ReportResultsCard showTabs showSummaryTab={false} activeTab="details">
          <div>
            <div className="px-5 pt-3 pb-2 text-[12px] text-[#5c6873]">
              {result.rows.length} {result.rows.length === 1 ? 'match' : 'matches'}
            </div>

            {result.rows.length === 0 ? (
              <div className="px-5 py-8 text-center text-[13px] text-[#6d7985]">
                No delinquent tenants match the selected criteria.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table
                  data-testid="reports.delinquent.results.table"
                  className="w-full border-collapse text-[12.5px]"
                >
                  <thead>
                    <tr>
                      <th colSpan={5} className="bg-white py-1" />
                      <th
                        colSpan={4}
                        className="bg-[#9aa1a8] px-3 py-1.5 text-center text-[11.5px] font-medium text-white"
                      >
                        Aged balances
                      </th>
                    </tr>
                    <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[11px] font-semibold tracking-wide text-[#3b4650] uppercase">
                      <th className="w-[96px] px-4 py-2.5 text-left">UNIT ▲</th>
                      <th className="px-3 py-2.5 text-left">TENANT</th>
                      <th className="px-3 py-2.5 text-right">CURRENT RENT</th>
                      <th className="px-3 py-2.5 text-left">LAST PAYMENT</th>
                      <th className="px-3 py-2.5 text-right">TOTAL</th>
                      <th className="px-3 py-2.5 text-right">0-30 DAYS</th>
                      <th className="px-3 py-2.5 text-right">31-60 DAYS</th>
                      <th className="px-3 py-2.5 text-right">61-90 DAYS</th>
                      <th className="px-4 py-2.5 text-right">91+ DAYS</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-[#ebeff2] bg-white">
                      <td colSpan={9} className="px-4 py-2.5 font-semibold text-[#22292f]">
                        {result.propertyTotals.propertyName}
                      </td>
                    </tr>
                    {result.rows.map((row) => {
                      const rowSlug = row.unitLabel.toLowerCase();
                      return (
                        <tr
                          key={row.leaseId}
                          data-testid={`reports.delinquent.results.row.${rowSlug}`}
                          className="border-b border-[#ebeff2] hover:bg-[#fafbfc]"
                        >
                          <td className="px-4 py-3 align-top font-medium text-[#2974a6]">
                            {row.unitLabel}
                          </td>
                          <td className="px-3 py-3 align-top text-[#22292f]">
                            <div>{row.tenantName}</div>
                            {showPhone && row.phone && (
                              <div className="text-[11.5px] text-[#5c6873]">{row.phone}</div>
                            )}
                            {showEmail && row.email && (
                              <div className="text-[11.5px] text-[#5c6873]">{row.email}</div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right align-top text-[#2974a6]">
                            {formatPlainNumber(row.currentRent)}
                          </td>
                          <td className="px-3 py-3 align-top text-[12px] leading-[1.35] text-[#2974a6]">
                            {row.lastPaymentAmount !== null ? (
                              <>
                                <div>{formatCurrency(row.lastPaymentAmount)}</div>
                                <div>{row.lastPaymentDaysAgo} days</div>
                                <div>{row.lastPaymentDate}</div>
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-3 py-3 text-right align-top font-medium text-[#2974a6]">
                            {formatPlainNumber(row.total)}
                          </td>
                          <td className="px-3 py-3 text-right align-top">
                            <button
                              type="button"
                              data-testid={`reports.delinquent.results.row.${rowSlug}.aging-0-30`}
                              onClick={() => navigate(`/rentals/leases/${row.leaseId}/financials/ledger`)}
                              className="font-medium text-[#2974a6] hover:underline"
                            >
                              {formatPlainNumber(row.days0To30)}
                            </button>
                          </td>
                          <td className="px-3 py-3 text-right align-top">
                            <button
                              type="button"
                              data-testid={`reports.delinquent.results.row.${rowSlug}.aging-31-60`}
                              onClick={() => navigate(`/rentals/leases/${row.leaseId}/financials/ledger`)}
                              className="text-[#2974a6] hover:underline"
                            >
                              {formatPlainNumber(row.days31To60)}
                            </button>
                          </td>
                          <td className="px-3 py-3 text-right align-top text-[#2974a6]">
                            {formatPlainNumber(row.days61To90)}
                          </td>
                          <td className="px-4 py-3 text-right align-top text-[#2974a6]">
                            {formatPlainNumber(row.days91Plus)}
                          </td>
                        </tr>
                      );
                    })}

                    <tr
                      data-testid="reports.delinquent.results.summary.total-row"
                      className="border-b border-[#dce1e6] bg-[#fafbfc] font-semibold text-[#22292f]"
                    >
                      <td colSpan={4} className="px-4 py-2.5">
                        Total for {result.propertyTotals.propertyName}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(result.propertyTotals.total)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(result.propertyTotals.days0To30)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(result.propertyTotals.days31To60)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(result.propertyTotals.days61To90)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {formatCurrency(result.propertyTotals.days91Plus)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </ReportResultsCard>
        </div>
      )}
    </div>
  );
};
