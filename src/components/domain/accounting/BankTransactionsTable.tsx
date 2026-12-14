import React from 'react';
import { DataTable, type TableColumn } from '../../primitives/DataTable';
import type { BankTransactionWithBalance } from '../../../utils/accounting';
import { formatCurrency, formatMatchCount } from '../../../utils/formatters';

interface BankTransactionsTableProps {
  rows: BankTransactionWithBalance[];
  sortDir: 'asc' | 'desc';
  onToggleSort: () => void;
  showFilterNotice: boolean;
  onOpenDeposit?: (depositId: string) => void;
  onExport?: () => void;
}

export const BankTransactionsTable: React.FC<BankTransactionsTableProps> = ({
  rows,
  sortDir,
  onToggleSort,
  showFilterNotice,
  onOpenDeposit,
  onExport,
}) => {
  const columns: TableColumn<BankTransactionWithBalance>[] = [
    {
      key: 'date',
      header: 'DATE',
      sortable: true,
      testId: 'accounting.bank-detail.table.col.date',
      width: '11%',
      render: ({ transaction }) => {
        const isDepositLink =
          transaction.num === 'DEPS' &&
          Boolean(transaction.linkedDepositId) &&
          Boolean(onOpenDeposit);
        if (isDepositLink) {
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (transaction.linkedDepositId) {
                  onOpenDeposit?.(transaction.linkedDepositId);
                }
              }}
              className="font-normal text-[#2974a6] hover:underline"
            >
              {transaction.date}
            </button>
          );
        }
        return <span className="text-[#2974a6]">{transaction.date}</span>;
      },
    },
    {
      key: 'num',
      header: 'NUM',
      width: '8%',
      render: ({ transaction }) => <span className="text-[#22292f]">{transaction.num}</span>,
    },
    {
      key: 'paidBy',
      header: 'PAID BY',
      width: '14%',
      render: ({ transaction }) => (
        <span className="text-[#22292f]">{transaction.paidBy || ''}</span>
      ),
    },
    {
      key: 'paidTo',
      header: 'PAID TO',
      width: '12%',
      render: ({ transaction }) => (
        <span className="text-[#22292f]">{transaction.paidTo || ''}</span>
      ),
    },
    {
      key: 'memo',
      header: 'MEMO',
      width: '23%',
      render: ({ transaction }) => (
        <span className="text-[#22292f]">{transaction.memo || ''}</span>
      ),
    },
    {
      key: 'payment',
      header: 'PAYMENT',
      align: 'right',
      width: '10%',
      render: ({ transaction }) =>
        transaction.paymentAmount !== null && transaction.paymentAmount !== undefined ? (
          <span className="text-[#22292f]">{formatCurrency(transaction.paymentAmount)}</span>
        ) : null,
    },
    {
      key: 'deposit',
      header: 'DEPOSIT',
      align: 'right',
      width: '10%',
      render: ({ transaction }) =>
        transaction.depositAmount !== null && transaction.depositAmount !== undefined ? (
          <span className="text-[#22292f]">{formatCurrency(transaction.depositAmount)}</span>
        ) : null,
    },
    {
      key: 'clr',
      header: 'CLR',
      align: 'center',
      width: '4%',
      render: ({ transaction }) =>
        transaction.isReconciled ? (
          <span className="font-semibold text-[#2c723c]">R</span>
        ) : transaction.cleared ? (
          <span className="text-[#22292f]">C</span>
        ) : null,
    },
    {
      key: 'balance',
      header: 'BALANCE',
      align: 'right',
      width: '10%',
      render: ({ runningBalance }) => (
        <span className="text-[#22292f]">{formatCurrency(runningBalance)}</span>
      ),
    },
  ];

  const handleRowClick = (row: BankTransactionWithBalance) => {
    if (row.transaction.num === 'DEPS' && row.transaction.linkedDepositId && onOpenDeposit) {
      onOpenDeposit(row.transaction.linkedDepositId);
    }
  };

  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(r) => r.transaction.id}
      tableTestId="accounting.bank-detail.table"
      rowTestId={(r) => `accounting.bank-detail.table.row.${r.transaction.id}`}
      onRowClick={handleRowClick}
      sortKey="date"
      sortDir={sortDir}
      onSort={onToggleSort}
      matchCount={formatMatchCount(rows.length)}
      onExport={onExport ?? (() => {})}
      exportTestId="accounting.bank-detail.filter.export"
      noticeBanner={
        showFilterNotice ? (
          <span data-testid="accounting.bank-detail.notice.filter-active">
            You are viewing a filtered list of transactions. Amounts shown here represent only the
            selected property or owner&apos;s portion of the transaction or balance.
          </span>
        ) : undefined
      }
      emptyBanner="No transactions yet."
    />
  );
};
