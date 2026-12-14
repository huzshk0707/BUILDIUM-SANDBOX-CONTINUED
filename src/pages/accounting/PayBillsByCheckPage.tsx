import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Info,
  Minus,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useTaskModeStore } from '../../store/useTaskModeStore';
import { formatCurrency } from '../../utils/formatters';
import { formatSandboxToday, isBillOverdue } from '../../utils/accounting';
import {
  allocatePaymentAcrossLineItems,
  getBillPaidAmount,
  getBillPayments,
  getBillRemainingBalance,
  isAuthoritativePostingBill,
} from '../../utils/billPayments';

function roundCurrency(n: number): number {
  return Math.round(n * 100) / 100;
}

interface BillPaymentDraft {
  selected: boolean;
  payDate: string;
  amount: string;
  bankAccountId: string;
}

export const PayBillsByCheckPage: React.FC = () => {
  const navigate = useNavigate();
  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const properties = useAppStore((s) => s.properties);
  const vendors = useAppStore((s) => s.vendors);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const payBillsByCheck = useAppStore((s) => s.payBillsByCheck);
  const setBankToastMessage = useAppStore((s) => s.setBankToastMessage);
  const isTaskMode = activeEnvironmentId.startsWith('task-attempt:');

  const [propertyFilter, setPropertyFilter] = useState<string>(() =>
    isTaskMode ? 'all' : properties.some((p) => p.id === 'prop-sample') ? 'prop-sample' : 'all'
  );
  const [vendorFilter, setVendorFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Overdue' | 'Due' | 'Partially paid'>(
    'all'
  );
  const [includeFilter, setIncludeFilter] = useState<'all' | 'ai-alerts'>('all');
  const [allocationMethod, setAllocationMethod] = useState<'Automatic' | 'Manual'>('Automatic');
  const [consolidateByVendor, setConsolidateByVendor] = useState<boolean>(true);
  const [expandedBills, setExpandedBills] = useState<Record<string, boolean>>({});
  const [prepareCardExpanded, setPrepareCardExpanded] = useState<boolean>(true);

  const unpaidBills = useMemo(
    () =>
      vendorBills.filter((bill) => {
        if (!isAuthoritativePostingBill(bill)) return false;
        const remaining = getBillRemainingBalance(bill);
        if (bill.status === 'Paid' || remaining <= 0.005) return false;
        if (
          propertyFilter !== 'all' &&
          !bill.lineItems.some((li) => li.propertyId === propertyFilter)
        ) {
          return false;
        }
        if (vendorFilter !== 'all' && bill.vendorId !== vendorFilter) {
          return false;
        }
        if (statusFilter !== 'all') {
          const overdue = bill.status === 'Overdue' || isBillOverdue(bill.dueDate);
          if (statusFilter === 'Partially paid' && bill.status !== 'Partially paid') return false;
          if (statusFilter === 'Overdue' && !overdue) return false;
          if (statusFilter === 'Due' && (overdue || bill.status === 'Partially paid')) return false;
        }
        return true;
      }),
    [vendorBills, propertyFilter, vendorFilter, statusFilter]
  );

  const [drafts, setDrafts] = useState<Record<string, BillPaymentDraft>>({});
  const [prepareModalOpen, setPrepareModalOpen] = useState(false);
  const [queueForPrinting, setQueueForPrinting] = useState(false);
  const [checkNumberInput, setCheckNumberInput] = useState('');
  const [memoOverrides, setMemoOverrides] = useState<Record<string, string>>({});
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const getDraft = (billId: string, remainingBalance: number): BillPaymentDraft => {
    const existing = drafts[billId];
    if (existing) return existing;
    return {
      selected: false,
      payDate: formatSandboxToday(),
      amount: '0.00',
      bankAccountId: 'acct-trust',
    };
  };

  const updateDraft = (
    billId: string,
    remainingBalance: number,
    patch: Partial<BillPaymentDraft>
  ) => {
    setInlineError(null);
    setDrafts((prev) => {
      const current = prev[billId] ?? {
        selected: false,
        payDate: formatSandboxToday(),
        amount: '0.00',
        bankAccountId: 'acct-trust',
      };
      const next = { ...current, ...patch };
      // When toggling selection on, default payment amount to full remaining balance if 0
      if (patch.selected === true && (current.amount === '0.00' || current.amount === '' || Number(current.amount) <= 0)) {
        next.amount = remainingBalance.toFixed(2);
      }
      if (patch.selected === false) {
        next.amount = '0.00';
      }
      return {
        ...prev,
        [billId]: next,
      };
    });
  };

  const selectedBills = useMemo(
    () =>
      unpaidBills.filter((b) => getDraft(b.id, getBillRemainingBalance(b)).selected),
    [unpaidBills, drafts]
  );

  const parseAmount = (raw: string): number => {
    const cleaned = raw.replace(/[$,\s]/g, '');
    if (!cleaned) return NaN;
    return Number(cleaned);
  };

  const validationErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    for (const bill of selectedBills) {
      const remaining = getBillRemainingBalance(bill);
      const draft = getDraft(bill.id, remaining);
      const parsed = parseAmount(draft.amount);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        errs[bill.id] = 'Enter an amount greater than $0.00.';
      } else if (roundCurrency(parsed) > roundCurrency(remaining) + 0.005) {
        errs[bill.id] = `Cannot exceed remaining balance (${formatCurrency(remaining)}).`;
      }
    }
    return errs;
  }, [selectedBills, drafts]);

  const hasValidationErrors = Object.keys(validationErrors).length > 0;

  const totalPayment = useMemo(() => {
    return roundCurrency(
      selectedBills.reduce((sum, bill) => {
        const draft = getDraft(bill.id, getBillRemainingBalance(bill));
        const parsed = parseAmount(draft.amount);
        return sum + (Number.isFinite(parsed) && parsed > 0 ? parsed : 0);
      }, 0)
    );
  }, [selectedBills, drafts]);

  const totalRemainingAll = useMemo(
    () => roundCurrency(unpaidBills.reduce((sum, b) => sum + getBillRemainingBalance(b), 0)),
    [unpaidBills]
  );

  const clearSelection = () => {
    setInlineError(null);
    setDrafts((prev) => {
      const next: Record<string, BillPaymentDraft> = {};
      for (const [k, v] of Object.entries(prev)) {
        next[k] = { ...v, selected: false, amount: '0.00' };
      }
      return next;
    });
  };

  const restoreAmounts = () => {
    setInlineError(null);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const bill of selectedBills) {
        const rem = getBillRemainingBalance(bill);
        const cur = next[bill.id] ?? getDraft(bill.id, rem);
        next[bill.id] = { ...cur, amount: rem.toFixed(2) };
      }
      return next;
    });
  };

  const groupedByVendor = useMemo(() => {
    const map = new Map<string, typeof unpaidBills>();
    for (const bill of unpaidBills) {
      const existing = map.get(bill.vendorId) ?? [];
      existing.push(bill);
      map.set(bill.vendorId, existing);
    }
    return Array.from(map.entries()).map(([vendorId, bills]) => ({
      vendorId,
      vendor: vendors.find((v) => v.id === vendorId),
      bills,
    }));
  }, [unpaidBills, vendors]);

  // Preview check rows grouped according to PAYMENT CONSOLIDATION (Yes = per vendor, No = per bill)
  const preparedCheckRows = useMemo(() => {
    if (!consolidateByVendor) {
      return selectedBills.map((bill) => {
        const remaining = getBillRemainingBalance(bill);
        const draft = getDraft(bill.id, remaining);
        const amt = roundCurrency(parseAmount(draft.amount) || 0);
        const vendor = vendors.find((v) => v.id === bill.vendorId);
        return {
          key: bill.id,
          vendorId: bill.vendorId,
          vendorName: vendor?.name ?? 'Sample vendor',
          payDate: draft.payDate.trim() || formatSandboxToday(),
          amount: amt,
          bankAccountId: draft.bankAccountId || 'acct-trust',
          defaultMemo: `Bill payment: ${bill.referenceNumber || bill.id} — ${bill.memo}`,
          billRefs: [bill.referenceNumber || bill.id],
        };
      });
    }

    const byKey = new Map<
      string,
      {
        key: string;
        vendorId: string;
        vendorName: string;
        payDate: string;
        amount: number;
        bankAccountId: string;
        defaultMemo: string;
        billRefs: string[];
      }
    >();

    for (const bill of selectedBills) {
      const remaining = getBillRemainingBalance(bill);
      const draft = getDraft(bill.id, remaining);
      const amt = roundCurrency(parseAmount(draft.amount) || 0);
      const payDate = draft.payDate.trim() || formatSandboxToday();
      const groupKey = `${bill.vendorId}__${draft.bankAccountId}__${payDate}`;
      const vendor = vendors.find((v) => v.id === bill.vendorId);
      const ref = bill.referenceNumber || bill.id;
      const existing = byKey.get(groupKey);
      if (existing) {
        existing.amount = roundCurrency(existing.amount + amt);
        existing.billRefs.push(ref);
        existing.defaultMemo = `Consolidated bill payment (${existing.billRefs.join(', ')})`;
      } else {
        byKey.set(groupKey, {
          key: groupKey,
          vendorId: bill.vendorId,
          vendorName: vendor?.name ?? 'Sample vendor',
          payDate,
          amount: amt,
          bankAccountId: draft.bankAccountId || 'acct-trust',
          defaultMemo: `Bill payment: ${ref} — ${bill.memo}`,
          billRefs: [ref],
        });
      }
    }

    return Array.from(byKey.values());
  }, [selectedBills, drafts, consolidateByVendor, vendors]);

  const primaryBankAccountId = useMemo(() => {
    if (selectedBills.length === 0) return 'acct-trust';
    const first = selectedBills[0];
    return getDraft(first.id, getBillRemainingBalance(first)).bankAccountId || 'acct-trust';
  }, [selectedBills, drafts]);

  const primaryBankAccountName =
    bankAccounts.find((a) => a.id === primaryBankAccountId)?.name ?? 'Trust account';

  const openPrepareModal = () => {
    setInlineError(null);
    setModalError(null);
    if (selectedBills.length === 0) {
      setInlineError('Select at least one unpaid bill to prepare a payment.');
      return;
    }
    if (hasValidationErrors) {
      const firstErr = Object.values(validationErrors)[0];
      setInlineError(firstErr);
      return;
    }
    setQueueForPrinting(false);
    setPrepareModalOpen(true);
  };

  const savePaymentProposal = () => {
    setModalError(null);
    if (selectedBills.length === 0) {
      setModalError('Select at least one unpaid bill to save a payment proposal.');
      return;
    }
    if (hasValidationErrors) {
      setModalError(Object.values(validationErrors)[0]);
      return;
    }

    const items = selectedBills.map((bill) => {
      const remaining = getBillRemainingBalance(bill);
      const draft = getDraft(bill.id, remaining);
      const parsed = roundCurrency(parseAmount(draft.amount));
      const vendor = vendors.find((v) => v.id === bill.vendorId);
      const rowKey = consolidateByVendor
        ? `${bill.vendorId}__${draft.bankAccountId}__${draft.payDate.trim() || formatSandboxToday()}`
        : bill.id;
      return {
        billId: bill.id,
        referenceNumber: bill.referenceNumber || bill.id,
        vendorId: bill.vendorId,
        vendorName: vendor?.name ?? 'Vendor',
        bankAccountId: draft.bankAccountId || primaryBankAccountId,
        payDate: draft.payDate.trim() || formatSandboxToday(),
        amount: parsed,
        memo:
          memoOverrides[rowKey]?.trim() ||
          `Proposed payment: ${bill.referenceNumber || bill.id}`,
      };
    });

    const res = useTaskModeStore.getState().capturePaymentProposalEvidence({
      bankAccountId: primaryBankAccountId,
      bankAccountName: primaryBankAccountName,
      consolidateByVendor,
      totalAmount: totalPayment,
      items,
    });

    if (!res.ok) {
      setModalError(res.error ?? 'Unable to save payment proposal for this attempt.');
      return;
    }

    setBankToastMessage(
      `Saved payment proposal of ${formatCurrency(totalPayment)} for approval (${items.length} bill${items.length === 1 ? '' : 's'}, no payment issued).`
    );
    setPrepareModalOpen(false);
  };

  const executePayment = (startAnother: boolean) => {
    setModalError(null);
    if (selectedBills.length === 0) {
      setModalError('Select at least one unpaid bill to pay.');
      return;
    }
    if (hasValidationErrors) {
      setModalError(Object.values(validationErrors)[0]);
      return;
    }

    const payload = selectedBills.map((bill) => {
      const remaining = getBillRemainingBalance(bill);
      const draft = getDraft(bill.id, remaining);
      const parsed = roundCurrency(parseAmount(draft.amount));
      const rowKey = consolidateByVendor
        ? `${bill.vendorId}__${draft.bankAccountId}__${draft.payDate.trim() || formatSandboxToday()}`
        : bill.id;
      return {
        billId: bill.id,
        payDate: draft.payDate.trim() || formatSandboxToday(),
        amount: parsed,
        bankAccountId: draft.bankAccountId || 'acct-trust',
        checkNumber: checkNumberInput.trim() || undefined,
        memo: memoOverrides[rowKey]?.trim() || undefined,
      };
    });

    const res = payBillsByCheck({
      billPayments: payload,
      bankAccountId: primaryBankAccountId,
      queueForPrinting,
      consolidateByVendor,
    });

    if (res.errors.length > 0 || res.paidCount === 0) {
      setModalError(
        res.errors[0] || 'Selected bill(s) could not be paid. Verify remaining balance and try again.'
      );
      return;
    }

    const fullyPaidCount = Math.max(0, res.paidCount - res.partiallyPaidCount);
    const summaryParts: string[] = [];
    if (fullyPaidCount > 0) {
      summaryParts.push(`${fullyPaidCount} fully paid`);
    }
    if (res.partiallyPaidCount > 0) {
      summaryParts.push(`${res.partiallyPaidCount} partially paid`);
    }
    setBankToastMessage(
      `Recorded check payment of ${formatCurrency(totalPayment)} (${summaryParts.join(', ')}).`
    );
    setPrepareModalOpen(false);
    setCheckNumberInput('');
    setMemoOverrides({});
    if (startAnother) {
      clearSelection();
    } else {
      navigate('/accounting/bills/unpaid');
    }
  };

  return (
    <div className="pb-10" data-testid="accounting.pay-bills.page">
      {/* Header matching screenshots/paid-bill/04-select-only-mc101.jpg */}
      <div className="mb-3">
        <h1 className="text-[24px] font-normal text-[#22292f]">Pay bills by check</h1>
        <p className="mt-1 text-[13px] text-[#5c6873]">
          Select bills to pay and adjust amounts for full or partial check payments.{' '}
          <span className="text-[#2974a6]">Learn more</span>
        </p>
      </div>

      {/* Yellow Missing Vendor Insurance Alert Banner (matching 04-select-only-mc101.jpg) */}
      <div className="mb-4 flex items-center gap-2.5 rounded-[4px] border border-[#ebd08a] bg-[#fdf7e2] px-4 py-2.5 text-[13px] text-[#5e4712]">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#c9971c]" />
        <span>
          One or more vendors listed below are missing valid liability insurance documentation.
          Verify vendor compliance before issuing payments.
        </span>
      </div>

      {inlineError && (
        <div
          role="alert"
          data-testid="accounting.pay-bills.error-banner"
          className="mb-4 rounded-[4px] border border-[#e3a7a3] bg-[#fdeeed] px-4 py-2.5 text-[13px] text-[#a32c20]"
        >
          {inlineError}
        </div>
      )}

      {/* Main Card */}
      <section className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_2px_rgba(16,38,56,0.05)]">
        {/* Filter Row 1: PROPERTY OR COMPANY | VENDOR | STATUS | INCLUDE */}
        <div className="grid grid-cols-1 gap-4 px-5 pt-4 pb-3 md:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
              PROPERTY OR COMPANY
            </label>
            <div className="relative">
              <select
                data-testid="accounting.pay-bills.filter.property"
                value={propertyFilter}
                onChange={(e) => setPropertyFilter(e.target.value)}
                className="h-[34px] w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="all">All properties</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
              VENDOR
            </label>
            <div className="relative">
              <select
                data-testid="accounting.pay-bills.filter.vendor"
                value={vendorFilter}
                onChange={(e) => setVendorFilter(e.target.value)}
                className="h-[34px] w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="all">All vendors</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
              STATUS
            </label>
            <div className="relative">
              <select
                data-testid="accounting.pay-bills.filter.status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | 'Overdue' | 'Due' | 'Partially paid')
                }
                className="h-[34px] w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="all">Overdue, Due, Partially paid</option>
                <option value="Overdue">Overdue</option>
                <option value="Due">Due</option>
                <option value="Partially paid">Partially paid</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
              INCLUDE
            </label>
            <div className="relative">
              <select
                data-testid="accounting.pay-bills.filter.include"
                value={includeFilter}
                onChange={(e) => setIncludeFilter(e.target.value as 'all' | 'ai-alerts')}
                className="h-[34px] w-full appearance-none rounded-[3px] border border-[#cfd6dd] bg-white pr-8 pl-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="all">All bills</option>
                <option value="ai-alerts">Bills with AI alerts</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8692]" />
            </div>
          </div>
        </div>

        {/* Filter Row 2: ALLOCATION METHOD & PAYMENT CONSOLIDATION radios matching 04-select-only-mc101.jpg */}
        <div className="flex flex-wrap items-center gap-10 border-b border-[#e8edf1] px-5 pt-1 pb-4">
          <div>
            <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
              ALLOCATION METHOD
            </div>
            <div className="flex items-center gap-5 text-[13px] text-[#22292f]">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="allocation-method"
                  checked={allocationMethod === 'Automatic'}
                  onChange={() => setAllocationMethod('Automatic')}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Automatic</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="allocation-method"
                  checked={allocationMethod === 'Manual'}
                  onChange={() => setAllocationMethod('Manual')}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Manual</span>
              </label>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
              PAYMENT CONSOLIDATION
            </div>
            <div className="flex items-center gap-5 text-[13px] text-[#22292f]">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="payment-consolidation"
                  data-testid="accounting.pay-bills.consolidation.yes"
                  checked={consolidateByVendor}
                  onChange={() => setConsolidateByVendor(true)}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>Yes</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="payment-consolidation"
                  data-testid="accounting.pay-bills.consolidation.no"
                  checked={!consolidateByVendor}
                  onChange={() => setConsolidateByVendor(false)}
                  className="h-4 w-4 accent-[#66b376]"
                />
                <span>No</span>
              </label>
            </div>
          </div>
        </div>

        {/* Match count row */}
        <div className="flex items-center justify-between border-b border-[#e8edf1] bg-white px-5 py-2.5 text-[12.5px] text-[#5c6873]">
          <span data-testid="accounting.pay-bills.match-count">
            {unpaidBills.length} {unpaidBills.length === 1 ? 'match' : 'matches'}
          </span>
        </div>

        {/* Blue Selection Bar (matching 04-select-only-mc101.jpg) */}
        {selectedBills.length > 0 && (
          <div
            data-testid="accounting.pay-bills.selection-bar"
            className="flex flex-wrap items-center justify-between gap-3 bg-[#2c7fb8] px-5 py-2 text-[13px] font-medium text-white"
          >
            <div className="flex items-center gap-3">
              <span>{selectedBills.length} selected</span>
              <span className="text-white/40">|</span>
              <button
                type="button"
                onClick={clearSelection}
                className="hover:underline"
              >
                Clear
              </button>
            </div>
            <div className="flex items-center gap-3 text-[12.5px]">
              <button
                type="button"
                onClick={openPrepareModal}
                className="rounded-[3px] border border-white/40 bg-white/10 px-2.5 py-1 hover:bg-white/20"
              >
                Prepare payment
              </button>
              <button
                type="button"
                onClick={restoreAmounts}
                className="hover:underline"
              >
                Restore amounts
              </button>
            </div>
          </div>
        )}

        {/* Vendor Grouped Bills Table matching 04-select-only-mc101.jpg */}
        <div className="overflow-x-auto">
          <table
            data-testid="accounting.pay-bills.table"
            className="w-full border-collapse text-left text-[12.5px]"
          >
            <thead>
              <tr className="border-b border-[#e2e7ec] bg-[#f8fafb] text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="w-[38px] px-4 py-2.5" />
                <th className="w-[28px] px-1 py-2.5" />
                <th className="px-2.5 py-2.5">TYPE</th>
                <th className="px-2.5 py-2.5">DATE DUE</th>
                <th className="px-2.5 py-2.5">PROPERTY - UNIT</th>
                <th className="px-2.5 py-2.5">MEMO / ITEM DESCRIPTION</th>
                <th className="px-2.5 py-2.5">BANK ACCOUNT</th>
                <th className="px-2.5 py-2.5 text-right">AMOUNT</th>
                <th className="px-2.5 py-2.5 text-right">REMAINING</th>
                <th className="px-4 py-2.5">PAY DATE</th>
              </tr>
            </thead>
            <tbody>
              {groupedByVendor.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-8 text-center text-[13px] text-[#6d7985]">
                    No unpaid or partially paid bills match the selected filters.
                  </td>
                </tr>
              ) : (
                groupedByVendor.map(({ vendorId, vendor, bills }) => {
                  const allVendorSelected = bills.every(
                    (b) => getDraft(b.id, getBillRemainingBalance(b)).selected
                  );
                  return (
                    <React.Fragment key={vendorId}>
                      {/* Vendor group row */}
                      <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8]">
                        <td className="px-4 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Select all bills for ${vendor?.name ?? 'Sample vendor'}`}
                            checked={allVendorSelected}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              for (const b of bills) {
                                updateDraft(b.id, getBillRemainingBalance(b), { selected: checked });
                              }
                            }}
                            className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                          />
                        </td>
                        <td colSpan={9} className="px-2 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="font-semibold text-[#22292f]">
                              {vendor?.name ?? 'Sample vendor'}, {bills.length}{' '}
                              {bills.length === 1 ? 'item' : 'items'}
                            </span>
                            <span className="inline-flex items-center rounded-[3px] border border-[#c93b2b] bg-white px-1.5 py-0.5 text-[9.5px] font-bold tracking-wider text-[#c93b2b] uppercase">
                              MISSING
                            </span>
                            <span className="text-[12px] text-[#5c6873]">Insurance</span>
                          </div>
                        </td>
                      </tr>

                      {bills.map((bill) => {
                        const remaining = getBillRemainingBalance(bill);
                        const paidSoFar = getBillPaidAmount(bill);
                        const payments = getBillPayments(bill);
                        const draft = getDraft(bill.id, remaining);
                        const prop = properties.find(
                          (p) => p.id === (bill.lineItems[0]?.propertyId ?? 'prop-sample')
                        );
                        const overdue = bill.status === 'Overdue' || isBillOverdue(bill.dueDate);
                        const isPartial = bill.status === 'Partially paid' || paidSoFar > 0.005;
                        const rowError = validationErrors[bill.id];
                        const isExpanded =
                          expandedBills[bill.id] ?? (allocationMethod === 'Manual' && draft.selected);
                        const refKey = bill.referenceNumber || bill.id;

                        const parsedAmt = parseAmount(draft.amount);
                        const previewAllocations =
                          draft.selected && Number.isFinite(parsedAmt) && parsedAmt > 0
                            ? allocatePaymentAcrossLineItems(bill, Math.min(parsedAmt, remaining))
                            : [];

                        return (
                          <React.Fragment key={bill.id}>
                            <tr
                              data-testid={`accounting.pay-bills.row.${refKey}`}
                              className={`border-b border-[#ebeff2] ${
                                draft.selected ? 'bg-[#eef6fb]' : 'bg-white hover:bg-[#fafbfc]'
                              }`}
                            >
                              <td className="px-4 py-3 align-top">
                                <input
                                  type="checkbox"
                                  aria-label={`Select bill ${refKey}`}
                                  data-testid={`accounting.pay-bills.checkbox.${refKey}`}
                                  checked={draft.selected}
                                  onChange={(e) =>
                                    updateDraft(bill.id, remaining, {
                                      selected: e.target.checked,
                                    })
                                  }
                                  className="mt-1 h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                                />
                              </td>
                              <td className="px-1 py-3 align-top">
                                <button
                                  type="button"
                                  aria-label={`Toggle details for ${refKey}`}
                                  onClick={() =>
                                    setExpandedBills((prev) => ({
                                      ...prev,
                                      [bill.id]: !isExpanded,
                                    }))
                                  }
                                  className="mt-1 flex h-5 w-5 items-center justify-center rounded border border-[#cfd6dd] bg-white text-[#5c6873] hover:bg-[#f0f3f6]"
                                >
                                  {isExpanded ? (
                                    <Minus className="h-3 w-3" />
                                  ) : (
                                    <Plus className="h-3 w-3" />
                                  )}
                                </button>
                              </td>
                              <td className="px-2.5 py-3 align-top whitespace-nowrap">
                                <div className="flex items-center gap-1.5 font-medium text-[#22292f]">
                                  <Sparkles className="h-3.5 w-3.5 text-[#7a8793]" />
                                  <span>Bill {formatCurrency(bill.totalAmount)}</span>
                                </div>
                                <div className="mt-0.5 text-[11px] text-[#5c6873]">
                                  Ref: {bill.referenceNumber || '—'}
                                </div>
                              </td>
                              <td className="px-2.5 py-3 align-top whitespace-nowrap">
                                <div className="text-[#22292f]">{bill.dueDate}</div>
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {isPartial && (
                                    <span className="inline-flex rounded-[3px] bg-[#f5ebd0] px-1.5 py-0.5 text-[9.5px] font-bold tracking-wider text-[#8a6116] uppercase">
                                      PARTIALLY PAID
                                    </span>
                                  )}
                                  {overdue ? (
                                    <span className="inline-flex rounded-[3px] bg-[#c93b2b] px-1.5 py-0.5 text-[9.5px] font-bold tracking-wider text-white uppercase">
                                      OVERDUE
                                    </span>
                                  ) : !isPartial ? (
                                    <span className="inline-flex rounded-[3px] bg-[#e6edf2] px-1.5 py-0.5 text-[9.5px] font-bold tracking-wider text-[#46535f] uppercase">
                                      DUE
                                    </span>
                                  ) : null}
                                </div>
                              </td>
                              <td className="px-2.5 py-3 align-top whitespace-nowrap text-[#22292f]">
                                {prop?.name ?? 'Sample property'}
                              </td>
                              <td className="px-2.5 py-3 align-top text-[#22292f]">
                                <div>{bill.memo}</div>
                                {bill.lineItems[0]?.description && (
                                  <div className="text-[11.5px] text-[#5c6873]">
                                    {bill.lineItems[0].description}
                                  </div>
                                )}
                              </td>
                              <td className="px-2.5 py-3 align-top">
                                <select
                                  aria-label={`Bank account for ${refKey}`}
                                  data-testid={`accounting.pay-bills.bank-account.${refKey}`}
                                  value={draft.bankAccountId}
                                  onChange={(e) =>
                                    updateDraft(bill.id, remaining, {
                                      bankAccountId: e.target.value,
                                    })
                                  }
                                  className="h-[32px] w-[142px] rounded-[3px] border border-[#cfd6dd] bg-white px-2 text-[12px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                                >
                                  {bankAccounts.map((acct) => (
                                    <option key={acct.id} value={acct.id}>
                                      {acct.name}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-2.5 py-3 align-top text-right">
                                <input
                                  type="text"
                                  aria-label={`Payment amount for ${refKey}`}
                                  data-testid={`accounting.pay-bills.amount.${refKey}`}
                                  value={draft.amount}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const num = parseAmount(val);
                                    updateDraft(bill.id, remaining, {
                                      amount: val,
                                      selected: Number.isFinite(num) && num > 0 ? true : draft.selected,
                                    });
                                  }}
                                  className={`h-[32px] w-[96px] rounded-[3px] border bg-white px-2 text-right text-[12.5px] text-[#22292f] focus:outline-none ${
                                    rowError
                                      ? 'border-[#c93b2b] focus:border-[#c93b2b]'
                                      : 'border-[#cfd6dd] focus:border-[#2974a6]'
                                  }`}
                                />
                                {rowError && (
                                  <div
                                    data-testid={`accounting.pay-bills.amount-error.${refKey}`}
                                    className="mt-1 max-w-[140px] text-right text-[10.5px] leading-tight text-[#c93b2b]"
                                  >
                                    {rowError}
                                  </div>
                                )}
                              </td>
                              <td
                                data-testid={`accounting.pay-bills.remaining.${refKey}`}
                                className="px-2.5 py-3 align-top text-right whitespace-nowrap"
                              >
                                <div className="font-medium text-[#22292f]">
                                  {formatCurrency(remaining)}
                                </div>
                                {paidSoFar > 0.005 && (
                                  <div className="text-[11px] text-[#2c723c]">
                                    Paid: {formatCurrency(paidSoFar)}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 align-top">
                                <input
                                  type="text"
                                  aria-label={`Pay date for ${refKey}`}
                                  data-testid={`accounting.pay-bills.pay-date.${refKey}`}
                                  value={draft.payDate}
                                  onChange={(e) =>
                                    updateDraft(bill.id, remaining, {
                                      payDate: e.target.value,
                                    })
                                  }
                                  className="h-[32px] w-[104px] rounded-[3px] border border-[#cfd6dd] bg-white px-2 text-[12px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                                />
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr className="border-b border-[#e2e7ec] bg-[#fafcfd]">
                                <td colSpan={10} className="px-10 py-3 text-[12px] text-[#46535f]">
                                  <div className="flex flex-wrap justify-between gap-4">
                                    <div>
                                      <div className="font-semibold text-[#22292f]">
                                        Bill line items ({allocationMethod} allocation)
                                      </div>
                                      <ul className="mt-1 space-y-1">
                                        {bill.lineItems.map((li) => {
                                          const alloc = previewAllocations.find(
                                            (a) => a.lineItemId === li.id
                                          );
                                          return (
                                            <li key={li.id}>
                                              {li.accountId} · {li.description || bill.memo} —{' '}
                                              <strong>{formatCurrency(li.amount)}</strong>
                                              {alloc && (
                                                <span className="ml-2 text-[#2974a6]">
                                                  (This payment allocates{' '}
                                                  {formatCurrency(alloc.amount)})
                                                </span>
                                              )}
                                            </li>
                                          );
                                        })}
                                      </ul>
                                    </div>
                                    {payments.length > 0 && (
                                      <div>
                                        <div className="font-semibold text-[#22292f]">
                                          Prior payments ({payments.length})
                                        </div>
                                        <ul className="mt-1 space-y-1">
                                          {payments.map((p) => (
                                            <li key={p.id}>
                                              {p.date} — {formatCurrency(p.amount)}
                                              {p.checkNumber ? ` (Check #${p.checkNumber})` : ''}
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </React.Fragment>
                  );
                })
              )}

              {/* Total Row matching 04-select-only-mc101.jpg */}
              {unpaidBills.length > 0 && (
                <tr className="bg-[#f8fafb] font-semibold text-[#22292f]">
                  <td colSpan={7} className="px-5 py-3 text-right">
                    Total
                  </td>
                  <td className="px-2.5 py-3 text-right whitespace-nowrap">
                    {formatCurrency(totalPayment)}
                  </td>
                  <td className="px-2.5 py-3 text-right whitespace-nowrap">
                    {formatCurrency(totalRemainingAll)}
                  </td>
                  <td className="px-4 py-3" />
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* In-flow Dark Navy Footer Bar directly below Total row (matching 04-select-only-mc101.jpg) */}
        <div
          data-testid="accounting.pay-bills.footer"
          className="flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-[#66b376] bg-[#14364d] px-6 py-3.5 text-white"
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={selectedBills.length === 0 || hasValidationErrors}
              data-testid="accounting.pay-bills.action.prepare-payment"
              onClick={openPrepareModal}
              className={`h-[36px] rounded-[4px] px-5 text-[13px] font-medium text-white transition-colors ${
                selectedBills.length === 0 || hasValidationErrors
                  ? 'cursor-not-allowed bg-[#66b376]/50'
                  : 'bg-[#66b376] hover:bg-[#55a265]'
              }`}
            >
              Prepare payment
            </button>
            <button
              type="button"
              onClick={() => navigate('/accounting/bills/unpaid')}
              className="px-3 py-2 text-[13px] font-semibold text-white hover:text-[#bfd0de]"
            >
              Cancel
            </button>

            <div
              data-testid="accounting.pay-bills.footer.total"
              className="ml-3 border-l border-[#2d536e] pl-4 text-[14px] font-semibold"
            >
              Total payment: {formatCurrency(totalPayment)}
            </div>
          </div>
        </div>
      </section>

      {/* Prepare Payment Modal (matching screenshots/paid-bill/05-check-before-confirm.jpg) */}
      {prepareModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Prepare payment"
          data-testid="accounting.pay-bills.prepare-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="w-full max-w-[820px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.28)]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-white px-6 py-4">
              <div>
                <h2 className="text-[19px] font-normal text-[#22292f]">Prepare payment</h2>
              </div>
              <button
                type="button"
                aria-label="Close prepare payment modal"
                onClick={() => setPrepareModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#edf1f4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5">
              {modalError && (
                <div
                  data-testid="accounting.pay-bills.prepare-modal.error"
                  className="rounded-[3px] border border-[#e3a7a3] bg-[#fdeeed] px-3.5 py-2.5 text-[12.5px] text-[#a32c20]"
                >
                  {modalError}
                </div>
              )}

              {/* Total payment summary bar */}
              <div className="flex items-baseline justify-between border-b border-[#e5eaef] pb-3">
                <span className="text-[13px] font-medium text-[#5c6873]">Total payment</span>
                <span className="text-[20px] font-semibold text-[#22292f]">
                  {formatCurrency(totalPayment)}
                </span>
              </div>

              {/* Expandable Bank Account Card matching 05-check-before-confirm.jpg */}
              <div className="overflow-hidden rounded-[4px] border border-[#dce1e6]">
                <button
                  type="button"
                  onClick={() => setPrepareCardExpanded((v) => !v)}
                  className="flex w-full items-center justify-between bg-[#f8fafb] px-4 py-3 text-left text-[13.5px] font-semibold text-[#22292f]"
                >
                  <span className="flex items-center gap-2">
                    {prepareCardExpanded ? (
                      <ChevronDown className="h-4 w-4 text-[#5c6873]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[#5c6873]" />
                    )}
                    <span>
                      {primaryBankAccountName} - {formatCurrency(totalPayment)}
                    </span>
                  </span>
                  <span className="text-[12px] font-normal text-[#5c6873]">
                    {new Set(preparedCheckRows.map((r) => r.vendorId)).size} vendor will receive{' '}
                    {preparedCheckRows.length} check(s)
                  </span>
                </button>

                {prepareCardExpanded && (
                  <div className="space-y-3 border-t border-[#e2e7ec] p-4">
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#22292f]">
                      <input
                        type="checkbox"
                        data-testid="accounting.pay-bills.prepare-modal.queue-print"
                        checked={queueForPrinting}
                        onChange={(e) => setQueueForPrinting(e.target.checked)}
                        className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                      />
                      <span>Queue check(s) for printing</span>
                    </label>

                    <div className="overflow-x-auto rounded-[3px] border border-[#e2e7ec]">
                      <table className="w-full border-collapse text-left text-[12.5px]">
                        <thead>
                          <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase">
                            <th className="px-3 py-2">VENDOR</th>
                            <th className="px-3 py-2">PAY DATE</th>
                            <th className="px-3 py-2 text-right">AMOUNT</th>
                            <th className="px-3 py-2">MEMO</th>
                            <th className="px-3 py-2">CHECK NO.</th>
                          </tr>
                        </thead>
                        <tbody>
                          {preparedCheckRows.map((row, idx) => (
                            <tr key={row.key} className="border-b border-[#ebeff2] last:border-b-0">
                              <td className="px-3 py-2.5 font-medium text-[#22292f]">
                                {row.vendorName}
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap text-[#22292f]">
                                {row.payDate}
                              </td>
                              <td className="px-3 py-2.5 text-right font-medium whitespace-nowrap text-[#22292f]">
                                {formatCurrency(row.amount)}
                              </td>
                              <td className="px-3 py-2.5">
                                <input
                                  type="text"
                                  value={memoOverrides[row.key] ?? row.defaultMemo}
                                  onChange={(e) =>
                                    setMemoOverrides((prev) => ({
                                      ...prev,
                                      [row.key]: e.target.value,
                                    }))
                                  }
                                  className="h-[30px] w-full min-w-[200px] rounded-[3px] border border-[#cfd6dd] px-2 text-[12px] text-[#22292f]"
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <input
                                  type="text"
                                  data-testid={
                                    idx === 0
                                      ? 'accounting.pay-bills.prepare-modal.check-number'
                                      : `accounting.pay-bills.prepare-modal.check-number.${idx}`
                                  }
                                  placeholder="Optional"
                                  value={checkNumberInput}
                                  onChange={(e) => setCheckNumberInput(e.target.value)}
                                  className="h-[30px] w-[94px] rounded-[3px] border border-[#cfd6dd] px-2 text-[12px] text-[#22292f]"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-start gap-2 rounded-[3px] border border-[#cde0ee] bg-[#f3f8fc] px-3 py-2 text-[12px] text-[#35536b]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Training sandbox check payment only — records the check in the selected bank
                  register and updates the bill to Paid or Partially paid based on remaining balance
                  without initiating any real banking transfer.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <button
                type="button"
                data-testid="accounting.pay-bills.prepare-modal.confirm"
                onClick={() => executePayment(false)}
                className="h-[36px] rounded-[4px] bg-[#66b376] px-5 text-[13px] font-medium text-white hover:bg-[#55a265]"
              >
                Confirm payment
              </button>
              <button
                type="button"
                data-testid="accounting.pay-bills.prepare-modal.confirm-another"
                onClick={() => executePayment(true)}
                className="h-[36px] rounded-[4px] border border-[#cfd6dd] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f2f5f7]"
              >
                Confirm and start another
              </button>
              {isTaskMode && (
                <button
                  type="button"
                  data-testid="accounting.pay-bills.prepare-modal.save-proposal"
                  onClick={savePaymentProposal}
                  className="h-[36px] rounded-[4px] border border-[#2974a6] bg-[#edf5fc] px-4 text-[13px] font-semibold text-[#1b5784] hover:bg-[#dff0fb]"
                >
                  Save proposal for approval (no payment)
                </button>
              )}
              <button
                type="button"
                onClick={() => setPrepareModalOpen(false)}
                className="ml-auto h-[36px] px-3 text-[13px] font-medium text-[#5c6873] hover:text-[#22292f]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
