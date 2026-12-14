import React from 'react';
import { MoreHorizontal, Paperclip, Sparkles } from 'lucide-react';
import type { Vendor, VendorBill } from '../../../types/domain';
import { DataTable, type TableColumn } from '../../primitives/DataTable';
import { StatusBadge } from '../../primitives/StatusBadge';
import { PopoverMenu } from '../../primitives/Dropdowns';
import { formatCurrency, formatMatchCount } from '../../../utils/formatters';
import { isBillOverdue } from '../../../utils/accounting';
import {
  computeBillStatus,
  getBillPaidAmount,
  getBillRemainingBalance,
} from '../../../utils/billPayments';

interface BillsTableProps {
  bills: VendorBill[];
  vendors: Vendor[];
  sortDir: 'asc' | 'desc';
  onToggleSort: () => void;
  onInspectBill?: (billId: string) => void;
}

export const BillsTable: React.FC<BillsTableProps> = ({
  bills,
  vendors,
  sortDir,
  onToggleSort,
  onInspectBill,
}) => {
  const vendorNameById = new Map(vendors.map((v) => [v.id, v.name]));

  const columns: TableColumn<VendorBill>[] = [
    {
      key: 'ai',
      header: (
        <span className="inline-flex items-center justify-center text-[#5c6873]" title="AI status">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
      ),
      align: 'center',
      width: '44px',
      render: () => (
        <span className="inline-flex items-center justify-center text-[#9ba7b4]">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
      ),
    },
    {
      key: 'dueDate',
      header: 'DUE DATE',
      sortable: true,
      testId: 'accounting.bills.table.col.due-date',
      width: '16%',
      render: (bill) => {
        const status = computeBillStatus(bill);
        const overdue = status === 'Overdue' || (status !== 'Paid' && isBillOverdue(bill.dueDate));
        const isPartial = status === 'Partially paid';
        return (
          <div className="leading-snug">
            <div className="text-[#22292f]">{bill.dueDate || 'Unknown'}</div>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {bill.isIncompleteObservation && (
                <span
                  data-testid={`accounting.bills.table.row.${bill.id}.observation-badge`}
                  className="inline-flex rounded-[3px] border border-[#cfd7de] bg-[#f4f6f8] px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wider text-[#5c6873] uppercase"
                >
                  OBSERVATION
                </span>
              )}
              {isPartial && (
                <span
                  data-testid={`accounting.bills.table.row.${bill.id}.partial-badge`}
                  className="inline-flex rounded-[3px] border border-[#e3c37b] bg-[#fdf5e0] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#8a6110] uppercase"
                >
                  PARTIALLY PAID
                </span>
              )}
              {overdue && !isPartial && (
                <StatusBadge
                  variant="danger"
                  testId={`accounting.bills.table.row.${bill.id}.overdue-badge`}
                >
                  OVERDUE
                </StatusBadge>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'vendor',
      header: 'VENDORS',
      width: '18%',
      render: (bill) => (
        <span className="text-[#22292f]">
          {vendorNameById.get(bill.vendorId) ?? bill.vendorId}
        </span>
      ),
    },
    {
      key: 'memo',
      header: 'MEMO',
      width: '30%',
      render: (bill) => <span className="text-[#22292f]">{bill.memo}</span>,
    },
    {
      key: 'refNo',
      header: 'REF NO.',
      width: '14%',
      render: (bill) => {
        const attachmentCount = bill.attachments?.length ?? 0;
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid={`accounting.bills.table.row.${bill.id}.inspect`}
              onClick={() => onInspectBill?.(bill.id)}
              className="font-medium text-[#2974a6] hover:underline"
            >
              {bill.referenceNumber || bill.id}
            </button>
            {attachmentCount > 0 && (
              <span
                data-testid={`accounting.bills.table.row.${bill.id}.attachment-count`}
                className="inline-flex items-center gap-0.5 rounded-[3px] border border-[#c7dce9] bg-[#eef6fb] px-1.5 py-0.5 text-[10.5px] font-medium text-[#2974a6]"
              >
                <Paperclip className="h-3 w-3" />
                {attachmentCount}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'amount',
      header: <span className="pr-[38px]">AMOUNT</span>,
      align: 'right',
      width: '18%',
      render: (bill) => {
        const remaining = getBillRemainingBalance(bill);
        const paid = getBillPaidAmount(bill);
        return (
          <div className="inline-flex items-center justify-end gap-3">
            <div className="text-right">
              <div
                data-testid={`accounting.bills.table.row.${bill.id}.remaining`}
                className="text-[#22292f]"
              >
                {formatCurrency(remaining)}
              </div>
              {paid > 0 && remaining > 0 && (
                <div className="text-[11px] text-[#5c6873]">
                  Paid {formatCurrency(paid)} of {formatCurrency(bill.totalAmount)}
                </div>
              )}
            </div>
          <PopoverMenu
            align="right"
            trigger={({ toggle }) => (
              <button
                type="button"
                aria-label={`Actions for bill ${bill.referenceNumber || bill.id}`}
                data-testid={`accounting.bills.table.row.${bill.id}.actions`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle();
                }}
                className="flex h-[26px] w-[26px] items-center justify-center rounded-full border border-[#cfd7de] text-[#6d7a87] hover:border-[#a7b3be] hover:bg-[#f4f6f8] hover:text-[#22292f]"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            )}
            items={[
              {
                label: 'View details & attachments',
                testId: `accounting.bills.table.row.${bill.id}.action.view`,
                onClick: () => onInspectBill?.(bill.id),
              },
            ]}
          />
        </div>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={bills}
      rowKey={(b) => b.id}
      tableTestId="accounting.bills.table"
      rowTestId={(b) => `accounting.bills.table.row.${b.id}`}
      sortKey="dueDate"
      sortDir={sortDir}
      onSort={onToggleSort}
      matchCount={formatMatchCount(bills.length)}
      matchCountTestId="accounting.bills.header.match-count"
      emptyBanner="No unpaid bills found."
    />
  );
};
