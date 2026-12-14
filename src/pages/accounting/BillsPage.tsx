import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, MoreHorizontal, Plus, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { Tabs } from '../../components/primitives/Tabs';
import {
  MultiSelectDropdown,
  PopoverMenu,
  SelectDropdown,
} from '../../components/primitives/Dropdowns';
import { Checkbox } from '../../components/primitives/FormControls';
import { BillsTable } from '../../components/domain/accounting/BillsTable';
import { RecordBillModal } from '../../components/domain/accounting/RecordBillModal';
import { PlaceholderPage } from '../PlaceholderPage';
import { parseUsDate } from '../../utils/ledger';
import { getExpenseAccountName } from '../../utils/accounting';
import { computeBillStatus, getBillPayments, getBillRemainingBalance } from '../../utils/billPayments';
import { formatCurrency, formatMatchCount } from '../../utils/formatters';
import type { VendorBill } from '../../types/domain';

type BillsTabKey = 'unpaid' | 'paid' | 'draft' | 'owner-contributions';

const BILL_STATUS_OPTIONS = [
  { value: 'Overdue', label: 'Overdue' },
  { value: 'Due', label: 'Due' },
  { value: 'Partially paid', label: 'Partially paid' },
];

export const BillsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const vendors = useAppStore((s) => s.vendors);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const bankToastMessage = useAppStore((s) => s.bankToastMessage);
  const setBankToastMessage = useAppStore((s) => s.setBankToastMessage);

  const [activeTab, setActiveTab] = useState<BillsTabKey>('unpaid');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(() =>
    properties.some((p) => p.id === 'prop-sample') ? 'prop-sample' : 'all'
  );
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>(() =>
    units.map((u) => u.id)
  );
  const [selectedVendorId, setSelectedVendorId] = useState<string>('');
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([
    'Overdue',
    'Due',
    'Partially paid',
  ]);
  const [showOnlyAlerts, setShowOnlyAlerts] = useState<boolean>(false);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Paid bills tab filters (matching 07-mc101-paid.jpg)
  const [paidPropertyId, setPaidPropertyId] = useState<string>('all');
  const [paidVendorId, setPaidVendorId] = useState<string>('');
  const [showRefFilter, setShowRefFilter] = useState<boolean>(false);
  const [paidRefFilter, setPaidRefFilter] = useState<string>('');
  const [viewedBill, setViewedBill] = useState<VendorBill | null>(null);

  const propertyOptions = useMemo(
    () => [
      { value: 'all', label: 'All properties' },
      ...properties.map((p) => ({ value: p.id, label: p.name })),
    ],
    [properties]
  );

  const unitOptions = useMemo(
    () => units.map((u) => ({ value: u.id, label: u.label })),
    [units]
  );

  const vendorOptions = useMemo(
    () => [
      { value: '', label: 'Select...' },
      ...vendors.map((v) => ({ value: v.id, label: v.name })),
    ],
    [vendors]
  );

  const unitDisplayText =
    selectedUnitIds.length === units.length
      ? `(${units.length}) All`
      : selectedUnitIds.length === 0
        ? 'None selected'
        : `(${selectedUnitIds.length}) Selected`;

  const statusDisplayText =
    selectedStatuses.length === 3
      ? '(3) Overdue, Due, Partially pa...'
      : selectedStatuses.length === 0
        ? 'None selected'
        : `(${selectedStatuses.length}) ${selectedStatuses.join(', ')}`;

  const visibleUnpaidBills = useMemo(() => {
    const filtered = vendorBills.filter((bill) => {
      const effectiveStatus = computeBillStatus(bill);
      if (effectiveStatus === 'Paid' || getBillRemainingBalance(bill) <= 0.005) return false;

      if (selectedPropertyId !== 'all') {
        if (
          bill.lineItems.length === 0 ||
          !bill.lineItems.some((li) => li.propertyId === selectedPropertyId)
        ) {
          return false;
        }
      }

      if (selectedVendorId && bill.vendorId !== selectedVendorId) {
        return false;
      }

      if (selectedStatuses.length > 0 && !selectedStatuses.includes(effectiveStatus)) {
        return false;
      }

      if (showOnlyAlerts && !bill.hasAlert) {
        return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      const diff = parseUsDate(a.dueDate) - parseUsDate(b.dueDate);
      return sortDir === 'asc' ? diff : -diff;
    });
  }, [vendorBills, selectedPropertyId, selectedVendorId, selectedStatuses, showOnlyAlerts, sortDir]);

  const visiblePaidBills = useMemo(() => {
    const refQ = paidRefFilter.trim().toLowerCase();
    return vendorBills
      .filter((bill) => {
        if (computeBillStatus(bill) !== 'Paid') return false;
        if (
          paidPropertyId !== 'all' &&
          !bill.lineItems.some((li) => li.propertyId === paidPropertyId)
        ) {
          return false;
        }
        if (paidVendorId && bill.vendorId !== paidVendorId) return false;
        if (refQ && !bill.referenceNumber.toLowerCase().includes(refQ)) return false;
        return true;
      })
      .sort((a, b) => parseUsDate(b.paidDate || b.date) - parseUsDate(a.paidDate || a.date));
  }, [vendorBills, paidPropertyId, paidVendorId, paidRefFilter]);

  const isRecordBillOpen = searchParams.get('modal') === 'record-bill';

  const closeRecordBill = () => {
    navigate('/accounting/bills/unpaid', { replace: true });
  };

  return (
    <div>
      {bankToastMessage && (
        <div className="mb-4 flex justify-center">
          <div
            role="status"
            data-testid="accounting.bills.toast.success"
            onClick={() => setBankToastMessage(null)}
            className="inline-flex cursor-pointer items-center overflow-hidden rounded-[4px] bg-[#66b376] pr-5 text-[13.5px] font-medium text-white shadow-[0_3px_10px_rgba(16,38,56,0.16)]"
          >
            <span className="mr-3 flex h-[38px] w-[38px] items-center justify-center bg-[#55a265]">
              <Check className="h-4 w-4 stroke-[3]" />
            </span>
            <span>{bankToastMessage}</span>
          </div>
        </div>
      )}

      <PageHeader title="Bills" titleTestId="accounting.bills.header.title" />

      <Tabs
        className="mb-4"
        size="primary"
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as BillsTabKey)}
        items={[
          { key: 'unpaid', label: 'Unpaid bills', testId: 'accounting.bills.tab.unpaid' },
          { key: 'paid', label: 'Paid bills', testId: 'accounting.bills.tab.paid' },
          { key: 'draft', label: 'Draft bills (0)', testId: 'accounting.bills.tab.draft' },
          {
            key: 'owner-contributions',
            label: 'Owner contributions',
            testId: 'accounting.bills.tab.owner-contributions',
          },
        ]}
      />

      {/* Action bar below primary tabs, right-aligned (matching 03-both-unpaid.jpg & 07-mc101-paid.jpg) */}
      <div
        data-testid="accounting.bills.action-bar"
        className="mb-4 flex flex-wrap items-center justify-end gap-2"
      >
        <Button
          variant="primary"
          data-testid="accounting.bills.action.record-bill"
          onClick={() => setSearchParams({ modal: 'record-bill' })}
        >
          Record bill
        </Button>

        <PopoverMenu
          align="right"
          trigger={({ toggle }) => (
            <Button
              variant="secondary"
              data-testid="accounting.bills.action.pay-bills"
              onClick={toggle}
            >
              <span>Pay bills</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#5c6873]" />
            </Button>
          )}
          items={[
            {
              label: 'by check',
              testId: 'accounting.bills.action.pay-bills.by-check',
              onClick: () => navigate('/accounting/bills/pay-by-check'),
            },
          ]}
        />

        <Button
          variant="secondary"
          data-testid="accounting.bills.action.request-contribution"
        >
          Request owner contribution
        </Button>

        <Button variant="secondary" data-testid="accounting.bills.action.approve-bulk">
          Approve in bulk
        </Button>

        <PopoverMenu
          align="right"
          trigger={({ toggle }) => (
            <Button variant="icon-square" aria-label="More bill actions" onClick={toggle}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          )}
          items={[]}
        />
      </div>

      {/* Save & View Bill Readback Panel (matching property-aging/bill-after.jpg) */}
      {viewedBill && (
        <div
          data-testid="accounting.bills.saved-view-panel"
          className="mb-4 rounded-[4px] border border-[#b8d4e8] bg-[#f4f9fd] p-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold tracking-wider text-[#2974a6] uppercase">
                Saved Bill Details
              </div>
              <h3 className="mt-0.5 text-[15px] font-semibold text-[#22292f]">
                Ref #{viewedBill.referenceNumber || viewedBill.id} —{' '}
                {vendors.find((v) => v.id === viewedBill.vendorId)?.name ?? 'Sample vendor'}
              </h3>
              <p className="mt-1 text-[12.5px] text-[#46535f]">
                Date: {viewedBill.date || 'Unknown'} · Due: {viewedBill.dueDate || 'Unknown'} · Total:{' '}
                <strong>{formatCurrency(viewedBill.totalAmount)}</strong> · Property:{' '}
                {viewedBill.lineItems[0]?.propertyId
                  ? (properties.find((p) => p.id === viewedBill.lineItems[0]?.propertyId)?.name ??
                    'Unknown')
                  : 'Unknown'}{' '}
                (
                {viewedBill.lineItems[0]?.accountId
                  ? getExpenseAccountName(viewedBill.lineItems[0].accountId)
                  : 'Unknown account'}
                )
              </p>
              {viewedBill.memo && (
                <p className="mt-0.5 text-[12px] text-[#5c6873]">Memo: {viewedBill.memo}</p>
              )}
            </div>
            <button
              type="button"
              aria-label="Close bill readback panel"
              onClick={() => setViewedBill(null)}
              className="rounded p-1 text-[#5c6873] hover:bg-[#e1edf7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'draft' ? (
        <PlaceholderPage title="Draft bills (0)" />
      ) : activeTab === 'owner-contributions' ? (
        <PlaceholderPage title="Owner contributions" />
      ) : activeTab === 'paid' ? (
        /* Paid bills tab matching paid-bill/07-mc101-paid.jpg */
        <section
          aria-label="Paid bills table"
          data-testid="accounting.bills.paid-section"
          className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
        >
          <div className="flex flex-wrap items-end gap-3 px-4 py-4">
            <SelectDropdown
              label="PROPERTY OR COMPANY"
              className="w-[215px]"
              options={propertyOptions}
              value={paidPropertyId}
              onChange={setPaidPropertyId}
              testId="accounting.bills.paid.filter.property"
            />
            <SelectDropdown
              label="VENDORS"
              className="w-[180px]"
              options={vendorOptions}
              value={paidVendorId}
              onChange={setPaidVendorId}
              placeholder="Select..."
              testId="accounting.bills.paid.filter.vendor"
            />

            {showRefFilter && (
              <div className="w-[180px]">
                <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  REFERENCE NUMBER
                </label>
                <input
                  type="text"
                  data-testid="accounting.bills.paid.filter.ref-no"
                  placeholder="e.g. MC-101"
                  value={paidRefFilter}
                  onChange={(e) => setPaidRefFilter(e.target.value)}
                  className="h-[38px] w-full rounded-[4px] border border-[#d4dbe1] px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
              </div>
            )}

            <PopoverMenu
              align="left"
              trigger={({ toggle }) => (
                <button
                  type="button"
                  data-testid="accounting.bills.paid.filter.add-option"
                  onClick={toggle}
                  className="inline-flex h-[38px] items-center gap-1.5 rounded-[4px] border border-[#d4dbe1] bg-white px-3.5 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                >
                  <span>Add filter option</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#5c6873]" />
                </button>
              )}
              items={[
                {
                  label: 'Reference number',
                  testId: 'accounting.bills.paid.filter.option.ref-no',
                  onClick: () => setShowRefFilter(true),
                },
              ]}
            />
          </div>

          <div className="border-t border-[#e8edf1] px-4 py-2 text-[12px] text-[#5c6873]">
            {formatMatchCount(visiblePaidBills.length)}
          </div>

          <div className="overflow-x-auto">
            <table
              data-testid="accounting.bills.paid.table"
              className="w-full border-collapse text-left text-[13px]"
            >
              <thead>
                <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  <th className="px-4 py-2.5">PAID DATE</th>
                  <th className="px-3 py-2.5">STATUS</th>
                  <th className="px-3 py-2.5">VENDORS</th>
                  <th className="px-3 py-2.5">MEMO</th>
                  <th className="px-3 py-2.5">REF NO.</th>
                  <th className="px-3 py-2.5">APPROVERS</th>
                  <th className="px-4 py-2.5 text-right">AMOUNT</th>
                </tr>
              </thead>
              <tbody>
                {visiblePaidBills.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-[13px] text-[#6d7985]">
                      No paid bills match the selected criteria.
                    </td>
                  </tr>
                ) : (
                  visiblePaidBills.map((bill) => {
                    const payments = getBillPayments(bill);
                    return (
                      <tr
                        key={bill.id}
                        data-testid={`accounting.bills.paid.row.${bill.referenceNumber || bill.id}`}
                        className="border-b border-[#ebeff2] hover:bg-[#fafbfc]"
                      >
                        <td className="px-4 py-3 whitespace-nowrap text-[#2974a6]">
                          <div>
                            {bill.paidDate ||
                              payments[payments.length - 1]?.date ||
                              bill.date ||
                              'Unknown'}
                          </div>
                          {payments.length > 1 && (
                            <div className="text-[11px] text-[#5c6873]">
                              {payments.length} payments
                            </div>
                          )}
                          {bill.isIncompleteObservation && (
                            <div className="text-[10.5px] text-[#8a6110]">
                              Imported observation (non-posting)
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex rounded-[3px] bg-[#66b376] px-2 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
                            PAID
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[#22292f]">
                          {vendors.find((v) => v.id === bill.vendorId)?.name ?? bill.vendorId}
                        </td>
                        <td className="px-3 py-3 text-[#22292f]">{bill.memo}</td>
                        <td className="px-3 py-3 font-medium text-[#22292f]">
                          {bill.referenceNumber}
                        </td>
                        <td className="px-3 py-3 text-[#6d7985]">—</td>
                        <td className="px-4 py-3 text-right font-medium text-[#22292f]">
                          {formatCurrency(bill.totalAmount)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section
          aria-label="Unpaid bills table"
          className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
        >
          {/* Filter bar */}
          <div className="space-y-3 px-4 py-4">
            <div className="flex flex-wrap items-end gap-3">
              <SelectDropdown
                label="PROPERTY OR COMPANY"
                className="w-[215px]"
                options={propertyOptions}
                value={selectedPropertyId}
                onChange={setSelectedPropertyId}
                testId="accounting.bills.filter.property"
              />

              <MultiSelectDropdown
                label="UNIT"
                className="w-[140px]"
                options={unitOptions}
                selectedValues={selectedUnitIds}
                onChange={setSelectedUnitIds}
                displayText={unitDisplayText}
                testId="accounting.bills.filter.unit"
              />

              <SelectDropdown
                label="VENDORS"
                className="w-[180px]"
                options={vendorOptions}
                value={selectedVendorId}
                onChange={setSelectedVendorId}
                placeholder="Select..."
                testId="accounting.bills.filter.vendor"
              />

              <MultiSelectDropdown
                label="STATUS"
                className="w-[250px]"
                options={BILL_STATUS_OPTIONS}
                selectedValues={selectedStatuses}
                onChange={setSelectedStatuses}
                displayText={statusDisplayText}
                testId="accounting.bills.filter.status"
              />

              <PopoverMenu
                align="left"
                trigger={({ toggle }) => (
                  <button
                    type="button"
                    data-testid="accounting.bills.filter.add-filter"
                    onClick={toggle}
                    className="inline-flex h-[38px] items-center gap-1.5 rounded-[4px] border border-[#d4dbe1] bg-white px-3.5 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
                  >
                    <span>Add filter</span>
                    <Plus className="h-3.5 w-3.5 text-[#5c6873]" />
                  </button>
                )}
                items={[]}
              />
            </div>

            <div>
              <Checkbox
                label="Show only bills with alerts"
                checked={showOnlyAlerts}
                onChange={setShowOnlyAlerts}
                testId="accounting.bills.filter.show-alerts"
              />
            </div>
          </div>

          <BillsTable
            bills={visibleUnpaidBills}
            vendors={vendors}
            sortDir={sortDir}
            onToggleSort={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
          />
        </section>
      )}

      {isRecordBillOpen && (
        <RecordBillModal
          onClose={closeRecordBill}
          onSavedView={(bill) => {
            setViewedBill(bill);
            if (bill.lineItems[0]?.propertyId) {
              setSelectedPropertyId('all');
            }
          }}
        />
      )}
    </div>
  );
};
