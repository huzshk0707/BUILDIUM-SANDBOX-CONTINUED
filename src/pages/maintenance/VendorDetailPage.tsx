import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { useAppStore } from '../../store/useAppStore';
import type { VendorBill, WorkOrderItem } from '../../types/domain';
import { formatCurrency } from '../../utils/formatters';
import { isVendorMissingInsurance } from '../../utils/tasksMaintenance';

export const VendorDetailPage: React.FC = () => {
  const { vendorId } = useParams<{ vendorId: string }>();
  const navigate = useNavigate();

  const vendors = useAppStore((s) => s.vendors);
  const workOrders = useAppStore((s) => s.workOrders);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const properties = useAppStore((s) => s.properties);
  const updateVendor = useAppStore((s) => s.updateVendor);

  const vendor = useMemo(
    () => vendors.find((v) => v.id === vendorId) ?? null,
    [vendors, vendorId]
  );

  const [editingInsurance, setEditingInsurance] = useState(false);
  const [provider, setProvider] = useState(vendor?.insuranceProvider ?? '');
  const [policyNumber, setPolicyNumber] = useState(vendor?.insurancePolicyNumber ?? '');
  const [expirationDate, setExpirationDate] = useState(vendor?.insuranceExpirationDate ?? '');

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);

  const linkedWorkOrders = useMemo(
    () => (vendor ? workOrders.filter((w) => w.vendorId === vendor.id) : []),
    [vendor, workOrders]
  );

  const linkedBills = useMemo(
    () => (vendor ? vendorBills.filter((b) => b.vendorId === vendor.id) : []),
    [vendor, vendorBills]
  );

  if (!vendor) {
    return (
      <div className="p-6">
        <PageHeader
          title="Vendor not found"
          breadcrumb={[
            { label: 'Vendors', to: '/maintenance/vendors' },
            { label: 'Not found' },
          ]}
        />
        <div className="rounded-[3px] border border-[#dce1e5] bg-white p-6 text-[13px] text-[#45505a]">
          The requested vendor could not be found.
          <div className="mt-4">
            <Button variant="secondary" onClick={() => navigate('/maintenance/vendors')}>
              Back to Vendors
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const missingInsurance = isVendorMissingInsurance(vendor);

  const handleSaveInsurance = (e: React.FormEvent) => {
    e.preventDefault();
    const hasInsurance = Boolean(provider.trim() || policyNumber.trim());
    updateVendor(vendor.id, {
      insuranceProvider: provider.trim() || undefined,
      insurancePolicyNumber: policyNumber.trim() || undefined,
      insuranceExpirationDate: expirationDate.trim() || undefined,
      insuranceStatus: hasInsurance ? 'Active' : 'Missing',
    });
    setEditingInsurance(false);
  };

  const woColumns: TableColumn<WorkOrderItem>[] = [
    {
      key: 'subject',
      header: 'WORK ORDER',
      width: '40%',
      render: (wo) => (
        <Link
          to={`/maintenance/work-orders/${wo.id}`}
          className="font-medium text-[#2974a6] hover:underline"
        >
          {wo.subject}
        </Link>
      ),
    },
    {
      key: 'property',
      header: 'PROPERTY',
      width: '28%',
      render: (wo) =>
        wo.propertyId ? propMap.get(wo.propertyId)?.name ?? wo.propertyId : '—',
    },
    {
      key: 'status',
      header: 'STATUS',
      width: '16%',
      render: (wo) => (
        <StatusBadge variant={wo.status === 'Completed' ? 'success' : 'neutral'}>
          {wo.status}
        </StatusBadge>
      ),
    },
    {
      key: 'created',
      header: 'CREATED',
      width: '16%',
      render: (wo) => wo.createdDate || '—',
    },
  ];

  const billColumns: TableColumn<VendorBill>[] = [
    {
      key: 'ref',
      header: 'REFERENCE',
      width: '25%',
      render: (b) => b.referenceNumber || b.id,
    },
    {
      key: 'memo',
      header: 'MEMO',
      width: '35%',
      render: (b) => b.memo || '—',
    },
    {
      key: 'status',
      header: 'STATUS',
      width: '20%',
      render: (b) => (
        <StatusBadge
          variant={
            b.status === 'Paid' ? 'success' : b.status === 'Overdue' ? 'danger' : 'warning'
          }
        >
          {b.status}
        </StatusBadge>
      ),
    },
    {
      key: 'amount',
      header: 'AMOUNT',
      width: '20%',
      align: 'right',
      render: (b) => formatCurrency(b.totalAmount),
    },
  ];

  return (
    <div className="p-6" data-testid="maintenance.vendors.detail.page">
      <PageHeader
        title={vendor.name}
        breadcrumb={[
          { label: 'Vendors', to: '/maintenance/vendors' },
          { label: vendor.name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link to="/accounting/bills/unpaid?modal=record-bill">
              <Button variant="secondary">Record bill</Button>
            </Link>
            <Link to="/maintenance/work-orders/add">
              <Button variant="primary">Add work order</Button>
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Vendor Summary */}
        <div className="rounded-[3px] border border-[#dce1e5] bg-white p-5 lg:col-span-2">
          <h2 className="mb-3 text-[13.5px] font-bold text-[#22292f]">Vendor summary</h2>
          <dl className="grid grid-cols-1 gap-4 text-[12.5px] sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                Category
              </dt>
              <dd className="mt-0.5 text-[#22292f]">{vendor.category || '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                Type
              </dt>
              <dd className="mt-0.5 text-[#22292f]">
                {vendor.isCompany ? 'Company' : 'Vendor'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                Primary email
              </dt>
              <dd className="mt-0.5 text-[#22292f]">{vendor.primaryEmail || '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                Primary phone
              </dt>
              <dd className="mt-0.5 text-[#22292f]">{vendor.primaryPhone || '—'}</dd>
            </div>
          </dl>
        </div>

        {/* Insurance card */}
        <div
          className="rounded-[3px] border border-[#dce1e5] bg-white p-5"
          data-testid="maintenance.vendors.detail.insuranceCard"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-bold text-[#22292f]">Insurance</h2>
            <StatusBadge variant={missingInsurance ? 'warning' : 'success'}>
              {missingInsurance ? 'Missing' : 'Active'}
            </StatusBadge>
          </div>

          {!editingInsurance ? (
            <div className="mt-3">
              {missingInsurance ? (
                <div className="flex items-start gap-2 rounded-[3px] border border-[#f0d8a8] bg-[#fffaf0] p-3 text-[12px] text-[#7c5c1e]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>No insurance information is on file for this vendor.</span>
                </div>
              ) : (
                <div className="space-y-1.5 text-[12.5px] text-[#22292f]">
                  <div className="flex items-center gap-1.5 text-[#1f7a44]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="font-semibold">Insurance on file</span>
                  </div>
                  <div>Provider: {vendor.insuranceProvider || '—'}</div>
                  <div>Policy #: {vendor.insurancePolicyNumber || '—'}</div>
                  <div>Expires: {vendor.insuranceExpirationDate || '—'}</div>
                </div>
              )}
              <Button
                variant="secondary"
                className="mt-3"
                data-testid="maintenance.vendors.detail.editInsuranceBtn"
                onClick={() => {
                  setProvider(vendor.insuranceProvider ?? '');
                  setPolicyNumber(vendor.insurancePolicyNumber ?? '');
                  setExpirationDate(vendor.insuranceExpirationDate ?? '');
                  setEditingInsurance(true);
                }}
              >
                {missingInsurance ? 'Add insurance information' : 'Edit insurance'}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSaveInsurance} className="mt-3 space-y-2.5">
              <input
                type="text"
                placeholder="Insurance provider"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="h-[32px] w-full rounded-[3px] border border-[#cfd5da] px-2.5 text-[12px]"
              />
              <input
                type="text"
                placeholder="Policy number"
                value={policyNumber}
                onChange={(e) => setPolicyNumber(e.target.value)}
                className="h-[32px] w-full rounded-[3px] border border-[#cfd5da] px-2.5 text-[12px]"
              />
              <input
                type="text"
                placeholder="Expiration (MM/DD/YYYY)"
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                className="h-[32px] w-full rounded-[3px] border border-[#cfd5da] px-2.5 text-[12px]"
              />
              <div className="flex gap-2 pt-1">
                <Button type="submit" variant="primary">
                  Save
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditingInsurance(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Linked Work Orders */}
      <div className="mt-6">
        <h2 className="mb-2.5 text-[14px] font-bold text-[#22292f]">
          Work orders ({linkedWorkOrders.length})
        </h2>
        <DataTable
          columns={woColumns}
          rows={linkedWorkOrders}
          rowKey={(row) => row.id}
          onRowClick={(row) => navigate(`/maintenance/work-orders/${row.id}`)}
          emptyBanner="No work orders assigned to this vendor yet."
        />
      </div>

      {/* Linked Accounting Bills */}
      <div className="mt-6">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[14px] font-bold text-[#22292f]">
            Accounting bills ({linkedBills.length})
          </h2>
          {linkedBills.length === 0 && (
            <span className="inline-flex items-center gap-1 text-[12px] text-[#6d7a87]">
              <AlertTriangle className="h-3.5 w-3.5 text-[#8a949e]" />
              Creating a work order never auto-posts a bill.
            </span>
          )}
        </div>
        <DataTable
          columns={billColumns}
          rows={linkedBills}
          rowKey={(row) => row.id}
          emptyBanner="No bills recorded for this vendor."
        />
      </div>
    </div>
  );
};
