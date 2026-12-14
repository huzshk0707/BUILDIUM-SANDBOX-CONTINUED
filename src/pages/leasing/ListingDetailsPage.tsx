import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldAlert, X } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import { formatCurrency } from '../../utils/formatters';

export const ListingDetailsPage: React.FC = () => {
  const { unitId = '' } = useParams<{ unitId: string }>();
  const navigate = useNavigate();

  const units = useAppStore((s) => s.units);
  const properties = useAppStore((s) => s.properties);
  const updateUnit = useAppStore((s) => s.updateUnit);

  const unit = useMemo(() => units.find((u) => u.id === unitId), [units, unitId]);
  const property = useMemo(
    () => properties.find((p) => p.id === unit?.propertyId),
    [properties, unit]
  );

  const [editing, setEditing] = useState(false);
  const [marketRent, setMarketRent] = useState('');
  const [listingRent, setListingRent] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [squareFeet, setSquareFeet] = useState('');
  const [description, setDescription] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [postBoundaryOpen, setPostBoundaryOpen] = useState(false);

  if (!unit || !property) {
    return <PlaceholderPage title="Listing unit not found" />;
  }

  const startEditing = () => {
    setMarketRent(unit.marketRent != null ? String(unit.marketRent) : '');
    setListingRent(unit.listingRent != null ? String(unit.listingRent) : '');
    setBedrooms(unit.bedrooms ?? '');
    setBathrooms(unit.bathrooms ?? '');
    setSquareFeet(unit.squareFeet != null ? String(unit.squareFeet) : '');
    setDescription(unit.listingDescription ?? '');
    setEditing(true);
    setSavedNotice(null);
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const beds = bedrooms.trim();
    const baths = bathrooms.trim();
    const parsedMarketRent = marketRent.trim() ? Number.parseFloat(marketRent) : null;
    updateUnit(unit.id, {
      marketRent:
        parsedMarketRent !== null && Number.isFinite(parsedMarketRent) ? parsedMarketRent : null,
      listingRent: listingRent.trim() ? Number.parseFloat(listingRent) || 0 : null,
      bedrooms: beds || undefined,
      bathrooms: baths || undefined,
      bedBath: `${beds || '-'} / ${baths || '-'}`,
      squareFeet: squareFeet.trim() ? Number.parseInt(squareFeet, 10) || null : null,
      listingDescription: description.trim(),
      // Lesson 11 invariant: saving Unit details NEVER auto-publishes the listing!
      listingStatus: unit.listingStatus ?? 'Unlisted',
    });
    setEditing(false);
    setSavedNotice(
      'Unit listing details saved. Listing status remains Unlisted until Post listing is explicitly confirmed.'
    );
  };

  return (
    <div data-testid={`leasing.listing-detail.page.${unit.id}`} className="space-y-4">
      <button
        type="button"
        onClick={() => navigate('/leasing/listings')}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#2974a6] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Listings</span>
      </button>

      <PageHeader
        title={`${property.name} - ${unit.label}`}
        titleTestId="leasing.listing-detail.title"
        subtitle={unit.address || property.address}
        actions={
          <>
            <StatusBadge
              variant={(unit.listingStatus ?? 'Unlisted') === 'Listed' ? 'success' : 'neutral'}
              testId="leasing.listing-detail.status-badge"
            >
              {unit.listingStatus ?? 'Unlisted'}
            </StatusBadge>
            <Button
              variant="primary"
              data-testid="leasing.listing-detail.action.post-listing"
              onClick={() => setPostBoundaryOpen(true)}
            >
              Post listing
            </Button>
          </>
        }
      />

      {savedNotice && (
        <div
          role="status"
          data-testid="leasing.listing-detail.saved-notice"
          className="rounded-[4px] border border-[#b9dfc1] bg-[#edf8ef] px-4 py-2.5 text-[13px] text-[#216734]"
        >
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_2px_rgba(16,38,56,0.04)] lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#e5eaee] pb-3">
            <h2 className="text-[16px] font-medium text-[#22292f]">Unit details</h2>
            {!editing && (
              <button
                type="button"
                data-testid="leasing.listing-detail.action.edit"
                onClick={startEditing}
                className="text-[13px] font-medium text-[#2974a6] hover:underline"
              >
                Edit
              </button>
            )}
          </div>

          {editing ? (
            <form
              onSubmit={handleSaveDetails}
              data-testid="leasing.listing-detail.form"
              className="mt-4 space-y-4 text-[13px]"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Market rent ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    data-testid="leasing.listing-detail.input.market-rent"
                    value={marketRent}
                    onChange={(e) => setMarketRent(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Listing rent ($) (optional override)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    data-testid="leasing.listing-detail.input.listing-rent"
                    value={listingRent}
                    onChange={(e) => setListingRent(e.target.value)}
                    placeholder="Same as market rent"
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Bedrooms
                  </label>
                  <select
                    data-testid="leasing.listing-detail.select.bedrooms"
                    value={bedrooms}
                    onChange={(e) => setBedrooms(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5"
                  >
                    <option value="">Not set</option>
                    <option value="Studio">Studio</option>
                    <option value="1 Bed">1 Bed</option>
                    <option value="2 Bed">2 Bed</option>
                    <option value="3 Bed">3 Bed</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Bathrooms
                  </label>
                  <select
                    data-testid="leasing.listing-detail.select.bathrooms"
                    value={bathrooms}
                    onChange={(e) => setBathrooms(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5"
                  >
                    <option value="">Not set</option>
                    <option value="1 Bath">1 Bath</option>
                    <option value="1.5 Bath">1.5 Bath</option>
                    <option value="2 Bath">2 Bath</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Square feet
                  </label>
                  <input
                    type="number"
                    data-testid="leasing.listing-detail.input.sqft"
                    value={squareFeet}
                    onChange={(e) => setSquareFeet(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Listing description
                </label>
                <textarea
                  rows={4}
                  data-testid="leasing.listing-detail.input.description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <Button
                  variant="primary"
                  type="submit"
                  data-testid="leasing.listing-detail.action.save"
                >
                  Save
                </Button>
                <Button variant="secondary" type="button" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 text-[13px] sm:grid-cols-3">
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">
                  Market rent
                </dt>
                <dd
                  data-testid="leasing.listing-detail.value.market-rent"
                  className="mt-1 font-medium text-[#22292f]"
                >
                  {unit.marketRent !== null && unit.marketRent !== undefined
                    ? formatCurrency(unit.marketRent)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">
                  Listing rent
                </dt>
                <dd className="mt-1 text-[#22292f]">
                  {unit.listingRent != null ? formatCurrency(unit.listingRent) : 'Uses market rent'}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">
                  Square feet
                </dt>
                <dd className="mt-1 text-[#22292f]">
                  {unit.squareFeet ? `${unit.squareFeet} sq ft` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">Bedrooms</dt>
                <dd className="mt-1 text-[#22292f]">{unit.bedrooms || '—'}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">Bathrooms</dt>
                <dd className="mt-1 text-[#22292f]">{unit.bathrooms || '—'}</dd>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">
                  Description
                </dt>
                <dd
                  data-testid="leasing.listing-detail.value.description"
                  className="mt-1 text-[#22292f]"
                >
                  {unit.listingDescription || 'No listing description entered.'}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)] lg:col-span-4">
          <h3 className="border-b border-[#e5eaee] pb-2.5 text-[15px] font-medium text-[#22292f]">
            Property & unit links
          </h3>
          <div className="mt-3.5 space-y-2.5 text-[13px]">
            <div>
              <button
                type="button"
                onClick={() => navigate(`/rentals/properties/${property.id}/units/${unit.id}`)}
                className="font-medium text-[#2974a6] hover:underline"
              >
                Open Unit {unit.label} detail
              </button>
            </div>
            <div>
              <button
                type="button"
                onClick={() => navigate(`/rentals/properties/${property.id}`)}
                className="font-medium text-[#2974a6] hover:underline"
              >
                Open {property.name} summary
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Safe Post Listing Training Boundary Modal (Lesson 11) */}
      {postBoundaryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Post listing training boundary"
          data-testid="leasing.listing-detail.post-boundary-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="w-full max-w-[480px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]">
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <div className="flex items-center gap-2 text-[16px] font-semibold text-[#22292f]">
                <ShieldAlert className="h-4 w-4 text-[#d48806]" />
                <span>External listing syndication disabled</span>
              </div>
              <button
                type="button"
                aria-label="Close post listing modal"
                onClick={() => setPostBoundaryOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 py-4 text-[13px] leading-relaxed text-[#22292f]">
              <p>
                Publishing listings to public marketing sites (Zillow, Apartments.com, Public Site)
                is disabled inside this independent training simulator.
              </p>
              <p className="mt-2 text-[#5c6873]">
                In Lesson 11, staff stop at <strong>Post listing</strong> after saving Unit details
                without publishing externally.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button
                variant="secondary"
                data-testid="leasing.listing-detail.post-boundary.close"
                onClick={() => setPostBoundaryOpen(false)}
              >
                Keep Unlisted
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
