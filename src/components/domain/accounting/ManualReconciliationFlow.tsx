import React, { useMemo, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import type { BankAccount, ReconciliationRecord } from '../../../types/domain';
import { Button } from '../../primitives/Button';
import { formatCurrency } from '../../../utils/formatters';
import {
  computeManualReconciliationSummary,
  getPriorReconciliationEndingBalance,
  isDateOnOrBefore,
} from '../../../utils/trainingAccounting';

interface ManualReconciliationFlowProps {
  account: BankAccount;
  onCancel: () => void;
  onCompleted: (record: ReconciliationRecord) => void;
}

function parseMoney(raw: string): number {
  const cleaned = raw.replace(/[$,\s]/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

export const ManualReconciliationFlow: React.FC<ManualReconciliationFlowProps> = ({
  account,
  onCancel,
  onCompleted,
}) => {
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const reconciliations = useAppStore((s) => s.reconciliations);
  const completeManualReconciliation = useAppStore((s) => s.completeManualReconciliation);

  const priorEndingBalance = useMemo(
    () => getPriorReconciliationEndingBalance(reconciliations, account.id),
    [reconciliations, account.id]
  );

  const [step, setStep] = useState<'setup' | 'clearing'>('setup');
  const [statementEndingDate, setStatementEndingDate] = useState<string>('12/8/2026');
  const [statementChecksInput, setStatementChecksInput] = useState<string>('0.00');
  const [statementDepositsInput, setStatementDepositsInput] = useState<string>('0.00');
  const [statementEndingInput, setStatementEndingInput] = useState<string>(
    priorEndingBalance.toFixed(2)
  );
  const [setupError, setSetupError] = useState<string | null>(null);

  const [selectedClearedIds, setSelectedClearedIds] = useState<string[]>([]);
  const [checksSearch, setChecksSearch] = useState('');
  const [depositsSearch, setDepositsSearch] = useState('');

  const statementChecks = parseMoney(statementChecksInput);
  const statementDeposits = parseMoney(statementDepositsInput);
  const statementEndingBalance = parseMoney(statementEndingInput);

  const eligibleTransactions = useMemo(
    () =>
      bankTransactions.filter(
        (tx) =>
          tx.bankAccountId === account.id &&
          !tx.isReconciled &&
          !tx.reconciliationId &&
          isDateOnOrBefore(tx.date, statementEndingDate)
      ),
    [bankTransactions, account.id, statementEndingDate]
  );

  const checkRows = useMemo(
    () =>
      eligibleTransactions.filter((tx) => {
        if (!tx.paymentAmount || tx.paymentAmount <= 0) return false;
        const q = checksSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          tx.num.toLowerCase().includes(q) ||
          tx.paidTo.toLowerCase().includes(q) ||
          tx.memo.toLowerCase().includes(q)
        );
      }),
    [eligibleTransactions, checksSearch]
  );

  const depositRows = useMemo(
    () =>
      eligibleTransactions.filter((tx) => {
        if (!tx.depositAmount || tx.depositAmount <= 0) return false;
        const q = depositsSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          tx.num.toLowerCase().includes(q) ||
          tx.paidBy.toLowerCase().includes(q) ||
          tx.memo.toLowerCase().includes(q)
        );
      }),
    [eligibleTransactions, depositsSearch]
  );

  const summary = useMemo(
    () =>
      computeManualReconciliationSummary(
        bankTransactions,
        account.id,
        statementEndingDate,
        priorEndingBalance,
        statementChecks,
        statementDeposits,
        statementEndingBalance,
        selectedClearedIds
      ),
    [
      bankTransactions,
      account.id,
      statementEndingDate,
      priorEndingBalance,
      statementChecks,
      statementDeposits,
      statementEndingBalance,
      selectedClearedIds,
    ]
  );

  const toggleCleared = (txId: string) => {
    setSelectedClearedIds((prev) =>
      prev.includes(txId) ? prev.filter((id) => id !== txId) : [...prev, txId]
    );
  };

  const handleStart = () => {
    if (!statementEndingDate.trim()) {
      setSetupError('Statement ending date is required.');
      return;
    }
    const expectedEnding =
      Math.round((priorEndingBalance + statementDeposits - statementChecks) * 100) / 100;
    if (Math.abs(expectedEnding - statementEndingBalance) > 0.01) {
      setSetupError(
        `Statement math check: Beginning (${formatCurrency(priorEndingBalance)}) + Deposits (${formatCurrency(statementDeposits)}) - Checks (${formatCurrency(statementChecks)}) = ${formatCurrency(expectedEnding)}, which does not match Ending balance (${formatCurrency(statementEndingBalance)}).`
      );
      return;
    }
    setSetupError(null);
    setStep('clearing');
  };

  const handleFinish = () => {
    if (!summary.isBalanced) return;
    const record: ReconciliationRecord = {
      id: `rec-${account.id}-${Date.now()}`,
      bankAccountId: account.id,
      statementEndingDate: statementEndingDate.trim(),
      statementEndingBalance: summary.statementEndingBalance,
      fileCount: 0,
      beginningBalance: summary.beginningBalance,
      clearedChecksTotal: summary.clearedChecksTotal,
      clearedDepositsTotal: summary.clearedDepositsTotal,
      unclearedChecksTotal: summary.unclearedChecksTotal,
      unclearedDepositsTotal: summary.unclearedDepositsTotal,
      bookBalance: summary.bookBalance,
      clearedTransactionIds: [...selectedClearedIds],
      unclearedTransactionIds: summary.unclearedTransactions.map((t) => t.id),
      completedAt: new Date().toISOString(),
    };
    completeManualReconciliation(record, selectedClearedIds);
    onCompleted(record);
  };

  if (step === 'setup') {
    return (
      <div
        data-testid="accounting.reconcile-manual.setup"
        className="mt-4 rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
      >
        <h2 className="text-[20px] font-normal text-[#22292f]">
          Reconcile bank account — {account.name}
        </h2>
        <p className="mt-1 text-[13px] text-[#5c6873]">
          Enter your bank statement ending date and summary totals to begin manual reconciliation.
        </p>

        {setupError && (
          <div className="mt-4 rounded-[3px] border border-[#e3a7a3] bg-[#fdeeed] px-4 py-2.5 text-[13px] text-[#a32c20]">
            {setupError}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Statement Balance Card */}
          <div className="rounded-[4px] border border-[#dce1e6] bg-[#fafbfc] p-5">
            <h3 className="mb-4 text-[14px] font-semibold text-[#22292f]">Statement balance</h3>

            <div className="space-y-3.5 text-[13px]">
              <div className="flex items-center justify-between gap-4">
                <label className="font-medium text-[#46535f]">Statement ending date</label>
                <input
                  type="text"
                  data-testid="accounting.reconcile-manual.input.date"
                  value={statementEndingDate}
                  onChange={(e) => {
                    setStatementEndingDate(e.target.value);
                    setSetupError(null);
                  }}
                  className="h-[34px] w-[150px] rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-right text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-[#e8edf1] pt-3">
                <span className="text-[#46535f]">Beginning balance</span>
                <span
                  data-testid="accounting.reconcile-manual.beginning-balance"
                  className="font-semibold text-[#22292f]"
                >
                  {formatCurrency(priorEndingBalance)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <label className="text-[#46535f]">Total checks and withdrawals</label>
                <input
                  type="text"
                  data-testid="accounting.reconcile-manual.input.checks"
                  value={statementChecksInput}
                  onChange={(e) => {
                    setStatementChecksInput(e.target.value);
                    setSetupError(null);
                  }}
                  className="h-[34px] w-[150px] rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-right text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <label className="text-[#46535f]">Total deposits and additions</label>
                <input
                  type="text"
                  data-testid="accounting.reconcile-manual.input.deposits"
                  value={statementDepositsInput}
                  onChange={(e) => {
                    setStatementDepositsInput(e.target.value);
                    setSetupError(null);
                  }}
                  className="h-[34px] w-[150px] rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-right text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-[#dce1e6] pt-3">
                <label className="font-semibold text-[#22292f]">Ending balance</label>
                <input
                  type="text"
                  data-testid="accounting.reconcile-manual.input.ending-balance"
                  value={statementEndingInput}
                  onChange={(e) => {
                    setStatementEndingInput(e.target.value);
                    setSetupError(null);
                  }}
                  className="h-[34px] w-[150px] rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-right text-[13px] font-semibold text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Cleared Balance Preview Card */}
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
            <h3 className="mb-4 text-[14px] font-semibold text-[#22292f]">Cleared balance</h3>
            <div className="space-y-3 text-[13px] text-[#5c6873]">
              <div className="flex justify-between">
                <span>Beginning balance</span>
                <span className="font-medium text-[#22292f]">
                  {formatCurrency(priorEndingBalance)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Cleared checks and withdrawals</span>
                <span>$0.00</span>
              </div>
              <div className="flex justify-between">
                <span>Cleared deposits and additions</span>
                <span>$0.00</span>
              </div>
              <div className="flex justify-between border-t border-[#dce1e6] pt-3 font-semibold text-[#22292f]">
                <span>Cleared ending balance</span>
                <span>{formatCurrency(priorEndingBalance)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <Button
            variant="primary"
            data-testid="accounting.reconcile-manual.action.start"
            onClick={handleStart}
          >
            Start
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  // Step 2: Clearing screen (matching manual-reconciliation/03-cleared.jpg)
  return (
    <div data-testid="accounting.reconcile-manual.clearing" className="mt-4 space-y-5">
      {/* Top comparison card */}
      <div className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#e8edf1] pb-3">
          <div>
            <h2 className="text-[18px] font-normal text-[#22292f]">
              Reconcile {account.name} — Statement ending {statementEndingDate}
            </h2>
            <p className="text-[12.5px] text-[#5c6873]">
              Check off transactions that appeared on your bank statement until the difference is
              $0.00.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => setStep('setup')}
            className="text-[12.5px]"
          >
            Edit statement details
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Statement summary */}
          <div className="rounded-[4px] border border-[#e2e7ec] bg-[#fafbfc] p-4 text-[13px]">
            <div className="mb-2 text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
              Statement balance
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span>Beginning balance</span>
                <span>{formatCurrency(summary.beginningBalance)}</span>
              </div>
              <div className="flex justify-between">
                <span>Checks &amp; withdrawals</span>
                <span>{formatCurrency(summary.statementChecks)}</span>
              </div>
              <div className="flex justify-between">
                <span>Deposits &amp; additions</span>
                <span>{formatCurrency(summary.statementDeposits)}</span>
              </div>
              <div className="flex justify-between border-t border-[#dce1e6] pt-1.5 font-semibold text-[#22292f]">
                <span>Ending balance</span>
                <span>{formatCurrency(summary.statementEndingBalance)}</span>
              </div>
            </div>
          </div>

          {/* Cleared summary */}
          <div className="rounded-[4px] border border-[#e2e7ec] bg-[#fafbfc] p-4 text-[13px]">
            <div className="mb-2 text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
              Cleared balance
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span>Beginning balance</span>
                <span>{formatCurrency(summary.beginningBalance)}</span>
              </div>
              <div className="flex justify-between">
                <span>Cleared checks ({summary.clearedChecksCount})</span>
                <span data-testid="accounting.reconcile-manual.cleared-checks">
                  {formatCurrency(summary.clearedChecksTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Cleared deposits ({summary.clearedDepositsCount})</span>
                <span data-testid="accounting.reconcile-manual.cleared-deposits">
                  {formatCurrency(summary.clearedDepositsTotal)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#dce1e6] pt-1.5 font-semibold text-[#22292f]">
                <span>Cleared ending balance</span>
                <span data-testid="accounting.reconcile-manual.cleared-ending">
                  {formatCurrency(summary.clearedEndingBalance)}
                </span>
              </div>
            </div>
          </div>

          {/* Difference / Zero-diff celebration panel */}
          <div
            data-testid="accounting.reconcile-manual.difference-panel"
            className={`flex flex-col justify-center rounded-[4px] border p-4 text-center ${
              summary.isBalanced
                ? 'border-[#b8e0c2] bg-[#eef9f1]'
                : 'border-[#e2e7ec] bg-[#fafbfc]'
            }`}
          >
            {summary.isBalanced ? (
              <>
                <CheckCircle2 className="mx-auto mb-1.5 h-7 w-7 text-[#4ca15f]" />
                <div className="text-[16px] font-semibold text-[#2c723c]">You did it!</div>
                <div className="mt-1 text-[12.5px] text-[#3f6948]">
                  Difference is $0.00. Click Finish to save this reconciliation.
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  Difference
                </div>
                <div
                  data-testid="accounting.reconcile-manual.difference-amount"
                  className="mt-1 text-[24px] font-semibold text-[#c93b2b]"
                >
                  {formatCurrency(summary.endingBalanceDifference)}
                </div>
                <div className="mt-1 text-[12px] text-[#5c6873]">
                  Checks diff: {formatCurrency(summary.checksDifference)} · Deposits diff:{' '}
                  {formatCurrency(summary.depositsDifference)}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Side-by-side Clearing Tables */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Checks and other withdrawals */}
        <section className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
          <div className="flex items-center justify-between border-b border-[#e2e7ec] px-4 py-3">
            <h3 className="text-[14px] font-semibold text-[#22292f]">
              Checks and other withdrawals
            </h3>
            <div className="relative w-[170px]">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
              <input
                type="text"
                value={checksSearch}
                onChange={(e) => setChecksSearch(e.target.value)}
                placeholder="Search..."
                className="h-[30px] w-full rounded-[3px] border border-[#dce1e6] pr-2 pl-7 text-[12px] focus:border-[#2974a6] focus:outline-none"
              />
            </div>
          </div>

          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold text-[#5c6873] uppercase">
                <th className="w-[36px] px-3 py-2" />
                <th className="px-2 py-2">DATE</th>
                <th className="px-2 py-2">NUM</th>
                <th className="px-2 py-2">MEMO / PAYEE</th>
                <th className="px-3 py-2 text-right">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {checkRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#6d7985]">
                    No uncleared checks on or before {statementEndingDate}.
                  </td>
                </tr>
              ) : (
                checkRows.map((tx) => {
                  const checked = selectedClearedIds.includes(tx.id);
                  return (
                    <tr
                      key={tx.id}
                      data-testid={`accounting.reconcile-manual.tx.${tx.num || tx.id}`}
                      className={`border-b border-[#ebeff2] ${checked ? 'bg-[#eef9f1]' : ''}`}
                    >
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Clear check ${tx.num || tx.id}`}
                          data-testid={`accounting.reconcile-manual.checkbox.${tx.num || tx.id}`}
                          checked={checked}
                          onChange={() => toggleCleared(tx.id)}
                          className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                        />
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap">{tx.date}</td>
                      <td className="px-2 py-2.5 font-medium">{tx.num}</td>
                      <td className="px-2 py-2.5 text-[#46535f]">
                        {tx.paidTo ? `${tx.paidTo} — ` : ''}
                        {tx.memo}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {formatCurrency(tx.paymentAmount ?? 0)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>

        {/* Deposits and other additions */}
        <section className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
          <div className="flex items-center justify-between border-b border-[#e2e7ec] px-4 py-3">
            <h3 className="text-[14px] font-semibold text-[#22292f]">
              Deposits and other additions
            </h3>
            <div className="relative w-[170px]">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
              <input
                type="text"
                value={depositsSearch}
                onChange={(e) => setDepositsSearch(e.target.value)}
                placeholder="Search..."
                className="h-[30px] w-full rounded-[3px] border border-[#dce1e6] pr-2 pl-7 text-[12px] focus:border-[#2974a6] focus:outline-none"
              />
            </div>
          </div>

          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold text-[#5c6873] uppercase">
                <th className="w-[36px] px-3 py-2" />
                <th className="px-2 py-2">DATE</th>
                <th className="px-2 py-2">NUM</th>
                <th className="px-2 py-2">MEMO / PAYER</th>
                <th className="px-3 py-2 text-right">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {depositRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#6d7985]">
                    No uncleared deposits on or before {statementEndingDate}.
                  </td>
                </tr>
              ) : (
                depositRows.map((tx) => {
                  const checked = selectedClearedIds.includes(tx.id);
                  return (
                    <tr
                      key={tx.id}
                      data-testid={`accounting.reconcile-manual.deposit-row.${tx.id}`}
                      className={`border-b border-[#ebeff2] ${checked ? 'bg-[#eef9f1]' : ''}`}
                    >
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Clear deposit ${tx.memo || tx.id}`}
                          data-testid={`accounting.reconcile-manual.deposit-checkbox.${tx.id}`}
                          checked={checked}
                          onChange={() => toggleCleared(tx.id)}
                          className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                        />
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap">{tx.date}</td>
                      <td className="px-2 py-2.5 font-medium">{tx.num}</td>
                      <td className="px-2 py-2.5 text-[#46535f]">{tx.memo || tx.paidBy}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {formatCurrency(tx.depositAmount ?? 0)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>
      </div>

      {/* Footer action buttons */}
      <div className="flex items-center gap-3 pt-1">
        <Button
          variant="primary"
          disabled={!summary.isBalanced}
          data-testid="accounting.reconcile-manual.action.finish"
          onClick={handleFinish}
        >
          Finish
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Finish later
        </Button>
        <button
          type="button"
          onClick={onCancel}
          className="px-2 py-1.5 text-[13px] font-medium text-[#2974a6] hover:underline"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
