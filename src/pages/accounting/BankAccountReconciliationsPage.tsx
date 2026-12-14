import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../../components/primitives/Button';
import {
  BankAccountHeader,
  type BankDetailTabKey,
} from '../../components/domain/accounting/BankAccountHeader';
import { BankReconciliationsTable } from '../../components/domain/accounting/BankReconciliationsTable';
import { ManualReconciliationFlow } from '../../components/domain/accounting/ManualReconciliationFlow';
import { CompletedReconciliationView } from '../../components/domain/accounting/CompletedReconciliationView';
import { PlaceholderPage } from '../PlaceholderPage';
import { parseUsDate } from '../../utils/ledger';

const PLACEHOLDER_TAB_LABELS: Record<BankDetailTabKey, string> = {
  transactions: 'Transactions',
  'bank-feed': 'Bank Feed',
  reconciliations: 'Reconciliations',
  'balance-breakdown': 'Balance breakdown',
  'payment-settings': 'Payment settings',
  'check-settings': 'Check settings',
  properties: 'Properties',
};

export const BankAccountReconciliationsPage: React.FC = () => {
  const { accountId } = useParams<{ accountId: string }>();
  const navigate = useNavigate();

  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const reconciliations = useAppStore((s) => s.reconciliations);
  const unreconcileRecord = useAppStore((s) => s.unreconcileRecord);

  const account = useMemo(
    () => bankAccounts.find((a) => a.id === accountId) ?? bankAccounts[0],
    [bankAccounts, accountId]
  );

  const [activePrimaryTab, setActivePrimaryTab] = useState<BankDetailTabKey>('reconciliations');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [mode, setMode] = useState<'list' | 'manual' | 'detail'>('list');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  useEffect(() => {
    setActivePrimaryTab('reconciliations');
    setMode('list');
    setSelectedRecordId(null);
  }, [accountId]);

  const accountReconciliations = useMemo(() => {
    if (!account) return [];
    const filtered = reconciliations.filter((r) => r.bankAccountId === account.id);
    return [...filtered].sort((a, b) => {
      const diff = parseUsDate(a.statementEndingDate) - parseUsDate(b.statementEndingDate);
      return sortDir === 'asc' ? diff : -diff;
    });
  }, [reconciliations, account, sortDir]);

  const selectedRecord = useMemo(
    () => reconciliations.find((r) => r.id === selectedRecordId) ?? null,
    [reconciliations, selectedRecordId]
  );

  if (!account) {
    return <PlaceholderPage title="Bank account not found" />;
  }

  const handleSelectPrimaryTab = (tabKey: BankDetailTabKey) => {
    if (tabKey === 'transactions') {
      navigate(`/accounting/banking/${account.id}/transactions`);
      return;
    }
    setActivePrimaryTab(tabKey);
  };

  const latestReconciliation = accountReconciliations[0] ?? null;

  return (
    <div>
      <BankAccountHeader
        account={account}
        activeTab={activePrimaryTab}
        onSelectTab={handleSelectPrimaryTab}
      />

      {activePrimaryTab !== 'reconciliations' ? (
        <div className="mt-5">
          <PlaceholderPage title={PLACEHOLDER_TAB_LABELS[activePrimaryTab]} />
        </div>
      ) : mode === 'manual' ? (
        <ManualReconciliationFlow
          account={account}
          onCancel={() => setMode('list')}
          onCompleted={(record) => {
            setSelectedRecordId(record.id);
            setMode('detail');
          }}
        />
      ) : mode === 'detail' && selectedRecord ? (
        <CompletedReconciliationView
          account={account}
          record={selectedRecord}
          bankTransactions={bankTransactions}
          onBack={() => {
            setSelectedRecordId(null);
            setMode('list');
          }}
          onUnreconcile={(recId) => {
            unreconcileRecord(recId);
            setSelectedRecordId(null);
            setMode('list');
          }}
        />
      ) : (
        <div className="mt-5">
          <div className="mb-5 flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="secondary"
              disabled={!latestReconciliation}
              data-testid="accounting.reconciliations.action.undo-last"
              onClick={() => {
                if (latestReconciliation) {
                  unreconcileRecord(latestReconciliation.id);
                }
              }}
            >
              Undo last reconciliation
            </Button>
            <Button
              variant="secondary"
              data-testid="accounting.reconciliations.action.reconcile-manually"
              onClick={() => setMode('manual')}
            >
              Reconcile manually
            </Button>
            <Button
              variant="secondary"
              data-testid="accounting.reconciliations.action.setup-auto"
            >
              Set up auto reconciliation
            </Button>
            <Button
              variant="primary"
              data-testid="accounting.reconciliations.action.reconcile-ai"
            >
              Reconcile with AI
            </Button>
          </div>

          <h2 className="mb-3 text-[18px] font-normal text-[#22292f]">
            Completed reconciliations
          </h2>

          <BankReconciliationsTable
            records={accountReconciliations}
            sortDir={sortDir}
            onToggleSort={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
            onSelectRecord={(rec) => {
              setSelectedRecordId(rec.id);
              setMode('detail');
            }}
          />
        </div>
      )}
    </div>
  );
};
