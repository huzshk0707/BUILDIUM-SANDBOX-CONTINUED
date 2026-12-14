import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { SelectDropdown } from '../../components/primitives/Dropdowns';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import type { Vendor } from '../../types/domain';
import { formatMatchCount } from '../../utils/formatters';
import { downloadCsvReport } from '../../utils/reportExport';
import { isVendorMissingInsurance } from '../../utils/tasksMaintenance';

export const VendorsPage: React.FC = () => {
  const navigate = useNavigate();
  const vendors = useAppStore((s) => s.vendors);
  const workOrders = useAppStore((s) => s.workOrders);
  const vendorBills = useAppStore((s) => s.vendorBills);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [insuranceFilter, setInsuranceFilter] = useState<'all' | 'active' | 'missing'>('all');
  const [search, setSearch] = useState('');

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const v of vendors) {
      if (v.category) set.add(v.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    return vendors.filter((v) => {
      if (categoryFilter === '__blank__' && v.category) return false;
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== '__blank__' &&
        v.category !== categoryFilter
      ) {
        return false;
      }
      const missingIns = isVendorMissingInsurance(v);
      if (insuranceFilter === 'active' && missingIns) return false;
      if (insuranceFilter === 'missing' && !missingIns) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${v.name} ${v.category ?? ''} ${v.primaryEmail ?? ''} ${v.primaryPhone ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vendors, categoryFilter, insuranceFilter, search]);

  const handleExportCsv = () => {
    downloadCsvReport(
      'vendors.csv',
      ['VENDOR', 'CATEGORY', 'EMAIL', 'PHONE', 'INSURANCE'],
      filteredVendors.map((v) => [
        v.name,
        v.category ?? '',
        v.primaryEmail ?? '',
        v.primaryPhone ?? '',
        isVendorMissingInsurance(v) ? 'Missing' : 'Active',
      ])
    );
  };

  const columns = useMemo<TableColumn<Vendor>[]>(
    () => [
      {
        key: 'name',
        header: 'VENDOR',
        width: '28%',
        render: (v) => (
          <div>
            <button
              type="button"
              data-testid={`maintenance.vendors.row.${v.id}.link`}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/maintenance/vendors/${v.id}`);
              }}
              className="text-left font-medium text-[#2974a6] hover:underline"
            >
              {v.name}
            </button>
            {v.isCompany && (
              <div className="text-[11px] text-[#6d7a87]">Company</div>
            )}
          </div>
        ),
      },
      {
        key: 'category',
        header: 'CATEGORY',
        width: '22%',
        render: (v) => v.category || <span className="text-[#8a949e]">—</span>,
      },
      {
        key: 'contact',
        header: 'CONTACT',
        width: '20%',
        render: (v) => (
          <div className="text-[12px] text-[#45505a]">
            <div>{v.primaryEmail || <span className="text-[#8a949e]">—</span>}</div>
            {v.primaryPhone && <div className="text-[11px] text-[#6d7a87]">{v.primaryPhone}</div>}
          </div>
        ),
      },
      {
        key: 'insurance',
        header: 'INSURANCE',
        width: '12%',
        render: (v) => {
          const missing = isVendorMissingInsurance(v);
          return (
            <StatusBadge variant={missing ? 'warning' : 'success'}>
              {missing ? 'Missing' : 'Active'}
            </StatusBadge>
          );
        },
      },
      {
        key: 'workOrders',
        header: 'WORK ORDERS',
        width: '9%',
        align: 'right',
        render: (v) => workOrders.filter((wo) => wo.vendorId === v.id).length,
      },
      {
        key: 'bills',
        header: 'BILLS',
        width: '9%',
        align: 'right',
        render: (v) => vendorBills.filter((b) => b.vendorId === v.id).length,
      },
    ],
    [navigate, workOrders, vendorBills]
  );

  return (
    <div className="p-6" data-testid="maintenance.vendors.page">
      <PageHeader
        title="Vendors"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              data-testid="maintenance.vendors.addBtn"
              onClick={() => navigate('/maintenance/vendors/new')}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add vendor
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
            testId="maintenance.vendors.filter.category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: 'all', label: 'All categories' },
              { value: '__blank__', label: 'No category' },
              ...availableCategories.map((c) => ({ value: c, label: c })),
            ]}
            className="w-[220px]"
          />

          <SelectDropdown
            testId="maintenance.vendors.filter.insurance"
            value={insuranceFilter}
            onChange={(val) => setInsuranceFilter(val as 'all' | 'active' | 'missing')}
            options={[
              { value: 'all', label: 'All insurance statuses' },
              { value: 'active', label: 'Insurance active' },
              { value: 'missing', label: 'Insurance missing' },
            ]}
            className="w-[190px]"
          />

          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a949e]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vendors by name, category, or contact..."
              data-testid="maintenance.vendors.filter.search"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white pl-8 pr-3 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div
        className="mb-2 text-[12px] font-medium text-[#5c6873]"
        data-testid="maintenance.vendors.matchCount"
      >
        {formatMatchCount(filteredVendors.length)}
      </div>

      <DataTable
        columns={columns}
        rows={filteredVendors}
        rowKey={(row) => row.id}
        onRowClick={(row) => navigate(`/maintenance/vendors/${row.id}`)}
        emptyBanner="No vendors match your current filters. Click Add vendor to create a vendor shared across Work Orders and Accounting Bills."
      />
    </div>
  );
};
