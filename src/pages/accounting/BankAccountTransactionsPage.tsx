import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../../components/primitives/Button';
import { Tabs } from '../../components/primitives/Tabs';
import {
  MultiSelectDropdown,
  PopoverMenu,
  SelectDropdown,
} from '../../components/primitives/Dropdowns';
import { DateInput } from '../../components/primitives/FormControls';
import {
  BankAccountHeader,
  type BankDetailTabKey,
} from '../../components/domain/accounting/BankAccountHeader';
import { BankTransactionsTable } from '../../components/domain/accounting/BankTransactionsTable';
import { RecordDepositModal } from '../../components/domain/accounting/RecordDepositModal';
import { EditDepositModal } from '../../components/domain/accounting/EditDepositModal';
import { PlaceholderPage } from '../PlaceholderPage';
import {
  computeBankTransactionsWithBalance,
  EXPENSE_ACCOUNTS,
  formatSandboxToday,
  getNextTrustBankTxNumber,
} from '../../utils/accounting';
import { downloadCsvReport } from '../../utils/reportExport';

const PLACEHOLDER_TAB_LABELS: Record<BankDetailTabKey, string> = {
  transactions: 'Transactions',
  'bank-feed': 'Bank Feed',
  reconciliations: 'Reconciliations',
  'balance-breakdown': 'Balance breakdown',
  'payment-settings': 'Payment settings',
  'check-settings': 'Check settings',
  properties: 'Properties',
};

const SCOPE_OPTIONS = [
  { value: 'deposits', label: 'Deposits' },
  { value: 'payments', label: 'Payments' },
];

const PERIOD_OPTIONS = [
  { value: 'current-year', label: 'Current Year' },
  { value: 'all-dates', label: 'All Dates' },
];

function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[$,\s]/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

export const BankAccountTransactionsPage: React.FC = () => {
  const { accountId } = useParams<{ accountId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const bankDeposits = useAppStore((s) => s.bankDeposits);
  const properties = useAppStore((s) => s.properties);
  const vendors = useAppStore((s) => s.vendors);
  const bankToastMessage = useAppStore((s) => s.bankToastMessage);
  const setBankToastMessage = useAppStore((s) => s.setBankToastMessage);
  const recordBankTransaction = useAppStore((s) => s.recordBankTransaction);

  const account = useMemo(
    () => bankAccounts.find((a) => a.id === accountId) ?? bankAccounts[0],
    [bankAccounts, accountId]
  );

  const [activePrimaryTab, setActivePrimaryTab] = useState<BankDetailTabKey>('transactions');
  const [activeSubTab, setActiveSubTab] = useState<'all-transactions' | 'check-search'>(
    'all-transactions'
  );
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [scopeValues, setScopeValues] = useState<string[]>(['deposits', 'payments']);
  const [periodFilter, setPeriodFilter] = useState<string>('current-year');

  // Record check modal state
  const [checkModalOpen, setCheckModalOpen] = useState(false);
  const [chkDate, setChkDate] = useState(formatSandboxToday());
  const [chkNum, setChkNum] = useState('');
  const [chkPayTo, setChkPayTo] = useState('Sample vendor');
  const [chkScope, setChkScope] = useState<'company' | 'property'>('company');
  const [chkPropertyId, setChkPropertyId] = useState('prop-sample');
  const [chkAccountId, setChkAccountId] = useState('repairs');
  const [chkMemo, setChkMemo] = useState('');
  const [chkAmount, setChkAmount] = useState('');
  const [chkError, setChkError] = useState<string | null>(null);

  // Record other transaction -> Deposit modal state
  const [otherDepositOpen, setOtherDepositOpen] = useState(false);
  const [othDate, setOthDate] = useState(formatSandboxToday());
  const [othScope, setOthScope] = useState<'company' | 'property'>('company');
  const [othPropertyId, setOthPropertyId] = useState('prop-sample');
  const [othOffsetAccount, setOthOffsetAccount] = useState('Opening Balance Equity');
  const [othPaidBy, setOthPaidBy] = useState('Company');
  const [othMemo, setOthMemo] = useState('');
  const [othAmount, setOthAmount] = useState('');
  const [othError, setOthError] = useState<string | null>(null);

  useEffect(() => {
    setActivePrimaryTab('transactions');
    setActiveSubTab('all-transactions');
  }, [accountId]);

  useEffect(() => {
    if (!bankToastMessage) return;
    const timer = window.setTimeout(() => {
      setBankToastMessage(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [bankToastMessage, setBankToastMessage]);

  useEffect(() => {
    return () => {
      useAppStore.getState().setBankToastMessage(null);
    };
  }, [accountId]);

  const accountFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'All' },
      { value: 'properties-only', label: 'Properties only' },
      ...properties.map((p) => ({ value: p.id, label: p.name })),
    ],
    [properties]
  );

  const rows = useMemo(() => {
    if (!account) return [];
    const allWithBalances = computeBankTransactionsWithBalance(
      bankTransactions,
      account.id,
      sortDir
    );
    return allWithBalances.filter(({ transaction }) => {
      if (accountFilter === 'properties-only') {
        if (transaction.scope === 'company' || !transaction.propertyId) return false;
      } else if (accountFilter !== 'all') {
        if (transaction.propertyId !== accountFilter) return false;
      }

      const isDeposit = (transaction.depositAmount ?? 0) > 0;
      const isPayment = (transaction.paymentAmount ?? 0) > 0;
      if (isDeposit && !scopeValues.includes('deposits')) return false;
      if (isPayment && !scopeValues.includes('payments')) return false;
      return true;
    });
  }, [bankTransactions, account, sortDir, accountFilter, scopeValues]);

  const modalParam = searchParams.get('modal');
  const depositIdParam = searchParams.get('depositId');
  const editingDeposit = useMemo(
    () =>
      modalParam === 'edit-deposit' && depositIdParam
        ? bankDeposits.find((d) => d.id === depositIdParam) ?? null
        : null,
    [modalParam, depositIdParam, bankDeposits]
  );

  const closeModal = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('modal');
    next.delete('depositId');
    setSearchParams(next, { replace: true });
  };

  if (!account) {
    return <PlaceholderPage title="Bank account not found" />;
  }

  const handleSelectPrimaryTab = (tabKey: BankDetailTabKey) => {
    if (tabKey === 'reconciliations') {
      navigate(`/accounting/banking/${account.id}/reconciliations`);
      return;
    }
    setActivePrimaryTab(tabKey);
  };

  const handleSaveCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseAmount(chkAmount);
    if (!chkDate.trim() || amount <= 0) {
      setChkError('Enter a valid date and check amount greater than $0.00.');
      return;
    }
    const seq = getNextTrustBankTxNumber(bankTransactions, 'bt-manchk-');
    recordBankTransaction({
      id: `bt-manchk-${seq}`,
      bankAccountId: account.id,
      propertyId: chkScope === 'property' ? chkPropertyId : undefined,
      scope: chkScope,
      offsetAccount: chkAccountId,
      date: chkDate.trim(),
      num: chkNum.trim() || 'CHK',
      paidBy: '',
      paidTo: chkPayTo.trim() || 'Sample vendor',
      memo: chkMemo.trim(),
      paymentAmount: amount,
      depositAmount: null,
      cleared: false,
      isReconciled: false,
      reconciliationId: null,
    });
    setBankToastMessage(`Check ${chkNum.trim() || ''} recorded.`);
    setCheckModalOpen(false);
    setChkNum('');
    setChkMemo('');
    setChkAmount('');
    setChkError(null);
  };

  const handleSaveOtherDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseAmount(othAmount);
    if (!othDate.trim() || amount <= 0) {
      setOthError('Enter a valid date and deposit amount greater than $0.00.');
      return;
    }
    const seq = getNextTrustBankTxNumber(bankTransactions, 'bt-othdep-');
    recordBankTransaction({
      id: `bt-othdep-${seq}`,
      bankAccountId: account.id,
      propertyId: othScope === 'property' ? othPropertyId : undefined,
      scope: othScope,
      offsetAccount: othOffsetAccount,
      date: othDate.trim(),
      num: 'OTHR',
      paidBy: othPaidBy.trim() || othOffsetAccount,
      paidTo: '',
      memo: othMemo.trim() || othOffsetAccount,
      paymentAmount: null,
      depositAmount: amount,
      cleared: false,
      isReconciled: false,
      reconciliationId: null,
    });
    setBankToastMessage(`Other deposit recorded (${othOffsetAccount}).`);
    setOtherDepositOpen(false);
    setOthMemo('');
    setOthAmount('');
    setOthError(null);
  };

  const handleExportRegister = () => {
    downloadCsvReport(
      `${account.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-transactions.csv`,
      ['Date', 'Num', 'Paid By', 'Paid To', 'Memo', 'Payment', 'Deposit', 'Cleared', 'Balance'],
      rows.map(({ transaction, runningBalance }) => [
        transaction.date,
        transaction.num,
        transaction.paidBy,
        transaction.paidTo,
        transaction.memo,
        transaction.paymentAmount ?? '',
        transaction.depositAmount ?? '',
        transaction.isReconciled ? 'R' : transaction.cleared ? 'C' : '',
        runningBalance.toFixed(2),
      ])
    );
  };

  const scopeDisplayText =
    scopeValues.length === SCOPE_OPTIONS.length
      ? `All (${SCOPE_OPTIONS.length})`
      : scopeValues.length === 0
        ? 'None selected'
        : `${scopeValues.length} selected`;

  return (
    <div className="relative">
      {bankToastMessage && (
        <div className="mb-4 flex justify-center">
          <div
            role="status"
            data-testid="accounting.bank-detail.toast.success"
            onClick={() => setBankToastMessage(null)}
            className="inline-flex cursor-pointer items-center overflow-hidden rounded-[4px] bg-[#66b376] pr-5 text-[13.5px] font-medium text-white shadow-[0_3px_10px_rgba(16,38,56,0.16)]"
          >
            <span className="mr-3 flex h-[40px] w-[40px] items-center justify-center bg-[#55a265]">
              <Check className="h-4 w-4 stroke-[3]" />
            </span>
            <span>{bankToastMessage}</span>
          </div>
        </div>
      )}

      <BankAccountHeader
        account={account}
        activeTab={activePrimaryTab}
        onSelectTab={handleSelectPrimaryTab}
      />

      {activePrimaryTab !== 'transactions' ? (
        <div className="mt-5">
          <PlaceholderPage title={PLACEHOLDER_TAB_LABELS[activePrimaryTab]} />
        </div>
      ) : (
        <div className="mt-4">
          {/* Secondary tabs */}
          <Tabs
            className="mb-4"
            size="secondary"
            activeKey={activeSubTab}
            onChange={(key) => setActiveSubTab(key as 'all-transactions' | 'check-search')}
            items={[
              {
                key: 'all-transactions',
                label: 'All transactions',
                testId: 'accounting.bank-detail.subtab.all-transactions',
              },
              {
                key: 'check-search',
                label: 'Check search',
                testId: 'accounting.bank-detail.subtab.check-search',
              },
            ]}
          />

          {activeSubTab === 'check-search' ? (
            <PlaceholderPage title="Check search" />
          ) : (
            <>
              {/* Right-aligned joined white action bar matching 26-full-banking-transactions.jpg */}
              <div className="mb-4 flex justify-end">
                <div
                  data-testid="accounting.bank-detail.action-bar"
                  className="inline-flex flex-wrap items-center divide-x divide-[#d4dbe1] overflow-visible rounded-[4px] border border-[#d4dbe1] bg-white shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
                >
                  <button
                    type="button"
                    data-testid="accounting.bank-detail.action.record-check"
                    onClick={() => {
                      setChkError(null);
                      setCheckModalOpen(true);
                    }}
                    className="h-[36px] px-3.5 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
                  >
                    Record check
                  </button>

                  <button
                    type="button"
                    data-testid="accounting.bank-detail.action.record-deposit"
                    onClick={() => setSearchParams({ modal: 'record-deposit' })}
                    className="h-[36px] px-3.5 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
                  >
                    Record deposit
                  </button>

                  <PopoverMenu
                    align="right"
                    trigger={({ toggle }) => (
                      <button
                        type="button"
                        data-testid="accounting.bank-detail.action.record-other"
                        onClick={toggle}
                        className="inline-flex h-[36px] items-center gap-1.5 px-3.5 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
                      >
                        <span>Record other transaction</span>
                        <ChevronDown className="h-3.5 w-3.5 text-[#5c6873]" />
                      </button>
                    )}
                    items={[
                      {
                        label: 'Deposit',
                        testId: 'accounting.bank-detail.action.record-other.deposit',
                        onClick: () => {
                          setOthError(null);
                          setOtherDepositOpen(true);
                        },
                      },
                      {
                        label: 'Withdrawal / Fee (check form)',
                        onClick: () => {
                          setChkError(null);
                          setCheckModalOpen(true);
                        },
                      },
                    ]}
                  />

                  <button
                    type="button"
                    data-testid="accounting.bank-detail.action.print-checks"
                    onClick={() => setBankToastMessage('No checks queued for printing in sandbox.')}
                    className="h-[36px] px-3.5 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
                  >
                    Print checks
                  </button>

                  <button
                    type="button"
                    data-testid="accounting.bank-detail.action.reconcile-account"
                    onClick={() => navigate(`/accounting/banking/${account.id}/reconciliations`)}
                    className="h-[36px] px-3.5 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
                  >
                    Reconcile account
                  </button>
                </div>
              </div>

              {/* Main Card: Filter bar + Table */}
              <section
                aria-label={`${account.name} transactions`}
                className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
              >
                <div className="flex flex-wrap items-center gap-3 px-4 py-4">
                  <SelectDropdown
                    className="w-[175px]"
                    options={accountFilterOptions}
                    value={accountFilter}
                    onChange={setAccountFilter}
                    testId="accounting.bank-detail.filter.account"
                  />

                  <MultiSelectDropdown
                    className="w-[165px]"
                    options={SCOPE_OPTIONS}
                    selectedValues={scopeValues}
                    onChange={setScopeValues}
                    displayText={scopeDisplayText}
                    testId="accounting.bank-detail.filter.scope"
                  />

                  <SelectDropdown
                    className="w-[165px]"
                    options={PERIOD_OPTIONS}
                    value={periodFilter}
                    onChange={setPeriodFilter}
                    testId="accounting.bank-detail.filter.period"
                  />

                  <DateInput value="1/1/2026" disabled className="w-[138px]" />
                  <DateInput value="12/31/2026" disabled className="w-[138px]" />
                </div>

                <BankTransactionsTable
                  rows={rows}
                  sortDir={sortDir}
                  onToggleSort={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                  showFilterNotice={account.id === 'acct-trust' || accountFilter !== 'all'}
                  onOpenDeposit={(depositId) =>
                    setSearchParams({ modal: 'edit-deposit', depositId })
                  }
                  onExport={handleExportRegister}
                />
              </section>
            </>
          )}
        </div>
      )}

      {/* Existing Record Deposit & Edit Deposit Modals */}
      {modalParam === 'record-deposit' && (
        <RecordDepositModal defaultAccountId={account.id} onClose={closeModal} />
      )}
      {editingDeposit && <EditDepositModal deposit={editingDeposit} onClose={closeModal} />}

      {/* Record Check Modal */}
      {checkModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Record check"
          data-testid="accounting.record-check-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102638]/50 p-4"
        >
          <form
            onSubmit={handleSaveCheck}
            className="w-full max-w-[540px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.22)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <h2 className="text-[17px] font-semibold text-[#22292f]">
                Record check — {account.name}
              </h2>
              <button
                type="button"
                aria-label="Close record check modal"
                onClick={() => setCheckModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5 text-[13px]">
              {chkError && (
                <div className="rounded-[3px] border border-[#e3a7a3] bg-[#fdeeed] px-3 py-2 text-[#a32c20]">
                  {chkError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    DATE*
                  </label>
                  <input
                    type="text"
                    data-testid="accounting.record-check.input.date"
                    value={chkDate}
                    onChange={(e) => setChkDate(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 focus:border-[#2974a6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    CHECK NUMBER
                  </label>
                  <input
                    type="text"
                    data-testid="accounting.record-check.input.num"
                    placeholder="e.g. 9001"
                    value={chkNum}
                    onChange={(e) => setChkNum(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 focus:border-[#2974a6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    PAY TO
                  </label>
                  <select
                    data-testid="accounting.record-check.select.pay-to"
                    value={chkPayTo}
                    onChange={(e) => setChkPayTo(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 focus:border-[#2974a6] focus:outline-none"
                  >
                    {vendors.map((v) => (
                      <option key={v.id} value={v.name}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    SCOPE
                  </label>
                  <select
                    data-testid="accounting.record-check.select.scope"
                    value={chkScope}
                    onChange={(e) => setChkScope(e.target.value as 'company' | 'property')}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 focus:border-[#2974a6] focus:outline-none"
                  >
                    <option value="company">Company (Unlinked)</option>
                    <option value="property">Property level</option>
                  </select>
                </div>
              </div>

              {chkScope === 'property' && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    PROPERTY
                  </label>
                  <select
                    value={chkPropertyId}
                    onChange={(e) => setChkPropertyId(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    EXPENSE ACCOUNT
                  </label>
                  <select
                    data-testid="accounting.record-check.select.account"
                    value={chkAccountId}
                    onChange={(e) => setChkAccountId(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5"
                  >
                    {EXPENSE_ACCOUNTS.map((acct) => (
                      <option key={acct.id} value={acct.id}>
                        {acct.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    AMOUNT*
                  </label>
                  <input
                    type="text"
                    data-testid="accounting.record-check.input.amount"
                    placeholder="0.00"
                    value={chkAmount}
                    onChange={(e) => setChkAmount(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 text-right focus:border-[#2974a6] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  MEMO
                </label>
                <input
                  type="text"
                  data-testid="accounting.record-check.input.memo"
                  placeholder="Optional check memo"
                  value={chkMemo}
                  onChange={(e) => setChkMemo(e.target.value)}
                  className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 focus:border-[#2974a6] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <Button type="button" variant="secondary" onClick={() => setCheckModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                data-testid="accounting.record-check.action.save"
              >
                Save
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Record Other Transaction -> Deposit Modal */}
      {otherDepositOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Record other deposit"
          data-testid="accounting.other-deposit-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102638]/50 p-4"
        >
          <form
            onSubmit={handleSaveOtherDeposit}
            className="w-full max-w-[540px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.22)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <h2 className="text-[17px] font-semibold text-[#22292f]">
                Record other deposit — {account.name}
              </h2>
              <button
                type="button"
                aria-label="Close other deposit modal"
                onClick={() => setOtherDepositOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5 text-[13px]">
              {othError && (
                <div className="rounded-[3px] border border-[#e3a7a3] bg-[#fdeeed] px-3 py-2 text-[#a32c20]">
                  {othError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    DATE*
                  </label>
                  <input
                    type="text"
                    data-testid="accounting.other-deposit.input.date"
                    value={othDate}
                    onChange={(e) => setOthDate(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 focus:border-[#2974a6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    AMOUNT*
                  </label>
                  <input
                    type="text"
                    data-testid="accounting.other-deposit.input.amount"
                    placeholder="0.00"
                    value={othAmount}
                    onChange={(e) => setOthAmount(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 text-right focus:border-[#2974a6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    SCOPE
                  </label>
                  <select
                    data-testid="accounting.other-deposit.select.scope"
                    value={othScope}
                    onChange={(e) => setOthScope(e.target.value as 'company' | 'property')}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5"
                  >
                    <option value="company">Company</option>
                    <option value="property">Property</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    OFFSET ACCOUNT
                  </label>
                  <select
                    data-testid="accounting.other-deposit.select.account"
                    value={othOffsetAccount}
                    onChange={(e) => setOthOffsetAccount(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5"
                  >
                    <option value="Opening Balance Equity">Opening Balance Equity</option>
                    <option value="Other Income">Other Income</option>
                    <option value="Owner Contribution">Owner Contribution</option>
                  </select>
                </div>
              </div>

              {othScope === 'property' && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    PROPERTY
                  </label>
                  <select
                    value={othPropertyId}
                    onChange={(e) => setOthPropertyId(e.target.value)}
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  PAID BY
                </label>
                <input
                  type="text"
                  value={othPaidBy}
                  onChange={(e) => setOthPaidBy(e.target.value)}
                  className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  MEMO
                </label>
                <input
                  type="text"
                  data-testid="accounting.other-deposit.input.memo"
                  placeholder="e.g. Opening balance funding"
                  value={othMemo}
                  onChange={(e) => setOthMemo(e.target.value)}
                  className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] px-3 focus:border-[#2974a6] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <Button type="button" variant="secondary" onClick={() => setOtherDepositOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                data-testid="accounting.other-deposit.action.save"
              >
                Save
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
