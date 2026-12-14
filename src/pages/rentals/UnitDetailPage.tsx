import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';
import { PropertyDetailChrome } from '../../components/domain/rentals/PropertyDetailChrome';
import { Button } from '../../components/primitives/Button';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import { formatCurrency } from '../../utils/formatters';
import { computeCurrentBalance } from '../../utils/ledger';
import { resolveLeaseParticipantNames } from '../../utils/leasingLifecycle';

export const UnitDetailPage: React.FC = () => {
  const { propertyId = '', unitId = '' } = useParams<{
    propertyId: string;
    unitId: string;
  }>();
  const navigate = useNavigate();

  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const tenants = useAppStore((s) => s.tenants);
  const applicants = useAppStore((s) => s.applicants);
  const propertyNotes = useAppStore((s) => s.propertyNotes);
  const tasks = useAppStore((s) => s.tasks);
  const workOrders = useAppStore((s) => s.workOrders);
  const updateUnit = useAppStore((s) => s.updateUnit);
  const addPropertyNote = useAppStore((s) => s.addPropertyNote);

  const property = useMemo(
    () => properties.find((p) => p.id === propertyId),
    [properties, propertyId]
  );
  const propertyUnits = useMemo(
    () => units.filter((u) => u.propertyId === propertyId),
    [units, propertyId]
  );
  const unit = useMemo(
    () => units.find((u) => u.id === unitId && u.propertyId === propertyId),
    [units, unitId, propertyId]
  );

  // Coexisting Active + Draft + Future + Past leases on this unit (PR #14 exact behavior)
  const unitLeases = useMemo(
    () => leases.filter((l) => l.unitId === unitId),
    [leases, unitId]
  );
  const activeLease = useMemo(
    () => unitLeases.find((l) => l.status === 'Active'),
    [unitLeases]
  );
  const unitApplicants = useMemo(
    () => applicants.filter((a) => a.unitId === unitId),
    [applicants, unitId]
  );
  const unitNotes = useMemo(
    () => propertyNotes.filter((n) => n.unitId === unitId),
    [propertyNotes, unitId]
  );
  const unitTasks = useMemo(
    () => tasks.filter((t) => t.propertyId === propertyId && t.unitId === unitId),
    [tasks, propertyId, unitId]
  );
  const unitWorkOrders = useMemo(
    () => workOrders.filter((w) => w.propertyId === propertyId && w.unitId === unitId),
    [workOrders, propertyId, unitId]
  );

  // Inline green-accent Unit Listing Information editor (independent from Property description!)
  const [editingListing, setEditingListing] = useState(false);
  const [editMarketRent, setEditMarketRent] = useState('');
  const [editSqft, setEditSqft] = useState('');
  const [editBeds, setEditBeds] = useState('');
  const [editBaths, setEditBaths] = useState('');
  const [editDesc, setEditDesc] = useState('');

  // Quick note input
  const [noteBody, setNoteBody] = useState('');

  if (!property || !unit) {
    return <PlaceholderPage title="Unit not found" />;
  }

  const isOccupied = (unit.occupancyStatus ?? 'Vacant') === 'Occupied';
  const activeBalance = activeLease ? computeCurrentBalance(activeLease.ledgerEntries) : 0;

  const startEditingListing = () => {
    setEditMarketRent(unit.marketRent != null ? String(unit.marketRent) : '');
    setEditSqft(unit.squareFeet ? String(unit.squareFeet) : '');
    setEditBeds(unit.bedrooms ?? '');
    setEditBaths(unit.bathrooms ?? '');
    setEditDesc(unit.listingDescription ?? '');
    setEditingListing(true);
  };

  const handleSaveUnitListing = (e: React.FormEvent) => {
    e.preventDefault();
    const beds = editBeds.trim();
    const baths = editBaths.trim();
    const parsedMarketRent = editMarketRent.trim() ? Number.parseFloat(editMarketRent) : null;
    updateUnit(unit.id, {
      marketRent: parsedMarketRent !== null && Number.isFinite(parsedMarketRent) ? parsedMarketRent : null,
      squareFeet: editSqft.trim() ? Number.parseInt(editSqft, 10) || null : null,
      bedrooms: beds || undefined,
      bathrooms: baths || undefined,
      bedBath: `${beds || '-'} / ${baths || '-'}`,
      listingDescription: editDesc.trim(),
    });
    setEditingListing(false);
  };

  const handleAddUnitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim()) return;
    addPropertyNote({
      id: `unote-${Date.now()}`,
      propertyId: property.id,
      unitId: unit.id,
      body: noteBody.trim(),
      author: 'Training Staff',
      createdAt: '12/13/2026',
    });
    setNoteBody('');
  };

  return (
    <PropertyDetailChrome
      property={property}
      unitCount={propertyUnits.length}
      activeTab="units"
      onSelectTab={(tab) => {
        if (tab === 'units') navigate(`/rentals/properties/${property.id}/units`);
        else navigate(`/rentals/properties/${property.id}`);
      }}
    >
      <div data-testid={`rentals.unit-detail.page.${unit.id}`} className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(`/rentals/properties/${property.id}/units`)}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#2974a6] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Units</span>
        </button>

        {/* Unit header + status row matching 06-unit-saved.png & 07-occupied-unit.png */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-[56px] w-[72px] items-center justify-center rounded-[4px] border border-[#dce1e6] bg-[#f4f6f8] text-[#8a97a4]">
              <Home className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2
                  data-testid="rentals.unit-detail.title"
                  className="text-[20px] font-normal text-[#22292f]"
                >
                  Unit {unit.label}
                </h2>
                <StatusBadge
                  variant={isOccupied ? 'success' : 'neutral'}
                  testId="rentals.unit-detail.occupancy-badge"
                >
                  {isOccupied ? 'Occupied' : 'Vacant'}
                </StatusBadge>
              </div>
              <div
                data-testid="rentals.unit-detail.address"
                className="mt-0.5 text-[12.5px] text-[#5c6873]"
              >
                {unit.address || property.address}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              data-testid="rentals.unit-detail.action.listing-details"
              onClick={() => navigate(`/leasing/listings/${unit.id}`)}
            >
              Listing details
            </Button>
            <Button
              variant="primary"
              data-testid="rentals.unit-detail.action.add-lease"
              onClick={() =>
                navigate(`/leasing/draft-leases/add?propertyId=${property.id}&unitId=${unit.id}`)
              }
            >
              Add lease
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-5 lg:col-span-7">
            {/* Unit-level Listing information with inline green-accent editor (Lesson 14) */}
            <section
              className={`rounded-[4px] border bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)] ${
                editingListing ? 'border-l-[3px] border-[#dce1e6] border-l-[#66b376]' : 'border-[#dce1e6]'
              }`}
            >
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h3 className="text-[16px] font-medium text-[#22292f]">Listing information</h3>
                {!editingListing && (
                  <button
                    type="button"
                    data-testid="rentals.unit-detail.listing.edit"
                    onClick={startEditingListing}
                    className="text-[13px] font-medium text-[#2974a6] hover:underline"
                  >
                    Edit
                  </button>
                )}
              </div>

              {editingListing ? (
                <form
                  onSubmit={handleSaveUnitListing}
                  data-testid="rentals.unit-detail.listing.form"
                  className="mt-4 space-y-3.5 text-[13px]"
                >
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[#5c6873] uppercase">
                        Market rent
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        data-testid="rentals.unit-detail.listing.input.market-rent"
                        value={editMarketRent}
                        onChange={(e) => setEditMarketRent(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-2.5"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[#5c6873] uppercase">
                        Size (sq ft)
                      </label>
                      <input
                        type="number"
                        data-testid="rentals.unit-detail.listing.input.sqft"
                        value={editSqft}
                        onChange={(e) => setEditSqft(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-2.5"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[#5c6873] uppercase">
                        Bedrooms
                      </label>
                      <select
                        data-testid="rentals.unit-detail.listing.select.bedrooms"
                        value={editBeds}
                        onChange={(e) => setEditBeds(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2"
                      >
                        <option value="">-</option>
                        <option value="Studio">Studio</option>
                        <option value="1 Bed">1 Bed</option>
                        <option value="2 Bed">2 Bed</option>
                        <option value="3 Bed">3 Bed</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[#5c6873] uppercase">
                        Bathrooms
                      </label>
                      <select
                        data-testid="rentals.unit-detail.listing.select.bathrooms"
                        value={editBaths}
                        onChange={(e) => setEditBaths(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2"
                      >
                        <option value="">-</option>
                        <option value="1 Bath">1 Bath</option>
                        <option value="1.5 Bath">1.5 Bath</option>
                        <option value="2 Bath">2 Bath</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-[#5c6873] uppercase">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      data-testid="rentals.unit-detail.listing.input.description"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Unit-level listing description (saved independently of property description)..."
                      className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Button
                      variant="primary"
                      type="submit"
                      data-testid="rentals.unit-detail.listing.action.save"
                    >
                      Save
                    </Button>
                    <Button
                      variant="secondary"
                      type="button"
                      onClick={() => setEditingListing(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-[13px] sm:grid-cols-4">
                  <div>
                    <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                      Market rent
                    </dt>
                    <dd
                      data-testid="rentals.unit-detail.listing.market-rent"
                      className="mt-1 font-medium text-[#22292f]"
                    >
                      {unit.marketRent !== null && unit.marketRent !== undefined
                        ? formatCurrency(unit.marketRent)
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                      Size
                    </dt>
                    <dd className="mt-1 text-[#22292f]">
                      {unit.squareFeet ? `${unit.squareFeet} sq ft` : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                      Bedrooms
                    </dt>
                    <dd className="mt-1 text-[#22292f]">{unit.bedrooms || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                      Bathrooms
                    </dt>
                    <dd className="mt-1 text-[#22292f]">{unit.bathrooms || '—'}</dd>
                  </div>
                  <div className="col-span-2 sm:col-span-4">
                    <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                      Description
                    </dt>
                    <dd
                      data-testid="rentals.unit-detail.listing.description"
                      className="mt-1 text-[#22292f]"
                    >
                      {unit.listingDescription || 'No unit listing description entered.'}
                    </dd>
                  </div>
                </dl>
              )}
            </section>

            {/* Unit Leases table showing coexisting Active and Draft leases (PR #14 exact behavior) */}
            <section
              data-testid="rentals.unit-detail.leases-section"
              className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
            >
              <div className="flex items-center justify-between border-b border-[#e5eaee] px-5 py-3">
                <h3 className="text-[16px] font-medium text-[#22292f]">
                  Leases ({unitLeases.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/leasing/draft-leases/add?propertyId=${property.id}&unitId=${unit.id}`)
                  }
                  className="text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Add lease
                </button>
              </div>
              {unitLeases.length === 0 ? (
                <p className="px-5 py-6 text-[13px] text-[#6d7a87]">
                  No leases associated with Unit {unit.label} yet.
                </p>
              ) : (
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                      <th className="px-5 py-2.5">STATUS</th>
                      <th className="px-3 py-2.5">START - END</th>
                      <th className="px-3 py-2.5">TENANT</th>
                      <th className="px-3 py-2.5">TYPE</th>
                      <th className="px-5 py-2.5 text-right">RENT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unitLeases.map((lease) => {
                      const leaseParticipants = resolveLeaseParticipantNames(
                        lease,
                        tenants,
                        applicants
                      ).join(', ');
                      return (
                        <tr
                          key={lease.id}
                          data-testid={`rentals.unit-detail.lease-row.${lease.id}`}
                          onClick={() => navigate(`/rentals/leases/${lease.id}`)}
                          className="cursor-pointer border-b border-[#ebeff2] hover:bg-[#fafbfc]"
                        >
                          <td className="px-5 py-3">
                            <StatusBadge
                              variant={
                                lease.status === 'Active'
                                  ? 'success'
                                  : lease.status === 'Draft'
                                    ? 'warning'
                                    : 'neutral'
                              }
                            >
                              {lease.status === 'Draft' ? 'Draft lease' : lease.status}
                            </StatusBadge>
                          </td>
                          <td className="px-3 py-3 font-medium text-[#2974a6]">
                            {lease.startDate} - {lease.endDate || 'At will'}
                          </td>
                          <td className="px-3 py-3 text-[#22292f]">{leaseParticipants || '—'}</td>
                          <td className="px-3 py-3 text-[#5c6873]">{lease.leaseType}</td>
                          <td className="px-5 py-3 text-right font-medium text-[#22292f]">
                            {lease.rentAmount !== null
                              ? formatCurrency(lease.rentAmount)
                              : 'Unknown'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </section>

            {/* Recent notes */}
            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <h3 className="border-b border-[#e5eaee] pb-2.5 text-[16px] font-medium text-[#22292f]">
                Recent notes
              </h3>
              <form onSubmit={handleAddUnitNote} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Add a unit note..."
                  className="h-[34px] flex-1 rounded-[3px] border border-[#cfd7de] px-3 text-[13px]"
                />
                <Button variant="secondary" type="submit">
                  Add note
                </Button>
              </form>
              {unitNotes.length > 0 && (
                <ul className="mt-3 divide-y divide-[#ebeff2] text-[13px]">
                  {unitNotes.map((n) => (
                    <li key={n.id} className="py-2 text-[#22292f]">
                      <div>{n.body}</div>
                      <div className="text-[11px] text-[#6d7a87]">{n.createdAt}</div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right Column: Vacant vs Occupied card matching 06-unit-saved.png & 07-occupied-unit.png */}
          <div className="space-y-5 lg:col-span-5">
            {isOccupied && activeLease ? (
              <section
                data-testid="rentals.unit-detail.occupied-financial-card"
                className="rounded-[4px] border border-[#cde0ee] bg-[#eef6fb] p-5"
              >
                <h3 className="border-b border-[#d4e4f0] pb-2.5 text-[15px] font-medium text-[#1e3547]">
                  Active lease financials
                </h3>
                <dl className="mt-3.5 space-y-2.5 text-[13px]">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#3f5363]">Balance</dt>
                    <dd className="font-semibold text-[#1e3547]">
                      {formatCurrency(activeBalance)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#3f5363]">Prepayments</dt>
                    <dd className="text-[#3f5363]">$0.00</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#3f5363]">Deposits held</dt>
                    <dd className="text-[#3f5363]">
                      {formatCurrency(activeLease.securityDeposit ?? 0)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#3f5363]">Rent</dt>
                    <dd className="font-medium text-[#1e3547]">
                      {activeLease.rentAmount !== null
                        ? formatCurrency(activeLease.rentAmount)
                        : 'Unknown'}
                    </dd>
                  </div>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    onClick={() =>
                      navigate(`/rentals/leases/${activeLease.id}/financials/payments/new`)
                    }
                  >
                    Receive payment
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      navigate(`/rentals/leases/${activeLease.id}/financials/ledger`)
                    }
                  >
                    Lease ledger
                  </Button>
                </div>
              </section>
            ) : (
              <section
                data-testid="rentals.unit-detail.vacant-applications-card"
                className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
              >
                <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                  <h3 className="text-[16px] font-medium text-[#22292f]">Rental applications</h3>
                  <Button
                    variant="secondary"
                    data-testid="rentals.unit-detail.action.create-applicant"
                    onClick={() =>
                      navigate(`/leasing/applicants?create=1&propertyId=${property.id}&unitId=${unit.id}`)
                    }
                  >
                    Create applicant
                  </Button>
                </div>
                {unitApplicants.length === 0 ? (
                  <p className="mt-3 text-[13px] text-[#6d7a87]">
                    No rental applications for Unit {unit.label} yet.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#ebeff2] text-[13px]">
                    {unitApplicants.map((app) => (
                      <li key={app.id} className="flex items-center justify-between py-2.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/leasing/applicants/${app.id}`)}
                          className="font-medium text-[#2974a6] hover:underline"
                        >
                          {app.name}
                        </button>
                        <StatusBadge
                          variant={app.decisionStatus === 'Approved' ? 'success' : 'neutral'}
                        >
                          {app.decisionStatus}
                        </StatusBadge>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Listing status card */}
            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h3 className="text-[16px] font-medium text-[#22292f]">Listing status</h3>
                <StatusBadge variant={unit.listingStatus === 'Listed' ? 'success' : 'neutral'}>
                  {unit.listingStatus ?? 'Unlisted'}
                </StatusBadge>
              </div>
              <p className="mt-3 text-[13px] text-[#5c6873]">
                {unit.listingStatus === 'Listed'
                  ? 'This unit is marked as Listed in the local training sandbox.'
                  : 'This unit is currently Unlisted. Edit listing details without publishing to syndication.'}
              </p>
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => navigate(`/leasing/listings/${unit.id}`)}
                  className="text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Open listing details
                </button>
              </div>
            </section>

            {/* Tasks & Work Orders card (Phase 5) */}
            <section
              data-testid="rentals.unit-detail.tasks-card"
              className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
            >
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h3 className="text-[16px] font-medium text-[#22292f]">
                  Tasks & Work orders ({unitTasks.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/tasks/add/to-do?propertyId=${property.id}&unitId=${unit.id}`)
                  }
                  className="text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Add task
                </button>
              </div>
              {unitTasks.length === 0 ? (
                <p className="mt-3 text-[13px] text-[#6d7a87]">
                  No tasks or work orders recorded for Unit {unit.label} yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[#ebeff2] text-[13px]">
                  {unitTasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/tasks/${t.id}`)}
                        className="truncate text-left font-medium text-[#2974a6] hover:underline"
                      >
                        {t.subject}
                      </button>
                      <StatusBadge
                        variant={
                          t.status === 'Completed' || t.status === 'Closed' ? 'success' : 'neutral'
                        }
                      >
                        {t.status}
                      </StatusBadge>
                    </li>
                  ))}
                </ul>
              )}
              {unitWorkOrders.length > 0 && (
                <div className="mt-3 border-t border-[#ebeff2] pt-2.5 text-[12px] text-[#5c6873]">
                  Linked work orders:{' '}
                  {unitWorkOrders.map((wo, idx) => (
                    <React.Fragment key={wo.id}>
                      {idx > 0 ? ', ' : ''}
                      <button
                        type="button"
                        onClick={() => navigate(`/maintenance/work-orders/${wo.id}`)}
                        className="font-medium text-[#2974a6] hover:underline"
                      >
                        {wo.trainingReference || wo.id}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </PropertyDetailChrome>
  );
};
