import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Tabs } from '../../components/primitives/Tabs';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { Button } from '../../components/primitives/Button';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import type { BankAccount } from '../../types/domain';
import { getLastReconciledDate } from '../../utils/accounting';

function getBankAccountRowTestId(account: BankAccount): string {
  if (account.id === 'acct-rent') return 'accounting.banking.account.rent-account';
  if (account.id === 'acct-trust') return 'accounting.banking.account.trust-account';
  return `accounting.banking.account.${account.id}`;
}

export const BankingPage: React.FC = () => {
  const navigate = useNavigate();
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const reconciliations = useAppStore((s) => s.reconciliations);
  const addBankAccount = useAppStore((s) => s.addBankAccount);

  const [activeTab, setActiveTab] = useState<'bank-accounts' | 'credit-cards'>('bank-accounts');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [accountName, setAccountName] = useState('');
  const [accountType, setAccountType] = useState<'Checking' | 'Savings'>('Checking');
  const [routingNumber, setRoutingNumber] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const columns: TableColumn<BankAccount>[] = [
    {
      key: 'name',
      header: 'ACCOUNT NAME',
      width: '48%',
      render: (acct) => (
        <span className="font-medium text-[#2974a6] hover:underline">{acct.name}</span>
      ),
    },
    {
      key: 'type',
      header: 'TYPE',
      width: '26%',
      render: (acct) => <span className="text-[#22292f]">{acct.accountType}</span>,
    },
    {
      key: 'lastReconciled',
      header: 'LAST RECONCILED',
      width: '26%',
      render: (acct) => {
        const lastDate = getLastReconciledDate(reconciliations, acct.id);
        return <span className="text-[#22292f]">{lastDate ?? '—'}</span>;
      },
    },
  ];

  const handleSaveBankAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = accountName.trim();
    if (!trimmed) {
      setFormError('Bank account name is required.');
      return;
    }
    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id = `acct-bank-${slug || Date.now()}`;
    const uniqueId = bankAccounts.some((a) => a.id === id) ? `${id}-${Date.now()}` : id;
    const digits = accountNumber.replace(/\D/g, '');
    const maskedNumber = digits.length >= 4 ? `••••${digits.slice(-4)}` : undefined;

    addBankAccount({
      id: uniqueId,
      name: trimmed,
      accountType,
      maskedNumber,
      propertyIds: [],
      isActive: true,
      isUnlinkedTrainingAccount: true,
    });

    setAccountName('');
    setAccountType('Checking');
    setRoutingNumber('');
    setAccountNumber('');
    setFormError(null);
    setAddModalOpen(false);
    navigate(`/accounting/banking/${uniqueId}/transactions`);
  };

  return (
    <div>
      <PageHeader
        title="Banking"
        titleTestId="accounting.banking.header.title"
        actions={
          <Button
            variant="primary"
            data-testid="accounting.banking.action.add-bank-account"
            onClick={() => {
              setFormError(null);
              setAddModalOpen(true);
            }}
          >
            Add bank account
          </Button>
        }
      />

      <Tabs
        className="mb-5"
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as 'bank-accounts' | 'credit-cards')}
        size="primary"
        items={[
          {
            key: 'bank-accounts',
            label: 'Bank accounts',
            testId: 'accounting.banking.tab.bank-accounts',
          },
          {
            key: 'credit-cards',
            label: 'Credit cards',
            testId: 'accounting.banking.tab.credit-cards',
          },
        ]}
      />

      {activeTab === 'credit-cards' ? (
        <PlaceholderPage title="Credit cards" />
      ) : (
        <section
          aria-label="Bank accounts list"
          className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
        >
          <DataTable
            columns={columns}
            rows={bankAccounts}
            rowKey={(a) => a.id}
            tableTestId="accounting.banking.table"
            rowTestId={getBankAccountRowTestId}
            onRowClick={(acct) => navigate(`/accounting/banking/${acct.id}/transactions`)}
            emptyBanner="No bank accounts found."
          />
        </section>
      )}

      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add bank account"
          data-testid="accounting.banking.add-account-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102638]/50 p-4"
        >
          <form
            onSubmit={handleSaveBankAccount}
            className="w-full max-w-[520px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.22)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <h2 className="text-[17px] font-semibold text-[#22292f]">Add bank account</h2>
              <button
                type="button"
                aria-label="Close add bank account modal"
                onClick={() => setAddModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0] hover:text-[#22292f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              <p className="rounded-[3px] border border-[#cde0ee] bg-[#f3f8fc] px-3 py-2 text-[12px] text-[#35536b]">
                Create an unlinked manual training bank account. Routing and account numbers are
                optional and no external bank feed is connected.
              </p>

              {formError && (
                <div className="rounded-[3px] border border-[#e3a7a3] bg-[#fdeeed] px-3 py-2 text-[12.5px] text-[#a32c20]">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  NAME<span className="ml-0.5 text-[#c93018]">*</span>
                </label>
                <input
                  type="text"
                  data-testid="accounting.banking.add-account.input.name"
                  placeholder="e.g. Reconciliation Practice [TRAINING]"
                  value={accountName}
                  onChange={(e) => {
                    setAccountName(e.target.value);
                    setFormError(null);
                  }}
                  className="h-[38px] w-full rounded-[4px] border border-[#d4dbe1] px-3 text-[13px] text-[#22292f] outline-none focus:border-[#66b376]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  ACCOUNT TYPE
                </label>
                <select
                  data-testid="accounting.banking.add-account.select.type"
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value as 'Checking' | 'Savings')}
                  className="h-[38px] w-full rounded-[4px] border border-[#d4dbe1] bg-white px-3 text-[13px] text-[#22292f] outline-none focus:border-[#66b376]"
                >
                  <option value="Checking">Checking</option>
                  <option value="Savings">Savings</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    ROUTING NUMBER (OPTIONAL)
                  </label>
                  <input
                    type="text"
                    value={routingNumber}
                    onChange={(e) => setRoutingNumber(e.target.value)}
                    placeholder="Leave blank for training"
                    className="h-[38px] w-full rounded-[4px] border border-[#d4dbe1] px-3 text-[13px] text-[#22292f] outline-none focus:border-[#66b376]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    ACCOUNT NUMBER (OPTIONAL)
                  </label>
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="Leave blank for training"
                    className="h-[38px] w-full rounded-[4px] border border-[#d4dbe1] px-3 text-[13px] text-[#22292f] outline-none focus:border-[#66b376]"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <Button type="button" variant="secondary" onClick={() => setAddModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                data-testid="accounting.banking.add-account.action.save"
              >
                Save bank account
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
