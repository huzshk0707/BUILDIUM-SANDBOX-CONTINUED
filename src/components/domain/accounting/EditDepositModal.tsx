import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, X } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { usePracticeStore } from '../../../store/usePracticeStore';
import type { BankDeposit, UndepositedPayment } from '../../../types/domain';
import { SelectDropdown } from '../../primitives/Dropdowns';
import { DateInput } from '../../primitives/FormControls';
import { AlertBanner } from '../../primitives/AlertBanner';
import { formatCurrency } from '../../../utils/formatters';

interface EditDepositModalProps {
  deposit: BankDeposit;
  onClose: () => void;
}

export const EditDepositModal: React.FC<EditDepositModalProps> = ({ deposit, onClose }) => {
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const leases = useAppStore((s) => s.leases);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const updateBankDeposit = useAppStore((s) => s.updateBankDeposit);
  const deleteBankDeposit = useAppStore((s) => s.deleteBankDeposit);

  const practiceMode = usePracticeStore((s) => s.mode);
  const activeLessonId = usePracticeStore((s) => s.activeLessonId);

  const [selectedAccountId, setSelectedAccountId] = useState<string>(deposit.bankAccountId);
  const [date, setDate] = useState<string>(deposit.date);
  const [memo, setMemo] = useState<string>(deposit.memo);
  const [error, setError] = useState<string | null>(null);

  const accountOptions = useMemo(
    () => bankAccounts.map((acct) => ({ value: acct.id, label: acct.name })),
    [bankAccounts]
  );

  const linkedPayments = useMemo(() => {
    return deposit.paymentTransactionIds.map((txId) => {
      for (const lease of leases) {
        const entry = lease.ledgerEntries.find((e) => e.id === txId);
        if (entry) {
          const property = properties.find((p) => p.id === lease.propertyId);
          const unit = units.find((u) => u.id === lease.unitId);
          return {
            id: entry.id,
            leaseId: lease.id,
            date: entry.date,
            propertyUnit:
              property && unit
                ? `${property.name} / ${unit.label}`
                : 'Sample property / TRAINING-05',
            memo: entry.memo,
            checkNumber: entry.checkNumber ?? '',
            method: entry.paymentMethod ?? 'Check',
            amount: Math.abs(entry.amount),
          };
        }
      }
      return {
        id: txId,
        leaseId: 'lease-training-05',
        date: '11/5/2026',
        propertyUnit: 'Sample property / TRAINING-05',
        memo: 'Lesson 5 offline rent receipt',
        checkNumber: '',
        method: 'Check' as const,
        amount: deposit.totalAmount,
      };
    });
  }, [deposit, leases, properties, units]);

  const handleSave = () => {
    if (!selectedAccountId) {
      setError('Bank account is required.');
      return;
    }
    if (!date.trim()) {
      setError('Date is required.');
      return;
    }

    updateBankDeposit(deposit.id, {
      bankAccountId: selectedAccountId,
      date: date.trim(),
      memo: memo.trim(),
    });
    onClose();
  };

  const handleDelete = () => {
    const restorePayments: UndepositedPayment[] = linkedPayments.map((lp) => ({
      id: lp.id,
      leaseId: lp.leaseId,
      date: lp.date,
      method: lp.method,
      amount: lp.amount,
      memo: lp.memo,
      depositId: null,
    }));
    deleteBankDeposit(deposit.id, restorePayments);
    onClose();
  };

  const footerLeftPadding =
    practiceMode === 'practice' && activeLessonId ? 'pl-[448px]' : 'pl-[292px]';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit deposit"
      data-testid="accounting.edit-deposit-modal"
      className="fixed inset-0 z-[55] flex flex-col bg-[#f7f9fa]"
    >
      {/* Top Header */}
      <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-[#dce1e6] bg-[#f4f6f8] px-6">
        <h2 className="text-[16px] font-semibold text-[#22292f]">Edit deposit</h2>
        <button
          type="button"
          aria-label="Close Edit deposit"
          data-testid="accounting.edit-deposit-modal.action.close"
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
          <div className="max-w-[780px] space-y-4">
            <SelectDropdown
              label="BANK ACCOUNT *"
              options={accountOptions}
              value={selectedAccountId}
              onChange={(val) => {
                setSelectedAccountId(val);
                setError(null);
              }}
              testId="accounting.edit-deposit-modal.select.account"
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
              testId="accounting.edit-deposit-modal.input.date"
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
                data-testid="accounting.edit-deposit-modal.input.memo"
                onChange={(e) => setMemo(e.target.value)}
                className="w-full rounded-[4px] border border-[#d4dbe1] bg-white px-3 py-2 text-[13px] text-[#22292f] outline-none transition-colors focus:border-[#66b376]"
              />
              <div className="mt-1 text-right text-[11px] text-[#8996a3]">
                {245 - memo.length}
              </div>
            </div>
          </div>

          {/* Summary Card */}
          <div
            data-testid="accounting.edit-deposit-modal.summary.total"
            className="rounded-[4px] border border-[#dce1e6] bg-white px-8 py-6 shadow-[0_2px_8px_rgba(16,38,56,0.05)]"
          >
            <div className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
              TOTAL DEPOSIT AMOUNT
            </div>
            <div className="mt-1.5 text-[24px] font-bold text-[#22292f]">
              {formatCurrency(deposit.totalAmount)}
            </div>
            <div
              data-testid="accounting.edit-deposit-modal.summary.count"
              className="mt-1 text-[13px] font-semibold text-[#22292f]"
            >
              {linkedPayments.length}{' '}
              {linkedPayments.length === 1 ? 'deposited payment' : 'deposited payments'}
            </div>
          </div>

          {/* Other deposit items */}
          <section
            data-testid="accounting.edit-deposit-modal.section.other-items"
            className="space-y-2"
          >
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

          {/* Payments */}
          <section
            data-testid="accounting.edit-deposit-modal.section.payments"
            className="space-y-2.5"
          >
            <h3 className="text-[13px] font-bold text-[#22292f]">Payments</h3>

            <div className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white">
              <table
                data-testid="accounting.edit-deposit-modal.table.payments"
                className="w-full border-collapse text-left text-[13px]"
              >
                <thead>
                  <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[11px] font-semibold tracking-wider text-[#46535f] uppercase">
                    <th className="w-[15%] border-r border-[#e5eaef] px-4 py-2.5">DATE</th>
                    <th className="w-[26%] border-r border-[#e5eaef] px-4 py-2.5">
                      PROPERTY - UNIT
                    </th>
                    <th className="w-[29%] border-r border-[#e5eaef] px-4 py-2.5">MEMO</th>
                    <th className="w-[15%] border-r border-[#e5eaef] px-4 py-2.5">CHECK NO.</th>
                    <th className="w-[15%] px-4 py-2.5 text-right">AMOUNT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e8edf1]">
                  {linkedPayments.map((row) => (
                    <tr key={row.id} className="hover:bg-[#f9fbfc]">
                      <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                        {row.date}
                      </td>
                      <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                        {row.propertyUnit}
                      </td>
                      <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                        {row.memo}
                      </td>
                      <td className="border-r border-[#eff2f5] px-4 py-3 text-[#22292f]">
                        {row.checkNumber}
                      </td>
                      <td className="px-4 py-3 text-right text-[#22292f]">
                        {formatCurrency(row.amount)}
                      </td>
                    </tr>
                  ))}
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
              data-testid="accounting.edit-deposit-modal.input.attachment"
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
        className={`flex h-[68px] shrink-0 items-center justify-between bg-[#14364d] pr-8 ${footerLeftPadding}`}
      >
        <div className="flex items-center gap-4">
          <button
            type="button"
            data-testid="accounting.edit-deposit-modal.action.save"
            onClick={handleSave}
            className="h-[38px] rounded-[4px] bg-[#66b376] px-6 text-[13px] font-medium text-white transition-colors hover:bg-[#56a366]"
          >
            Save
          </button>

          <button
            type="button"
            data-testid="accounting.edit-deposit-modal.action.print"
            onClick={() => {
              // No-op in Chunk 4
            }}
            className="px-2 py-2 text-[13px] font-semibold text-white transition-colors hover:text-[#bfd0de]"
          >
            Print
          </button>

          <button
            type="button"
            data-testid="accounting.edit-deposit-modal.action.cancel"
            onClick={onClose}
            className="px-2 py-2 text-[13px] font-semibold text-white transition-colors hover:text-[#bfd0de]"
          >
            Cancel
          </button>
        </div>

        <button
          type="button"
          data-testid="accounting.edit-deposit-modal.action.delete"
          onClick={handleDelete}
          className="px-3 py-2 text-[13px] font-semibold text-white transition-colors hover:text-[#ff9c94]"
        >
          Delete
        </button>
      </div>
    </div>,
    document.body
  );
};
