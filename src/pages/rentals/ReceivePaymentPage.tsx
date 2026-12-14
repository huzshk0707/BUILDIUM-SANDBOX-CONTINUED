import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { DateInput } from '../../components/primitives/FormControls';
import { SelectDropdown } from '../../components/primitives/Dropdowns';
import { Button } from '../../components/primitives/Button';
import { AlertBanner } from '../../components/primitives/AlertBanner';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import type { PaymentMethod } from '../../types/domain';
import { formatCurrency } from '../../utils/formatters';
import {
  computeAccountBalance,
  getNextTransactionId,
  getPaymentStatusLabel,
  LEASE_ACCOUNTS,
  parseCurrencyInput,
} from '../../utils/ledger';

interface PaymentRow {
  accountId: string;
  amountText: string;
}

const MEMO_MAX_LENGTH = 65;

const PAYMENT_METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'Check', label: 'Check' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Money Order', label: 'Money Order' },
  { value: 'EFT', label: 'EFT' },
];

export const ReceivePaymentPage: React.FC = () => {
  const { leaseId = '' } = useParams<{ leaseId: string }>();
  const navigate = useNavigate();
  const leases = useAppStore((s) => s.leases);
  const tenants = useAppStore((s) => s.tenants);
  const addLedgerEntry = useAppStore((s) => s.addLedgerEntry);
  const addUndepositedPayment = useAppStore((s) => s.addUndepositedPayment);

  const lease = useMemo(() => leases.find((l) => l.id === leaseId), [leases, leaseId]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const checkNumberRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkNumberRef.current?.focus({ preventScroll: true });
  }, []);

  const accountBalances = useMemo(() => {
    const entries = lease?.ledgerEntries ?? [];
    const map: Record<string, number> = {};
    for (const acct of LEASE_ACCOUNTS) {
      map[acct.id] = Math.max(0, computeAccountBalance(entries, acct.id));
    }
    return map;
  }, [lease]);

  const initialRentBalance = accountBalances['rent-income'] ?? 0;
  const initialAllocatedAmount =
    initialRentBalance > 0 ? Math.min(750, initialRentBalance) : 750;

  const [date, setDate] = useState<string>('11/5/2026');
  const [amountText, setAmountText] = useState<string>('$750.00');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Check');
  const [checkNumber, setCheckNumber] = useState<string>('');
  const [receivedFrom, setReceivedFrom] = useState<string>('Practice tenant');
  const [memo, setMemo] = useState<string>('Lesson 5 offline rent receipt');
  const [rows, setRows] = useState<PaymentRow[]>([
    { accountId: 'rent-income', amountText: formatCurrency(initialAllocatedAmount) },
    { accountId: '', amountText: '$0.00' },
  ]);
  const [error, setError] = useState<string | null>(null);

  const accountOptions = useMemo(
    () => LEASE_ACCOUNTS.map((a) => ({ value: a.id, label: a.name })),
    []
  );

  const receivedFromOptions = useMemo(() => {
    const names = new Set<string>(['Practice tenant']);
    tenants.forEach((t) => names.add(t.name));
    return Array.from(names).map((name) => ({ value: name, label: name }));
  }, [tenants]);

  const totalBalance = useMemo(() => {
    const sum = rows.reduce((acc, row) => {
      if (!row.accountId) return acc;
      return acc + (accountBalances[row.accountId] ?? 0);
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [rows, accountBalances]);

  const totalAllocated = useMemo(() => {
    const sum = rows.reduce((acc, row) => {
      const val = parseCurrencyInput(row.amountText);
      return Number.isNaN(val) ? acc : acc + val;
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [rows]);

  if (!lease) {
    return <PlaceholderPage title="Lease not found" />;
  }

  const handleTopAmountChange = (nextText: string) => {
    setAmountText(nextText);
    setError(null);
    const parsed = parseCurrencyInput(nextText);
    if (!Number.isNaN(parsed)) {
      setRows((prev) => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        const row0Balance = next[0].accountId ? (accountBalances[next[0].accountId] ?? 0) : 0;
        const applied = row0Balance > 0 ? Math.min(parsed, row0Balance) : parsed;
        next[0] = { ...next[0], amountText: formatCurrency(applied) };
        return next;
      });
    }
  };

  const handleTopAmountBlur = () => {
    const parsed = parseCurrencyInput(amountText);
    if (!Number.isNaN(parsed)) {
      setAmountText(formatCurrency(parsed));
    }
  };

  const handleRowAccountChange = (idx: number, accountId: string) => {
    setError(null);
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, accountId } : r)));
  };

  const handleRowAmountChange = (idx: number, nextText: string) => {
    setError(null);
    setRows((prev) => {
      const updated = prev.map((r, i) => (i === idx ? { ...r, amountText: nextText } : r));
      const sum = updated.reduce((acc, row) => {
        const val = parseCurrencyInput(row.amountText);
        return Number.isNaN(val) ? acc : acc + val;
      }, 0);
      setAmountText(formatCurrency(Math.round(sum * 100) / 100));
      return updated;
    });
  };

  const handleRowAmountBlur = (idx: number) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const val = parseCurrencyInput(r.amountText);
        return Number.isNaN(val) ? r : { ...r, amountText: formatCurrency(val) };
      })
    );
  };

  const handleRemoveRow = (idx: number) => {
    setRows((prev) => {
      if (prev.length <= 1) return prev;
      const updated = prev.filter((_, i) => i !== idx);
      const sum = updated.reduce((acc, row) => {
        const val = parseCurrencyInput(row.amountText);
        return Number.isNaN(val) ? acc : acc + val;
      }, 0);
      setAmountText(formatCurrency(Math.round(sum * 100) / 100));
      return updated;
    });
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, { accountId: '', amountText: '$0.00' }]);
  };

  const savePayment = (stayOnForm: boolean) => {
    if (!date.trim()) {
      setError('Date is required.');
      return;
    }

    const parsedTop = parseCurrencyInput(amountText);
    if (Number.isNaN(parsedTop) || parsedTop <= 0) {
      setError('Payment amount must be greater than $0.00.');
      return;
    }

    const allocations = rows
      .map((row) => {
        const val = parseCurrencyInput(row.amountText);
        const acct = LEASE_ACCOUNTS.find((a) => a.id === row.accountId);
        if (!acct || Number.isNaN(val) || val <= 0) return null;
        return {
          accountId: acct.id,
          accountName: acct.name,
          amount: val,
        };
      })
      .filter((a): a is NonNullable<typeof a> => a !== null);

    if (allocations.length === 0) {
      setError('Please apply the payment to at least one account.');
      return;
    }

    const allocSum = Math.round(
      allocations.reduce((sum, alloc) => sum + alloc.amount, 0) * 100
    ) / 100;

    if (totalBalance > 0 && allocSum > totalBalance + 0.001) {
      setError('Allocated payment total cannot exceed the account balance.');
      return;
    }

    const txId = getNextTransactionId(lease.ledgerEntries, 'payment');

    addLedgerEntry(lease.id, {
      id: txId,
      type: 'payment',
      date: date.trim(),
      amount: -allocSum,
      paymentMethod,
      checkNumber: checkNumber.trim() || undefined,
      receivedFrom,
      memo: memo.trim(),
      statusLabel: getPaymentStatusLabel(paymentMethod),
      allocations,
      depositId: null,
    });

    addUndepositedPayment({
      id: txId,
      leaseId: lease.id,
      date: date.trim(),
      method: paymentMethod,
      amount: allocSum,
      memo: memo.trim(),
      depositId: null,
    });

    if (stayOnForm) {
      setAmountText('$0.00');
      setCheckNumber('');
      setMemo('');
      setRows([
        { accountId: 'rent-income', amountText: '$0.00' },
        { accountId: '', amountText: '$0.00' },
      ]);
      setError(null);
      return;
    }

    navigate(`/rentals/leases/${lease.id}/financials/ledger`);
  };

  return (
    <div>
      <h1
        data-testid="rentals.payment-form.header.title"
        className="mb-5 text-[24px] leading-[1.25] font-normal tracking-[-0.01em] text-[#22292f]"
      >
        Receive payment for {lease.displayName}
      </h1>

      <section className="rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        {error && (
          <div className="mb-5">
            <AlertBanner variant="error" message={error} />
          </div>
        )}

        <div className="max-w-[740px] space-y-5">
          {/* DATE */}
          <DateInput
            label="DATE"
            value={date}
            onChange={(val) => {
              setDate(val);
              setError(null);
            }}
            testId="rentals.payment-form.input.date"
            className="w-[140px]"
          />

          {/* AMOUNT */}
          <div className="w-[240px]">
            <label
              htmlFor="payment-amount"
              className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              AMOUNT
            </label>
            <input
              id="payment-amount"
              type="text"
              data-testid="rentals.payment-form.input.amount"
              value={amountText}
              onChange={(e) => handleTopAmountChange(e.target.value)}
              onBlur={handleTopAmountBlur}
              className="h-[38px] w-full rounded-[4px] border border-[#d4dbe1] bg-white px-3 text-right text-[13px] text-[#22292f] outline-none transition-colors focus:border-[#66b376]"
            />
          </div>

          {/* PAYMENT METHOD + CHECK NUMBER */}
          <div className="flex flex-wrap items-start gap-6">
            <SelectDropdown
              label="PAYMENT METHOD"
              className="w-[240px]"
              options={PAYMENT_METHOD_OPTIONS}
              value={paymentMethod}
              onChange={(val) => setPaymentMethod(val as PaymentMethod)}
              testId="rentals.payment-form.select.method"
            />

            <div className="w-[240px]">
              <label
                htmlFor="payment-check-number"
                className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                CHECK NUMBER (OPTIONAL)
              </label>
              <input
                ref={checkNumberRef}
                id="payment-check-number"
                type="text"
                data-testid="rentals.payment-form.input.check-number"
                value={checkNumber}
                onChange={(e) => setCheckNumber(e.target.value)}
                className="h-[38px] w-full rounded-[4px] border border-[#d4dbe1] bg-white px-3 text-[13px] text-[#22292f] outline-none transition-colors focus:border-[#66b376]"
              />
            </div>
          </div>

          {/* RECEIVED FROM */}
          <SelectDropdown
            label="RECEIVED FROM (OPTIONAL)"
            className="w-[240px]"
            options={receivedFromOptions}
            value={receivedFrom}
            onChange={setReceivedFrom}
            testId="rentals.payment-form.input.received-from"
          />

          {/* MEMO */}
          <div>
            <label
              htmlFor="payment-memo"
              className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              MEMO (OPTIONAL)
            </label>
            <textarea
              id="payment-memo"
              rows={2}
              maxLength={MEMO_MAX_LENGTH}
              data-testid="rentals.payment-form.input.memo"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="w-full resize-none rounded-[4px] border border-[#d4dbe1] bg-white px-3 py-2 text-[13px] text-[#22292f] outline-none transition-colors focus:border-[#66b376]"
            />
            <div className="mt-1 text-right text-[11px] text-[#8996a3]">
              {MEMO_MAX_LENGTH - memo.length}
            </div>
          </div>

          {/* Attachment */}
          <div>
            <div className="mb-2 text-[13.5px]">
              <span className="font-semibold text-[#22292f]">Attachment</span>{' '}
              <span className="text-[12px] text-[#6d7a87]">(1 file up to 12MB)</span>
            </div>
            <div className="flex h-[76px] items-center justify-center rounded-[4px] border border-dashed border-[#bfc9d2] bg-white text-[12.5px] text-[#6d7a87]">
              <span>Drag &amp; drop file here or&nbsp;</span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="font-medium text-[#539e63] underline hover:text-[#3e814d]"
              >
                browse
              </button>
              <input
                ref={fileInputRef}
                type="file"
                data-testid="rentals.payment-form.input.attachment"
                onChange={() => {
                  // No-op in Chunk 2
                }}
                className="sr-only"
              />
            </div>
          </div>

          {/* Apply payment to balances */}
          <div className="pt-2">
            <h2 className="mb-3 text-[14px] font-semibold text-[#22292f]">
              Apply payment to balances
            </h2>

            <div className="flex items-start gap-2">
              <div className="flex-1 overflow-visible rounded-[4px] border border-[#dce1e6]">
                <table
                  data-testid="rentals.payment-form.table"
                  className="w-full border-collapse text-left text-[13px]"
                >
                  <thead>
                    <tr className="border-b border-[#dce1e6] bg-[#f4f6f8] text-[11px] font-semibold tracking-wider text-[#46535f] uppercase">
                      <th className="w-[42%] border-r border-[#e5eaef] px-4 py-2.5">ACCOUNT</th>
                      <th className="w-[29%] border-r border-[#e5eaef] px-4 py-2.5 text-right">
                        BALANCE
                      </th>
                      <th className="w-[29%] px-4 py-2.5 text-right">AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8edf1] bg-white">
                    {rows.map((row, idx) => {
                      const rowBalance = row.accountId ? (accountBalances[row.accountId] ?? 0) : 0;
                      const canRemove = rows.length > 1;
                      return (
                        <tr key={idx}>
                          <td className="border-r border-[#eff2f5] px-2 py-1.5">
                            <SelectDropdown
                              options={accountOptions}
                              value={row.accountId}
                              onChange={(val) => handleRowAccountChange(idx, val)}
                              placeholder="Select account..."
                              testId={`rentals.payment-form.row.${idx}.account`}
                            />
                          </td>
                          <td
                            data-testid={`rentals.payment-form.row.${idx}.balance`}
                            className="border-r border-[#eff2f5] px-4 py-2 text-right text-[#22292f]"
                          >
                            {formatCurrency(rowBalance)}
                          </td>
                          <td className="relative px-3 py-1.5">
                            <input
                              type="text"
                              data-testid={`rentals.payment-form.row.${idx}.amount`}
                              aria-label={`Row ${idx + 1} payment amount`}
                              value={row.amountText}
                              onChange={(e) => handleRowAmountChange(idx, e.target.value)}
                              onBlur={() => handleRowAmountBlur(idx)}
                              className="h-[36px] w-full rounded-[3px] border border-transparent px-2 text-right text-[13px] text-[#22292f] outline-none focus:border-[#66b376]"
                            />
                            {canRemove && (
                              <button
                                type="button"
                                aria-label={`Remove row ${idx + 1}`}
                                onClick={() => handleRemoveRow(idx)}
                                className="absolute top-1/2 -right-7 -translate-y-1/2 p-1 text-[#99a5b0] hover:text-[#22292f]"
                              >
                                <X className="h-4 w-4 stroke-[2.5]" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}

                    <tr className="border-t border-[#dce1e6] bg-white font-semibold text-[#22292f]">
                      <td className="border-r border-[#eff2f5] px-4 py-3 text-right">Total</td>
                      <td className="border-r border-[#eff2f5] px-4 py-3 text-right">
                        {formatCurrency(totalBalance)}
                      </td>
                      <td
                        data-testid="rentals.payment-form.summary.total"
                        className="px-4 py-3 text-right"
                      >
                        {formatCurrency(totalAllocated)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="w-6 shrink-0" aria-hidden="true" />
            </div>

            <button
              type="button"
              data-testid="rentals.payment-form.action.add-row"
              onClick={handleAddRow}
              className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[#2974a6] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add row</span>
            </button>
          </div>

          {/* Bottom action bar */}
          <div className="flex flex-wrap items-center gap-3 pt-3">
            <Button
              variant="primary"
              data-testid="rentals.payment-form.action.save"
              onClick={() => savePayment(false)}
            >
              Save payment
            </Button>
            <Button variant="secondary" onClick={() => savePayment(true)}>
              Save and add another
            </Button>
            <Button
              variant="ghost"
              data-testid="rentals.payment-form.action.cancel"
              onClick={() => navigate(`/rentals/leases/${lease.id}/financials/ledger`)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
};
