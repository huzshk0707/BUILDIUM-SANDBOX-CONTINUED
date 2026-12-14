import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { useAppStore } from '../../store/useAppStore';
import type { RentalOwner } from '../../types/domain';
import { formatMatchCount } from '../../utils/formatters';
import { downloadCsvReport } from '../../utils/reportExport';

export const RentalOwnersPage: React.FC = () => {
  const navigate = useNavigate();
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const properties = useAppStore((s) => s.properties);
  const addRentalOwner = useAppStore((s) => s.addRentalOwner);

  const [search, setSearch] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);

  const visibleOwners = useMemo(() => {
    if (!search.trim()) return rentalOwners;
    const q = search.trim().toLowerCase();
    return rentalOwners.filter((o) =>
      `${o.name} ${o.email ?? ''} ${o.phone ?? ''}`.toLowerCase().includes(q)
    );
  }, [rentalOwners, search]);

  const handleAddOwner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const id = `owner-${Date.now()}`;
    addRentalOwner({
      id,
      name: name.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      propertyIds: [],
      isActive: true,
    });
    setName('');
    setEmail('');
    setPhone('');
    setAddModalOpen(false);
    navigate(`/rentals/rental-owners/${id}`);
  };

  const columns: TableColumn<RentalOwner>[] = [
    {
      key: 'name',
      header: 'RENTAL OWNER',
      width: '28%',
      render: (o) => (
        <button
          type="button"
          data-testid={`rentals.owners.row.${o.id}.link`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/rentals/rental-owners/${o.id}`);
          }}
          className="font-medium text-[#2974a6] hover:underline"
        >
          {o.name}
        </button>
      ),
    },
    {
      key: 'properties',
      header: 'PROPERTIES',
      width: '32%',
      render: (o) => {
        const names = o.propertyIds
          .map((pid) => propMap.get(pid)?.name)
          .filter(Boolean)
          .join(', ');
        return <span className="text-[#22292f]">{names || 'No assigned properties'}</span>;
      },
    },
    {
      key: 'phone',
      header: 'PHONE',
      width: '16%',
      render: (o) => <span className="text-[#5c6873]">{o.phone || '—'}</span>,
    },
    {
      key: 'email',
      header: 'EMAIL',
      width: '24%',
      render: (o) => <span className="text-[#5c6873]">{o.email || '—'}</span>,
    },
  ];

  return (
    <div data-testid="rentals.owners.page">
      <PageHeader
        title="Rental owners"
        titleTestId="rentals.owners.header.title"
        actions={
          <Button
            variant="primary"
            data-testid="rentals.owners.action.add-owner"
            onClick={() => setAddModalOpen(true)}
          >
            Add rental owner
          </Button>
        }
      />

      <section className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="px-4 py-3.5">
          <div className="relative max-w-[320px]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8793]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rental owners..."
              className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] pr-3 pl-8 text-[13px]"
            />
          </div>
        </div>

        <DataTable
          tableTestId="rentals.owners.table"
          columns={columns}
          rows={visibleOwners}
          rowKey={(o) => o.id}
          rowTestId={(o) => `rentals.owners.row.${o.id}`}
          onRowClick={(o) => navigate(`/rentals/rental-owners/${o.id}`)}
          matchCount={formatMatchCount(visibleOwners.length)}
          onExport={() =>
            downloadCsvReport(
              'rental-owners.csv',
              ['RENTAL OWNER', 'PROPERTIES', 'PHONE', 'EMAIL'],
              visibleOwners.map((o) => [
                o.name,
                o.propertyIds.map((pid) => propMap.get(pid)?.name ?? pid).join('; '),
                o.phone ?? '',
                o.email ?? '',
              ])
            )
          }
          emptyBanner="No rental owners found."
        />
      </section>

      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add rental owner"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <form
            onSubmit={handleAddOwner}
            className="w-full max-w-[460px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <h2 className="text-[16px] font-semibold text-[#22292f]">Add rental owner</h2>
              <button
                type="button"
                aria-label="Close add rental owner"
                onClick={() => setAddModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5 text-[13px]">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Owner name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Morgan Asset Partners [TRAINING]"
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Phone
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button variant="secondary" type="button" onClick={() => setAddModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit">
                Save owner
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
