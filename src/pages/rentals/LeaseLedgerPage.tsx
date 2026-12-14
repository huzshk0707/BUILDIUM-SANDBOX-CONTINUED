import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import { Tabs } from '../../components/primitives/Tabs';
import { SegmentedControl, ToggleSwitch } from '../../components/primitives/FormControls';
import { Button } from '../../components/primitives/Button';
import { PopoverMenu, SelectDropdown } from '../../components/primitives/Dropdowns';
import { LeaseHeader } from '../../components/domain/rentals/LeaseHeader';
import { BalanceSummaryCard } from '../../components/domain/rentals/BalanceSummaryCard';
import { LedgerTable } from '../../components/domain/rentals/LedgerTable';
import { TransactionDetailOverlay } from '../../components/domain/rentals/TransactionDetailOverlay';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import { computeCurrentBalance, computeRunningLedger } from '../../utils/ledger';
import { computeLeaseChargeBalances } from '../../utils/arAllocation';
import { formatCurrency } from '../../utils/formatters';

const PRIMARY_TABS = [
  { key: 'summary', label: 'Summary', testId: 'rentals.ledger.tab.summary' },
  { key: 'financials', label: 'Financials', testId: 'rentals.ledger.tab.financials' },
  { key: 'tenants', label: 'Tenants (1)', testId: 'rentals.ledger.tab.tenants' },
  { key: 'communications', label: 'Communications', testId: 'rentals.ledger.tab.communications' },
  { key: 'tasks', label: 'Tasks', testId: 'rentals.ledger.tab.tasks' },
  { key: 'files', label: 'Files', testId: 'rentals.ledger.tab.files' },
  { key: 'notes', label: 'Notes', testId: 'rentals.ledger.tab.notes' },
  { key: 'event-history', label: 'Event history', testId: 'rentals.ledger.tab.event-history' },
];

const SECONDARY_TABS = [
  { key: 'ledger', label: 'Ledger', testId: 'rentals.ledger.subtab.ledger' },
  {
    key: 'deposits-prepayments',
    label: 'Deposits & Prepayments',
    testId: 'rentals.ledger.subtab.deposits-prepayments',
  },
  { key: 'rent', label: 'Rent', testId: 'rentals.ledger.subtab.rent' },
  {
    key: 'recurring-transactions',
    label: 'Recurring transactions',
    testId: 'rentals.ledger.subtab.recurring-transactions',
  },
  {
    key: 'payment-settings',
    label: 'Payment settings',
    testId: 'rentals.ledger.subtab.payment-settings',
  },
];

const TRANSACTION_FILTER_OPTIONS = [{ value: 'all', label: 'All transactions' }];

export const LeaseLedgerPage: React.FC = () => {
  const { leaseId = '' } = useParams<{ leaseId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const leases = useAppStore((s) => s.leases);

  const lease = useMemo(() => leases.find((l) => l.id === leaseId), [leases, leaseId]);

  const [activePrimaryTab, setActivePrimaryTab] = useState('financials');
  const [activeSecondaryTab, setActiveSecondaryTab] = useState('ledger');
  const [newLedgerView, setNewLedgerView] = useState(true);
  const [viewMode, setViewMode] = useState('by-date');
  const [txFilter, setTxFilter] = useState('all');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const ledgerEntries = lease?.ledgerEntries ?? [];

  const currentBalance = useMemo(() => computeCurrentBalance(ledgerEntries), [ledgerEntries]);
  const arSummary = useMemo(() => computeLeaseChargeBalances(ledgerEntries), [ledgerEntries]);
  const ledgerRows = useMemo(
    () => computeRunningLedger(ledgerEntries, sortDir),
    [ledgerEntries, sortDir]
  );

  const selectedTxId = searchParams.get('tx');
  const validSelectedTx = useMemo(
    () => (selectedTxId ? ledgerEntries.some((entry) => entry.id === selectedTxId) : false),
    [ledgerEntries, selectedTxId]
  );

  useEffect(() => {
    if (selectedTxId && lease && !validSelectedTx) {
      setSearchParams({}, { replace: true });
    }
  }, [selectedTxId, lease, validSelectedTx, setSearchParams]);

  if (!lease) {
    return <PlaceholderPage title="Lease not found" />;
  }

  const activePrimaryTabLabel =
    PRIMARY_TABS.find((t) => t.key === activePrimaryTab)?.label ?? 'Summary';
  const activeSecondaryTabLabel =
    SECONDARY_TABS.find((t) => t.key === activeSecondaryTab)?.label ?? 'Ledger';

  const handleOpenTx = (txId: string) => {
    setSearchParams({ tx: txId });
  };

  const handleCloseTx = () => {
    setSearchParams({});
  };

  return (
    <div>
      <LeaseHeader
        lease={lease}
        onEdit={() => navigate(`/rentals/leases/${lease.id}`)}
        onRenewLease={() => navigate('/leasing/lease-renewals')}
        onEndLease={() => navigate(`/rentals/leases/${lease.id}`)}
      />

      <Tabs
        className="mb-4"
        activeKey={activePrimaryTab}
        onChange={(tab) => {
          if (tab === 'summary' || tab === 'tenants') {
            navigate(`/rentals/leases/${lease.id}`);
            return;
          }
          setActivePrimaryTab(tab);
        }}
        items={PRIMARY_TABS}
      />

      {activePrimaryTab !== 'financials' ? (
        <div className="pt-2">
          <PlaceholderPage title={activePrimaryTabLabel} />
        </div>
      ) : (
        <>
          <Tabs
            size="secondary"
            className="mb-5 border-b-0"
            activeKey={activeSecondaryTab}
            onChange={setActiveSecondaryTab}
            items={SECONDARY_TABS}
          />

          {activeSecondaryTab !== 'ledger' ? (
            <div className="pt-2">
              <PlaceholderPage title={activeSecondaryTabLabel} />
            </div>
          ) : (
            <div>
              {/* New ledger view toggle */}
              <div className="mb-4">
                <ToggleSwitch
                  label="New ledger view"
                  checked={newLedgerView}
                  onChange={setNewLedgerView}
                  testId="rentals.ledger.toggle.new-ledger-view"
                />
              </div>

              {/* Current balance summary card */}
              <div className="mb-4">
                <BalanceSummaryCard balance={currentBalance} />
              </div>

              {/* Segmented control + action bar row */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <SegmentedControl
                  value={viewMode}
                  onChange={setViewMode}
                  options={[
                    { value: 'by-date', label: 'By date', testId: 'rentals.ledger.segment.by-date' },
                    {
                      value: 'by-account',
                      label: 'By account',
                      testId: 'rentals.ledger.segment.by-account',
                    },
                  ]}
                />

                <div className="flex items-center gap-2.5">
                  <Button
                    variant="primary"
                    data-testid="rentals.ledger.action.receive-payment"
                    onClick={() => navigate(`/rentals/leases/${lease.id}/financials/payments/new`)}
                  >
                    Receive payment
                  </Button>
                  <Button
                    variant="secondary"
                    data-testid="rentals.ledger.action.enter-charge"
                    onClick={() => navigate(`/rentals/leases/${lease.id}/financials/charges/new`)}
                  >
                    Enter charge
                  </Button>
                  <PopoverMenu
                    align="right"
                    trigger={({ toggle }) => (
                      <Button
                        variant="icon-square"
                        data-testid="rentals.ledger.action.ellipsis"
                        aria-label="More ledger actions"
                        onClick={toggle}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    )}
                    items={[]}
                  />
                </div>
              </div>

              {/* Charge-level AR status summary */}
              {(arSummary.openCharges.length > 0 || arSummary.totalUnappliedAmount > 0.004) && (
                <section
                  aria-label="Open charges receivable summary"
                  data-testid="rentals.ledger.ar-summary"
                  className="mb-4 rounded-[4px] border border-[#dce1e6] bg-[#fafbfc] px-4 py-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[12px] font-semibold text-[#22292f]">
                      Open charges ({arSummary.openCharges.length}) · Charge-level AR allocation
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#46535f]">
                      <span>
                        Open charges total:{' '}
                        <strong className="text-[#22292f]">
                          {formatCurrency(arSummary.totalOpenChargeBalance)}
                        </strong>
                      </span>
                      {arSummary.totalUnappliedAmount > 0.004 && (
                        <span
                          data-testid="rentals.ledger.ar-unapplied"
                          className="rounded-[3px] bg-[#edf6ef] px-2 py-0.5 font-medium text-[#2c6e3b]"
                        >
                          Unapplied credit: {formatCurrency(arSummary.totalUnappliedAmount)}
                        </span>
                      )}
                    </div>
                  </div>
                  {arSummary.openCharges.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-[12px]">
                        <thead>
                          <tr className="border-b border-[#e2e7ec] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                            <th className="py-1.5 pr-3">Date</th>
                            <th className="py-1.5 pr-3">Account</th>
                            <th className="py-1.5 pr-3">Memo</th>
                            <th className="py-1.5 pr-3 text-right">Original</th>
                            <th className="py-1.5 pr-3 text-right">Paid / Credited</th>
                            <th className="py-1.5 pr-3 text-right">Remaining</th>
                            <th className="py-1.5 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#edf1f4]">
                          {arSummary.openCharges.map((ch) => (
                            <tr
                              key={ch.chargeId}
                              data-testid={`rentals.ledger.ar-charge.${ch.chargeId}`}
                            >
                              <td className="py-1.5 pr-3 whitespace-nowrap text-[#22292f]">
                                {ch.date}
                              </td>
                              <td className="py-1.5 pr-3 text-[#22292f]">{ch.accountName}</td>
                              <td className="py-1.5 pr-3 text-[#5c6873]">{ch.memo || '—'}</td>
                              <td className="py-1.5 pr-3 text-right text-[#46535f]">
                                {formatCurrency(ch.originalAmount)}
                              </td>
                              <td className="py-1.5 pr-3 text-right text-[#46535f]">
                                {formatCurrency(ch.allocatedPayments + ch.allocatedCredits)}
                              </td>
                              <td className="py-1.5 pr-3 text-right font-semibold text-[#22292f]">
                                {formatCurrency(ch.remainingBalance)}
                              </td>
                              <td className="py-1.5 text-right">
                                <span
                                  className={`inline-block rounded-[3px] px-1.5 py-0.5 text-[11px] font-medium ${
                                    ch.status === 'Partially paid'
                                      ? 'bg-[#fff4e5] text-[#9a5b13]'
                                      : 'bg-[#f4f6f8] text-[#46535f]'
                                  }`}
                                >
                                  {ch.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {/* Filter + Ledger table card */}
              <section
                aria-label="Lease ledger table"
                className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
              >
                <div className="px-4 py-4">
                  <SelectDropdown
                    className="w-[215px]"
                    options={TRANSACTION_FILTER_OPTIONS}
                    value={txFilter}
                    onChange={setTxFilter}
                    testId="rentals.ledger.filter.transactions"
                  />
                </div>

                <LedgerTable
                  rows={ledgerRows}
                  sortDir={sortDir}
                  onToggleSort={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                  onSelectTransaction={handleOpenTx}
                />
              </section>
            </div>
          )}
        </>
      )}

      {selectedTxId && validSelectedTx && (
        <TransactionDetailOverlay
          lease={lease}
          rows={ledgerRows}
          selectedTxId={selectedTxId}
          sortDir={sortDir}
          onToggleSort={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          onSelectTx={handleOpenTx}
          onClose={handleCloseTx}
        />
      )}
    </div>
  );
};
