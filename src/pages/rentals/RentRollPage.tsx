import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, MoreHorizontal } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { Tabs } from '../../components/primitives/Tabs';
import {
  SelectDropdown,
  MultiSelectDropdown,
  PopoverMenu,
} from '../../components/primitives/Dropdowns';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import type { Lease, LeaseStatus } from '../../types/domain';
import {
  formatCurrency,
  formatMatchCount,
  formatStatusFilterLabel,
  getVisibleRentRollLeases,
} from '../../utils/formatters';
import { downloadCsvReport } from '../../utils/reportExport';

const STATUS_OPTIONS: Array<{ value: LeaseStatus; label: string }> = [
  { value: 'Active', label: 'Active' },
  { value: 'Future', label: 'Future' },
  { value: 'Past', label: 'Past' },
];

export const RentRollPage: React.FC = () => {
  const navigate = useNavigate();
  const properties = useAppStore((s) => s.properties);
  const leases = useAppStore((s) => s.leases);
  const sortDir = useAppStore((s) => s.rentRollSortDir);
  const toggleSortDir = useAppStore((s) => s.toggleRentRollSortDir);

  const [activeTab, setActiveTab] = useState('rent-roll');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(() =>
    properties.some((p) => p.id === 'prop-sample') ? 'prop-sample' : 'all'
  );
  const [selectedStatuses, setSelectedStatuses] = useState<LeaseStatus[]>(['Active', 'Future']);

  const propertyOptions = useMemo(
    () => [
      { value: 'all', label: 'All rentals' },
      ...properties.map((p) => ({ value: p.id, label: p.name })),
    ],
    [properties]
  );

  const visibleLeases = useMemo(
    () =>
      getVisibleRentRollLeases(leases, {
        propertyId: selectedPropertyId,
        statuses: selectedStatuses,
        sortDir,
      }),
    [leases, selectedPropertyId, selectedStatuses, sortDir]
  );

  const handleExportCsv = () => {
    downloadCsvReport(
      'rent-roll.csv',
      ['LEASE', 'STATUS', 'TYPE', 'START DATE', 'END DATE', 'DAYS LEFT', 'RENT'],
      visibleLeases.map((l) => [
        l.displayName,
        l.status,
        l.leaseType,
        l.startDate,
        l.endDate,
        l.daysLeft ?? '',
        l.rentAmount !== null ? formatCurrency(l.rentAmount) : 'Unknown',
      ])
    );
  };

  const columns: TableColumn<Lease>[] = [
    {
      key: 'lease',
      header: 'LEASE',
      sortable: true,
      testId: 'rentals.rent-roll.table.col.lease',
      width: '38%',
      render: (lease) => (
        <button
          type="button"
          data-testid={`rentals.rent-roll.table.row.${lease.id}.lease-link`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/rentals/leases/${lease.id}`);
          }}
          className="text-left font-normal text-[#22292f] hover:underline"
        >
          {lease.displayName}
        </button>
      ),
    },
    {
      key: 'status',
      header: 'STATUS',
      width: '13%',
      render: (lease) => <span className="text-[#22292f]">{lease.status}</span>,
    },
    {
      key: 'type',
      header: 'TYPE',
      width: '18%',
      render: (lease) => (
        <div className="leading-snug">
          <div className="text-[#22292f]">{lease.leaseType}</div>
          <div className="text-[12px] italic text-[#6d7a87]">
            {lease.startDate} - {lease.endDate}
          </div>
        </div>
      ),
    },
    {
      key: 'daysLeft',
      header: 'DAYS LEFT',
      width: '13%',
      render: (lease) =>
        lease.daysLeft !== null ? (
          <StatusBadge
            variant="warning"
            testId={`rentals.rent-roll.table.row.${lease.id}.days-badge`}
          >
            {lease.daysLeft} DAYS
          </StatusBadge>
        ) : null,
    },
    {
      key: 'rent',
      header: <span className="pr-[38px]">RENT</span>,
      align: 'right',
      testId: 'rentals.rent-roll.table.col.rent',
      width: '18%',
      render: (lease) => (
        <div className="inline-flex items-center justify-end gap-3">
          <button
            type="button"
            data-testid={`rentals.rent-roll.table.row.${lease.id}.rent-link`}
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/rentals/leases/${lease.id}`);
            }}
            className="font-medium text-[#2974a6] hover:underline"
          >
            {lease.rentAmount !== null ? formatCurrency(lease.rentAmount) : 'Unknown'}
          </button>
          <PopoverMenu
            align="right"
            trigger={({ toggle }) => (
              <button
                type="button"
                aria-label={`Actions for ${lease.displayName}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle();
                }}
                className="flex h-[26px] w-[26px] items-center justify-center rounded-full border border-[#cfd7de] text-[#6d7a87] hover:border-[#a7b3be] hover:bg-[#f4f6f8] hover:text-[#22292f]"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            )}
            items={[
              {
                label: 'View lease ledger',
                onClick: () => navigate(`/rentals/leases/${lease.id}/financials/ledger`),
              },
              {
                label: 'Receive payment',
                onClick: () => navigate(`/rentals/leases/${lease.id}/financials/payments/new`),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Rent roll"
        titleTestId="rentals.rent-roll.header.title"
        actions={
          <>
            <Button
              variant="primary"
              data-testid="rentals.rent-roll.action.add-lease"
              onClick={() => navigate('/leasing/draft-leases/add')}
            >
              Add lease
            </Button>
            <Button
              variant="secondary"
              data-testid="rentals.rent-roll.action.renew-lease"
              onClick={() => navigate('/leasing/lease-renewals')}
            >
              Renew lease
            </Button>
            <Button
              variant="secondary"
              data-testid="rentals.rent-roll.action.receive-payment"
              onClick={() => navigate('/rentals/leases/lease-training-05/financials/payments/new')}
            >
              Receive payment
            </Button>
            <PopoverMenu
              align="right"
              trigger={({ toggle }) => (
                <Button
                  variant="icon-square"
                  aria-label="More rent roll actions"
                  data-testid="rentals.rent-roll.action.more"
                  onClick={toggle}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              )}
              items={[
                { label: 'Export CSV', onClick: handleExportCsv },
                { label: 'Rent roll report', onClick: () => navigate('/reports/rent-roll') },
              ]}
            />
          </>
        }
      />

      <Tabs
        className="mb-5"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'rent-roll', label: 'Rent roll', testId: 'rentals.rent-roll.tab.rent-roll' },
          {
            key: 'liability-management',
            label: 'Liability management',
            testId: 'rentals.rent-roll.tab.liability-management',
          },
        ]}
      />

      {activeTab === 'liability-management' ? (
        <PlaceholderPage title="Liability management" />
      ) : (
        <section
          aria-label="Rent roll table"
          className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
        >
          {/* Filter bar matching 28-full-working-rent-roll.jpg */}
          <div className="flex flex-wrap items-center gap-3 px-4 py-4">
            <SelectDropdown
              className="w-[192px]"
              options={propertyOptions}
              value={selectedPropertyId}
              onChange={setSelectedPropertyId}
              testId="rentals.rent-roll.filter.property"
            />

            <MultiSelectDropdown
              className="w-[218px]"
              options={STATUS_OPTIONS}
              selectedValues={selectedStatuses}
              onChange={(vals) => setSelectedStatuses(vals as LeaseStatus[])}
              displayText={formatStatusFilterLabel(selectedStatuses)}
              showSelectAll={false}
              testId="rentals.rent-roll.filter.status"
            />

            <PopoverMenu
              align="left"
              trigger={({ toggle }) => (
                <button
                  type="button"
                  data-testid="rentals.rent-roll.action.add-filter"
                  onClick={toggle}
                  className="ml-1 inline-flex items-center gap-1 border-b border-[#cfd7de] pb-1 text-[13px] font-normal text-[#5c6873] transition-colors hover:border-[#8a97a4] hover:text-[#22292f]"
                >
                  <span>Add filter option</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#7a8793]" />
                </button>
              )}
              items={[]}
            />
          </div>

          <DataTable
            tableTestId="rentals.rent-roll.table"
            columns={columns}
            rows={visibleLeases}
            rowKey={(l) => l.id}
            rowTestId={(l) => `rentals.rent-roll.table.row.${l.id}`}
            onRowClick={(l) => navigate(`/rentals/leases/${l.id}`)}
            sortKey="lease"
            sortDir={sortDir}
            onSort={toggleSortDir}
            matchCount={formatMatchCount(visibleLeases.length)}
            matchCountTestId="rentals.rent-roll.header.match-count"
            onExport={handleExportCsv}
            exportTestId="rentals.rent-roll.action.export"
            emptyBanner="No leases match the selected filters."
          />
        </section>
      )}
    </div>
  );
};
