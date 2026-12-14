import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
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
import { formatCurrency } from '../../utils/formatters';
import { exportFinancialReport, formatExportTimestamp } from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface VendorAgingGroup {
  vendorId: string;
  vendorName: string;
  rows: UnpaidBillsAsOfResult['rows'];
  total: number;
  current: number;
  days1To30: number;
  days31To60: number;
  over60: number;
}

export const UnpaidBillsByVendorReportPage: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const propertyGroups = useAppStore((s) => s.propertyGroups);
  const vendors = useAppStore((s) => s.vendors);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const reportSettings = useAppStore((s) => s.reportSettings);

  const [propertyId, setPropertyId] = useState<string>('all');
  const [vendorId, setVendorId] = useState<string>('all');
  const [asOfDate, setAsOfDate] = useState<string>('11/30/2026');
  const [reportMessage, setReportMessage] = useState('');
  const [hasRun, setHasRun] = useState(false);
  const [result, setResult] = useState<UnpaidBillsAsOfResult | null>(null);
  const [ranMeta, setRanMeta] = useState<{
    vendorLabel: string;
    propertyLabel: string;
    asOfDate: string;
    reportMessage: string;
    generatedAt: string;
  } | null>(null);

  const handleRunReport = () => {
    const computed = computeUnpaidBillsAsOf(
      vendorBills,
      vendors,
      properties,
      propertyGroups,
      {
        propertySelection: propertyId,
        vendorIds: vendorId === 'all' ? [] : [vendorId],
        asOfDate,
      }
    );
    const frozenPropLabel =
      propertyId === 'all'
        ? 'All properties'
        : properties.find((p) => p.id === propertyId)?.name ?? propertyId;
    const frozenVendorLabel =
      vendorId === 'all'
        ? 'All vendors'
        : vendors.find((v) => v.id === vendorId)?.name ?? vendorId;
    setResult(computed);
    setRanMeta({
      vendorLabel: frozenVendorLabel,
      propertyLabel: frozenPropLabel,
      asOfDate,
      reportMessage: reportMessage.trim(),
      generatedAt: formatExportTimestamp(),
    });
    setHasRun(true);
  };

  const vendorGroups = useMemo<VendorAgingGroup[]>(() => {
    if (!result) return [];
    const map = new Map<string, VendorAgingGroup>();
    for (const row of result.rows) {
      const existing = map.get(row.vendorId);
      if (existing) {
        existing.rows.push(row);
        existing.total = round2(existing.total + row.total);
        existing.current = round2(existing.current + row.current);
        existing.days1To30 = round2(existing.days1To30 + row.days1To30);
        existing.days31To60 = round2(existing.days31To60 + row.days31To60);
        existing.over60 = round2(existing.over60 + row.over60);
      } else {
        map.set(row.vendorId, {
          vendorId: row.vendorId,
          vendorName: row.vendorName,
          rows: [row],
          total: round2(row.total),
          current: round2(row.current),
          days1To30: round2(row.days1To30),
          days31To60: round2(row.days31To60),
          over60: round2(row.over60),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.vendorName.localeCompare(b.vendorName));
  }, [result]);

  const propertyLabel =
    propertyId === 'all'
      ? 'All properties'
      : properties.find((p) => p.id === propertyId)?.name ?? propertyId;

  const vendorLabel =
    vendorId === 'all'
      ? 'All vendors'
      : vendors.find((v) => v.id === vendorId)?.name ?? vendorId;

  const handleExport = (format: ReportExportFormat) => {
    if (!result || !ranMeta) return;
    const rows: Array<Array<string>> = [];
    for (const group of vendorGroups) {
      for (const r of group.rows) {
        rows.push([
          group.vendorName,
          r.propertyName,
          r.date,
          r.dueDate,
          r.refNo,
          r.description,
          r.total.toFixed(2),
          r.current.toFixed(2),
          r.days1To30.toFixed(2),
          r.days31To60.toFixed(2),
          r.over60.toFixed(2),
        ]);
      }
      rows.push([
        `Subtotal - ${group.vendorName}`,
        '',
        '',
        '',
        '',
        '',
        group.total.toFixed(2),
        group.current.toFixed(2),
        group.days1To30.toFixed(2),
        group.days31To60.toFixed(2),
        group.over60.toFixed(2),
      ]);
    }
    void exportFinancialReport(format, {
      fileBaseName: 'unpaid-bills-by-vendor',
      reportName: 'Unpaid bills by vendor',
      companyHeader: resolveHeaderCompany(reportSettings),
      generatedAt: ranMeta.generatedAt,
      filters: [
        { label: 'Vendor', value: ranMeta.vendorLabel },
        { label: 'Property', value: ranMeta.propertyLabel },
        { label: 'As Of Date', value: ranMeta.asOfDate },
      ],
      reportMessage: ranMeta.reportMessage,
      headers: [
        'Vendor',
        'Property',
        'Bill Date',
        'Due Date',
        'Ref No',
        'Memo',
        'Total',
        'Current',
        '1-30 Days',
        '31-60 Days',
        'Over 60',
      ],
      rows,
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
    });
  };

  return (
    <div className="px-7 pt-6 pb-12" data-testid="reports.unpaid-bills-by-vendor.page">
      <div className="mb-1 flex items-center justify-between gap-2">
        <ReportPageHeader
          reportTitle="Unpaid bills by vendor"
          subtitle="Sandbox-only vendor-grouped accounts payable aging as of a specific historical or current date."
          breadcrumbTestId="reports.unpaid-bills-by-vendor.header.breadcrumb"
          subtitleTestId="reports.unpaid-bills-by-vendor.header.subtitle"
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
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-[220px]">
            <label
              htmlFor="ubv-vendor"
              className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              VENDOR
            </label>
            <div className="relative">
              <select
                id="ubv-vendor"
                data-testid="reports.unpaid-bills-by-vendor.select.vendor"
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f]"
              >
                <option value="all">All vendors</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="w-[220px]">
            <label
              htmlFor="ubv-property"
              className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              PROPERTY
            </label>
            <div className="relative">
              <select
                id="ubv-property"
                data-testid="reports.unpaid-bills-by-vendor.select.property"
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                className="w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f]"
              >
                <option value="all">All properties</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div className="w-[180px]">
            <label
              htmlFor="ubv-asof"
              className="mb-1.5 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              AS OF DATE
            </label>
            <div className="relative">
              <input
                id="ubv-asof"
                type="text"
                data-testid="reports.unpaid-bills-by-vendor.input.as-of"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="w-full rounded-[3px] border border-[#cfd6dd] bg-white py-2 pr-8 pl-3 text-[13px] text-[#22292f]"
              />
              <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>
        </div>
      </ReportFilterCard>

      {hasRun && result && (
        <ReportResultsCard>
          <div className="border-b border-[#ebeff2] px-4 py-3">
            <div className="text-[14px] font-semibold text-[#22292f]">
              Unpaid bills by vendor (As of {asOfDate})
            </div>
            <div className="text-[12px] text-[#5c6873]">
              {vendorLabel} · {propertyLabel}
            </div>
          </div>
          {vendorGroups.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[#6d7a87]">
                No unpaid bills match the selected vendor, property, and as-of date.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table
                  data-testid="reports.unpaid-bills-by-vendor.table"
                  className="w-full border-collapse text-left text-[12.5px]"
                >
                  <thead>
                    <tr className="border-b border-[#dce1e6] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#46535f] uppercase">
                      <th className="px-3.5 py-2.5">Vendor / Property</th>
                      <th className="px-3.5 py-2.5">Bill Date</th>
                      <th className="px-3.5 py-2.5">Due Date</th>
                      <th className="px-3.5 py-2.5">Ref No.</th>
                      <th className="px-3.5 py-2.5 text-right">Total</th>
                      <th className="px-3.5 py-2.5 text-right">Current</th>
                      <th className="px-3.5 py-2.5 text-right">1–30</th>
                      <th className="px-3.5 py-2.5 text-right">31–60</th>
                      <th className="px-3.5 py-2.5 text-right">Over 60</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1f4]">
                    {vendorGroups.map((group) => (
                      <React.Fragment key={group.vendorId}>
                        <tr className="bg-[#f8fafc] font-semibold text-[#22292f]">
                          <td colSpan={9} className="px-3.5 py-2">
                            {group.vendorName} ({group.rows.length}{' '}
                            {group.rows.length === 1 ? 'bill' : 'bills'})
                          </td>
                        </tr>
                        {group.rows.map((r) => (
                          <tr key={`${r.billId}-${r.propertyId}`}>
                            <td className="px-3.5 py-2 pl-6 text-[#46535f]">
                              <div>{r.propertyName}</div>
                              {r.description && (
                                <div className="text-[11px] text-[#7a8692]">{r.description}</div>
                              )}
                            </td>
                            <td className="px-3.5 py-2 whitespace-nowrap">{r.date}</td>
                            <td className="px-3.5 py-2 whitespace-nowrap">{r.dueDate}</td>
                            <td className="px-3.5 py-2 font-mono">{r.refNo}</td>
                            <td className="px-3.5 py-2 text-right font-mono">
                              {formatCurrency(r.total)}
                            </td>
                            <td className="px-3.5 py-2 text-right font-mono">
                              {formatCurrency(r.current)}
                            </td>
                            <td className="px-3.5 py-2 text-right font-mono">
                              {formatCurrency(r.days1To30)}
                            </td>
                            <td className="px-3.5 py-2 text-right font-mono">
                              {formatCurrency(r.days31To60)}
                            </td>
                            <td className="px-3.5 py-2 text-right font-mono">
                              {formatCurrency(r.over60)}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-[#fafbfc] font-semibold text-[#22292f]">
                          <td colSpan={4} className="px-3.5 py-2 text-right">
                            Subtotal — {group.vendorName}
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono">
                            {formatCurrency(group.total)}
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono">
                            {formatCurrency(group.current)}
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono">
                            {formatCurrency(group.days1To30)}
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono">
                            {formatCurrency(group.days31To60)}
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono">
                            {formatCurrency(group.over60)}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                    <tr className="border-t-2 border-[#cfd6dd] bg-[#f4f6f8] font-semibold text-[#22292f]">
                      <td colSpan={4} className="px-3.5 py-2.5 text-right">
                        Grand Total
                      </td>
                      <td
                        data-testid="reports.unpaid-bills-by-vendor.grand-total"
                        className="px-3.5 py-2.5 text-right font-mono"
                      >
                        {formatCurrency(result.grandTotal.total)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono">
                        {formatCurrency(result.grandTotal.current)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono">
                        {formatCurrency(result.grandTotal.days1To30)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono">
                        {formatCurrency(result.grandTotal.days31To60)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono">
                        {formatCurrency(result.grandTotal.over60)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </ReportResultsCard>
      )}
    </div>
  );
};
