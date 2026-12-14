import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Tabs } from '../../components/primitives/Tabs';
import { SelectDropdown } from '../../components/primitives/Dropdowns';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import type { Unit } from '../../types/domain';
import { formatCurrency, formatMatchCount } from '../../utils/formatters';

export const ListingsPage: React.FC = () => {
  const navigate = useNavigate();
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);

  const [activeTab, setActiveTab] = useState<'listed' | 'unlisted'>('unlisted');
  const [propertyFilter, setPropertyFilter] = useState<string>('all');

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);

  const listedUnits = useMemo(
    () => units.filter((u) => (u.listingStatus ?? 'Unlisted') === 'Listed'),
    [units]
  );
  const unlistedUnits = useMemo(
    () => units.filter((u) => (u.listingStatus ?? 'Unlisted') !== 'Listed'),
    [units]
  );

  const visibleUnits = useMemo(() => {
    const base = activeTab === 'listed' ? listedUnits : unlistedUnits;
    return base.filter((u) => propertyFilter === 'all' || u.propertyId === propertyFilter);
  }, [activeTab, listedUnits, unlistedUnits, propertyFilter]);

  const columns: TableColumn<Unit>[] = [
    {
      key: 'unit',
      header: 'UNIT',
      width: '28%',
      render: (unit) => {
        const prop = propMap.get(unit.propertyId);
        return (
          <button
            type="button"
            data-testid={`leasing.listings.row.${unit.id}.link`}
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/leasing/listings/${unit.id}`);
            }}
            className="text-left font-medium text-[#2974a6] hover:underline"
          >
            {prop?.name ?? 'Property'} - {unit.label}
          </button>
        );
      },
    },
    {
      key: 'address',
      header: 'ADDRESS',
      width: '26%',
      render: (unit) => <span className="text-[#22292f]">{unit.address || '—'}</span>,
    },
    {
      key: 'bedBath',
      header: 'BEDS / BATHS',
      width: '14%',
      render: (unit) => <span className="text-[#5c6873]">{unit.bedBath || '- / -'}</span>,
    },
    {
      key: 'occupancy',
      header: 'OCCUPANCY',
      width: '14%',
      render: (unit) => (
        <StatusBadge
          variant={(unit.occupancyStatus ?? 'Vacant') === 'Occupied' ? 'success' : 'neutral'}
        >
          {unit.occupancyStatus ?? 'Vacant'}
        </StatusBadge>
      ),
    },
    {
      key: 'marketRent',
      header: 'MARKET RENT',
      align: 'right',
      width: '18%',
      render: (unit) => (
        <span className="font-medium text-[#22292f]">
          {unit.marketRent !== null && unit.marketRent !== undefined
            ? formatCurrency(unit.marketRent)
            : '—'}
        </span>
      ),
    },
  ];

  return (
    <div data-testid="leasing.listings.page">
      <PageHeader title="Listings" titleTestId="leasing.listings.header.title" />

      <Tabs
        className="mb-5"
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'listed' | 'unlisted')}
        items={[
          {
            key: 'listed',
            label: `Listed units (${listedUnits.length})`,
            testId: 'leasing.listings.tab.listed',
          },
          {
            key: 'unlisted',
            label: `Unlisted units (${unlistedUnits.length})`,
            testId: 'leasing.listings.tab.unlisted',
          },
        ]}
      />

      <section className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="px-4 py-3.5">
          <SelectDropdown
            className="w-[220px]"
            value={propertyFilter}
            onChange={setPropertyFilter}
            testId="leasing.listings.filter.property"
            options={[
              { value: 'all', label: 'All properties' },
              ...properties.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        </div>

        <DataTable
          tableTestId="leasing.listings.table"
          columns={columns}
          rows={visibleUnits}
          rowKey={(u) => u.id}
          rowTestId={(u) => `leasing.listings.row.${u.id}`}
          onRowClick={(u) => navigate(`/leasing/listings/${u.id}`)}
          matchCount={formatMatchCount(visibleUnits.length)}
          matchCountTestId="leasing.listings.match-count"
          emptyBanner={
            activeTab === 'listed'
              ? 'No listed units right now. Edit an unlisted unit to prepare listing details.'
              : 'No unlisted units match the selected filter.'
          }
        />
      </section>
    </div>
  );
};
