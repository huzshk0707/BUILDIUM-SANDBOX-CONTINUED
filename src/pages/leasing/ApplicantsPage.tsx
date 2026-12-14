import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import type { Applicant } from '../../types/domain';
import { formatMatchCount } from '../../utils/formatters';
import { canSendOnlineApplicationLink } from '../../utils/leasingLifecycle';

export const ApplicantsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const applicants = useAppStore((s) => s.applicants);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const addApplicant = useAppStore((s) => s.addApplicant);

  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const defaultPropId = searchParams.get('propertyId') || properties[0]?.id || 'prop-cedar-court';
  const defaultUnitId =
    searchParams.get('unitId') ||
    units.find((u) => u.propertyId === defaultPropId)?.id ||
    units[0]?.id ||
    '';

  const [propertyId, setPropertyId] = useState(defaultPropId);
  const [unitId, setUnitId] = useState(defaultUnitId);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [emailOnlineAppLink, setEmailOnlineAppLink] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      const p = searchParams.get('propertyId');
      const u = searchParams.get('unitId');
      if (p) setPropertyId(p);
      if (u) setUnitId(u);
      setCreateOpen(true);
    }
  }, [searchParams]);

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const unitsForSelectedProperty = useMemo(
    () => units.filter((u) => u.propertyId === propertyId),
    [units, propertyId]
  );

  // Lesson 11 invariant: empty email AND phone disables Email link to online rental application
  const onlineAppLinkEnabled = canSendOnlineApplicationLink(email, phone);

  const visibleApplicants = useMemo(() => {
    if (!search.trim()) return applicants;
    const q = search.trim().toLowerCase();
    return applicants.filter((a) =>
      `${a.name} ${a.email ?? ''} ${a.decisionStatus}`.toLowerCase().includes(q)
    );
  }, [applicants, search]);

  const handleCloseModal = () => {
    setCreateOpen(false);
    if (searchParams.get('create')) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError('First name and last name are required.');
      return;
    }
    const targetUnit =
      unitsForSelectedProperty.find((u) => u.id === unitId) ?? unitsForSelectedProperty[0];
    if (!targetUnit) {
      setError('Please select a unit.');
      return;
    }

    const id = `app-${Date.now()}`;
    addApplicant({
      id,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      name: `${firstName.trim()} ${lastName.trim()}`,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      propertyId,
      unitId: targetUnit.id,
      decisionStatus: 'Undecided',
      applicationStatus: 'Not started',
      onlineApplicationInviteSent: onlineAppLinkEnabled && emailOnlineAppLink,
      screeningStatus: 'Not requested',
      createdAt: '12/13/2026',
    });

    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setEmailOnlineAppLink(false);
    setError(null);
    handleCloseModal();
    navigate(`/leasing/applicants/${id}`);
  };

  const columns: TableColumn<Applicant>[] = [
    {
      key: 'name',
      header: 'APPLICANT',
      width: '26%',
      render: (a) => (
        <button
          type="button"
          data-testid={`leasing.applicants.row.${a.id}.link`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/leasing/applicants/${a.id}`);
          }}
          className="font-medium text-[#2974a6] hover:underline"
        >
          {a.name}
        </button>
      ),
    },
    {
      key: 'unit',
      header: 'PROPERTY / UNIT',
      width: '26%',
      render: (a) => (
        <span className="text-[#22292f]">
          {propMap.get(a.propertyId)?.name ?? a.propertyId} -{' '}
          {unitMap.get(a.unitId)?.label ?? a.unitId}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'STATUS',
      width: '16%',
      render: (a) => (
        <StatusBadge
          variant={
            a.decisionStatus === 'Approved'
              ? 'success'
              : a.decisionStatus === 'Rejected'
                ? 'danger'
                : 'neutral'
          }
        >
          {a.decisionStatus}
        </StatusBadge>
      ),
    },
    {
      key: 'application',
      header: 'APPLICATION',
      width: '16%',
      render: (a) => <span className="text-[#5c6873]">{a.applicationStatus}</span>,
    },
    {
      key: 'created',
      header: 'CREATED',
      width: '16%',
      render: (a) => <span className="text-[#5c6873]">{a.createdAt}</span>,
    },
  ];

  return (
    <div data-testid="leasing.applicants.page">
      <PageHeader
        title="Applicants"
        titleTestId="leasing.applicants.header.title"
        actions={
          <Button
            variant="primary"
            data-testid="leasing.applicants.action.create"
            onClick={() => setCreateOpen(true)}
          >
            Create applicant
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
              placeholder="Search applicants..."
              className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] pr-3 pl-8 text-[13px]"
            />
          </div>
        </div>

        <DataTable
          tableTestId="leasing.applicants.table"
          columns={columns}
          rows={visibleApplicants}
          rowKey={(a) => a.id}
          rowTestId={(a) => `leasing.applicants.row.${a.id}`}
          onRowClick={(a) => navigate(`/leasing/applicants/${a.id}`)}
          matchCount={formatMatchCount(visibleApplicants.length)}
          emptyBanner="No applicants yet. Click Create applicant to add one."
        />
      </section>

      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create applicant"
          data-testid="leasing.applicants.create-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <form
            onSubmit={handleCreate}
            className="w-full max-w-[540px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <h2 className="text-[17px] font-semibold text-[#22292f]">Create applicant</h2>
              <button
                type="button"
                aria-label="Close create applicant"
                onClick={handleCloseModal}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5 text-[13px]">
              {error && (
                <div
                  role="alert"
                  className="rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-3 py-2 text-[12.5px] text-[#a32c22]"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Property *
                  </label>
                  <select
                    data-testid="leasing.applicants.select.property"
                    value={propertyId}
                    onChange={(e) => {
                      const nextProp = e.target.value;
                      setPropertyId(nextProp);
                      const first = units.find((u) => u.propertyId === nextProp);
                      setUnitId(first?.id ?? '');
                    }}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Unit *
                  </label>
                  <select
                    data-testid="leasing.applicants.select.unit"
                    value={unitId}
                    onChange={(e) => setUnitId(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5"
                  >
                    {unitsForSelectedProperty.map((u) => (
                      <option key={u.id} value={u.id}>
                        Unit {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    First name *
                  </label>
                  <input
                    type="text"
                    data-testid="leasing.applicants.input.first-name"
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
                    data-testid="leasing.applicants.input.last-name"
                    value={lastName}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      setError(null);
                    }}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Email (optional)
                  </label>
                  <input
                    type="email"
                    data-testid="leasing.applicants.input.email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Phone (optional)
                  </label>
                  <input
                    type="text"
                    data-testid="leasing.applicants.input.phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
              </div>

              {/* Exact Lesson 11 contact-free boundary */}
              <div className="rounded-[3px] border border-[#e2e7ec] bg-[#fafbfc] p-3">
                <label className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    data-testid="leasing.applicants.checkbox.online-link"
                    disabled={!onlineAppLinkEnabled}
                    checked={onlineAppLinkEnabled && emailOnlineAppLink}
                    onChange={(e) => setEmailOnlineAppLink(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#cfd7de] disabled:opacity-50"
                  />
                  <span className={!onlineAppLinkEnabled ? 'text-[#8a97a4]' : 'text-[#22292f]'}>
                    Email link to online rental application
                    {!onlineAppLinkEnabled && (
                      <span className="mt-0.5 block text-[11.5px] text-[#7a8793]">
                        Enter an email address or phone number to enable online application invites.
                      </span>
                    )}
                  </span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <Button variant="secondary" type="button" onClick={handleCloseModal}>
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                data-testid="leasing.applicants.action.save"
              >
                Create applicant
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
