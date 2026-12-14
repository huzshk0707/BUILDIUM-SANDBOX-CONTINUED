import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FileText, X } from 'lucide-react';
import { Tabs } from '../../components/primitives/Tabs';
import { Button } from '../../components/primitives/Button';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { LeaseHeader } from '../../components/domain/rentals/LeaseHeader';
import { MoveOutTenantsModal } from '../../components/domain/leasing/MoveOutTenantsModal';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import type { LeaseType } from '../../types/domain';
import { formatCurrency } from '../../utils/formatters';
import { computeCurrentBalance } from '../../utils/ledger';

export const LeaseSummaryPage: React.FC = () => {
  const { leaseId = '' } = useParams<{ leaseId: string }>();
  const navigate = useNavigate();

  const leases = useAppStore((s) => s.leases);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const tenants = useAppStore((s) => s.tenants);
  const applicants = useAppStore((s) => s.applicants);
  const moveOutRecords = useAppStore((s) => s.moveOutRecords);
  const updateLease = useAppStore((s) => s.updateLease);
  const deleteLease = useAppStore((s) => s.deleteLease);
  const undoMoveOut = useAppStore((s) => s.undoMoveOut);

  const lease = useMemo(() => leases.find((l) => l.id === leaseId), [leases, leaseId]);
  const property = useMemo(
    () => properties.find((p) => p.id === lease?.propertyId),
    [properties, lease]
  );
  const propertyUnits = useMemo(
    () => units.filter((u) => u.propertyId === lease?.propertyId),
    [units, lease]
  );
  const unit = useMemo(() => units.find((u) => u.id === lease?.unitId), [units, lease]);
  const leaseTenants = useMemo(
    () =>
      (lease?.tenantIds ?? [])
        .map((id) => tenants.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [lease, tenants]
  );
  const leaseApplicants = useMemo(
    () =>
      (lease?.applicantIds ?? [])
        .map((id) => applicants.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [lease, applicants]
  );
  const totalParticipantCount = leaseTenants.length + leaseApplicants.length;
  const activeMoveOut = useMemo(
    () => moveOutRecords.find((m) => m.leaseId === leaseId),
    [moveOutRecords, leaseId]
  );

  const [activeTab, setActiveTab] = useState<string>('summary');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [moveOutModalOpen, setMoveOutModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Edit Lease modal state (matching PR #14 inspection: required Unit selector, Type, Start, End, Auto move-out, Eviction pending)
  const [editUnitId, setEditUnitId] = useState('');
  const [editLeaseType, setEditLeaseType] = useState<LeaseType>('Fixed');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editAutoMoveOut, setEditAutoMoveOut] = useState(false);
  const [editEvictionPending, setEditEvictionPending] = useState(false);
  const [editComments, setEditComments] = useState('');

  if (!lease) {
    return <PlaceholderPage title="Lease not found" />;
  }

  const currentBalance = computeCurrentBalance(lease.ledgerEntries);

  const openEditModal = () => {
    setEditUnitId(lease.unitId);
    setEditLeaseType(lease.leaseType);
    setEditStartDate(lease.startDate);
    setEditEndDate(lease.endDate);
    setEditAutoMoveOut(Boolean(lease.autoMoveOutAtEnd));
    setEditEvictionPending(Boolean(lease.evictionPending));
    setEditComments(lease.comments ?? '');
    setEditModalOpen(true);
  };

  const handleSaveEditLease = (e: React.FormEvent) => {
    e.preventDefault();
    // PR #14 boundary: do not fabricate a full unit transfer workflow; update metadata only
    updateLease(lease.id, {
      leaseType: editLeaseType,
      startDate: editStartDate.trim() || lease.startDate,
      endDate: editLeaseType === 'At will' ? '' : editEndDate.trim(),
      autoMoveOutAtEnd: editAutoMoveOut,
      evictionPending: editEvictionPending,
      comments: editComments.trim(),
    });
    setEditModalOpen(false);
    setToastMessage('Lease terms updated.');
  };

  const primaryTabs = [
    { key: 'summary', label: 'Summary', testId: 'rentals.lease.tab.summary' },
    { key: 'financials', label: 'Financials', testId: 'rentals.lease.tab.financials' },
    {
      key: 'tenants',
      label: `Tenants (${totalParticipantCount})`,
      testId: 'rentals.lease.tab.tenants',
    },
    {
      key: 'communications',
      label: 'Communications',
      testId: 'rentals.lease.tab.communications',
    },
    { key: 'tasks', label: 'Tasks', testId: 'rentals.lease.tab.tasks' },
    { key: 'files', label: 'Files', testId: 'rentals.lease.tab.files' },
    { key: 'notes', label: 'Notes', testId: 'rentals.lease.tab.notes' },
    { key: 'event-history', label: 'Event history', testId: 'rentals.lease.tab.event-history' },
  ];

  const handleTabChange = (key: string) => {
    if (key === 'financials') {
      navigate(`/rentals/leases/${lease.id}/financials/ledger`);
      return;
    }
    setActiveTab(key);
  };

  return (
    <div data-testid={`rentals.lease-summary.page.${lease.id}`}>
      {toastMessage && (
        <div
          role="status"
          data-testid="rentals.lease-summary.toast"
          className="mb-4 flex items-center justify-between rounded-[4px] border border-[#b9dfc1] bg-[#edf8ef] px-4 py-2.5 text-[13px] text-[#216734]"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            aria-label="Dismiss toast"
            onClick={() => setToastMessage(null)}
            className="text-[#216734] hover:opacity-75"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <LeaseHeader
        lease={lease}
        onEdit={openEditModal}
        onAddAddendum={() =>
          setToastMessage('Addendum creation is a preview-only boundary in this training simulator.')
        }
        onRenewLease={() => navigate('/leasing/lease-renewals')}
        onEndLease={() => setMoveOutModalOpen(true)}
        onDeleteLease={() => setConfirmDeleteOpen(true)}
      />

      <Tabs
        className="mb-5"
        activeKey={activeTab}
        onChange={handleTabChange}
        items={primaryTabs}
      />

      {activeTab === 'summary' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left column matching 08-lease-summary.png */}
          <div className="space-y-5 lg:col-span-7">
            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Lease details</h2>
                <button
                  type="button"
                  data-testid="rentals.lease-summary.details.edit"
                  onClick={openEditModal}
                  className="text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Edit
                </button>
              </div>
              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3.5 text-[13px] sm:grid-cols-2">
                <div>
                  <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Property / Unit
                  </dt>
                  <dd className="mt-1">
                    {property && unit ? (
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/rentals/properties/${property.id}/units/${unit.id}`)
                        }
                        className="font-medium text-[#2974a6] hover:underline"
                      >
                        {property.name} - {unit.label}
                      </button>
                    ) : (
                      <span className="text-[#22292f]">{lease.displayName}</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Lease status
                  </dt>
                  <dd className="mt-1" data-testid="rentals.lease-summary.status">
                    <StatusBadge
                      variant={
                        lease.status === 'Active'
                          ? 'success'
                          : lease.status === 'Draft'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {lease.status === 'Draft' ? 'Draft lease' : `${lease.status} lease`}
                    </StatusBadge>
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Lease type
                  </dt>
                  <dd className="mt-1 text-[#22292f]">{lease.leaseType}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Term dates
                  </dt>
                  <dd className="mt-1 text-[#22292f]" data-testid="rentals.lease-summary.dates">
                    {lease.startDate || 'Unknown'} -{' '}
                    {lease.endDate || (lease.leaseType === 'At will' ? 'At will' : 'Unknown')}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Recurring rent
                  </dt>
                  <dd className="mt-1 font-medium text-[#22292f]">
                    {lease.rentAmount !== null ? formatCurrency(lease.rentAmount) : 'Unknown'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Execution / eSignature
                  </dt>
                  <dd className="mt-1 text-[#5c6873]">
                    {lease.leaseExecutionStatus ?? (lease.status === 'Draft' ? 'Not executed' : 'Executed')}{' '}
                    · {lease.eSignatureStatus ?? 'Not sent'}
                  </dd>
                </div>
              </dl>
            </section>

            {/* eSignature documents empty state (matching 08-lease-summary.png & PR #12/#13) */}
            <section
              data-testid="rentals.lease-summary.esignature-section"
              className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
            >
              <div className="border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">eSignature documents</h2>
              </div>
              <div className="mt-4 flex items-center gap-3 text-[13px] text-[#6d7a87]">
                <FileText className="h-5 w-5 text-[#9aa6b2]" />
                <span>No eSignature documents have been sent for this lease.</span>
              </div>
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Comments</h2>
              </div>
              <p className="mt-3 text-[13px] text-[#5c6873]">
                {lease.comments || 'No comments recorded on this lease.'}
              </p>
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">
                  Renters insurance policies
                </h2>
              </div>
              <p className="mt-3 text-[13px] text-[#6d7a87]">
                No renters insurance policies on file.
              </p>
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Custom fields</h2>
              </div>
              <p className="mt-3 text-[13px] text-[#6d7a87]">No custom fields configured.</p>
            </section>
          </div>

          {/* Right column: Financial snapshot + quick tenant summary */}
          <div className="space-y-5 lg:col-span-5">
            <section className="rounded-[4px] border border-[#cde0ee] bg-[#eef6fb] p-5">
              <h2 className="border-b border-[#d4e4f0] pb-2.5 text-[15px] font-medium text-[#1e3547]">
                Balance summary
              </h2>
              <div className="mt-3.5 flex items-baseline justify-between">
                <span className="text-[13px] text-[#3f5363]">Current balance</span>
                <span className="text-[20px] font-semibold text-[#1e3547]">
                  {formatCurrency(currentBalance)}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  onClick={() =>
                    navigate(`/rentals/leases/${lease.id}/financials/payments/new`)
                  }
                >
                  Receive payment
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => navigate(`/rentals/leases/${lease.id}/financials/ledger`)}
                >
                  Open lease ledger
                </Button>
              </div>
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">
                  Tenants &amp; Applicants ({totalParticipantCount})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('tenants')}
                  className="text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Manage
                </button>
              </div>
              <ul className="mt-3 divide-y divide-[#ebeff2] text-[13px]">
                {totalParticipantCount === 0 ? (
                  <li className="py-2 text-[#6d7a87]">No tenants or applicants assigned.</li>
                ) : (
                  <>
                    {leaseTenants.map((t) => (
                      <li
                        key={`t-${t.id}`}
                        data-testid={`rentals.lease-summary.summary-tenant.${t.id}`}
                        className="flex items-center justify-between py-2.5"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => navigate(`/rentals/tenants/${t.id}`)}
                            className="font-medium text-[#2974a6] hover:underline"
                          >
                            {t.name}
                          </button>
                          {t.email && (
                            <div className="text-[11.5px] text-[#6d7a87]">{t.email}</div>
                          )}
                        </div>
                        {t.movingOut && (
                          <StatusBadge
                            variant="warning"
                            testId={`rentals.lease-summary.tenant.${t.id}.moving-out-badge`}
                          >
                            MOVING OUT
                          </StatusBadge>
                        )}
                      </li>
                    ))}
                    {leaseApplicants.map((a) => (
                      <li
                        key={`a-${a.id}`}
                        data-testid={`rentals.lease-summary.summary-applicant.${a.id}`}
                        className="flex items-center justify-between py-2.5"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => navigate(`/leasing/applicants/${a.id}`)}
                            className="font-medium text-[#2974a6] hover:underline"
                          >
                            {a.firstName} {a.lastName}
                          </button>
                          <div className="text-[11.5px] text-[#6d7a87]">
                            Applicant{a.email ? ` · ${a.email}` : ''}{a.phone ? ` · ${a.phone}` : ''}
                          </div>
                        </div>
                        <StatusBadge variant="neutral">Applicant</StatusBadge>
                      </li>
                    ))}
                  </>
                )}
              </ul>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'tenants' && (
        <section
          data-testid="rentals.lease-summary.tenants-panel"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5eaee] pb-3">
            <h2 className="text-[16px] font-medium text-[#22292f]">
              Tenants &amp; Applicants ({totalParticipantCount})
            </h2>
            <div className="flex items-center gap-2">
              {activeMoveOut ? (
                <Button
                  variant="secondary"
                  data-testid="rentals.lease-summary.action.undo-move-out"
                  onClick={() => {
                    undoMoveOut(lease.id);
                    setToastMessage(
                      'Scheduled move-out undone (sandbox preview action — Undo move out was not executed in trial captures).'
                    );
                  }}
                >
                  Undo move out
                </Button>
              ) : (
                lease.status === 'Active' && (
                  <Button
                    variant="secondary"
                    data-testid="rentals.lease-summary.action.move-out"
                    onClick={() => setMoveOutModalOpen(true)}
                  >
                    Move out
                  </Button>
                )
              )}
            </div>
          </div>

          {activeMoveOut && (
            <p
              data-testid="rentals.lease-summary.undo-preview-boundary"
              className="mt-3 rounded-[3px] border border-[#f0d8a8] bg-[#fff9ec] px-3 py-2 text-[12px] text-[#7a5210]"
            >
              <strong>Sandbox preview boundary:</strong> Trial evidence verified scheduling future
              move-out and displaying the Undo move out control; executing Undo move out here is a
              local training preview.
            </p>
          )}

          {totalParticipantCount === 0 ? (
            <p className="py-5 text-[13px] text-[#6d7a87]">
              No tenants or applicants linked to this lease.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#ebeff2]">
              {leaseTenants.map((tenant) => {
                const initials = tenant.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? '')
                  .join('');
                return (
                  <div
                    key={`t-${tenant.id}`}
                    data-testid={`rentals.lease-summary.tenant-row.${tenant.id}`}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#e8833a] bg-[#fff7f0] text-[13px] font-semibold text-[#c05d19]">
                        {initials || 'TN'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/rentals/tenants/${tenant.id}`)}
                            className="text-[14px] font-medium text-[#2974a6] hover:underline"
                          >
                            {tenant.name}
                          </button>
                          {tenant.movingOut && (
                            <StatusBadge
                              variant="warning"
                              testId="rentals.lease-summary.moving-out-badge"
                            >
                              MOVING OUT
                            </StatusBadge>
                          )}
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#5c6873]">
                          Tenant · {tenant.email || 'No email'} · {tenant.phone || 'No phone'}
                          {tenant.moveOutDate ? ` · Scheduled move-out: ${tenant.moveOutDate}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {tenant.movingOut ? (
                        <Button
                          variant="secondary"
                          onClick={() => {
                            undoMoveOut(lease.id);
                            setToastMessage(
                              'Scheduled move-out undone (sandbox preview action — Undo move out was not executed in trial captures).'
                            );
                          }}
                        >
                          Undo move out
                        </Button>
                      ) : (
                        lease.status === 'Active' && (
                          <Button variant="secondary" onClick={() => setMoveOutModalOpen(true)}>
                            Move out
                          </Button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}

              {leaseApplicants.map((applicant) => {
                const fullName = `${applicant.firstName} ${applicant.lastName}`.trim();
                const initials = fullName
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? '')
                  .join('');
                return (
                  <div
                    key={`a-${applicant.id}`}
                    data-testid={`rentals.lease-summary.applicant-row.${applicant.id}`}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#e8833a] bg-[#fff7f0] text-[13px] font-semibold text-[#c05d19]">
                        {initials || 'AP'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/leasing/applicants/${applicant.id}`)}
                            className="text-[14px] font-medium text-[#2974a6] hover:underline"
                          >
                            {fullName}
                          </button>
                          <StatusBadge variant="neutral">Applicant</StatusBadge>
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#5c6873]">
                          ID: {applicant.id} · {applicant.email || 'No email'} ·{' '}
                          {applicant.phone || 'No phone'}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab !== 'summary' && activeTab !== 'tenants' && (
        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-6 text-[13px] text-[#5c6873]">
          <h2 className="text-[15px] font-medium text-[#22292f] capitalize">
            {activeTab.replace(/-/g, ' ')}
          </h2>
          <p className="mt-2">No {activeTab.replace(/-/g, ' ')} items recorded on this lease yet.</p>
        </section>
      )}

      {/* Edit Lease Modal matching PR #14 observed form (required Unit selector, Type, Start, End, Auto move-out, Eviction pending) */}
      {editModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit lease"
          data-testid="rentals.lease.edit-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <form
            onSubmit={handleSaveEditLease}
            className="w-full max-w-[540px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <h2 className="text-[17px] font-semibold text-[#22292f]">Edit lease</h2>
              <button
                type="button"
                aria-label="Close edit lease modal"
                onClick={() => setEditModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5 text-[13px]">
              <p
                data-testid="rentals.lease.edit-modal.preview-boundary-note"
                className="rounded-[3px] border border-[#f0d8a8] bg-[#fff9ec] px-3 py-2 text-[12px] text-[#7a5210]"
              >
                <strong>Sandbox preview boundary:</strong> Trial captures inspected this Edit lease
                form without saving term edits or unit transfers. Saving term metadata here is a
                local sandbox preview.
              </p>
              <div>
                <label
                  htmlFor="edit-lease-unit"
                  className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
                >
                  Unit *
                </label>
                <select
                  id="edit-lease-unit"
                  data-testid="rentals.lease.edit-modal.select.unit"
                  value={editUnitId}
                  onChange={(e) => setEditUnitId(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3"
                >
                  {propertyUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
                {editUnitId !== lease.unitId && (
                  <p
                    data-testid="rentals.lease.edit-modal.transfer-boundary-note"
                    className="mt-1.5 rounded-[3px] border border-[#f0d8a8] bg-[#fff9ec] px-2.5 py-1.5 text-[12px] text-[#7a5210]"
                  >
                    Training boundary: Lease-level unit transfers were not executed in the trial
                    reference capture; saving here preserves the current unit assignment.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Lease type *
                  </label>
                  <select
                    data-testid="rentals.lease.edit-modal.select.type"
                    value={editLeaseType}
                    onChange={(e) => setEditLeaseType(e.target.value as LeaseType)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5"
                  >
                    <option value="Fixed">Fixed</option>
                    <option value="Fixed w/rollover">Fixed w/rollover</option>
                    <option value="At will">At will</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Start date *
                  </label>
                  <input
                    type="text"
                    data-testid="rentals.lease.edit-modal.input.start"
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    End date
                  </label>
                  <input
                    type="text"
                    disabled={editLeaseType === 'At will'}
                    data-testid="rentals.lease.edit-modal.input.end"
                    value={editLeaseType === 'At will' ? '' : editEndDate}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 disabled:bg-[#f4f6f8]"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-[#22292f]">
                  <input
                    type="checkbox"
                    data-testid="rentals.lease.edit-modal.checkbox.auto-move-out"
                    checked={editAutoMoveOut}
                    onChange={(e) => setEditAutoMoveOut(e.target.checked)}
                    className="h-4 w-4 rounded border-[#cfd7de]"
                  />
                  <span>Move tenants out automatically when lease ends</span>
                </label>
                <label className="flex items-center gap-2 text-[#22292f]">
                  <input
                    type="checkbox"
                    data-testid="rentals.lease.edit-modal.checkbox.eviction-pending"
                    checked={editEvictionPending}
                    onChange={(e) => setEditEvictionPending(e.target.checked)}
                    className="h-4 w-4 rounded border-[#cfd7de]"
                  />
                  <span>Eviction pending</span>
                </label>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Comments
                </label>
                <textarea
                  rows={2}
                  value={editComments}
                  onChange={(e) => setEditComments(e.target.value)}
                  className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <Button variant="secondary" type="button" onClick={() => setEditModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                data-testid="rentals.lease.edit-modal.action.save"
              >
                Save
              </Button>
            </div>
          </form>
        </div>
      )}

      {moveOutModalOpen && (
        <MoveOutTenantsModal
          lease={lease}
          property={property}
          unit={unit}
          tenants={leaseTenants}
          onClose={() => setMoveOutModalOpen(false)}
          onSuccess={(msg) => setToastMessage(msg)}
        />
      )}

      {confirmDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete lease confirmation"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="w-full max-w-[420px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]">
            <div className="border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5 text-[16px] font-semibold text-[#22292f]">
              Delete lease?
            </div>
            <div className="px-5 py-4 text-[13px] text-[#22292f]">
              Delete <strong>{lease.displayName}</strong> from the local training sandbox?
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button variant="secondary" onClick={() => setConfirmDeleteOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  deleteLease(lease.id);
                  navigate('/rentals/rent-roll');
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
