import React from 'react';
import type {
  UnpaidBillReportRow,
  UnpaidBillsSummaryRow,
} from '../../../utils/reportComputations';
import { formatCurrency } from '../../../utils/formatters';

export interface UnpaidBillsPdfPreviewProps {
  propertyName: string;
  asOfDate: string;
  rows: UnpaidBillReportRow[];
  summaryRows: UnpaidBillsSummaryRow[];
  grandTotal: {
    total: number;
    current: number;
    days1To30: number;
    days31To60: number;
    over60: number;
  };
  generatedAt?: string;
  showGridLines?: boolean;
  orientation?: 'Portrait' | 'Landscape';
  reportMessage?: string;
}

function formatPlainAmount(val: number): string {
  if (val === 0) return '';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const UnpaidBillsPdfPreview: React.FC<UnpaidBillsPdfPreviewProps> = ({
  propertyName,
  asOfDate,
  rows,
  summaryRows,
  grandTotal,
  generatedAt = '12/09/2026 11:12:53',
  showGridLines = false,
  orientation = 'Portrait',
  reportMessage,
}) => {
  const cellBorder = showGridLines ? 'border border-[#cfd5dc]' : '';
  const widthClass = orientation === 'Landscape' ? 'w-[840px] min-h-[600px]' : 'w-[660px] min-h-[850px]';

  return (
    <div
      data-testid="reports.export-modal.preview.page"
      className={`pdf-print-target mx-auto flex flex-col justify-between bg-white px-8 pt-7 pb-6 text-[#1a1f24] shadow-[0_2px_10px_rgba(0,0,0,0.35)] ${widthClass}`}
    >
      <div>
        {/* Document Header */}
        <div className="flex items-start justify-between">
          <div className="flex flex-col items-center">
            {/* Green isometric sandbox house icon matching #58 */}
            <svg viewBox="0 0 48 32" className="h-7 w-11" aria-hidden="true">
              <polygon
                points="24,2 44,14 24,26 4,14"
                fill="none"
                stroke="#66b376"
                strokeWidth="2.5"
              />
              <polyline
                points="14,14 22,19 34,10"
                fill="none"
                stroke="#5c6873"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="mt-0.5 text-[14px] leading-none font-semibold tracking-tight">
              <span className="text-[#66b376]">Buildium</span>{' '}
              <span className="text-[#4a5560]">Sandbox</span>
            </div>
          </div>

          <div className="text-center">
            <h2 className="text-[20px] font-normal tracking-tight text-[#11161a]">
              Unpaid Bills By Property
            </h2>
            <div className="mt-1 text-[11px] text-[#22292f]">
              For {propertyName}
            </div>
            <div className="text-[11px] text-[#22292f]">As of {asOfDate}</div>
          </div>

          <div className="text-right text-[10px] text-[#7a8692]">Sample Reports</div>
        </div>

        {reportMessage && (
          <div className="mt-3 text-center text-[10.5px] italic text-[#4a5560]">
            {reportMessage}
          </div>
        )}

        {/* Section Header */}
        <div className="mt-6 mb-1.5 text-[10px] font-medium text-[#3b4650]">
          {propertyName}
        </div>

        {/* Table 1: Detailed unpaid bills */}
        <table className="w-full border-collapse text-[9.5px]">
          <thead>
            <tr className="bg-[#cfd3d7] text-[#11161a]">
              <th colSpan={6} className={`px-1.5 py-1 text-left font-semibold ${cellBorder}`} />
              <th
                colSpan={4}
                className={`border-b border-[#b9bfc6] px-1.5 py-1 text-center font-bold ${cellBorder}`}
              >
                Aged Amounts
              </th>
            </tr>
            <tr className="bg-[#cfd3d7] text-[#11161a]">
              <th className={`px-1.5 py-1.5 text-left font-medium ${cellBorder}`}>Date</th>
              <th className={`px-1.5 py-1.5 text-left font-medium ${cellBorder}`}>Vendor</th>
              <th className={`px-1.5 py-1.5 text-left font-medium ${cellBorder}`}>Ref. No</th>
              <th className={`px-1.5 py-1.5 text-left font-medium ${cellBorder}`}>Description</th>
              <th className={`px-1.5 py-1.5 text-left font-medium ${cellBorder}`}>Due Date</th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>Total</th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>Current</th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>1-30 Days</th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>31-60 Days</th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>Over 60 Days</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.billId} className="border-b border-[#e5e9ed]">
                <td className={`px-1.5 py-1.5 whitespace-nowrap ${cellBorder}`}>{row.date}</td>
                <td className={`px-1.5 py-1.5 whitespace-nowrap ${cellBorder}`}>{row.vendorName}</td>
                <td className={`px-1.5 py-1.5 whitespace-nowrap ${cellBorder}`}>{row.refNo}</td>
                <td className={`px-1.5 py-1.5 ${cellBorder}`}>{row.description}</td>
                <td className={`px-1.5 py-1.5 whitespace-nowrap ${cellBorder}`}>{row.dueDate}</td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatCurrency(row.total)}
                </td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatPlainAmount(row.current)}
                </td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatPlainAmount(row.days1To30)}
                </td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatPlainAmount(row.days31To60)}
                </td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatPlainAmount(row.over60)}
                </td>
              </tr>
            ))}

            {/* Subtotal */}
            <tr className="border-b border-[#b9bfc6] font-bold">
              <td colSpan={5} className={`px-1.5 py-1.5 ${cellBorder}`}>
                Total for {propertyName}
              </td>
              <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.total)}
              </td>
              <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.current)}
              </td>
              <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.days1To30)}
              </td>
              <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.days31To60)}
              </td>
              <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.over60)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Table 2: Property Summary */}
        <table className="mt-7 w-full border-collapse text-[9.5px]">
          <thead>
            <tr className="bg-[#cfd3d7] text-[#11161a]">
              <th colSpan={2} className={`px-1.5 py-1 text-left font-semibold ${cellBorder}`} />
              <th
                colSpan={4}
                className={`border-b border-[#b9bfc6] px-1.5 py-1 text-center font-bold ${cellBorder}`}
              >
                Aged Amounts
              </th>
            </tr>
            <tr className="bg-[#cfd3d7] text-[#11161a]">
              <th className={`w-[42%] px-1.5 py-1.5 text-left font-medium ${cellBorder}`}>
                Property or Company
              </th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>Total</th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>Current</th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>1-30 Days</th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>31-60 Days</th>
              <th className={`px-1.5 py-1.5 text-right font-medium ${cellBorder}`}>Over 60 Days</th>
            </tr>
          </thead>
          <tbody>
            {summaryRows.map((s) => (
              <tr key={s.propertyId} className="border-b border-[#e5e9ed]">
                <td className={`px-1.5 py-1.5 ${cellBorder}`}>{s.propertyName}</td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatCurrency(s.total)}
                </td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatCurrency(s.current)}
                </td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatCurrency(s.days1To30)}
                </td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatCurrency(s.days31To60)}
                </td>
                <td className={`px-1.5 py-1.5 text-right whitespace-nowrap ${cellBorder}`}>
                  {formatCurrency(s.over60)}
                </td>
              </tr>
            ))}

            <tr className="border-b-[3px] border-double border-[#22292f] font-bold">
              <td className={`px-1.5 py-2 ${cellBorder}`}>Grand total</td>
              <td className={`px-1.5 py-2 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.total)}
              </td>
              <td className={`px-1.5 py-2 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.current)}
              </td>
              <td className={`px-1.5 py-2 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.days1To30)}
              </td>
              <td className={`px-1.5 py-2 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.days31To60)}
              </td>
              <td className={`px-1.5 py-2 text-right whitespace-nowrap ${cellBorder}`}>
                {formatCurrency(grandTotal.over60)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* PDF Document Footer */}
      <div className="mt-10 flex items-center justify-between pt-4 text-[9.5px] text-[#6d7985]">
        <span>Generated {generatedAt}</span>
        <span>Page 1 of 1</span>
      </div>
    </div>
  );
};
