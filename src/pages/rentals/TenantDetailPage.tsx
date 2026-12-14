import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftRight, FileText, Info, Mail } from 'lucide-react';
import { Tabs } from '../../components/primitives/Tabs';
import { Button } from '../../components/primitives/Button';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import { getResidentVisibleFiles } from '../../utils/roleIsolation';

export const TenantDetailPage: React.FC = () => {
  const { tenantId = '' } = useParams<{ tenantId: string }>();
  const navigate = useNavigate();

  const tenants = useAppStore((s) => s.tenants);
  const leases = useAppStore((s) => s.leases);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const propertyFiles = useAppStore((s) => s.propertyFiles);
  const propertyNotes = useAppStore((s) => s.propertyNotes);
  const emailDrafts = useAppStore((s) => s.emailDrafts);
  const updateTenant = useAppStore((s) => s.updateTenant);
  const addPropertyNote = useAppStore((s) => s.addPropertyNote);
  const setPortalRole = useAppStore((s) => s.setPortalRole);
  const openEmailComposer = useAppStore((s) => s.openEmailComposer);

  const tenant = useMemo(() => tenants.find((t) => t.id === tenantId), [tenants, tenantId]);
  const tenantLeases = useMemo(
    () => leases.filter((l) => l.tenantIds.includes(tenantId)),
    [leases, tenantId]
  );

  const [activeTab, setActiveTab] = useState<'summary' | 'communications' | 'files' | 'notes'>(
    'summary'
  );
  const [welcomeNotice, setWelcomeNotice] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [editingContact, setEditingContact] = useState(false);
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmergencyName, setEditEmergencyName] = useState('');
  const [editEmergencyPhone, setEditEmergencyPhone] = useState('');

  if (!tenant) {
    return <PlaceholderPage title="Tenant not found" />;
  }

  const primaryLease = tenantLeases[0];
  const primaryProp = primaryLease
    ? properties.find((p) => p.id === primaryLease.propertyId)
    : undefined;
  const primaryUnit = primaryLease
    ? units.find((u) => u.id === primaryLease.unitId)
    : undefined;

  const displayName = tenant.searchAliases?.[0] ?? tenant.name;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const startEditContact = () => {
    setEditEmail(tenant.email ?? '');
    setEditPhone(tenant.phone ?? '');
    setEditEmergencyName(tenant.emergencyContactName ?? '');
    setEditEmergencyPhone(tenant.emergencyContactPhone ?? '');
    setEditingContact(true);
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    updateTenant(tenant.id, {
      email: editEmail.trim(),
      phone: editPhone.trim(),
      emergencyContactName: editEmergencyName.trim(),
      emergencyContactPhone: editEmergencyPhone.trim(),
    });
    setEditingContact(false);
  };

  return (
    <div data-testid={`rentals.tenant-detail.page.${tenant.id}`} className="space-y-4">
      {/* Header matching 10-tenant.png with orange-ringed initials avatar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            data-testid="rentals.tenant-detail.avatar"
            className="flex h-[54px] w-[54px] items-center justify-center rounded-full border-[2.5px] border-[#e8833a] bg-[#fff7f0] text-[18px] font-semibold text-[#c05d19]"
          >
            {initials || 'ST'}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1
                data-testid="rentals.tenant-detail.title"
                className="text-[24px] font-normal text-[#22292f]"
              >
                {displayName}
              </h1>
              {tenant.movingOut && <StatusBadge variant="warning">MOVING OUT</StatusBadge>}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12.5px] text-[#5c6873]">
              <span>
                Tenant |{' '}
                {primaryProp && primaryUnit
                  ? `${primaryProp.name} - ${primaryUnit.label}`
                  : 'No active unit'}
              </span>
              <button
                type="button"
                onClick={startEditContact}
                className="font-medium text-[#2974a6] hover:underline"
              >
                Edit
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {primaryLease && (
            <Button
              variant="secondary"
              onClick={() => navigate(`/rentals/leases/${primaryLease.id}/financials/ledger`)}
            >
              View lease ledger
            </Button>
          )}
          <Button variant="secondary" onClick={() => navigate('/rentals/tenants')}>
            All tenants
          </Button>
        </div>
      </div>

      {/* Exact 4 tabs matching 10-tenant.png */}
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as typeof activeTab)}
        items={[
          { key: 'summary', label: 'Summary', testId: 'rentals.tenant-detail.tab.summary' },
          {
            key: 'communications',
            label: 'Communications',
            testId: 'rentals.tenant-detail.tab.communications',
          },
          { key: 'files', label: 'Files', testId: 'rentals.tenant-detail.tab.files' },
          { key: 'notes', label: 'Notes', testId: 'rentals.tenant-detail.tab.notes' },
        ]}
      />

      {activeTab === 'summary' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Contact information</h2>
                {!editingContact && (
                  <button
                    type="button"
                    data-testid="rentals.tenant-detail.contact.edit"
                    onClick={startEditContact}
                    className="text-[13px] font-medium text-[#2974a6] hover:underline"
                  >
                    Edit
                  </button>
                )}
              </div>

              {editingContact ? (
                <form onSubmit={handleSaveContact} className="mt-4 space-y-3 text-[13px]">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                        Email
                      </label>
                      <input
                        type="email"
                        data-testid="rentals.tenant-detail.input.email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                        Phone
                      </label>
                      <input
                        type="text"
                        data-testid="rentals.tenant-detail.input.phone"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                        Emergency contact name
                      </label>
                      <input
                        type="text"
                        value={editEmergencyName}
                        onChange={(e) => setEditEmergencyName(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                        Emergency contact phone
                      </label>
                      <input
                        type="text"
                        value={editEmergencyPhone}
                        onChange={(e) => setEditEmergencyPhone(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      type="submit"
                      data-testid="rentals.tenant-detail.contact.save"
                    >
                      Save
                    </Button>
                    <Button
                      variant="secondary"
                      type="button"
                      onClick={() => setEditingContact(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <dl className="mt-4 grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2">
                  <div>
                    <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                      Email
                    </dt>
                    <dd
                      data-testid="rentals.tenant-detail.email"
                      className="mt-1 text-[#22292f]"
                    >
                      {tenant.email || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                      Phone
                    </dt>
                    <dd
                      data-testid="rentals.tenant-detail.phone"
                      className="mt-1 text-[#22292f]"
                    >
                      {tenant.phone || '—'}
                    </dd>
                  </div>
                </dl>
              )}
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Personal information</h2>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-[13px]">
                <div>
                  <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">
                    Resident record name
                  </dt>
                  <dd className="mt-1 text-[#22292f]">{tenant.name}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">Status</dt>
                  <dd className="mt-1 text-[#22292f]">{tenant.status}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">
                  Emergency contact information
                </h2>
              </div>
              <p className="mt-3 text-[13px] text-[#5c6873]">
                {tenant.emergencyContactName
                  ? `${tenant.emergencyContactName} (${tenant.emergencyContactPhone || 'No phone'})`
                  : 'No emergency contact entered.'}
              </p>
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">
                  Renters insurance policy
                </h2>
              </div>
              <p className="mt-3 text-[13px] text-[#6d7a87]">
                No renters insurance policy on file.
              </p>
            </section>
          </div>

          <div className="space-y-5 lg:col-span-5">
            {/* Resident Center card matching Lesson 19 02-tenant-summary-not-invited.png */}
            <section
              data-testid="rentals.tenant-detail.resident-center"
              className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
            >
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Resident Center</h2>
                <span
                  data-testid="rentals.tenant-detail.rc-status"
                  className="rounded bg-[#eef2f6] px-2 py-0.5 text-[11.5px] font-medium text-[#5c6873]"
                >
                  {tenant.residentCenterStatus ?? 'Not invited'}
                </span>
              </div>

              <div className="mt-4 space-y-3 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="rentals.tenant-detail.action.send-welcome"
                    onClick={() => setWelcomeNotice(true)}
                    className="h-[34px] rounded-[4px] border border-[#cfd7de] bg-white px-3.5 text-[12.5px] font-medium text-[#22292f] hover:bg-[#f4f7f9]"
                  >
                    Send welcome email
                  </button>
                  <button
                    type="button"
                    data-testid="rentals.tenant-detail.action.sign-in-resident"
                    onClick={() => {
                      setPortalRole('resident', tenant.id);
                      navigate('/resident-center/home');
                    }}
                    className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] bg-[#66b376] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#55a265]"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Sign in as user</span>
                  </button>
                </div>

                {welcomeNotice && (
                  <div
                    role="status"
                    data-testid="rentals.tenant-detail.welcome-boundary"
                    className="flex items-start gap-2 rounded-[3px] border border-[#c8ddef] bg-[#f2f7fc] px-3 py-2 text-[12px] text-[#284b68]"
                  >
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2d72b8]" />
                    <span>
                      Offline training boundary: Welcome emails are disabled and Resident Center
                      status remains <strong>{tenant.residentCenterStatus ?? 'Not invited'}</strong>.
                      Use <strong>Sign in as user</strong> for a local Resident Center preview.
                    </span>
                  </div>
                )}

                <div className="border-t border-[#eef1f4] pt-3">
                  <div className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    TWO-FACTOR AUTHENTICATION
                  </div>
                  <div className="mt-0.5 text-[#3d4852]">Not set up</div>
                </div>
              </div>
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <h2 className="border-b border-[#e5eaee] pb-2.5 text-[16px] font-medium text-[#22292f]">
                Associated leases ({tenantLeases.length})
              </h2>
              <ul className="mt-3 divide-y divide-[#ebeff2] text-[13px]">
                {tenantLeases.map((lease) => (
                  <li key={lease.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <button
                        type="button"
                        onClick={() => navigate(`/rentals/leases/${lease.id}`)}
                        className="font-medium text-[#2974a6] hover:underline"
                      >
                        {lease.displayName}
                      </button>
                      <div className="text-[11.5px] text-[#6d7a87]">
                        {lease.startDate} - {lease.endDate || 'At will'}
                      </div>
                    </div>
                    <StatusBadge
                      variant={lease.status === 'Active' ? 'success' : 'neutral'}
                    >
                      {lease.status}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      ) : activeTab === 'communications' ? (
        <section
          data-testid="rentals.tenant-detail.communications.panel"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-5"
        >
          <div className="mb-3 flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
            <h2 className="text-[16px] font-medium text-[#22292f]">Communications</h2>
            <Button
              variant="primary"
              onClick={() =>
                openEmailComposer({
                  initialPropertyIds: primaryProp ? [primaryProp.id] : [],
                })
              }
            >
              Compose email draft
            </Button>
          </div>
          {(() => {
            const relatedDrafts = emailDrafts.filter(
              (d) =>
                d.individualRecipients.some((r) => r.id === `tenant-${tenant.id}`) ||
                (primaryProp && d.recipientPropertyIds.includes(primaryProp.id))
            );
            if (relatedDrafts.length === 0) {
              return (
                <p className="text-[13px] text-[#5c6873]">
                  No email drafts associated with {displayName} yet. Outbound emails are disabled
                  in this offline training sandbox.
                </p>
              );
            }
            return (
              <ul className="divide-y divide-[#eef1f4] text-[13px]">
                {relatedDrafts.map((d) => (
                  <li key={d.id} className="flex items-center justify-between py-2.5">
                    <span className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-[#2974a6]" />
                      <button
                        type="button"
                        onClick={() => openEmailComposer({ draftId: d.id })}
                        className="font-medium text-[#2974a6] hover:underline"
                      >
                        {d.subject || '(No subject)'}
                      </button>
                    </span>
                    <span className="text-[12px] text-[#6d7a87]">Draft · {d.lastEdited}</span>
                  </li>
                ))}
              </ul>
            );
          })()}
        </section>
      ) : activeTab === 'files' ? (
        <section
          data-testid="rentals.tenant-detail.files.panel"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-5"
        >
          <h2 className="mb-3 border-b border-[#e5eaee] pb-2.5 text-[16px] font-medium text-[#22292f]">
            Tenant-shared files
          </h2>
          {(() => {
            const tenantFiles = getResidentVisibleFiles(propertyFiles, leases, tenant.id);
            if (tenantFiles.length === 0) {
              return (
                <p className="text-[13px] text-[#5c6873]">
                  No property files are currently shared with Tenants for {displayName}.
                </p>
              );
            }
            return (
              <ul className="divide-y divide-[#eef1f4] text-[13px]">
                {tenantFiles.map((f) => (
                  <li key={f.id} className="flex items-center justify-between py-2.5">
                    <span className="flex items-center gap-2 font-medium text-[#22292f]">
                      <FileText className="h-4 w-4 text-[#2974a6]" />
                      {f.title || f.fileName}
                    </span>
                    <span className="text-[12px] text-[#6d7a87]">{f.category}</span>
                  </li>
                ))}
              </ul>
            );
          })()}
        </section>
      ) : (
        <section
          data-testid="rentals.tenant-detail.notes.panel"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-5"
        >
          <h2 className="mb-3 border-b border-[#e5eaee] pb-2.5 text-[16px] font-medium text-[#22292f]">
            Notes
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!noteInput.trim()) return;
              addPropertyNote({
                id: `tnote-${Date.now()}`,
                propertyId: primaryProp?.id ?? '',
                tenantId: tenant.id,
                body: noteInput.trim(),
                author: 'Training Staff',
                createdAt: '12/13/2026',
              });
              setNoteInput('');
            }}
            className="mb-4 space-y-2"
          >
            <textarea
              rows={2}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={`Add a staff note for ${displayName}...`}
              className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2 text-[13px]"
            />
            <Button variant="primary" type="submit">
              Save note
            </Button>
          </form>
          {(() => {
            const notes = propertyNotes.filter((n) => n.tenantId === tenant.id);
            if (notes.length === 0) {
              return (
                <p className="text-[13px] text-[#5c6873]">
                  No notes recorded for {displayName} yet.
                </p>
              );
            }
            return (
              <ul className="divide-y divide-[#eef1f4] text-[13px]">
                {notes.map((n) => (
                  <li key={n.id} className="py-2.5">
                    <div className="text-[#22292f]">{n.body}</div>
                    <div className="mt-0.5 text-[11.5px] text-[#6d7a87]">
                      {n.author} · {n.createdAt}
                    </div>
                  </li>
                ))}
              </ul>
            );
          })()}
        </section>
      )}
    </div>
  );
};
