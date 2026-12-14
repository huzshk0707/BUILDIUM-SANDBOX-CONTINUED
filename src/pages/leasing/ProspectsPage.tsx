import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { useAppStore } from '../../store/useAppStore';
import type { Prospect } from '../../types/domain';
import { formatMatchCount } from '../../utils/formatters';
import { validateProspectContact } from '../../utils/leasingLifecycle';

export const ProspectsPage: React.FC = () => {
  const navigate = useNavigate();
  const prospects = useAppStore((s) => s.prospects);
  const propertyRequests = useAppStore((s) => s.propertyRequests);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const addProspect = useAppStore((s) => s.addProspect);

  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [leadSource, setLeadSource] = useState('Website');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const visibleProspects = useMemo(() => {
    if (!search.trim()) return prospects;
    const q = search.trim().toLowerCase();
    return prospects.filter((p) =>
      `${p.name} ${p.email ?? ''} ${p.phone ?? ''}`.toLowerCase().includes(q)
    );
  }, [prospects, search]);

  const handleAddProspect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError('First name and last name are required.');
      return;
    }
    const contactCheck = validateProspectContact(email, phone);
    if (!contactCheck.valid) {
      setError(contactCheck.error ?? 'Email or phone is required.');
      return;
    }

    const prospectId = `prosp-${Date.now()}`;
    const fullName = `${firstName.trim()} ${lastName.trim()}`;
    addProspect(
      {
        id: prospectId,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: fullName,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        leadSource,
        notes: notes.trim() || undefined,
        createdAt: '12/13/2026',
      },
      {
        id: `preq-${Date.now()}`,
        prospectId,
        status: 'New',
        propertyId: null,
        unitId: null,
        createdAt: '12/13/2026',
      }
    );

    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setNotes('');
    setError(null);
    setDrawerOpen(false);
    navigate(`/leasing/prospects/${prospectId}`);
  };

  const columns: TableColumn<Prospect>[] = [
    {
      key: 'name',
      header: 'PROSPECT',
      width: '28%',
      render: (p) => (
        <button
          type="button"
          data-testid={`leasing.prospects.row.${p.id}.link`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/leasing/prospects/${p.id}`);
          }}
          className="font-medium text-[#2974a6] hover:underline"
        >
          {p.name}
        </button>
      ),
    },
    {
      key: 'property',
      header: 'PROPERTY OF INTEREST',
      width: '28%',
      render: (p) => {
        const req = propertyRequests.find((r) => r.prospectId === p.id);
        if (!req?.propertyId) {
          return <span className="italic text-[#6d7a87]">No property selected</span>;
        }
        const prop = propMap.get(req.propertyId);
        const unit = req.unitId ? unitMap.get(req.unitId) : undefined;
        return (
          <span className="text-[#22292f]">
            {prop?.name ?? req.propertyId}
            {unit ? ` Unit ${unit.label}` : ''}
          </span>
        );
      },
    },
    {
      key: 'email',
      header: 'EMAIL',
      width: '22%',
      render: (p) => <span className="text-[#5c6873]">{p.email || '—'}</span>,
    },
    {
      key: 'phone',
      header: 'PHONE',
      width: '12%',
      render: (p) => <span className="text-[#5c6873]">{p.phone || '—'}</span>,
    },
    {
      key: 'created',
      header: 'CREATED',
      width: '10%',
      render: (p) => <span className="text-[#5c6873]">{p.createdAt}</span>,
    },
  ];

  return (
    <div data-testid="leasing.prospects.page">
      <PageHeader
        title="Prospects"
        titleTestId="leasing.prospects.header.title"
        actions={
          <Button
            variant="primary"
            data-testid="leasing.prospects.action.add"
            onClick={() => {
              setError(null);
              setDrawerOpen(true);
            }}
          >
            Add prospect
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
              placeholder="Search prospects..."
              className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] pr-3 pl-8 text-[13px]"
            />
          </div>
        </div>

        <DataTable
          tableTestId="leasing.prospects.table"
          columns={columns}
          rows={visibleProspects}
          rowKey={(p) => p.id}
          rowTestId={(p) => `leasing.prospects.row.${p.id}`}
          onRowClick={(p) => navigate(`/leasing/prospects/${p.id}`)}
          matchCount={formatMatchCount(visibleProspects.length)}
          emptyBanner="No prospects yet. Click Add prospect to record an inquiry."
        />
      </section>

      {/* Add Prospect Drawer (Lesson 11: requires email OR phone) */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add prospect"
          data-testid="leasing.prospects.add-modal"
          className="fixed inset-0 z-[75] flex justify-end bg-[#102638]/50"
        >
          <form
            onSubmit={handleAddProspect}
            className="flex h-full w-full max-w-[460px] flex-col bg-white shadow-[-8px_0_24px_rgba(16,38,56,0.2)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <h2 className="text-[17px] font-semibold text-[#22292f]">Add prospect</h2>
              <button
                type="button"
                aria-label="Close add prospect"
                onClick={() => setDrawerOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-[13px]">
              {error && (
                <div
                  role="alert"
                  data-testid="leasing.prospects.add-modal.error"
                  className="rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-3 py-2 text-[12.5px] text-[#a32c22]"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    First name *
                  </label>
                  <input
                    type="text"
                    data-testid="leasing.prospects.input.first-name"
                    value={firstName}
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      setError(null);
                    }}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Last name *
                  </label>
                  <input
                    type="text"
                    data-testid="leasing.prospects.input.last-name"
                    value={lastName}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      setError(null);
                    }}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Email (email or phone required)
                </label>
                <input
                  type="email"
                  data-testid="leasing.prospects.input.email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder="prospect@training.invalid"
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Phone (email or phone required)
                </label>
                <input
                  type="text"
                  data-testid="leasing.prospects.input.phone"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setError(null);
                  }}
                  placeholder="(502) 555-0199"
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Lead source
                </label>
                <select
                  value={leadSource}
                  onChange={(e) => setLeadSource(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3"
                >
                  <option value="Website">Website</option>
                  <option value="Phone call">Phone call</option>
                  <option value="Walk-in">Walk-in</option>
                  <option value="Referral">Referral</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <Button variant="secondary" type="button" onClick={() => setDrawerOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                data-testid="leasing.prospects.action.save"
              >
                Save prospect
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
