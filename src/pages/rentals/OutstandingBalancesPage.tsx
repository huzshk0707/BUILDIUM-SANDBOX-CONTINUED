import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { SelectDropdown } from '../../components/primitives/Dropdowns';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { useAppStore } from '../../store/useAppStore';
import { computeCurrentBalance } from '../../utils/ledger';
import { formatCurrency, formatMatchCount } from '../../utils/formatters';
import { downloadCsvReport } from '../../utils/reportExport';

interface OutstandingRow {
  leaseId: string;
  leaseDisplayName: string;
  propertyId: string;
  propertyName: string;
  unitLabel: string;
  tenantNames: string;
  balance: number;
}

export const OutstandingBalancesPage: React.FC = () => {
  const navigate = useNavigate();
  const leases = useAppStore((s) => s.leases);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const tenants = useAppStore((s) => s.tenants);

  const [propertyFilter, setPropertyFilter] = useState<string>('all');

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const tenantMap = useMemo(() => new Map(tenants.map((t) => [t.id, t])), [tenants]);

  const rows = useMemo<OutstandingRow[]>(() => {
    return leases
      .filter((l) => l.status !== 'Draft')
      .map((lease) => {
        const balance = computeCurrentBalance(lease.ledgerEntries);
        const prop = propMap.get(lease.propertyId);
        const unit = unitMap.get(lease.unitId);
        const tenantNames = lease.tenantIds
          .map((id) => tenantMap.get(id)?.name)
          .filter(Boolean)
          .join(', ');
        return {
          leaseId: lease.id,
          leaseDisplayName: lease.displayName,
          propertyId: lease.propertyId,
          propertyName: prop?.name ?? 'Property',
          unitLabel: unit?.label ?? lease.unitId,
          tenantNames: tenantNames || lease.displayName,
          balance,
        };
      })
      .filter((r) => r.balance > 0)
      .filter((r) => propertyFilter === 'all' || r.propertyId === propertyFilter);
  }, [leases, propMap, unitMap, tenantMap, propertyFilter]);

  const totalOutstanding = useMemo(
    () => rows.reduce((sum, r) => sum + r.balance, 0),
    [rows]
  );

  const columns: TableColumn<OutstandingRow>[] = [
    {
      key: 'lease',
      header: 'LEASE / UNIT',
      width: '34%',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/rentals/leases/${r.leaseId}/financials/ledger`);
          }}
          className="font-medium text-[#2974a6] hover:underline"
        >
          {r.propertyName} - {r.unitLabel}
        </button>
      ),
    },
    {
      key: 'tenant',
      header: 'TENANT',
      width: '28%',
      render: (r) => <span className="text-[#22292f]">{r.tenantNames}</span>,
    },
    {
      key: 'balance',
      header: 'OUTSTANDING BALANCE',
      align: 'right',
      width: '18%',
      render: (r) => (
        <span className="font-semibold text-[#b33a2c]">{formatCurrency(r.balance)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'ACTION',
      align: 'right',
      width: '20%',
      render: (r) => (
        <Button
          variant="secondary"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/rentals/leases/${r.leaseId}/financials/payments/new`);
          }}
        >
          Receive payment
        </Button>
      ),
    },
  ];

  return (
    <div data-testid="rentals.outstanding-balances.page">
      <PageHeader
        title="Outstanding balances"
        titleTestId="rentals.outstanding-balances.header.title"
        actions={
          <Button
            variant="secondary"
            onClick={() => navigate('/reports/delinquent-tenants')}
          >
            Delinquent tenants report
          </Button>
        }
      />

      <div className="mb-4 rounded-[4px] border border-[#dce1e6] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
        <div className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
          Total outstanding tenant balances
        </div>
        <div
          data-testid="rentals.outstanding-balances.total"
          className="mt-1 text-[24px] font-semibold text-[#22292f]"
        >
          {formatCurrency(totalOutstanding)}
        </div>
      </div>

      <section className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="px-4 py-3.5">
          <SelectDropdown
            className="w-[220px]"
            value={propertyFilter}
            onChange={setPropertyFilter}
            options={[
              { value: 'all', label: 'All rental properties' },
              ...properties.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        </div>

        <DataTable
          tableTestId="rentals.outstanding-balances.table"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.leaseId}
          onRowClick={(r) => navigate(`/rentals/leases/${r.leaseId}/financials/ledger`)}
          matchCount={formatMatchCount(rows.length)}
          onExport={() =>
            downloadCsvReport(
              'outstanding-balances.csv',
              ['PROPERTY', 'UNIT', 'TENANT', 'BALANCE'],
              rows.map((r) => [r.propertyName, r.unitLabel, r.tenantNames, formatCurrency(r.balance)])
            )
          }
          emptyBanner="No leases currently have an outstanding balance."
        />
      </section>
    </div>
  );
};
