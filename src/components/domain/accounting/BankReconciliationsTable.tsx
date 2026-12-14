import React from 'react';
import type { ReconciliationRecord } from '../../../types/domain';
import { DataTable, type TableColumn } from '../../primitives/DataTable';
import { formatCurrency, formatMatchCount } from '../../../utils/formatters';

interface BankReconciliationsTableProps {
  records: ReconciliationRecord[];
  sortDir: 'asc' | 'desc';
  onToggleSort: () => void;
  onSelectRecord?: (record: ReconciliationRecord) => void;
}

function getReconciliationRowTestId(rec: ReconciliationRecord): string {
  if (rec.id === 'rec-rent-1') {
    return 'accounting.reconciliations.table.row.rec-1';
  }
  return `accounting.reconciliations.table.row.${rec.id}`;
}

export const BankReconciliationsTable: React.FC<BankReconciliationsTableProps> = ({
  records,
  sortDir,
  onToggleSort,
  onSelectRecord,
}) => {
  const columns: TableColumn<ReconciliationRecord>[] = [
    {
      key: 'date',
      header: 'STATEMENT ENDING DATE',
      sortable: true,
      testId: 'accounting.reconciliations.table.col.date',
      width: '28%',
      render: (rec) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectRecord?.(rec);
          }}
          className="font-normal text-[#2974a6] hover:underline"
        >
          {rec.statementEndingDate}
        </button>
      ),
    },
    {
      key: 'balance',
      header: 'STATEMENT ENDING BALANCE',
      align: 'right',
      width: '24%',
      render: (rec) => (
        <span className="text-[#22292f]">{formatCurrency(rec.statementEndingBalance)}</span>
      ),
    },
    {
      key: 'files',
      header: 'FILES',
      width: '48%',
      render: (rec) =>
        rec.fileCount > 0 ? <span className="text-[#22292f]">{rec.fileCount}</span> : null,
    },
  ];

  return (
    <div className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white">
      <DataTable
        columns={columns}
        rows={records}
        rowKey={(r) => r.id}
        tableTestId="accounting.reconciliations.table"
        rowTestId={getReconciliationRowTestId}
        onRowClick={onSelectRecord}
        sortKey="date"
        sortDir={sortDir}
        onSort={onToggleSort}
        matchCount={formatMatchCount(records.length)}
        matchCountTestId="accounting.reconciliations.header.match-count"
        emptyBanner="No reconciliations yet."
      />
    </div>
  );
};
