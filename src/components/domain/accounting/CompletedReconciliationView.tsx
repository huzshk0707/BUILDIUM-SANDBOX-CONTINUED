import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { BankAccount, BankTransaction, ReconciliationRecord } from '../../../types/domain';
import { Button } from '../../primitives/Button';
import { formatCurrency } from '../../../utils/formatters';

interface CompletedReconciliationViewProps {
  account: BankAccount;
  record: ReconciliationRecord;
  bankTransactions: BankTransaction[];
  onBack: () => void;
  onUnreconcile: (reconciliationId: string) => void;
}

export const CompletedReconciliationView: React.FC<CompletedReconciliationViewProps> = ({
  account,
  record,
  bankTransactions,
  onBack,
  onUnreconcile,
}) => {
  const clearedIds = new Set(record.clearedTransactionIds ?? []);
  const unclearedIds = new Set(record.unclearedTransactionIds ?? []);

  const clearedChecks = bankTransactions.filter(
    (t) => clearedIds.has(t.id) && (t.paymentAmount ?? 0) > 0
  );
  const clearedDeposits = bankTransactions.filter(
    (t) => clearedIds.has(t.id) && (t.depositAmount ?? 0) > 0
  );
  const unclearedTxs = bankTransactions.filter((t) => unclearedIds.has(t.id));

  const isIncompleteObservation = Boolean(record.isImportedObservation);
  const beginningBalance = record.beginningBalance;
  const clearedChecksTotal = record.clearedChecksTotal;
  const clearedDepositsTotal = record.clearedDepositsTotal;
  const endingBalance = record.statementEndingBalance;
  const unclearedChecksTotal = record.unclearedChecksTotal;
  const unclearedDepositsTotal = record.unclearedDepositsTotal;
  const bookBalance =
    record.bookBalance !== undefined
      ? record.bookBalance
      : isIncompleteObservation ||
          unclearedChecksTotal === undefined ||
          unclearedDepositsTotal === undefined
        ? undefined
        : Math.round((endingBalance - unclearedChecksTotal + unclearedDepositsTotal) * 100) / 100;

  return (
    <div data-testid="accounting.reconciliations.completed-detail" className="mt-4 space-y-5">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2974a6] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to reconciliations</span>
          </button>
          <span className="text-[#c5cfd8]">|</span>
          <h2 className="text-[18px] font-normal text-[#22292f]">
            {account.name} — Reconciled as of {record.statementEndingDate}
          </h2>
        </div>

        <Button
          variant="secondary"
          data-testid="accounting.reconciliations.action.unreconcile"
          onClick={() => onUnreconcile(record.id)}
        >
          Unreconcile
        </Button>
      </div>

      {isIncompleteObservation && (
        <div
          data-testid="accounting.reconciliations.observation-notice"
          className="rounded-[4px] border border-[#f0d8a8] bg-[#fff9ec] px-4 py-2.5 text-[12.5px] text-[#7a5210]"
        >
          <strong>Imported reconciliation observation:</strong> Only the statement ending date and
          ending balance were captured in the sanitized dataset. Beginning balance, cleared totals,
          uncleared totals, and book balance are preserved as <strong>Unknown</strong> rather than
          defaulted to $0.00.
        </div>
      )}

      {/* 7-Metric Summary Strip (matching manual-reconciliation/04-completed.jpg) */}
      <div
        data-testid="accounting.reconciliations.completed-summary-strip"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-[#dce1e6] bg-[#dce1e6] sm:grid-cols-4 lg:grid-cols-7"
      >
        {[
          { label: 'BEGINNING BALANCE', value: beginningBalance, testId: 'metric-beginning' },
          { label: 'CLEARED CHECKS', value: clearedChecksTotal, testId: 'metric-cleared-checks' },
          {
            label: 'CLEARED DEPOSITS',
            value: clearedDepositsTotal,
            testId: 'metric-cleared-deposits',
          },
          { label: 'ENDING BALANCE', value: endingBalance, testId: 'metric-ending-balance' },
          {
            label: 'UNCLEARED CHECKS',
            value: unclearedChecksTotal,
            testId: 'metric-uncleared-checks',
          },
          {
            label: 'UNCLEARED DEPOSITS',
            value: unclearedDepositsTotal,
            testId: 'metric-uncleared-deposits',
          },
          { label: 'BOOK BALANCE', value: bookBalance, testId: 'metric-book-balance' },
        ].map((metric) => (
          <div key={metric.label} className="bg-white px-3.5 py-3.5">
            <div className="text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase">
              {metric.label}
            </div>
            <div
              data-testid={`accounting.reconciliations.completed.${metric.testId}`}
              className="mt-1.5 text-[15px] font-semibold text-[#22292f]"
            >
              {metric.value !== undefined ? formatCurrency(metric.value) : 'Unknown'}
            </div>
          </div>
        ))}
      </div>

      {/* Cleared Tables */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-[4px] border border-[#dce1e6] bg-white">
          <div className="border-b border-[#e2e7ec] bg-[#f8fafb] px-4 py-2.5 text-[13px] font-semibold text-[#22292f]">
            Cleared checks and withdrawals ({clearedChecks.length})
          </div>
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#e2e7ec] text-[10.5px] font-semibold text-[#5c6873] uppercase">
                <th className="px-4 py-2">DATE</th>
                <th className="px-3 py-2">NUM</th>
                <th className="px-3 py-2">MEMO</th>
                <th className="px-4 py-2 text-right">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {clearedChecks.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-4 text-center text-[#6d7985]">
                    No cleared checks.
                  </td>
                </tr>
              ) : (
                clearedChecks.map((tx) => (
                  <tr key={tx.id} className="border-b border-[#ebeff2]">
                    <td className="px-4 py-2.5">{tx.date}</td>
                    <td className="px-3 py-2.5 font-medium">{tx.num}</td>
                    <td className="px-3 py-2.5">{tx.memo}</td>
                    <td className="px-4 py-2.5 text-right">
                      {formatCurrency(tx.paymentAmount ?? 0)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        <section className="rounded-[4px] border border-[#dce1e6] bg-white">
          <div className="border-b border-[#e2e7ec] bg-[#f8fafb] px-4 py-2.5 text-[13px] font-semibold text-[#22292f]">
            Cleared deposits and additions ({clearedDeposits.length})
          </div>
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#e2e7ec] text-[10.5px] font-semibold text-[#5c6873] uppercase">
                <th className="px-4 py-2">DATE</th>
                <th className="px-3 py-2">NUM</th>
                <th className="px-3 py-2">MEMO</th>
                <th className="px-4 py-2 text-right">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {clearedDeposits.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-4 text-center text-[#6d7985]">
                    No cleared deposits.
                  </td>
                </tr>
              ) : (
                clearedDeposits.map((tx) => (
                  <tr key={tx.id} className="border-b border-[#ebeff2]">
                    <td className="px-4 py-2.5">{tx.date}</td>
                    <td className="px-3 py-2.5 font-medium">{tx.num}</td>
                    <td className="px-3 py-2.5">{tx.memo}</td>
                    <td className="px-4 py-2.5 text-right">
                      {formatCurrency(tx.depositAmount ?? 0)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>

      {/* Uncleared Transactions as of Statement Date */}
      <section
        data-testid="accounting.reconciliations.completed.uncleared-table"
        className="rounded-[4px] border border-[#dce1e6] bg-white"
      >
        <div className="border-b border-[#e2e7ec] bg-[#f8fafb] px-4 py-2.5 text-[13px] font-semibold text-[#22292f]">
          Uncleared transactions as of {record.statementEndingDate} ({unclearedTxs.length})
        </div>
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-[#e2e7ec] text-[10.5px] font-semibold text-[#5c6873] uppercase">
              <th className="px-4 py-2">DATE</th>
              <th className="px-3 py-2">NUM</th>
              <th className="px-3 py-2">PAYEE / PAYER</th>
              <th className="px-3 py-2">MEMO</th>
              <th className="px-4 py-2 text-right">PAYMENT</th>
              <th className="px-4 py-2 text-right">DEPOSIT</th>
            </tr>
          </thead>
          <tbody>
            {unclearedTxs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-5 text-center text-[#6d7985]">
                  No uncleared transactions as of {record.statementEndingDate}.
                </td>
              </tr>
            ) : (
              unclearedTxs.map((tx) => (
                <tr key={tx.id} className="border-b border-[#ebeff2]">
                  <td className="px-4 py-2.5">{tx.date}</td>
                  <td className="px-3 py-2.5 font-medium">{tx.num}</td>
                  <td className="px-3 py-2.5">{tx.paidTo || tx.paidBy}</td>
                  <td className="px-3 py-2.5">{tx.memo}</td>
                  <td className="px-4 py-2.5 text-right">
                    {tx.paymentAmount ? formatCurrency(tx.paymentAmount) : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {tx.depositAmount ? formatCurrency(tx.depositAmount) : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
};
