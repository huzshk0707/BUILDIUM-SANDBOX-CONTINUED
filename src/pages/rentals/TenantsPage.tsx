import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { SelectDropdown } from '../../components/primitives/Dropdowns';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import type { Tenant } from '../../types/domain';
import { formatMatchCount } from '../../utils/formatters';
import { downloadCsvReport } from '../../utils/reportExport';

export const TenantsPage: React.FC = () => {
  const navigate = useNavigate();
  const tenants = useAppStore((s) => s.tenants);
  const leases = useAppStore((s) => s.leases);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);

  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Future' | 'Past'>('all');
  const [search, setSearch] = useState('');

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const visibleTenants = useMemo(() => {
    return tenants.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${t.name} ${(t.searchAliases ?? []).join(' ')} ${t.email ?? ''} ${t.phone ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tenants, statusFilter, search]);

  const getTenantLeaseInfo = (tenantId: string) => {
    const lease = leases.find((l) => l.tenantIds.includes(tenantId));
    if (!lease) return { lease: undefined, label: 'Unassigned' };
    const prop = propMap.get(lease.propertyId);
    const unit = unitMap.get(lease.unitId);
    return {
      lease,
      label: `${prop?.name ?? 'Property'} - ${unit?.label ?? lease.unitId}`,
    };
  };

  const columns: TableColumn<Tenant>[] = [
    {
      key: 'name',
      header: 'TENANT',
      width: '28%',
      render: (t) => (
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            data-testid={`rentals.tenants.row.${t.id}.link`}
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/rentals/tenants/${t.id}`);
            }}
            className="font-medium text-[#2974a6] hover:underline"
          >
            {t.searchAliases?.[0] ? `${t.searchAliases[0]} (${t.name})` : t.name}
          </button>
          {t.movingOut && <StatusBadge variant="warning">MOVING OUT</StatusBadge>}
        </div>
      ),
    },
    {
      key: 'unit',
      header: 'PROPERTY / UNIT',
      width: '26%',
      render: (t) => {
        const info = getTenantLeaseInfo(t.id);
        return info.lease ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/rentals/leases/${info.lease!.id}`);
            }}
            className="text-[#2974a6] hover:underline"
          >
            {info.label}
          </button>
        ) : (
          <span className="text-[#6d7a87]">{info.label}</span>
        );
      },
    },
    {
      key: 'status',
      header: 'STATUS',
      width: '12%',
      render: (t) => (
        <StatusBadge variant={t.status === 'Active' ? 'success' : 'neutral'}>
          {t.status}
        </StatusBadge>
      ),
    },
    {
      key: 'phone',
      header: 'PHONE',
      width: '15%',
      render: (t) => <span className="text-[#22292f]">{t.phone || '—'}</span>,
    },
    {
      key: 'email',
      header: 'EMAIL',
      width: '19%',
      render: (t) => <span className="text-[#5c6873]">{t.email || '—'}</span>,
    },
  ];

  const handleExportCsv = () => {
    downloadCsvReport(
      'tenants.csv',
      ['TENANT', 'PROPERTY / UNIT', 'STATUS', 'PHONE', 'EMAIL'],
      visibleTenants.map((t) => [
        t.name,
        getTenantLeaseInfo(t.id).label,
        t.status,
        t.phone ?? '',
        t.email ?? '',
      ])
    );
  };

  return (
    <div data-testid="rentals.tenants.page">
      <PageHeader
        title="Tenants"
        titleTestId="rentals.tenants.header.title"
        actions={
          <Button
            variant="primary"
            data-testid="rentals.tenants.action.add-lease"
            onClick={() => navigate('/leasing/draft-leases/add')}
          >
            Add lease
          </Button>
        }
      />

      <section className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
          <SelectDropdown
            className="w-[160px]"
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as typeof statusFilter)}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'Active', label: 'Active' },
              { value: 'Future', label: 'Future' },
              { value: 'Past', label: 'Past' },
            ]}
          />
          <div className="relative min-w-[220px] max-w-[320px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8793]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tenants..."
              data-testid="rentals.tenants.filter.search"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] pr-3 pl-8 text-[13px]"
            />
          </div>
        </div>

        <DataTable
          tableTestId="rentals.tenants.table"
          columns={columns}
          rows={visibleTenants}
          rowKey={(t) => t.id}
          rowTestId={(t) => `rentals.tenants.row.${t.id}`}
          onRowClick={(t) => navigate(`/rentals/tenants/${t.id}`)}
          matchCount={formatMatchCount(visibleTenants.length)}
          onExport={handleExportCsv}
          emptyBanner="No tenants match the selected filters."
        />
      </section>
    </div>
  );
};
