import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Info, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../../components/primitives/Button';
import type { Applicant, LeaseParticipantRef, LeaseType, Tenant } from '../../types/domain';
import { computeOfferEndDate, parseStrictUsDate } from '../../utils/leasingLifecycle';

interface SelectedParticipant {
  kind: 'tenant' | 'applicant';
  id: string;
  name: string;
  email?: string;
  phone?: string;
  /** Staged newly created applicant/tenant — persisted atomically ONLY if lease validation passes */
  pendingApplicant?: Applicant;
  pendingTenant?: Tenant;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const AddLeasePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const seqRef = useRef(1);

  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const tenants = useAppStore((s) => s.tenants);
  const applicants = useAppStore((s) => s.applicants);
  const createLeaseAtomic = useAppStore((s) => s.createLeaseAtomic);

  const initialPropertyId = searchParams.get('propertyId') || properties[0]?.id || '';
  const initialUnitsForProp = units.filter((u) => u.propertyId === initialPropertyId);
  const initialUnitId =
    searchParams.get('unitId') || initialUnitsForProp[0]?.id || units[0]?.id || '';
  const initialApplicantId = searchParams.get('applicantId') || '';
  const initialSignatureParam = searchParams.get('signature');

  const initialApplicant = initialApplicantId
    ? applicants.find((a) => a.id === initialApplicantId)
    : undefined;

  const initialUnitObj = units.find((u) => u.id === initialUnitId);

  // PR #12 exact default: Signature status defaults to Signed unless explicitly switched to Unsigned
  const [signatureStatus, setSignatureStatus] = useState<'Signed' | 'Unsigned'>(
    initialSignatureParam === 'unsigned' ? 'Unsigned' : 'Signed'
  );
  const [propertyId, setPropertyId] = useState(
    initialApplicant?.propertyId || initialPropertyId
  );
  const [unitId, setUnitId] = useState(initialApplicant?.unitId || initialUnitId);
  const [leaseType, setLeaseType] = useState<LeaseType>('Fixed');
  const [startDate, setStartDate] = useState('12/31/2026');
  const [endDate, setEndDate] = useState('12/30/2027');
  const [rentCycle, setRentCycle] = useState('Monthly');
  const [rentAmount, setRentAmount] = useState(
    initialUnitObj?.marketRent != null ? String(initialUnitObj.marketRent) : '1200'
  );
  const [securityDeposit, setSecurityDeposit] = useState(
    initialUnitObj?.marketRent != null ? String(initialUnitObj.marketRent) : '1200'
  );
  const [memo, setMemo] = useState('');

  const [participants, setParticipants] = useState<SelectedParticipant[]>(() => {
    if (initialApplicant) {
      return [
        {
          kind: 'applicant',
          id: initialApplicant.id,
          name: `${initialApplicant.firstName} ${initialApplicant.lastName}`.trim(),
          email: initialApplicant.email,
          phone: initialApplicant.phone,
        },
      ];
    }
    return [];
  });

  // Choose existing tenant or applicant picker
  const [pickerSelection, setPickerSelection] = useState('');

  // Contact-free inline "Create applicants -> Continue" drawer (PR #12)
  const [showCreateApplicant, setShowCreateApplicant] = useState(false);
  const [newAppFirstName, setNewAppFirstName] = useState('');
  const [newAppLastName, setNewAppLastName] = useState('');
  const [newAppEmail, setNewAppEmail] = useState('');
  const [newAppPhone, setNewAppPhone] = useState('');

  // Inline "Add tenant" quick drawer
  const [showAddTenant, setShowAddTenant] = useState(false);
  const [newTenantName, setNewTenantName] = useState('');
  const [newTenantEmail, setNewTenantEmail] = useState('');
  const [newTenantPhone, setNewTenantPhone] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [eSignNoticeOpen, setESignNoticeOpen] = useState(false);

  const unitsForSelectedProperty = useMemo(
    () => units.filter((u) => u.propertyId === propertyId),
    [units, propertyId]
  );

  const selectedProperty = properties.find((p) => p.id === propertyId);
  const selectedUnit = units.find((u) => u.id === unitId);

  const handlePropertyChange = (nextPropId: string) => {
    setPropertyId(nextPropId);
    const nextUnits = units.filter((u) => u.propertyId === nextPropId);
    const nextUnit = nextUnits[0];
    setUnitId(nextUnit?.id ?? '');
    if (nextUnit && nextUnit.marketRent != null) {
      setRentAmount(String(nextUnit.marketRent));
      setSecurityDeposit(String(nextUnit.marketRent));
    }
  };

  const handleUnitChange = (nextUnitId: string) => {
    setUnitId(nextUnitId);
    const found = units.find((u) => u.id === nextUnitId);
    if (found && found.marketRent != null) {
      setRentAmount(String(found.marketRent));
      setSecurityDeposit(String(found.marketRent));
    }
  };

  const handleLeaseTypeChange = (nextType: LeaseType) => {
    setLeaseType(nextType);
    if (nextType === 'At will') {
      setEndDate('');
    } else if (!endDate.trim()) {
      setEndDate(computeOfferEndDate(startDate, nextType, 12) || '12/30/2027');
    }
  };

  const handleChooseExisting = (value: string) => {
    setPickerSelection('');
    if (!value) return;
    const colonIdx = value.indexOf(':');
    if (colonIdx === -1) return;
    const kind = value.slice(0, colonIdx);
    const id = value.slice(colonIdx + 1);
    if (kind === 'tenant') {
      const tenant = tenants.find((t) => t.id === id);
      if (!tenant) return;
      if (participants.some((p) => p.kind === 'tenant' && p.id === tenant.id)) return;
      setParticipants((prev) => [
        ...prev,
        {
          kind: 'tenant',
          id: tenant.id,
          name: tenant.name,
          email: tenant.email,
          phone: tenant.phone,
        },
      ]);
    } else if (kind === 'applicant') {
      const app = applicants.find((a) => a.id === id);
      if (!app) return;
      if (participants.some((p) => p.kind === 'applicant' && p.id === app.id)) return;
      setParticipants((prev) => [
        ...prev,
        {
          kind: 'applicant',
          id: app.id,
          name: `${app.firstName} ${app.lastName}`.trim(),
          email: app.email,
          phone: app.phone,
        },
      ]);
    }
  };

  // Phase 4.1 Atomic Staging: do NOT mutate store until lease validation succeeds!
  const handleCreateApplicantContinue = () => {
    if (!newAppFirstName.trim() || !newAppLastName.trim()) {
      setFormError('First name and last name are required to create an applicant.');
      return;
    }
    const createdId = `app-${Date.now()}-${seqRef.current++}`;
    const fullName = `${newAppFirstName.trim()} ${newAppLastName.trim()}`;
    const stagedApplicant: Applicant = {
      id: createdId,
      firstName: newAppFirstName.trim(),
      lastName: newAppLastName.trim(),
      name: fullName,
      email: newAppEmail.trim() || undefined,
      phone: newAppPhone.trim() || undefined,
      propertyId,
      unitId,
      decisionStatus: 'Approved',
      applicationStatus: 'Manual',
      onlineApplicationInviteSent: false,
      screeningStatus: 'Not requested',
      createdAt: '12/13/2026',
    };
    setParticipants((prev) => [
      ...prev,
      {
        kind: 'applicant',
        id: createdId,
        name: fullName,
        email: stagedApplicant.email,
        phone: stagedApplicant.phone,
        pendingApplicant: stagedApplicant,
      },
    ]);
    setNewAppFirstName('');
    setNewAppLastName('');
    setNewAppEmail('');
    setNewAppPhone('');
    setShowCreateApplicant(false);
    setFormError(null);
  };

  // Phase 4.1 Atomic Staging: do NOT mutate store until lease validation succeeds!
  const handleAddQuickTenant = () => {
    if (!newTenantName.trim()) {
      setFormError('Tenant name is required.');
      return;
    }
    const createdId = `tenant-${Date.now()}-${seqRef.current++}`;
    const stagedTenant: Tenant = {
      id: createdId,
      name: newTenantName.trim(),
      status: signatureStatus === 'Unsigned' ? 'Future' : 'Active',
      email: newTenantEmail.trim() || undefined,
      phone: newTenantPhone.trim() || undefined,
    };
    setParticipants((prev) => [
      ...prev,
      {
        kind: 'tenant',
        id: createdId,
        name: stagedTenant.name,
        email: stagedTenant.email,
        phone: stagedTenant.phone,
        pendingTenant: stagedTenant,
      },
    ]);
    setNewTenantName('');
    setNewTenantEmail('');
    setNewTenantPhone('');
    setShowAddTenant(false);
    setFormError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!propertyId || !unitId) {
      setFormError('Please select a property and unit.');
      return;
    }
    if (!parseStrictUsDate(startDate)) {
      setFormError('Start date must be a valid calendar date in MM/DD/YYYY format.');
      return;
    }
    if (leaseType !== 'At will') {
      const parsedEnd = parseStrictUsDate(endDate);
      const parsedStart = parseStrictUsDate(startDate);
      if (!parsedEnd) {
        setFormError('End date must be a valid calendar date in MM/DD/YYYY format for Fixed leases.');
        return;
      }
      if (parsedStart && parsedEnd.getTime() < parsedStart.getTime()) {
        setFormError('End date cannot be earlier than the lease start date.');
        return;
      }
    }
    if (participants.length === 0) {
      setFormError('Add at least one tenant or applicant to the lease.');
      return;
    }

    const parsedRent = Number(rentAmount);
    if (!Number.isFinite(parsedRent) || parsedRent < 0) {
      setFormError('Enter a valid non-negative monthly rent amount.');
      return;
    }
    const parsedDeposit = securityDeposit.trim() === '' ? 0 : Number(securityDeposit);
    if (!Number.isFinite(parsedDeposit) || parsedDeposit < 0) {
      setFormError('Enter a valid non-negative security deposit amount.');
      return;
    }

    const isDraft = signatureStatus === 'Unsigned';

    // Phase 4.1 Explicit ID-based participant preservation (NEVER match by name!)
    const applicantIds: string[] = [];
    const tenantIds: string[] = [];
    const newApplicantsToPersist: Applicant[] = [];
    const newTenantsToPersist: Tenant[] = [];
    const participantRefs: LeaseParticipantRef[] = [];

    for (const p of participants) {
      if (p.kind === 'applicant') {
        applicantIds.push(p.id);
        if (p.pendingApplicant) {
          newApplicantsToPersist.push({
            ...p.pendingApplicant,
            propertyId,
            unitId,
          });
        }
        participantRefs.push({
          kind: 'applicant',
          id: p.id,
          name: p.name,
          email: p.email,
          phone: p.phone,
        });

        // On an Unsigned draft lease, preserve Applicant identity cleanly without
        // fabricating a Tenant record. On a Signed (Active) lease preview, link an
        // explicit ID-scoped tenant record keyed by applicant ID (never matching by name).
        if (!isDraft) {
          const explicitLinkedTenantId = `tenant-from-app-${p.id}`;
          tenantIds.push(explicitLinkedTenantId);
          if (!tenants.some((t) => t.id === explicitLinkedTenantId)) {
            newTenantsToPersist.push({
              id: explicitLinkedTenantId,
              name: p.name,
              status: 'Active',
              email: p.email,
              phone: p.phone,
            });
          }
        }
      } else {
        tenantIds.push(p.id);
        if (p.pendingTenant) {
          newTenantsToPersist.push({
            ...p.pendingTenant,
            status: isDraft ? 'Future' : 'Active',
          });
        }
        participantRefs.push({
          kind: 'tenant',
          id: p.id,
          name: p.name,
          email: p.email,
          phone: p.phone,
        });
      }
    }

    const displayName = `${selectedProperty?.name ?? 'Property'} - ${selectedUnit?.label ?? unitId} | ${participants.map((p) => p.name).join(', ')}`;
    const newLeaseId = `lease-${Date.now()}-${seqRef.current++}`;

    const result = createLeaseAtomic({
      lease: {
        id: newLeaseId,
        propertyId,
        unitId,
        tenantIds,
        applicantIds,
        cosignerIds: [],
        participants: participantRefs,
        displayName,
        leaseType,
        status: isDraft ? 'Draft' : 'Active',
        signatureStatus,
        eSignatureStatus: isDraft ? 'Not sent' : 'Signed',
        leaseExecutionStatus: isDraft ? 'Not executed' : 'Executed',
        startDate: startDate.trim(),
        endDate: leaseType === 'At will' ? 'At will' : endDate.trim(),
        daysLeft: null,
        rentAmount: parsedRent,
        securityDeposit: parsedDeposit,
        ledgerEntries: [],
        comments: memo.trim() || undefined,
        createdAt: '12/13/2026',
      },
      newApplicants: newApplicantsToPersist,
      newTenants: newTenantsToPersist,
    });

    if (!result.ok) {
      setFormError(
        result.error ?? 'A matching draft lease already exists for this unit and participant.'
      );
      return;
    }

    if (isDraft) {
      navigate('/leasing/draft-leases');
    } else {
      navigate(`/rentals/leases/${newLeaseId}`);
    }
  };

  const isUnsigned = signatureStatus === 'Unsigned';

  return (
    <div className="mx-auto max-w-[960px] pb-10" data-testid="leasing.add-lease.page">
      <div className="mb-3">
        <Link
          to={isUnsigned ? '/leasing/draft-leases' : '/rentals/rent-roll'}
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#2d72b8] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {isUnsigned ? 'Draft leases' : 'Rent roll'}
        </Link>
      </div>

      <h1
        data-testid="leasing.add-lease.title"
        className="mb-5 text-[24px] font-normal tracking-[-0.01em] text-[#22292f]"
      >
        {isUnsigned ? 'Add draft lease' : 'Add lease'}
      </h1>

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
      >
        {formError && (
          <div
            role="alert"
            data-testid="leasing.add-lease.error"
            className="rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-4 py-3 text-[13px] text-[#a32c22]"
          >
            {formError}
          </div>
        )}

        {/* Signature status segmented toggle (PR #12: Signed default -> Unsigned changes heading to Add draft lease) */}
        <section className="border-b border-[#eceff2] pb-5">
          <div className="mb-2 text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
            Signature status
          </div>
          <div
            role="radiogroup"
            aria-label="Signature status"
            className="inline-flex overflow-hidden rounded-[3px] border border-[#cfd7de]"
          >
            <button
              type="button"
              role="radio"
              aria-checked={!isUnsigned}
              data-testid="leasing.add-lease.signature.signed"
              onClick={() => setSignatureStatus('Signed')}
              className={`px-5 py-2 text-[13px] font-medium transition-colors ${
                !isUnsigned
                  ? 'bg-[#2a3b4c] text-white'
                  : 'bg-white text-[#3d4852] hover:bg-[#f4f7f9]'
              }`}
            >
              Signed
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={isUnsigned}
              data-testid="leasing.add-lease.signature.unsigned"
              onClick={() => setSignatureStatus('Unsigned')}
              className={`border-l border-[#cfd7de] px-5 py-2 text-[13px] font-medium transition-colors ${
                isUnsigned
                  ? 'bg-[#2a3b4c] text-white'
                  : 'bg-white text-[#3d4852] hover:bg-[#f4f7f9]'
              }`}
            >
              Unsigned
            </button>
          </div>
          {isUnsigned ? (
            <p className="mt-2 text-[12px] text-[#5c6873]">
              Unsigned leases save as Draft leases (eSignature: Not sent, Execution: Not executed)
              and do not alter Rent Roll, accounting ledgers, or unit occupancy.
            </p>
          ) : (
            <p
              data-testid="leasing.add-lease.signed-preview-boundary"
              className="mt-2 rounded-[3px] border border-[#f0d8a8] bg-[#fff9ec] px-3 py-2 text-[12px] text-[#7a5210]"
            >
              <strong>Sandbox preview boundary:</strong> Trial evidence verified saving unsigned
              draft leases only. Immediate signed lease activation here is a local training preview
              and does not post recurring rent automatically.
            </p>
          )}
        </section>

        {/* Lease details */}
        <section className="border-b border-[#eceff2] pb-5">
          <h2 className="mb-4 text-[16px] font-medium text-[#22292f]">Lease details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lease-property"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Property *
              </label>
              <select
                id="lease-property"
                data-testid="leasing.add-lease.select.property"
                value={propertyId}
                onChange={(e) => handlePropertyChange(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="lease-unit"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Unit *
              </label>
              <select
                id="lease-unit"
                data-testid="leasing.add-lease.select.unit"
                value={unitId}
                onChange={(e) => handleUnitChange(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
              >
                {unitsForSelectedProperty.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label} ({u.occupancyStatus ?? 'Vacant'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="lease-type"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Lease type *
              </label>
              <select
                id="lease-type"
                data-testid="leasing.add-lease.select.lease-type"
                value={leaseType}
                onChange={(e) => handleLeaseTypeChange(e.target.value as LeaseType)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
              >
                <option value="Fixed">Fixed</option>
                <option value="Fixed w/rollover">Fixed w/rollover</option>
                <option value="At will">At will</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="lease-cycle"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Rent cycle
              </label>
              <select
                id="lease-cycle"
                value={rentCycle}
                onChange={(e) => setRentCycle(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
              >
                <option value="Monthly">Monthly</option>
                <option value="Weekly">Weekly</option>
                <option value="Bi-weekly">Bi-weekly</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="lease-start"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Start date *
              </label>
              <input
                id="lease-start"
                type="text"
                data-testid="leasing.add-lease.input.start-date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                placeholder="MM/DD/YYYY"
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] px-3 text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="lease-end"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                End date {leaseType === 'At will' ? '(disabled for At-will)' : '*'}
              </label>
              <input
                id="lease-end"
                type="text"
                data-testid="leasing.add-lease.input.end-date"
                value={endDate}
                disabled={leaseType === 'At will'}
                onChange={(e) => setEndDate(e.target.value)}
                placeholder={leaseType === 'At will' ? 'At will' : 'MM/DD/YYYY'}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] px-3 text-[13px] disabled:bg-[#f1f4f7] disabled:text-[#8a96a3]"
              />
            </div>
          </div>
        </section>

        {/* Tenants & Applicants section (matching 20-draft-review.png green-bordered card with orange-ringed avatar) */}
        <section className="border-b border-[#eceff2] pb-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-medium text-[#22292f]">Tenants</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                data-testid="leasing.add-lease.action.create-applicants"
                onClick={() => {
                  setShowCreateApplicant(true);
                  setShowAddTenant(false);
                }}
              >
                <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                Create applicants
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                data-testid="leasing.add-lease.action.add-tenant"
                onClick={() => {
                  setShowAddTenant(true);
                  setShowCreateApplicant(false);
                }}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add tenant
              </Button>
            </div>
          </div>

          <div className="mb-4 max-w-[460px]">
            <label
              htmlFor="lease-existing-picker"
              className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Choose existing tenant or applicant
            </label>
            <select
              id="lease-existing-picker"
              data-testid="leasing.add-lease.select.existing-participant"
              value={pickerSelection}
              onChange={(e) => handleChooseExisting(e.target.value)}
              className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
            >
              <option value="">Choose existing tenant or applicant...</option>
              <optgroup label="Applicants">
                {applicants.map((a) => (
                  <option key={a.id} value={`applicant:${a.id}`}>
                    {a.firstName} {a.lastName}
                    {a.email ? ` — ${a.email}` : ''} ({a.decisionStatus})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Tenants">
                {tenants.map((t) => (
                  <option key={t.id} value={`tenant:${t.id}`}>
                    {t.name}
                    {t.email ? ` — ${t.email}` : ''}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Contact-free Create applicants -> Continue sub-panel (PR #12) */}
          {showCreateApplicant && (
            <div
              data-testid="leasing.add-lease.create-applicant-panel"
              className="mb-4 rounded-[4px] border border-[#66b376] bg-[#f7fcf8] p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="text-[13.5px] font-semibold text-[#22292f]">
                  Create applicant (contact-free allowed)
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateApplicant(false)}
                  className="text-[#7a8793] hover:text-[#22292f]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="First name *"
                  data-testid="leasing.add-lease.create-applicant.first-name"
                  value={newAppFirstName}
                  onChange={(e) => setNewAppFirstName(e.target.value)}
                  className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
                />
                <input
                  type="text"
                  placeholder="Last name *"
                  data-testid="leasing.add-lease.create-applicant.last-name"
                  value={newAppLastName}
                  onChange={(e) => setNewAppLastName(e.target.value)}
                  className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  data-testid="leasing.add-lease.create-applicant.email"
                  value={newAppEmail}
                  onChange={(e) => setNewAppEmail(e.target.value)}
                  className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
                />
                <input
                  type="text"
                  placeholder="Phone (optional)"
                  data-testid="leasing.add-lease.create-applicant.phone"
                  value={newAppPhone}
                  onChange={(e) => setNewAppPhone(e.target.value)}
                  className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
                />
              </div>
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowCreateApplicant(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  data-testid="leasing.add-lease.create-applicant.continue"
                  onClick={handleCreateApplicantContinue}
                >
                  Continue
                </Button>
              </div>
            </div>
          )}

          {/* Quick Add Tenant sub-panel */}
          {showAddTenant && (
            <div
              data-testid="leasing.add-lease.add-tenant-panel"
              className="mb-4 rounded-[4px] border border-[#cfd7de] bg-[#fafbfc] p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="text-[13.5px] font-semibold text-[#22292f]">Add new tenant</div>
                <button
                  type="button"
                  onClick={() => setShowAddTenant(false)}
                  className="text-[#7a8793] hover:text-[#22292f]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Full name *"
                  data-testid="leasing.add-lease.add-tenant.name"
                  value={newTenantName}
                  onChange={(e) => setNewTenantName(e.target.value)}
                  className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={newTenantEmail}
                  onChange={(e) => setNewTenantEmail(e.target.value)}
                  className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
                />
                <input
                  type="text"
                  placeholder="Phone (optional)"
                  value={newTenantPhone}
                  onChange={(e) => setNewTenantPhone(e.target.value)}
                  className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
                />
              </div>
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAddTenant(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  data-testid="leasing.add-lease.add-tenant.save"
                  onClick={handleAddQuickTenant}
                >
                  Add tenant
                </Button>
              </div>
            </div>
          )}

          {/* Selected participants list — green-bordered Buildium card with orange-ringed avatar */}
          {participants.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-[#cfd7de] bg-[#fafbfc] px-4 py-5 text-center text-[13px] text-[#6d7a86]">
              No tenants or applicants attached yet. Choose an existing person above or click{' '}
              <strong>Create applicants</strong>.
            </div>
          ) : (
            <div className="space-y-2.5">
              {participants.map((p) => (
                <div
                  key={`${p.kind}-${p.id}`}
                  data-testid={`leasing.add-lease.participant.${p.id}`}
                  className="flex items-center justify-between rounded-[4px] border border-[#66b376] border-l-[4px] bg-white px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#f2994a] bg-[#fff8f1] text-[13px] font-semibold text-[#c26a1b]">
                      {getInitials(p.name)}
                    </div>
                    <div>
                      <div className="text-[14px] font-medium text-[#22292f]">{p.name}</div>
                      <div className="text-[12px] text-[#5c6873]">
                        {p.kind === 'applicant' ? 'Applicant' : 'Tenant'}
                        {p.email ? ` · ${p.email}` : ' · No email on file'}
                        {p.phone ? ` · ${p.phone}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${p.name}`}
                    onClick={() =>
                      setParticipants((prev) =>
                        prev.filter((item) => !(item.kind === p.kind && item.id === p.id))
                      )
                    }
                    className="rounded p-1.5 text-[#7a8793] hover:bg-[#fdf2f1] hover:text-[#b33227]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Charges & Move-in charges */}
        <section className="border-b border-[#eceff2] pb-5">
          <h2 className="mb-4 text-[16px] font-medium text-[#22292f]">
            Charges &amp; Move-in charges
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lease-rent"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Recurring rent amount ($) *
              </label>
              <input
                id="lease-rent"
                type="number"
                step="0.01"
                min="0"
                data-testid="leasing.add-lease.input.rent"
                value={rentAmount}
                onChange={(e) => setRentAmount(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] px-3 text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="lease-deposit"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Security deposit ($)
              </label>
              <input
                id="lease-deposit"
                type="number"
                step="0.01"
                min="0"
                data-testid="leasing.add-lease.input.deposit"
                value={securityDeposit}
                onChange={(e) => setSecurityDeposit(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] px-3 text-[13px]"
              />
            </div>
          </div>

          {/* Exact PR #12 Buildium Applicant Center welcome-email notice shown when Unsigned */}
          {isUnsigned && (
            <div
              data-testid="leasing.add-lease.applicant-center-notice"
              className="mt-4 flex items-start gap-2.5 rounded-[3px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-3 text-[12.5px] text-[#284b68]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2d72b8]" />
              <div>
                <strong>Applicant Center welcome email notice:</strong> If move-in charges are
                added to a draft lease, applicants with an email address on file receive an
                Applicant Center welcome email to view and pay move-in charges online. Saving a
                plain unsigned draft lease without sending eSignature keeps execution status as{' '}
                <strong>Not executed</strong> and eSignature status as <strong>Not sent</strong>.
              </div>
            </div>
          )}

          <div className="mt-4">
            <label
              htmlFor="lease-memo"
              className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Lease notes / memo
            </label>
            <textarea
              id="lease-memo"
              rows={2}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="Optional training notes for this lease..."
              className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2 text-[13px]"
            />
          </div>
        </section>

        {/* Action footer */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="submit"
              variant="primary"
              data-testid="leasing.add-lease.action.save"
            >
              Save
            </Button>
            {isUnsigned && (
              <Button
                type="button"
                variant="secondary"
                data-testid="leasing.add-lease.action.save-prepare-esign"
                onClick={() => setESignNoticeOpen(true)}
              >
                Save and prepare eSignature
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                navigate(isUnsigned ? '/leasing/draft-leases' : '/rentals/rent-roll')
              }
            >
              Cancel
            </Button>
          </div>
        </div>
      </form>

      {/* Safe training boundary modal for Save and prepare eSignature (PR #12) */}
      {eSignNoticeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="eSignature training boundary"
          data-testid="leasing.add-lease.esign-boundary-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="w-full max-w-[480px] rounded-[4px] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <h3 className="text-[16px] font-semibold text-[#22292f]">
                External eSignature delivery disabled
              </h3>
              <button
                type="button"
                aria-label="Close eSignature notice"
                onClick={() => setESignNoticeOpen(false)}
                className="text-[#7a8793] hover:text-[#22292f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 px-5 py-4 text-[13px] text-[#3d4852]">
              <p>
                Preparing and dispatching external eSignature envelopes is disabled in this
                independent offline staff training simulator so no live signature requests or
                emails are transmitted.
              </p>
              <p>
                Use <strong>Save</strong> to store the unsigned draft lease locally with{' '}
                <strong>eSignature status: Not sent</strong> and{' '}
                <strong>Execution: Not executed</strong>.
              </p>
            </div>
            <div className="flex justify-end border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button
                type="button"
                variant="primary"
                data-testid="leasing.add-lease.esign-boundary.close"
                onClick={() => setESignNoticeOpen(false)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
