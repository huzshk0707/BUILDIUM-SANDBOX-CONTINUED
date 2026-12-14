import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, X } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { usePracticeStore } from '../../../store/usePracticeStore';
import { SelectDropdown } from '../../primitives/Dropdowns';
import { Checkbox, DateInput } from '../../primitives/FormControls';
import { AlertBanner } from '../../primitives/AlertBanner';
import { formatCurrency } from '../../../utils/formatters';
import { getNextDepositNumber, getNextTrustBankTxNumber } from '../../../utils/accounting';

interface RecordDepositModalProps {
  defaultAccountId: string;
  onClose: () => void;
}

const DEFAULT_DEPOSIT_DATE = '11/6/2026';
const DEFAULT_DEPOSIT_MEMO = 'Lesson 5 deposit of offline rent receipt';

export const RecordDepositModal: React.FC<RecordDepositModalProps> = ({
  defaultAccountId,
  onClose,
}) => {
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const bankDeposits = useAppStore((s) => s.bankDeposits);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const undepositedPayments = useAppStore((s) => s.undepositedPayments);
  const leases = useAppStore((s) => s.leases);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const tenants = useAppStore((s) => s.tenants);
  const addBankDeposit = useAppStore((s) => s.addBankDeposit);
  const setBankToastMessage = useAppStore((s) => s.setBankToastMessage);

  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const practiceMode = usePracticeStore((s) => s.mode);
  const activeLessonId = usePracticeStore((s) => s.activeLessonId);
  const isLesson6Active =
    practiceMode === 'practice' && activeLessonId === 'accounting-record-deposit';
  const isTaskMode = activeEnvironmentId.startsWith('task-attempt:');

  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    defaultAccountId || 'acct-trust'
  );
  const [date, setDate] = useState<string>(DEFAULT_DEPOSIT_DATE);
  const [memo, setMemo] = useState<string>(isTaskMode ? '' : DEFAULT_DEPOSIT_MEMO);
  const [printSlips, setPrintSlips] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    isLesson6Active || isTaskMode ? [] : undepositedPayments.filter((payment) => {
      const lease = leases.find((row) => row.id === payment.leaseId);
      return properties.find((row) => row.id === lease?.propertyId)?.defaultBankAccountId === selectedAccountId;
    }).map((payment) => payment.id)
  );
  const [error, setError] = useState<string | null>(null);

  const accountOptions = useMemo(
    () => bankAccounts.map((acct) => ({ value: acct.id, label: acct.name })),
    [bankAccounts]
  );

  const activeAccount = bankAccounts.find((a) => a.id === selectedAccountId);

  const enrichedPayments = useMemo(() => {
    return undepositedPayments.map((payment) => {
      const lease = leases.find((l) => l.id === payment.leaseId);
      const property = properties.find((p) => p.id === lease?.propertyId);
      const unit = units.find((u) => u.id === lease?.unitId);
      const tenant = tenants.find((t) => lease?.tenantIds.includes(t.id));
      const ledgerEntry = lease?.ledgerEntries.find((e) => e.id === payment.id);
      return {
        payment,
        propertyUnit:
          property && unit
            ? `${property.name} / ${unit.label}`
            : 'Sample property / TRAINING-05',
        unitLabel: unit?.label ?? 'TRAINING-05',
        tenantName: tenant?.name ?? ledgerEntry?.receivedFrom ?? 'Practice tenant',
        checkNumber: ledgerEntry?.checkNumber ?? '',
      };
    });
  }, [undepositedPayments, leases, properties, units, tenants]);

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => undepositedPayments.some((p) => p.id === id)),
    [selectedIds, undepositedPayments]
  );

  const selectedPayments = useMemo(
    () => undepositedPayments.filter((p) => validSelectedIds.includes(p.id)),
    [undepositedPayments, validSelectedIds]
  );

  const totalAmount = useMemo(
    () =>
      Math.round(selectedPayments.reduce((sum, p) => sum + p.amount, 0) * 100) / 100,
    [selectedPayments]
  );

  const allSelected =
    undepositedPayments.length > 0 && validSelectedIds.length === undepositedPayments.length;

  const toggleSelectAll = (checked: boolean) => {
    setError(null);
    setSelectedIds(checked ? undepositedPayments.map((p) => p.id) : []);
  };

  const togglePayment = (id: string, checked: boolean) => {
    setError(null);
    setSelectedIds((prev) =>
      checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id)
    );
  };

  const handleSave = (addAnother: boolean) => {
    if (!selectedAccountId) {
      setError('Bank account is required.');
      return;
    }
    if (!date.trim()) {
      setError('Date is required.');
      return;
    }
    if (selectedPayments.length === 0) {
      setError('Select at least one undeposited payment to record a deposit.');
      return;
    }

    const firstLease = leases.find((row) => row.id === selectedPayments[0].leaseId);
    const propertyId = firstLease?.propertyId ?? 'prop-sample';

    const nextDepNum = getNextDepositNumber(bankDeposits);
    const depositId = `dep-${nextDepNum}`;
    const txPrefix = selectedAccountId === 'acct-trust' ? 'bt-trust-' : 'bt-rent-';
    const nextTxNum = getNextTrustBankTxNumber(bankTransactions, txPrefix);
    const firstEnriched = enrichedPayments.find((e) => e.payment.id === selectedPayments[0].id);

    const deposit = {
      id: depositId,
      bankAccountId: selectedAccountId,
      date: date.trim(),
      memo: memo.trim(),
      printDepositSlips: printSlips,
      paymentTransactionIds: selectedPayments.map((p) => p.id),
      otherItems: [],
      totalAmount,
    };

    const bankTx = {
      id: `${txPrefix}${nextTxNum}`,
      bankAccountId: selectedAccountId,
      propertyId,
      date: date.trim(),
      num: 'DEPS',
      paidBy: firstEnriched?.unitLabel ?? 'TRAINING-05',
      paidTo: '',
      memo: memo.trim(),
      paymentAmount: null,
      depositAmount: totalAmount,
      cleared: false,
      linkedDepositId: depositId,
    };

    addBankDeposit(
      deposit,
      bankTx,
      selectedPayments.map((p) => p.id)
    );
    setBankToastMessage('Added deposit successfully');

    if (addAnother) {
      setDate(DEFAULT_DEPOSIT_DATE);
      setMemo('');
      setPrintSlips(false);
      setSelectedIds([]);
      setError(null);
      return;
    }

    onClose();
  };

  const footerLeftPadding =
    practiceMode === 'practice' && activeLessonId ? 'pl-[448px]' : 'pl-[292px]';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Record deposit"
      data-testid="accounting.deposit-modal"
      className="fixed inset-0 z-[55] flex flex-col bg-[#f7f9fa]"
    >
      {/* Top Header */}
      <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-[#dce1e6] bg-[#f4f6f8] px-6">
        <h2 className="text-[16px] font-semibold text-[#22292f]">Record deposit</h2>
        <button
          type="button"
          aria-label="Close Record deposit"
          data-testid="accounting.deposit-modal.action.close"
          onClick={onClose}
          className="rounded-[4px] p-1.5 text-[#7a8793] transition-colors hover:bg-[#e7ecf0] hover:text-[#22292f]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto bg-white px-8 py-6">
        <div className="mx-auto max-w-[1160px] space-y-6">
          {error && <AlertBanner variant="error" message={error} />}

          {/* Form fields */}
          <div className="max-w-[540px] space-y-4">
            <SelectDropdown
              label="BANK ACCOUNT *"
              options={accountOptions}
              value={selectedAccountId}
              onChange={(val) => {
                setSelectedAccountId(val);
                setError(null);
              }}
              testId="accounting.deposit-modal.select.account"
              className="w-[340px]"
            />

            <DateInput
              label="DATE"
              requiredMark
              value={date}
              onChange={(val) => {
                setDate(val);
                setError(null);
              }}
              testId="accounting.deposit-modal.input.date"
              className="w-[150px]"
            />

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                MEMO
              </label>
              <textarea
                rows={2}
                maxLength={245}
                value={memo}
                data-testid="accounting.deposit-modal.input.memo"
                onChange={(e) => setMemo(e.target.value)}
                className="w-full rounded-[4px] border border-[#d4dbe1] bg-white px-3 py-2 text-[13px] text-[#22292f] outline-none transition-colors focus:border-[#66b376]"
              />
              <div className="mt-1 text-right text-[11px] text-[#8996a3]">
                {245 - memo.length}
              </div>
            </div>
          </div>

          {/* Summary Card */}
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-[4px] border border-[#dce1e6] bg-white px-8 py-6 shadow-[0_2px_8px_rgba(16,38,56,0.05)]">
            <div>
              <div className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                TOTAL DEPOSIT AMOUNT
              </div>
              <div
                data-testid="accounting.deposit-modal.summary.total"
                className="mt-1 text-[24px] font-bold text-[#22292f]"
              >
                {formatCurrency(totalAmount)}
              </div>
              <div
                data-testid="accounting.deposit-modal.summary.count"
                className="mt-1 text-[13px] font-semibold text-[#22292f]"
              >
                {selectedPayments.length}{' '}
                {selectedPayments.length === 1 ? 'undeposited payment' : 'undeposited payments'}
              </div>
            </div>

            <div className="pr-16">
              <Checkbox
                label="Print deposit slips"
                checked={printSlips}
                onChange={setPrintSlips}
                testId="accounting.deposit-modal.checkbox.print-slips"
              />
            </div>
          </div>

          {/* Other deposit items */}
          <section data-testid="accounting.deposit-modal.section.other-items" className="space-y-2">
            <h3 className="text-[13px] font-bold text-[#22292f]">Other deposit items</h3>
            <button
              type="button"
              onClick={() => {
                // No-op in Chunk 4
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2974a6] hover:underline"
            >
              <Plus className="h-4 w-4 text-[#7a8793]" />
              <span>Add another</span>
            </button>
          </section>

          {/* Undeposited payments */}
          <section
            data-testid="accounting.deposit-modal.section.undeposited"
            className="space-y-2.5"
          >
            <h3 className="text-[13px] font-bold text-[#22292f]">
              Undeposited payments for {activeAccount?.name ?? 'Trust account'}
            </h3>

            <div className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white">
              <table
                data-testid="accounting.deposit-modal.table.undeposited"
                className="w-full border-collapse text-left text-[13px]"
              >
                <thead>
                  <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[11px] font-semibold tracking-wider text-[#46535f] uppercase">
                    <th className="w-[46px] border-r border-[#e5eaef] px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label="Select all undeposited payments"
                        checked={allSelected}
                        disabled={undepositedPayments.length === 0}
                        onChange={(e) => toggleSelectAll(e.target.checked)}
                        className="h-4 w-4 accent-[#66b376]"
                      />
                    </th>
                    <th className="w-[12%] border-r border-[#e5eaef] px-4 py-2.5">DATE</th>
                    <th className="w-[26%] border-r border-[#e5eaef] px-4 py-2.5">
                      PROPERTY - UNIT
                    </th>
                    <th className="w-[18%] border-r border-[#e5eaef] px-4 py-2.5">NAME</th>
                    <th className="w-[22%] border-r border-[#e5eaef] px-4 py-2.5">MEMO</th>
                    <th className="w-[10%] border-r border-[#e5eaef] px-4 py-2.5">CHECK NO.</th>
                    <th className="w-[12%] px-4 py-2.5 text-right">AMOUNT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e8edf1]">
                  {enrichedPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[13px] text-[#6d7a87]">
                        No undeposited payments.
                      </td>
                    </tr>
                  ) : (
                    enrichedPayments.map((row) => {
                      const checked = validSelectedIds.includes(row.payment.id);
                      return (
                        <tr key={row.payment.id} className="hover:bg-[#f9fbfc]">
                          <td className="border-r border-[#eff2f5] px-3 py-3 text-center">
                            <input
                              type="checkbox"
                              data-testid={`accounting.deposit-modal.checkbox.row.${row.payment.id}`}
                              aria-label={`Select payment ${row.payment.date} ${formatCurrency(row.payment.amount)}${row.checkNumber ? ` Check #${row.checkNumber}` : ''} (${row.payment.id})`}
                              checked={checked}
                              onChange={(e) => togglePayment(row.payment.id, e.target.checked)}
                              className="h-4 w-4 cursor-pointer accent-[#66b376]"
                            />
                          </td>
                          <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                            {row.payment.date}
                          </td>
                          <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                            {row.propertyUnit}
                          </td>
                          <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                            {row.tenantName}
                          </td>
                          <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                            {row.payment.memo}
                          </td>
                          <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                            <div className="font-medium">{row.checkNumber || '—'}</div>
                            <div className="font-mono text-[10.5px] text-[#6d7a87]">
                              {row.payment.id}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-[#22292f]">
                            {formatCurrency(row.payment.amount)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Attachment dropzone */}
          <section className="space-y-2 pb-4">
            <div className="text-[13px] text-[#22292f]">
              <span className="font-bold">Attachment</span>{' '}
              <span className="text-[#5c6873]">(1 file up to 1000kb)</span>
            </div>
            <div
              data-testid="accounting.deposit-modal.input.attachment"
              className="flex h-[84px] items-center justify-center rounded-[4px] border border-dashed border-[#b6c2cc] bg-white text-[13px] text-[#6d7a87]"
            >
              <span>
                Drag &amp; drop file here or{' '}
                <span className="cursor-pointer text-[#66b376] underline">browse</span>
              </span>
            </div>
          </section>
        </div>
      </div>

      {/* Dark Footer */}
      <div
        className={`flex h-[68px] shrink-0 items-center gap-3 bg-[#14364d] pr-8 ${footerLeftPadding}`}
      >
        <button
          type="button"
          data-testid="accounting.deposit-modal.action.save"
          disabled={undepositedPayments.length === 0}
          onClick={() => handleSave(false)}
          className="h-[38px] rounded-[4px] bg-[#66b376] px-6 text-[13px] font-medium text-white transition-colors hover:bg-[#56a366] disabled:cursor-not-allowed disabled:bg-[#557c6c] disabled:opacity-60"
        >
          Save
        </button>

        <button
          type="button"
          data-testid="accounting.deposit-modal.action.save-add-another"
          disabled={undepositedPayments.length === 0}
          onClick={() => handleSave(true)}
          className="h-[38px] rounded-[4px] bg-white px-5 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#edf1f4] disabled:cursor-not-allowed disabled:opacity-60"
        >
          Save &amp; add another
        </button>

        <button
          type="button"
          data-testid="accounting.deposit-modal.action.cancel"
          onClick={onClose}
          className="px-3 py-2 text-[13px] font-semibold text-white transition-colors hover:text-[#bfd0de]"
        >
          Cancel
        </button>
      </div>
    </div>,
    document.body
  );
};
