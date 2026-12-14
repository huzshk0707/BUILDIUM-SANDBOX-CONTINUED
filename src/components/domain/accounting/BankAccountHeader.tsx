import React from 'react';
import { ChevronLeft, ChevronRight, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { BankAccount } from '../../../types/domain';
import { useAppStore } from '../../../store/useAppStore';
import { Tabs, type TabItem } from '../../primitives/Tabs';

export type BankDetailTabKey =
  | 'transactions'
  | 'bank-feed'
  | 'reconciliations'
  | 'balance-breakdown'
  | 'payment-settings'
  | 'check-settings'
  | 'properties';

interface BankAccountHeaderProps {
  account: BankAccount;
  activeTab: BankDetailTabKey;
  onSelectTab: (tabKey: BankDetailTabKey) => void;
}

const BANK_DETAIL_TABS: TabItem[] = [
  { key: 'transactions', label: 'Transactions', testId: 'accounting.bank-detail.tab.transactions' },
  { key: 'bank-feed', label: 'Bank Feed', testId: 'accounting.bank-detail.tab.bank-feed' },
  {
    key: 'reconciliations',
    label: 'Reconciliations',
    testId: 'accounting.bank-detail.tab.reconciliations',
  },
  {
    key: 'balance-breakdown',
    label: 'Balance breakdown',
    testId: 'accounting.bank-detail.tab.balance-breakdown',
  },
  {
    key: 'payment-settings',
    label: 'Payment settings',
    testId: 'accounting.bank-detail.tab.payment-settings',
  },
  {
    key: 'check-settings',
    label: 'Check settings',
    testId: 'accounting.bank-detail.tab.check-settings',
  },
  { key: 'properties', label: 'Properties', testId: 'accounting.bank-detail.tab.properties' },
];

export const BankAccountHeader: React.FC<BankAccountHeaderProps> = ({
  account,
  activeTab,
  onSelectTab,
}) => {
  const navigate = useNavigate();
  const accounts = useAppStore((s) => s.bankAccounts);
  const index = accounts.findIndex((row) => row.id === account.id);
  const openAccount = (id: string) =>
    navigate(
      `/accounting/banking/${id}/${activeTab === 'reconciliations' ? 'reconciliations' : 'transactions'}`
    );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1
            data-testid="accounting.bank-detail.header.title"
            className="text-[26px] leading-tight font-normal tracking-tight text-[#22292f]"
          >
            {account.name}
          </h1>
          <div className="mt-1 flex items-center gap-2 text-[13px] text-[#6d7a87]">
            <span data-testid="accounting.bank-detail.header.subtitle">
              {account.accountType}
            </span>
            <button
              type="button"
              data-testid="accounting.bank-detail.action.edit"
              className="font-medium text-[#2974a6] hover:underline"
            >
              Edit
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            data-testid="accounting.bank-detail.action.inactivate"
            className="h-[38px] rounded-[4px] border border-[#d4dbe1] bg-white px-4 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
          >
            Inactivate account
          </button>

          <div className="inline-flex overflow-hidden rounded-[4px] border border-[#d4dbe1] bg-white">
            <button
              type="button"
              aria-label="Previous bank account"
              data-testid="accounting.bank-detail.action.prev"
              disabled={index <= 0}
              onClick={() => index > 0 && openAccount(accounts[index - 1].id)}
              className="flex h-[38px] w-[36px] items-center justify-center border-r border-[#e4e8ec] text-[#7a8793] transition-colors hover:bg-[#f4f6f8] hover:text-[#22292f] disabled:opacity-45"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Bank account list"
              data-testid="accounting.bank-detail.action.list"
              onClick={() => navigate('/accounting/banking')}
              className="flex h-[38px] w-[36px] items-center justify-center border-r border-[#e4e8ec] text-[#7a8793] transition-colors hover:bg-[#f4f6f8] hover:text-[#22292f]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next bank account"
              data-testid="accounting.bank-detail.action.next"
              disabled={index >= accounts.length - 1}
              onClick={() =>
                index < accounts.length - 1 && openAccount(accounts[index + 1].id)
              }
              className="flex h-[38px] w-[36px] items-center justify-center text-[#7a8793] transition-colors hover:bg-[#f4f6f8] hover:text-[#22292f] disabled:opacity-45"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <Tabs
        items={BANK_DETAIL_TABS}
        activeKey={activeTab}
        onChange={(key) => onSelectTab(key as BankDetailTabKey)}
        size="primary"
      />
    </div>
  );
};
