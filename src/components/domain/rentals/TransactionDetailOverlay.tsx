import React, { useState } from 'react';
import { ArrowRight, ChevronDown, CloudDownload, HandCoins, Printer } from 'lucide-react';
import { FullScreenOverlay } from '../../layout/FullScreenOverlay';
import { SelectDropdown } from '../../primitives/Dropdowns';
import type { Lease } from '../../../types/domain';
import { formatCurrency, formatMatchCount } from '../../../utils/formatters';
import {
  formatLedgerAmount,
  type LedgerRowWithBalance,
} from '../../../utils/ledger';
import { downloadCsvReport } from '../../../utils/reportExport';

interface TransactionDetailOverlayProps {
  lease: Lease;
  rows: LedgerRowWithBalance[];
  selectedTxId: string;
  sortDir: 'asc' | 'desc';
  onToggleSort: () => void;
  onSelectTx: (txId: string) => void;
  onClose: () => void;
}

const TRANSACTION_FILTER_OPTIONS = [{ value: 'all', label: 'All transactions' }];

export const TransactionDetailOverlay: React.FC<TransactionDetailOverlayProps> = ({
  lease,
  rows,
  selectedTxId,
  sortDir,
  onToggleSort,
  onSelectTx,
  onClose,
}) => {
  const [txFilter, setTxFilter] = useState('all');

  const selectedRow = rows.find((r) => r.transaction.id === selectedTxId);
  if (!selectedRow) return null;

  const { transaction, runningBalance } = selectedRow;
  const isPayment = transaction.type === 'payment';
  const totalAllocated = transaction.allocations.reduce((sum, a) => sum + Math.abs(a.amount), 0);

  return (
    <FullScreenOverlay
      title="Transaction detail"
      subtitle={lease.displayName}
      onClose={onClose}
      overlayTestId="rentals.tx-detail.overlay"
      closeTestId="rentals.tx-detail.action.close"
      doneTestId="rentals.tx-detail.action.done"
    >
      {/* Left pane (~46% width) matching #42 */}
      <div className="w-[46%] min-w-[460px] max-w-[660px] shrink-0 overflow-y-auto border-r border-[#dce1e6] bg-white p-6">
        <div className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
          <div className="px-4 py-3.5">
            <SelectDropdown
              className="w-[205px]"
              options={TRANSACTION_FILTER_OPTIONS}
              value={txFilter}
              onChange={setTxFilter}
            />
          </div>

          <div className="flex items-center justify-between border-t border-[#e7ecf0] px-4 py-2 text-[12px] text-[#7a8793]">
            <span>{formatMatchCount(rows.length)}</span>
            <button
              type="button"
              data-testid="rentals.tx-detail.action.export"
              onClick={() =>
                downloadCsvReport(
                  `lease-ledger-${lease.id}.csv`,
                  ['DATE', 'TRANSACTION', 'MEMO', 'AMOUNT', 'BALANCE'],
                  rows.map((r) => [
                    r.transaction.date,
                    r.transaction.statusLabel,
                    r.transaction.memo,
                    formatLedgerAmount(r.transaction.amount),
                    formatCurrency(r.runningBalance),
                  ])
                )
              }
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5c6873] hover:text-[#22292f]"
            >
              <CloudDownload className="h-3.5 w-3.5 text-[#7a8793]" />
              <span>Export</span>
              <ChevronDown className="h-3 w-3 text-[#7a8793]" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table
              data-testid="rentals.tx-detail.list"
              className="w-full border-collapse text-left text-[12.5px]"
            >
              <thead>
                <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#46535f] uppercase">
                  <th className="w-[18%] border-r border-[#e5eaef] px-3 py-2">
                    <button
                      type="button"
                      onClick={onToggleSort}
                      className="inline-flex w-full items-center justify-between uppercase"
                    >
                      <span>DATE</span>
                      <span className="text-[9px] text-[#22292f]" aria-hidden="true">
                        {sortDir === 'asc' ? '▲' : '▼'}
                      </span>
                    </button>
                  </th>
                  <th className="w-[12%] border-r border-[#e5eaef] px-2 py-2">INVOICE</th>
                  <th className="w-[34%] border-r border-[#e5eaef] px-3 py-2">TRANSACTION</th>
                  <th className="w-[18%] border-r border-[#e5eaef] px-3 py-2 text-right">AMOUNT</th>
                  <th className="w-[18%] px-3 py-2 text-right">BALANCE</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#e8edf1] bg-white">
                {rows.map((row) => {
                  const tx = row.transaction;
                  const rowIsPayment = tx.type === 'payment';
                  const isSelected = tx.id === selectedTxId;

                  return (
                    <tr
                      key={tx.id}
                      data-testid={`rentals.tx-detail.list.row.${tx.id}`}
                      onClick={() => onSelectTx(tx.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#e6e9ec]' : 'hover:bg-[#f7f9fa]'
                      }`}
                    >
                      <td className="px-3 py-3 align-middle text-[#22292f]">{tx.date}</td>
                      <td className="px-2 py-3 align-middle" />
                      <td className="px-3 py-3 align-middle">
                        <div className="flex items-start gap-2 leading-snug">
                          <span className="mt-0.5 shrink-0" aria-hidden="true">
                            {rowIsPayment ? (
                              <HandCoins className="h-3.5 w-3.5 text-[#4f8f5c]" />
                            ) : (
                              <ArrowRight className="h-3.5 w-3.5 text-[#46535f]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div
                              className={`text-[12px] font-semibold ${
                                rowIsPayment ? 'text-[#4f8f5c]' : 'text-[#22292f]'
                              }`}
                            >
                              {tx.statusLabel}
                            </div>
                            {tx.memo && (
                              <div className="mt-0.5 text-[11.5px] text-[#6d7a87]">{tx.memo}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td
                        className={`px-3 py-3 text-right align-middle font-semibold whitespace-nowrap ${
                          rowIsPayment ? 'text-[#4f8f5c]' : 'text-[#22292f]'
                        }`}
                      >
                        {formatLedgerAmount(tx.amount)}
                      </td>
                      <td className="px-3 py-3 text-right align-middle whitespace-nowrap text-[#22292f]">
                        {formatCurrency(row.runningBalance)}
                      </td>
                    </tr>
                  );
                })}

                <tr className="border-t border-[#e2e7ec] bg-white">
                  <td
                    colSpan={4}
                    className="px-3 py-3 text-[11.5px] font-bold tracking-wide text-[#22292f] uppercase"
                  >
                    PRIOR BALANCE
                  </td>
                  <td className="px-3 py-3 text-right text-[12.5px] font-bold text-[#22292f]">
                    $0.00
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right pane (~54% width) matching #42 */}
      <div className="flex-1 overflow-y-auto bg-white px-8 py-6">
        <div className="max-w-[680px]">
          <div className="flex items-center justify-between border-b border-[#e2e7ec] pb-3.5">
            <div className="flex items-baseline gap-2.5">
              <h3 className="text-[19px] font-normal text-[#22292f]">
                {isPayment ? 'Payment' : 'Charge'}
              </h3>
              <button
                type="button"
                data-testid="rentals.tx-detail.action.edit"
                onClick={() => {
                  // No-op in Chunk 2
                }}
                className="text-[13px] font-medium text-[#2974a6] hover:underline"
              >
                Edit
              </button>
            </div>

            {isPayment && (
              <button
                type="button"
                data-testid="rentals.tx-detail.action.print-receipt"
                onClick={() => {
                  // No-op in Chunk 2
                }}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5c6873] hover:text-[#22292f]"
              >
                <Printer className="h-4 w-4 text-[#7a8793]" />
                <span>Print receipt</span>
              </button>
            )}
          </div>

          {/* Detail fields */}
          <dl className="mt-5 space-y-4">
            <div>
              <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                DATE
              </dt>
              <dd
                data-testid="rentals.tx-detail.field.date"
                className="mt-0.5 text-[13.5px] text-[#22292f]"
              >
                {transaction.date}
              </dd>
            </div>

            <div>
              <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                AMOUNT
              </dt>
              <dd
                data-testid="rentals.tx-detail.field.amount"
                className="mt-0.5 text-[13.5px] text-[#22292f]"
              >
                {formatCurrency(Math.abs(transaction.amount))}
              </dd>
            </div>

            {isPayment && (
              <>
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    PAYMENT METHOD
                  </dt>
                  <dd
                    data-testid="rentals.tx-detail.field.method"
                    className="mt-0.5 text-[13.5px] text-[#22292f]"
                  >
                    {transaction.paymentMethod ?? 'Check'}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    RECEIVED FROM
                  </dt>
                  <dd
                    data-testid="rentals.tx-detail.field.received-from"
                    className="mt-0.5 text-[13.5px] text-[#22292f]"
                  >
                    {transaction.receivedFrom ?? 'Practice tenant'}
                  </dd>
                </div>
              </>
            )}

            <div>
              <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                MEMO
              </dt>
              <dd
                data-testid="rentals.tx-detail.field.memo"
                className="mt-0.5 text-[13.5px] text-[#22292f]"
              >
                {transaction.memo || '—'}
              </dd>
            </div>
          </dl>

          {/* Application to balances */}
          <div className="mt-7">
            <h4 className="mb-3 text-[14px] font-semibold text-[#22292f]">
              Application to balances
            </h4>

            <div className="overflow-hidden rounded-[4px] border border-[#dce1e6]">
              <table
                data-testid="rentals.tx-detail.table.allocations"
                className="w-full border-collapse text-left text-[13px]"
              >
                <thead>
                  <tr className="border-b border-[#dce1e6] bg-[#f4f6f8] text-[11px] font-semibold tracking-wider text-[#46535f] uppercase">
                    <th className="border-r border-[#e5eaef] px-4 py-2.5">ACCOUNT</th>
                    {isPayment && (
                      <th className="border-r border-[#e5eaef] px-4 py-2.5 text-right">BALANCE</th>
                    )}
                    <th className="px-4 py-2.5 text-right">AMOUNT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e8edf1] bg-white">
                  {transaction.allocations.map((alloc, idx) => (
                    <tr key={`${alloc.accountId}-${idx}`}>
                      <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                        {alloc.accountName}
                      </td>
                      {isPayment && (
                        <td className="border-r border-[#eff2f5] px-4 py-3 text-right text-[#22292f]">
                          {formatCurrency(runningBalance)}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right text-[#22292f]">
                        {formatCurrency(Math.abs(alloc.amount))}
                      </td>
                    </tr>
                  ))}

                  <tr
                    data-testid="rentals.tx-detail.summary.total"
                    className="border-t border-[#dce1e6] bg-white font-semibold text-[#22292f]"
                  >
                    <td className="border-r border-[#eff2f5] px-4 py-3 text-right">Total</td>
                    {isPayment && (
                      <td className="border-r border-[#eff2f5] px-4 py-3 text-right">
                        {formatCurrency(runningBalance)}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right">{formatCurrency(totalAllocated)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </FullScreenOverlay>
  );
};
