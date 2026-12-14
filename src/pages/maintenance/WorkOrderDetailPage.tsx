import React, { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ClipboardList, Info, Link2 } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import type { WorkOrderStatus } from '../../types/domain';
import {
  isVendorMissingInsurance,
  MISSING_VENDOR_INSURANCE_WARNING,
  WORK_ORDER_COMPLETION_STANDARD,
} from '../../utils/tasksMaintenance';

export const WorkOrderDetailPage: React.FC = () => {
  const { workOrderId } = useParams<{ workOrderId: string }>();
  const navigate = useNavigate();

  const workOrders = useAppStore((s) => s.workOrders);
  const tasks = useAppStore((s) => s.tasks);
  const vendors = useAppStore((s) => s.vendors);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const staffMembers = useAppStore((s) => s.staffMembers);
  const updateWorkOrder = useAppStore((s) => s.updateWorkOrder);

  const workOrder = useMemo(
    () => workOrders.find((w) => w.id === workOrderId) ?? null,
    [workOrders, workOrderId]
  );

  const parentTask = useMemo(
    () => (workOrder ? tasks.find((t) => t.id === workOrder.taskId) ?? null : null),
    [tasks, workOrder]
  );
  const vendor = useMemo(
    () => (workOrder ? vendors.find((v) => v.id === workOrder.vendorId) ?? null : null),
    [vendors, workOrder]
  );
  const property = useMemo(
    () => (workOrder?.propertyId ? properties.find((p) => p.id === workOrder.propertyId) ?? null : null),
    [properties, workOrder]
  );
  const unit = useMemo(
    () => (workOrder?.unitId ? units.find((u) => u.id === workOrder.unitId) ?? null : null),
    [units, workOrder]
  );
  const assignee = useMemo(
    () => (workOrder?.assigneeId ? staffMembers.find((s) => s.id === workOrder.assigneeId) ?? null : null),
    [staffMembers, workOrder]
  );

  if (!workOrder) {
    return (
      <div className="p-6">
        <PageHeader
          title="Work order not found"
          breadcrumb={[
            { label: 'Work orders', to: '/maintenance/work-orders' },
            { label: 'Not found' },
          ]}
        />
        <div className="rounded-[3px] border border-[#dce1e5] bg-white p-6 text-[13px] text-[#45505a]">
          The requested work order could not be found.
          <div className="mt-4">
            <Button variant="secondary" onClick={() => navigate('/maintenance/work-orders')}>
              Back to Work orders
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const missingInsurance = isVendorMissingInsurance(vendor);
  const linkedOtherWorkOrders = (workOrder.linkedWorkOrderIds ?? [])
    .map((id) => workOrders.find((w) => w.id === id))
    .filter(Boolean);

  return (
    <div className="p-6" data-testid="maintenance.workOrders.detail.page">
      <PageHeader
        title={workOrder.subject}
        breadcrumb={[
          { label: 'Work orders', to: '/maintenance/work-orders' },
          { label: workOrder.subject },
        ]}
        actions={
          <StatusBadge variant={workOrder.status === 'Completed' ? 'success' : 'neutral'}>
            {workOrder.status}
          </StatusBadge>
        }
      />

      {missingInsurance && vendor && (
        <div
          data-testid="maintenance.workOrders.detail.missingInsuranceBanner"
          className="mb-4 flex items-start gap-2 rounded-[3px] border border-[#f0d8a8] bg-[#fffaf0] px-4 py-2.5 text-[12px] text-[#7c5c1e]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#c98a1c]" />
          <span>
            {MISSING_VENDOR_INSURANCE_WARNING}{' '}
            <Link
              to={`/maintenance/vendors/${vendor.id}`}
              className="font-semibold text-[#2974a6] hover:underline"
            >
              View {vendor.name}
            </Link>
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Core details */}
          <div className="rounded-[3px] border border-[#dce1e5] bg-white p-5">
            <h2 className="mb-3 text-[13.5px] font-bold text-[#22292f]">Work order details</h2>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-[12.5px] sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                  Property / Unit
                </dt>
                <dd
                  className="mt-0.5 text-[#22292f]"
                  data-testid="maintenance.workOrders.detail.location"
                >
                  {property ? `${property.name}${unit ? ` - ${unit.label}` : ''}` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                  Vendor
                </dt>
                <dd
                  className="mt-0.5 font-medium"
                  data-testid="maintenance.workOrders.detail.vendor"
                >
                  {vendor ? (
                    <Link
                      to={`/maintenance/vendors/${vendor.id}`}
                      className="text-[#2974a6] hover:underline"
                    >
                      {vendor.name}
                    </Link>
                  ) : (
                    workOrder.vendorId
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                  Assigned staff
                </dt>
                <dd className="mt-0.5 text-[#22292f]">{assignee?.name ?? 'Unassigned'}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                  Created / Due
                </dt>
                <dd className="mt-0.5 text-[#22292f]">
                  {workOrder.createdDate || '—'} / {workOrder.dueDate ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                  Entry allowed
                </dt>
                <dd className="mt-0.5 text-[#22292f]">{workOrder.entryAllowed ?? 'Unknown'}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                  Vendor link dispatch
                </dt>
                <dd className="mt-0.5 text-[#22292f]">
                  {workOrder.sendWorkOrderLinkToVendor
                    ? 'Marked (sandbox offline — not transmitted)'
                    : 'Not sent (unchecked)'}
                </dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-[#eceff2] pt-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                Work to be performed
              </div>
              <p className="mt-1 whitespace-pre-wrap text-[12.5px] text-[#22292f]">
                {workOrder.workToBePerformed || '—'}
              </p>
            </div>

            {workOrder.vendorNotes && (
              <div className="mt-3 border-t border-[#eceff2] pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                  Vendor notes
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[12.5px] text-[#22292f]">
                  {workOrder.vendorNotes}
                </p>
              </div>
            )}
          </div>

          {/* Separate Linked work orders section (Lesson 15 distinction) */}
          <div
            className="rounded-[3px] border border-[#dce1e5] bg-white p-5"
            data-testid="maintenance.workOrders.detail.linkedWorkOrdersSection"
          >
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#6d7a87]" />
              <h2 className="text-[13.5px] font-bold text-[#22292f]">Linked work orders</h2>
            </div>
            {linkedOtherWorkOrders.length === 0 ? (
              <div className="mt-2 text-[12.5px] text-[#5c6873]">
                No other work orders are linked to this work order.
                <p className="mt-1 text-[11.5px] text-[#7a8691]">
                  Note: This section links one work order to another work order. An empty list here
                  does not mean this work order is detached from its parent task.
                </p>
              </div>
            ) : (
              <ul className="mt-2 space-y-1 text-[12.5px]">
                {linkedOtherWorkOrders.map(
                  (other) =>
                    other && (
                      <li key={other.id}>
                        <Link
                          to={`/maintenance/work-orders/${other.id}`}
                          className="text-[#2974a6] hover:underline"
                        >
                          {other.subject}
                        </Link>
                      </li>
                    )
                )}
              </ul>
            )}
          </div>

          {/* Documented Completion Standard Boundary (Lesson 15) */}
          <div
            data-testid="maintenance.workOrders.detail.completionBoundary"
            className="flex items-start gap-2.5 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] p-4 text-[12px] text-[#355269]"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
            <div>
              <div className="font-semibold">Closeout & completion standard boundary</div>
              <p className="mt-0.5 leading-relaxed">{WORK_ORDER_COMPLETION_STANDARD}</p>
            </div>
          </div>
        </div>

        {/* Right sidebar: Parent task + Status control + Accounting isolation */}
        <div className="space-y-4">
          <div
            className="rounded-[3px] border border-[#dce1e5] bg-white p-4"
            data-testid="maintenance.workOrders.detail.parentTaskCard"
          >
            <div className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-[#5c6873]">
              <ClipboardList className="h-3.5 w-3.5" />
              Parent task
            </div>
            {parentTask ? (
              <div className="mt-2">
                <Link
                  to={`/tasks/${parentTask.id}`}
                  data-testid="maintenance.workOrders.detail.parentTaskLink"
                  className="text-[13px] font-semibold text-[#2974a6] hover:underline"
                >
                  {parentTask.subject}
                </Link>
                <div className="mt-1.5 flex items-center gap-2 text-[12px] text-[#5c6873]">
                  <span>{parentTask.taskType}</span>
                  <span>·</span>
                  <StatusBadge variant="neutral">{parentTask.status}</StatusBadge>
                </div>
              </div>
            ) : (
              <div className="mt-2 text-[12px] text-[#6d7a87]">{workOrder.taskId}</div>
            )}
          </div>

          <div className="rounded-[3px] border border-[#dce1e5] bg-white p-4">
            <label className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-[#5c6873]">
              Work order status
            </label>
            <select
              data-testid="maintenance.workOrders.detail.statusSelect"
              value={workOrder.status}
              onChange={(e) =>
                updateWorkOrder(workOrder.id, { status: e.target.value as WorkOrderStatus })
              }
              className="mt-1 h-[32px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
            >
              <option value="New">New</option>
              <option value="In progress">In progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="rounded-[3px] border border-[#dce1e5] bg-white p-4">
            <div className="text-[12px] font-bold uppercase tracking-wide text-[#5c6873]">
              Costs & Billing
            </div>
            <p className="mt-1.5 text-[12px] text-[#5c6873]">
              No bills or payments are attached to this work order.
            </p>
            <div className="mt-3">
              <Link to="/accounting/bills/unpaid?modal=record-bill">
                <Button variant="secondary" className="w-full justify-center">
                  Record separate vendor bill
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
