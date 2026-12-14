import React from 'react';
import { ArrowRight, HandCoins, MoreHorizontal } from 'lucide-react';
import { DataTable, type TableColumn } from '../../primitives/DataTable';
import { PopoverMenu } from '../../primitives/Dropdowns';
import { formatCurrency, formatMatchCount } from '../../../utils/formatters';
import { formatLedgerAmount, type LedgerRowWithBalance } from '../../../utils/ledger';

interface LedgerTableProps {
  rows: LedgerRowWithBalance[];
  sortDir: 'asc' | 'desc';
  onToggleSort: () => void;
  onSelectTransaction: (txId: string) => void;
}

export const LedgerTable: React.FC<LedgerTableProps> = ({
  rows,
  sortDir,
  onToggleSort,
  onSelectTransaction,
}) => {
  const columns: TableColumn<LedgerRowWithBalance>[] = [
    {
      key: 'date',
      header: 'DATE',
      sortable: true,
      testId: 'rentals.ledger.table.col.date',
      width: '12%',
      render: ({ transaction }) => <span className="text-[#22292f]">{transaction.date}</span>,
    },
    {
      key: 'invoice',
      header: 'INVOICE',
      testId: 'rentals.ledger.table.col.invoice',
      width: '9%',
      render: () => null,
    },
    {
      key: 'account',
      header: 'ACCOUNT',
      testId: 'rentals.ledger.table.col.account',
      width: '16%',
      render: ({ primaryAccountName }) => (
        <span className="text-[#22292f]">{primaryAccountName}</span>
      ),
    },
    {
      key: 'transaction',
      header: 'TRANSACTION',
      testId: 'rentals.ledger.table.col.transaction',
      width: '31%',
      render: ({ transaction }) => {
        const isPayment = transaction.type === 'payment';
        return (
          <div className="flex items-start gap-2.5 leading-snug">
            <span className="mt-0.5 shrink-0" aria-hidden="true">
              {isPayment ? (
                <HandCoins className="h-4 w-4 text-[#4f8f5c]" />
              ) : (
                <ArrowRight className="h-4 w-4 text-[#46535f]" />
              )}
            </span>
            <div className="min-w-0">
              <div
                className={`text-[13px] font-semibold ${
                  isPayment ? 'text-[#4f8f5c]' : 'text-[#22292f]'
                }`}
              >
                {transaction.statusLabel}
              </div>
              {transaction.memo && (
                <div className="mt-0.5 text-[12px] text-[#6d7a87]">{transaction.memo}</div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'amount',
      header: 'AMOUNT',
      align: 'right',
      testId: 'rentals.ledger.table.col.amount',
      width: '12%',
      render: ({ transaction }) => {
        const isPayment = transaction.type === 'payment';
        return (
          <span
            className={`font-semibold ${isPayment ? 'text-[#4f8f5c]' : 'text-[#22292f]'}`}
          >
            {formatLedgerAmount(transaction.amount)}
          </span>
        );
      },
    },
    {
      key: 'balance',
      header: 'BALANCE',
      align: 'right',
      testId: 'rentals.ledger.table.col.balance',
      width: '12%',
      render: ({ runningBalance }) => (
        <span className="text-[#22292f]">{formatCurrency(runningBalance)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'ACTIONS',
      align: 'right',
      width: '8%',
      render: ({ transaction }) => (
        <div className="inline-flex justify-end">
          <PopoverMenu
            align="right"
            trigger={({ toggle }) => (
              <button
                type="button"
                aria-label={`Actions for ${transaction.statusLabel}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle();
                }}
                className="flex h-[26px] w-[26px] items-center justify-center rounded-full border border-[#cfd7de] text-[#6d7a87] hover:border-[#a7b3be] hover:bg-[#f4f6f8] hover:text-[#22292f]"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            )}
            items={[]}
          />
        </div>
      ),
    },
  ];

  const footerRow = (
    <tr className="border-t border-[#e2e7ec] bg-white">
      <td
        colSpan={6}
        className="px-4 py-3 text-[12px] font-bold tracking-wide text-[#22292f] uppercase"
      >
        PRIOR BALANCE
      </td>
      <td
        data-testid="rentals.ledger.summary.prior-balance"
        className="px-4 py-3 text-right text-[13px] font-bold text-[#22292f]"
      >
        $0.00
      </td>
    </tr>
  );

  return (
    <DataTable
      tableTestId="rentals.ledger.table"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.transaction.id}
      rowTestId={(r) => `rentals.ledger.table.row.${r.transaction.id}`}
      onRowClick={(r) => onSelectTransaction(r.transaction.id)}
      sortKey="date"
      sortDir={sortDir}
      onSort={onToggleSort}
      matchCount={formatMatchCount(rows.length)}
      matchCountTestId="rentals.ledger.header.match-count"
      onExport={() => {}}
      exportTestId="rentals.ledger.action.export"
      emptyBanner="No transactions recorded on this lease yet."
      footerRow={footerRow}
    />
  );
};
