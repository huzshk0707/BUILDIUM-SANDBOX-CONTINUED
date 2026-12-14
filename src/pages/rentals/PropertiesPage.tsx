import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, MoreHorizontal, Search } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { PopoverMenu, SelectDropdown } from '../../components/primitives/Dropdowns';
import { ToggleSwitch } from '../../components/primitives/FormControls';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { useAppStore } from '../../store/useAppStore';
import type { Property } from '../../types/domain';
import { formatMatchCount } from '../../utils/formatters';
import { downloadCsvReport } from '../../utils/reportExport';

export const PropertiesPage: React.FC = () => {
  const navigate = useNavigate();
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const bankAccounts = useAppStore((s) => s.bankAccounts);

  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('active');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [showBankAccounts, setShowBankAccounts] = useState(true);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const bankAccountMap = useMemo(
    () => new Map(bankAccounts.map((b) => [b.id, b])),
    [bankAccounts]
  );

  const visibleProperties = useMemo(() => {
    const filtered = properties.filter((prop) => {
      if (statusFilter === 'active' && !prop.isActive) return false;
      if (statusFilter === 'inactive' && prop.isActive) return false;
      if (typeFilter !== 'all' && (prop.propertySubType ?? 'Multi-Family') !== typeFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${prop.name} ${prop.address ?? ''} ${prop.ownerName} ${prop.managerName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...filtered].sort((a, b) => {
      const cmp = a.name.localeCompare(b.name);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [properties, statusFilter, typeFilter, search, sortDir]);

  const getOwnerLabel = (prop: Property) => {
    const linked = rentalOwners.filter(
      (o) => o.id === prop.ownerId || o.propertyIds.includes(prop.id)
    );
    if (linked.length > 0) return linked.map((o) => o.name).join(', ');
    return prop.ownerName || '—';
  };

  const getOperatingAccountName = (prop: Property) => {
    const acctId = prop.operatingBankAccountId ?? prop.defaultBankAccountId;
    return acctId ? (bankAccountMap.get(acctId)?.name ?? 'Unknown') : 'Unknown';
  };

  const getTrustAccountName = (prop: Property) => {
    const acctId = prop.depositTrustBankAccountId ?? prop.defaultBankAccountId;
    return acctId ? (bankAccountMap.get(acctId)?.name ?? 'Unknown') : 'Unknown';
  };

  const handleExportCsv = () => {
    downloadCsvReport(
      'properties.csv',
      [
        'PROPERTY',
        'LOCATION',
        'RENTAL OWNERS',
        'MANAGER',
        'TYPE',
        'OPERATING ACCOUNT',
        'DEPOSIT TRUST ACCOUNT',
      ],
      visibleProperties.map((p) => [
        p.name,
        p.address ?? '',
        getOwnerLabel(p),
        p.managerName ?? 'Unknown',
        p.propertyType ?? 'Residential - Multi-Family',
        getOperatingAccountName(p),
        getTrustAccountName(p),
      ])
    );
  };

  const columns = useMemo<TableColumn<Property>[]>(() => {
    const base: TableColumn<Property>[] = [
      {
        key: 'name',
        header: 'PROPERTY',
        sortable: true,
        width: showBankAccounts ? '20%' : '28%',
        render: (prop) => {
          const count = units.filter((u) => u.propertyId === prop.id).length;
          return (
            <div>
              <button
                type="button"
                data-testid={`rentals.properties.row.${prop.id}.link`}
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/rentals/properties/${prop.id}`);
                }}
                className="text-left font-medium text-[#2974a6] hover:underline"
              >
                {prop.name}
              </button>
              <div className="mt-0.5 text-[11.5px] text-[#6d7a87]">
                {count} {count === 1 ? 'unit' : 'units'}
              </div>
            </div>
          );
        },
      },
      {
        key: 'location',
        header: 'LOCATION',
        width: showBankAccounts ? '18%' : '26%',
        render: (prop) => (
          <span className="text-[#22292f]">{prop.address || 'Unknown'}</span>
        ),
      },
      {
        key: 'owners',
        header: 'RENTAL OWNERS',
        width: '16%',
        render: (prop) => {
          const owner = rentalOwners.find(
            (o) => o.id === prop.ownerId || o.propertyIds.includes(prop.id)
          );
          return owner ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/rentals/rental-owners/${owner.id}`);
              }}
              className="text-left text-[#2974a6] hover:underline"
            >
              {owner.name}
            </button>
          ) : (
            <span className="text-[#5c6873]">{prop.ownerName || '—'}</span>
          );
        },
      },
      {
        key: 'manager',
        header: 'MANAGER',
        width: '13%',
        render: (prop) => (
          <span className="text-[#22292f]">{prop.managerName || 'Unknown'}</span>
        ),
      },
      {
        key: 'type',
        header: 'TYPE',
        width: '13%',
        render: (prop) => (
          <span className="text-[#22292f]">{prop.propertyType || 'Residential - Multi-Family'}</span>
        ),
      },
    ];

    if (showBankAccounts) {
      base.push(
        {
          key: 'operatingAccount',
          header: 'OPERATING ACCOUNT',
          width: '10%',
          render: (prop) => (
            <span className="text-[#22292f]">{getOperatingAccountName(prop)}</span>
          ),
        },
        {
          key: 'trustAccount',
          header: 'DEPOSIT TRUST ACCOUNT',
          width: '10%',
          render: (prop) => <span className="text-[#22292f]">{getTrustAccountName(prop)}</span>,
        }
      );
    }

    return base;
  }, [showBankAccounts, units, rentalOwners, bankAccountMap, navigate]);

  return (
    <div data-testid="rentals.properties.page">
      <PageHeader
        title="Properties"
        titleTestId="rentals.properties.header.title"
        actions={
          <>
            <Button
              variant="primary"
              data-testid="rentals.properties.action.add-property"
              onClick={() => navigate('/rentals/properties/new')}
            >
              Add property
            </Button>
            <PopoverMenu
              align="right"
              trigger={({ toggle }) => (
                <Button
                  variant="secondary"
                  data-testid="rentals.properties.action.management-fees"
                  onClick={toggle}
                >
                  <span>Management fees</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#5c6873]" />
                </Button>
              )}
              items={[
                {
                  label: 'Management fee policies (Training preview)',
                  onClick: () => navigate('/reports/income-statement-detailed'),
                },
              ]}
            />
            <Button
              variant="secondary"
              data-testid="rentals.properties.action.manage-bank-accounts"
              onClick={() => navigate('/accounting/banking')}
            >
              Manage bank accounts
            </Button>
            <PopoverMenu
              align="right"
              trigger={({ toggle }) => (
                <Button
                  variant="icon-square"
                  aria-label="More property actions"
                  data-testid="rentals.properties.action.more"
                  onClick={toggle}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              )}
              items={[
                { label: 'Export CSV', onClick: handleExportCsv },
                { label: 'Rent roll', onClick: () => navigate('/rentals/rent-roll') },
              ]}
            />
          </>
        }
      />

      {/* Show bank accounts toggle matching 02-properties.png */}
      <div className="mb-3 flex items-center justify-end">
        <ToggleSwitch
          label="Show bank accounts"
          checked={showBankAccounts}
          onChange={setShowBankAccounts}
          testId="rentals.properties.toggle.show-bank-accounts"
        />
      </div>

      <section
        aria-label="Properties directory"
        className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
      >
        <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
          <SelectDropdown
            className="w-[150px]"
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as 'active' | 'inactive' | 'all')}
            testId="rentals.properties.filter.status"
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'all', label: 'All properties' },
            ]}
          />

          <SelectDropdown
            className="w-[190px]"
            value={typeFilter}
            onChange={setTypeFilter}
            testId="rentals.properties.filter.type"
            options={[
              { value: 'all', label: 'All property types' },
              { value: 'Multi-Family', label: 'Multi-Family' },
              { value: 'Single-Family', label: 'Single-Family' },
              { value: 'Condo/Townhome', label: 'Condo/Townhome' },
            ]}
          />

          <div className="relative flex-1 min-w-[200px] max-w-[300px]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8793]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by name, address, or owner..."
              data-testid="rentals.properties.filter.search"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white pr-3 pl-8 text-[13px] text-[#22292f] placeholder:text-[#8a97a4] focus:border-[#2974a6] focus:outline-none"
            />
          </div>
        </div>

        <DataTable
          tableTestId="rentals.properties.table"
          columns={columns}
          rows={visibleProperties}
          rowKey={(p) => p.id}
          rowTestId={(p) => `rentals.properties.row.${p.id}`}
          onRowClick={(p) => navigate(`/rentals/properties/${p.id}`)}
          sortKey="name"
          sortDir={sortDir}
          onSort={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
          matchCount={formatMatchCount(visibleProperties.length)}
          matchCountTestId="rentals.properties.match-count"
          onExport={handleExportCsv}
          exportTestId="rentals.properties.action.export"
          emptyBanner="No properties match the selected filters."
        />
      </section>
    </div>
  );
};
