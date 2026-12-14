import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PropertyDetailChrome } from '../../components/domain/rentals/PropertyDetailChrome';
import { Button } from '../../components/primitives/Button';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import { buildFullUnitAddress, buildUnitStreetAddress } from '../../utils/leasingLifecycle';

export const AddUnitPage: React.FC = () => {
  const { propertyId = '' } = useParams<{ propertyId: string }>();
  const navigate = useNavigate();

  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const addUnit = useAppStore((s) => s.addUnit);

  const property = useMemo(
    () => properties.find((p) => p.id === propertyId),
    [properties, propertyId]
  );

  const propertyUnits = useMemo(
    () => units.filter((u) => u.propertyId === propertyId),
    [units, propertyId]
  );

  const [unitNumber, setUnitNumber] = useState('');
  const [marketRent, setMarketRent] = useState('');
  const [squareFeet, setSquareFeet] = useState('');
  const [bedrooms, setBedrooms] = useState('1 Bed');
  const [bathrooms, setBathrooms] = useState('1 Bath');
  const [listingDescription, setListingDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!property) {
    return <PlaceholderPage title="Property not found" />;
  }

  const baseStreet = property.streetAddress ?? property.address?.split(',')[0] ?? '';
  const computedStreet = unitNumber.trim()
    ? buildUnitStreetAddress(baseStreet, unitNumber)
    : baseStreet;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = unitNumber.trim();
    if (!label) {
      setError('Unit number is required.');
      return;
    }
    if (propertyUnits.some((u) => u.label.toLowerCase() === label.toLowerCase())) {
      setError(`Unit "${label}" already exists on ${property.name}.`);
      return;
    }

    const newUnitId = `unit-${Date.now()}`;
    addUnit({
      id: newUnitId,
      label,
      bedrooms: bedrooms || undefined,
      bathrooms: bathrooms || undefined,
      bedBath: `${bedrooms || '-'} / ${bathrooms || '-'}`,
      squareFeet: squareFeet.trim() ? Number.parseInt(squareFeet, 10) || null : null,
      streetAddress: buildUnitStreetAddress(baseStreet, label),
      address: buildFullUnitAddress(property, label),
      occupancyStatus: 'Vacant',
      listingStatus: 'Unlisted',
      listingRent: null,
      listingDescription: listingDescription.trim(),
      marketRent: Number.parseFloat(marketRent) || 0,
      propertyId: property.id,
    });

    navigate(`/rentals/properties/${property.id}/units/${newUnitId}`);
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
      <div data-testid="rentals.add-unit.page" className="max-w-[760px]">
        <h2 className="mb-4 text-[18px] font-medium text-[#22292f]">Add unit</h2>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
        >
          {error && (
            <div
              role="alert"
              data-testid="rentals.add-unit.error"
              className="rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-3.5 py-2.5 text-[13px] text-[#a32c22]"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="add-unit-number"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Unit number *
              </label>
              <input
                id="add-unit-number"
                type="text"
                data-testid="rentals.add-unit.input.number"
                value={unitNumber}
                onChange={(e) => {
                  setUnitNumber(e.target.value);
                  setError(null);
                }}
                placeholder="e.g., 2"
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] px-3 text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="add-unit-market-rent"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Market rent ($)
              </label>
              <input
                id="add-unit-market-rent"
                type="number"
                min="0"
                step="0.01"
                data-testid="rentals.add-unit.input.market-rent"
                value={marketRent}
                onChange={(e) => setMarketRent(e.target.value)}
                placeholder="1150.00"
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] px-3 text-[13px]"
              />
            </div>
          </div>

          {/* Live auto-appended street address preview (Lesson 14: entering 2 -> "<street> - 2") */}
          <div>
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
              Unit street address (auto-appended)
            </label>
            <input
              type="text"
              readOnly
              data-testid="rentals.add-unit.input.street-preview"
              value={computedStreet}
              className="h-[36px] w-full rounded-[3px] border border-[#e2e7ec] bg-[#f7f9fa] px-3 text-[13px] text-[#3f4b56]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="add-unit-sqft"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Size (sq ft)
              </label>
              <input
                id="add-unit-sqft"
                type="number"
                min="0"
                data-testid="rentals.add-unit.input.sqft"
                value={squareFeet}
                onChange={(e) => setSquareFeet(e.target.value)}
                placeholder="650"
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] px-3 text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="add-unit-beds"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Bedrooms
              </label>
              <select
                id="add-unit-beds"
                data-testid="rentals.add-unit.select.bedrooms"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
              >
                <option value="">Not set</option>
                <option value="Studio">Studio</option>
                <option value="1 Bed">1 Bed</option>
                <option value="2 Bed">2 Bed</option>
                <option value="3 Bed">3 Bed</option>
                <option value="4+ Bed">4+ Bed</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="add-unit-baths"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Bathrooms
              </label>
              <select
                id="add-unit-baths"
                data-testid="rentals.add-unit.select.bathrooms"
                value={bathrooms}
                onChange={(e) => setBathrooms(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
              >
                <option value="">Not set</option>
                <option value="1 Bath">1 Bath</option>
                <option value="1.5 Bath">1.5 Bath</option>
                <option value="2 Bath">2 Bath</option>
                <option value="2.5+ Bath">2.5+ Bath</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="add-unit-desc"
              className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Description
            </label>
            <textarea
              id="add-unit-desc"
              rows={3}
              data-testid="rentals.add-unit.input.description"
              value={listingDescription}
              onChange={(e) => setListingDescription(e.target.value)}
              placeholder="Optional unit-level description..."
              className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2 text-[13px]"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <Button variant="primary" type="submit" data-testid="rentals.add-unit.action.save">
              Create unit
            </Button>
            <Button
              variant="secondary"
              type="button"
              onClick={() => navigate(`/rentals/properties/${property.id}/units`)}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </PropertyDetailChrome>
  );
};
