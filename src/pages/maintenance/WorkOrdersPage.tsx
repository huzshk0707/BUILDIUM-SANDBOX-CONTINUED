import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { SelectDropdown } from '../../components/primitives/Dropdowns';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import type { WorkOrderItem } from '../../types/domain';
import { formatMatchCount } from '../../utils/formatters';
import { downloadCsvReport } from '../../utils/reportExport';

export const WorkOrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const workOrders = useAppStore((s) => s.workOrders);
  const tasks = useAppStore((s) => s.tasks);
  const vendors = useAppStore((s) => s.vendors);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);

  const [propertyFilter, setPropertyFilter] = useState('all');
  const [vendorFilter, setVendorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const vendorMap = useMemo(() => new Map(vendors.map((v) => [v.id, v])), [vendors]);
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const filteredWorkOrders = useMemo(() => {
    return workOrders.filter((wo) => {
      if (propertyFilter !== 'all' && wo.propertyId !== propertyFilter) return false;
      if (vendorFilter !== 'all' && wo.vendorId !== vendorFilter) return false;
      if (statusFilter !== 'all' && wo.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const propName = wo.propertyId ? propMap.get(wo.propertyId)?.name ?? '' : '';
        const vendorName = vendorMap.get(wo.vendorId)?.name ?? '';
        const taskSubject = taskMap.get(wo.taskId)?.subject ?? '';
        const hay =
          `${wo.subject} ${wo.trainingReference ?? ''} ${propName} ${vendorName} ${taskSubject}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workOrders, propertyFilter, vendorFilter, statusFilter, search, propMap, vendorMap, taskMap]);

  const handleExportCsv = () => {
    downloadCsvReport(
      'work-orders.csv',
      ['WORK ORDER', 'PARENT TASK', 'PROPERTY', 'UNIT', 'VENDOR', 'STATUS', 'PRIORITY', 'DUE DATE'],
      filteredWorkOrders.map((wo) => [
        wo.subject,
        taskMap.get(wo.taskId)?.subject ?? wo.taskId,
        wo.propertyId ? propMap.get(wo.propertyId)?.name ?? wo.propertyId : '',
        wo.unitId ? unitMap.get(wo.unitId)?.label ?? wo.unitId : '',
        vendorMap.get(wo.vendorId)?.name ?? wo.vendorId,
        wo.status,
        wo.priority,
        wo.dueDate ?? '',
      ])
    );
  };

  const columns = useMemo<TableColumn<WorkOrderItem>[]>(
    () => [
      {
        key: 'subject',
        header: 'WORK ORDER',
        width: '28%',
        render: (wo) => (
          <div>
            <button
              type="button"
              data-testid={`maintenance.workOrders.row.${wo.id}.link`}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/maintenance/work-orders/${wo.id}`);
              }}
              className="text-left font-medium text-[#2974a6] hover:underline"
            >
              {wo.subject}
            </button>
            <div className="mt-0.5 text-[11px] text-[#6d7a87]">
              Created {wo.createdDate || '—'}
            </div>
          </div>
        ),
      },
      {
        key: 'task',
        header: 'PARENT TASK',
        width: '22%',
        render: (wo) => {
          const parent = taskMap.get(wo.taskId);
          return parent ? (
            <Link
              to={`/tasks/${parent.id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[#2974a6] hover:underline"
            >
              {parent.subject}
            </Link>
          ) : (
            <span className="text-[#6d7a87]">{wo.taskId}</span>
          );
        },
      },
      {
        key: 'location',
        header: 'UNIT / PROPERTY',
        width: '18%',
        render: (wo) => {
          const prop = wo.propertyId ? propMap.get(wo.propertyId) : undefined;
          const unit = wo.unitId ? unitMap.get(wo.unitId) : undefined;
          if (!prop) return '—';
          return `${prop.name}${unit ? ` - ${unit.label}` : ''}`;
        },
      },
      {
        key: 'vendor',
        header: 'VENDOR',
        width: '14%',
        render: (wo) => {
          const v = vendorMap.get(wo.vendorId);
          return v ? (
            <Link
              to={`/maintenance/vendors/${v.id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[#2974a6] hover:underline"
            >
              {v.name}
            </Link>
          ) : (
            wo.vendorId
          );
        },
      },
      {
        key: 'status',
        header: 'STATUS',
        width: '10%',
        render: (wo) => (
          <StatusBadge variant={wo.status === 'Completed' ? 'success' : 'neutral'}>
            {wo.status}
          </StatusBadge>
        ),
      },
      {
        key: 'due',
        header: 'DUE',
        width: '8%',
        render: (wo) => wo.dueDate ?? '—',
      },
    ],
    [navigate, propMap, unitMap, vendorMap, taskMap]
  );

  return (
    <div className="p-6" data-testid="maintenance.workOrders.page">
      <PageHeader
        title="Work orders"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              data-testid="maintenance.workOrders.addBtn"
              onClick={() => navigate('/maintenance/work-orders/add')}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add work order
            </Button>
            <Button variant="secondary" onClick={handleExportCsv}>
              Export
            </Button>
          </div>
        }
      />

      <div className="mb-4 rounded-[3px] border border-[#dce1e5] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <SelectDropdown
            testId="maintenance.workOrders.filter.property"
            value={propertyFilter}
            onChange={setPropertyFilter}
            options={[
              { value: 'all', label: 'All properties' },
              ...properties.map((p) => ({ value: p.id, label: p.name })),
            ]}
            className="w-[210px]"
          />

          <SelectDropdown
            testId="maintenance.workOrders.filter.vendor"
            value={vendorFilter}
            onChange={setVendorFilter}
            options={[
              { value: 'all', label: 'All vendors' },
              ...vendors.map((v) => ({ value: v.id, label: v.name })),
            ]}
            className="w-[210px]"
          />

          <SelectDropdown
            testId="maintenance.workOrders.filter.status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'New', label: 'New' },
              { value: 'In progress', label: 'In progress' },
              { value: 'Completed', label: 'Completed' },
              { value: 'Cancelled', label: 'Cancelled' },
            ]}
            className="w-[155px]"
          />

          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a949e]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search work orders, tasks, vendors..."
              data-testid="maintenance.workOrders.filter.search"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white pl-8 pr-3 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div
        className="mb-2 text-[12px] font-medium text-[#5c6873]"
        data-testid="maintenance.workOrders.matchCount"
      >
        {formatMatchCount(filteredWorkOrders.length)}
      </div>

      <DataTable
        columns={columns}
        rows={filteredWorkOrders}
        rowKey={(row) => row.id}
        onRowClick={(row) => navigate(`/maintenance/work-orders/${row.id}`)}
        emptyBanner="No work orders match your current filters. Create a work order from an existing task’s Work orders tab or click Add work order."
      />
    </div>
  );
};
