import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { useAppStore } from '../../store/useAppStore';
import type { Property, Unit } from '../../types/domain';
import { buildFullUnitAddress, buildUnitStreetAddress } from '../../utils/leasingLifecycle';

interface DraftInitialUnit {
  id: string;
  label: string;
  bedrooms: string;
  bathrooms: string;
  marketRent: string;
}

export const AddPropertyPage: React.FC = () => {
  const navigate = useNavigate();
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const addPropertyWithInitialUnits = useAppStore((s) => s.addPropertyWithInitialUnits);

  const [propertySubType, setPropertySubType] =
    useState<Property['propertySubType']>('Multi-Family');
  const [propertyName, setPropertyName] = useState('');
  const [editingNameInline, setEditingNameInline] = useState(true);
  const [streetAddress, setStreetAddress] = useState('');
  const [city, setCity] = useState('Louisville');
  const [stateCode, setStateCode] = useState('KY');
  const [postalCode, setPostalCode] = useState('40202');
  const [ownerId, setOwnerId] = useState(rentalOwners[0]?.id ?? 'owner-packet-test');
  const [operatingAccountId, setOperatingAccountId] = useState('acct-trust');
  const [trustAccountId, setTrustAccountId] = useState('acct-trust');
  const [propertyReserve, setPropertyReserve] = useState('0.00');
  const [initialUnits, setInitialUnits] = useState<DraftInitialUnit[]>([
    { id: 'u1', label: '1', bedrooms: '1 Bed', bathrooms: '1 Bath', marketRent: '1150' },
  ]);
  const [error, setError] = useState<string | null>(null);

  const handleAddUnitRow = () => {
    const nextNum = initialUnits.length + 1;
    setInitialUnits((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}-${nextNum}`,
        label: String(nextNum),
        bedrooms: '1 Bed',
        bathrooms: '1 Bath',
        marketRent: '',
      },
    ]);
  };

  const handleRemoveUnitRow = (id: string) => {
    if (initialUnits.length <= 1) return;
    setInitialUnits((prev) => prev.filter((u) => u.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedStreet = streetAddress.trim();
    const trimmedName = propertyName.trim() || trimmedStreet;
    if (!trimmedName) {
      setError('Property name or street address is required.');
      return;
    }
    if (!trimmedStreet) {
      setError('Street address is required.');
      return;
    }
    const validUnits = initialUnits.filter((u) => u.label.trim().length > 0);
    if (validUnits.length === 0) {
      setError('At least one unit number is required.');
      return;
    }

    const owner = rentalOwners.find((o) => o.id === ownerId);
    const propId = `prop-${Date.now()}`;
    const fullAddress = `${trimmedStreet}, ${city.trim()}, ${stateCode.trim()} ${postalCode.trim()}`.replace(
      /,\s*,/g,
      ','
    );

    const newProp: Property = {
      id: propId,
      name: trimmedName,
      ownerName: owner?.name ?? 'Seeded test owner',
      ownerId: owner?.id,
      propertyType: `Residential - ${propertySubType}`,
      propertySubType,
      managerName: 'Training Staff Manager',
      streetAddress: trimmedStreet,
      city: city.trim(),
      state: stateCode.trim(),
      postalCode: postalCode.trim(),
      country: 'United States',
      address: fullAddress,
      yearBuilt: '',
      listingDescription: '',
      propertyReserve: Number.parseFloat(propertyReserve) || 0,
      isActive: true,
      defaultBankAccountId: operatingAccountId,
      operatingBankAccountId: operatingAccountId,
      depositTrustBankAccountId: trustAccountId,
    };

    const createdUnits: Unit[] = validUnits.map((u, idx) => {
      const label = u.label.trim();
      const bed = u.bedrooms || '-';
      const bath = u.bathrooms || '-';
      return {
        id: `unit-${Date.now()}-${idx + 1}`,
        label,
        bedrooms: u.bedrooms || undefined,
        bathrooms: u.bathrooms || undefined,
        bedBath: `${bed} / ${bath}`,
        streetAddress: buildUnitStreetAddress(trimmedStreet, label),
        address: buildFullUnitAddress(newProp, label),
        occupancyStatus: 'Vacant',
        listingStatus: 'Unlisted',
        listingRent: null,
        listingDescription: '',
        marketRent: Number.parseFloat(u.marketRent) || 0,
        propertyId: propId,
      };
    });

    addPropertyWithInitialUnits(newProp, createdUnits);
    navigate(`/rentals/properties/${propId}`);
  };

  return (
    <div data-testid="rentals.add-property.page" className="mx-auto max-w-[920px]">
      <PageHeader
        title="Add property"
        titleTestId="rentals.add-property.header.title"
        subtitle="Create a new residential or commercial rental property in the training sandbox"
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div
            role="alert"
            data-testid="rentals.add-property.error"
            className="rounded-[4px] border border-[#f0c2be] bg-[#fdf2f1] px-4 py-3 text-[13px] text-[#a32c22]"
          >
            {error}
          </div>
        )}

        {/* Section 1: Property Type & Name */}
        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
          <h2 className="border-b border-[#e5eaee] pb-3 text-[16px] font-medium text-[#22292f]">
            What type of property is this?
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="add-prop-subtype"
                className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Property sub-type *
              </label>
              <select
                id="add-prop-subtype"
                data-testid="rentals.add-property.select.subtype"
                value={propertySubType}
                onChange={(e) =>
                  setPropertySubType(e.target.value as Property['propertySubType'])
                }
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="Multi-Family">Residential - Multi-Family</option>
                <option value="Single-Family">Residential - Single-Family</option>
                <option value="Condo/Townhome">Residential - Condo/Townhome</option>
                <option value="Commercial">Commercial</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="add-prop-name"
                className="mb-1.5 flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                <span>Property name *</span>
                <button
                  type="button"
                  data-testid="rentals.add-property.action.rename-pencil"
                  onClick={() => setEditingNameInline(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2974a6] normal-case hover:underline"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Rename</span>
                </button>
              </label>
              {editingNameInline ? (
                <input
                  id="add-prop-name"
                  type="text"
                  data-testid="rentals.add-property.input.name"
                  value={propertyName}
                  onChange={(e) => setPropertyName(e.target.value)}
                  placeholder="e.g., Juniper Workshop [TRAINING]"
                  className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
              ) : (
                <div className="flex h-[36px] items-center justify-between rounded-[3px] border border-[#e2e7ec] bg-[#f8fafb] px-3 text-[13px] text-[#22292f]">
                  <span>{propertyName || streetAddress || 'Unnamed property'}</span>
                </div>
              )}
            </div>
          </div>

          <h3 className="mt-6 mb-3 text-[13.5px] font-semibold text-[#22292f]">
            What is the street address?
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
            <div className="sm:col-span-6">
              <label
                htmlFor="add-prop-street"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Street address *
              </label>
              <input
                id="add-prop-street"
                type="text"
                data-testid="rentals.add-property.input.street"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                placeholder="e.g., 250 Juniper Lane"
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="add-prop-city"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                City *
              </label>
              <input
                id="add-prop-city"
                type="text"
                data-testid="rentals.add-property.input.city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-1">
              <label
                htmlFor="add-prop-state"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                State *
              </label>
              <input
                id="add-prop-state"
                type="text"
                data-testid="rentals.add-property.input.state"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="add-prop-zip"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                ZIP *
              </label>
              <input
                id="add-prop-zip"
                type="text"
                data-testid="rentals.add-property.input.zip"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Banking & Rental Owner */}
        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
          <h2 className="border-b border-[#e5eaee] pb-3 text-[16px] font-medium text-[#22292f]">
            Banking and rental owner
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="add-prop-operating"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Operating bank account *
              </label>
              <select
                id="add-prop-operating"
                data-testid="rentals.add-property.select.operating-account"
                value={operatingAccountId}
                onChange={(e) => setOperatingAccountId(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                {bankAccounts.map((acct) => (
                  <option key={acct.id} value={acct.id}>
                    {acct.name} ({acct.maskedNumber || acct.accountType})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="add-prop-trust"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Deposit trust bank account
              </label>
              <select
                id="add-prop-trust"
                data-testid="rentals.add-property.select.trust-account"
                value={trustAccountId}
                onChange={(e) => setTrustAccountId(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                {bankAccounts.map((acct) => (
                  <option key={acct.id} value={acct.id}>
                    {acct.name} ({acct.maskedNumber || acct.accountType})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="add-prop-owner"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Rental owner
              </label>
              <select
                id="add-prop-owner"
                data-testid="rentals.add-property.select.owner"
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                {rentalOwners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="add-prop-reserve"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Property reserve ($)
              </label>
              <input
                id="add-prop-reserve"
                type="number"
                step="0.01"
                min="0"
                data-testid="rentals.add-property.input.reserve"
                value={propertyReserve}
                onChange={(e) => setPropertyReserve(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Section 3: Initial Units */}
        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
          <div className="flex items-center justify-between border-b border-[#e5eaee] pb-3">
            <h2 className="text-[16px] font-medium text-[#22292f]">Units</h2>
            <button
              type="button"
              data-testid="rentals.add-property.action.add-unit-row"
              onClick={handleAddUnitRow}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#2974a6] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add another unit</span>
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {initialUnits.map((unit, idx) => (
              <div
                key={unit.id}
                className="grid grid-cols-1 items-end gap-3 rounded-[3px] border border-[#e7ecf0] bg-[#fafbfc] p-3.5 sm:grid-cols-12"
              >
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Unit number *
                  </label>
                  <input
                    type="text"
                    data-testid={`rentals.add-property.unit.${idx}.label`}
                    value={unit.label}
                    onChange={(e) =>
                      setInitialUnits((prev) =>
                        prev.map((row) =>
                          row.id === unit.id ? { ...row, label: e.target.value } : row
                        )
                      )
                    }
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Bedrooms
                  </label>
                  <select
                    data-testid={`rentals.add-property.unit.${idx}.bedrooms`}
                    value={unit.bedrooms}
                    onChange={(e) =>
                      setInitialUnits((prev) =>
                        prev.map((row) =>
                          row.id === unit.id ? { ...row, bedrooms: e.target.value } : row
                        )
                      )
                    }
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px]"
                  >
                    <option value="">Not set</option>
                    <option value="Studio">Studio</option>
                    <option value="1 Bed">1 Bed</option>
                    <option value="2 Bed">2 Bed</option>
                    <option value="3 Bed">3 Bed</option>
                    <option value="4+ Bed">4+ Bed</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Bathrooms
                  </label>
                  <select
                    data-testid={`rentals.add-property.unit.${idx}.bathrooms`}
                    value={unit.bathrooms}
                    onChange={(e) =>
                      setInitialUnits((prev) =>
                        prev.map((row) =>
                          row.id === unit.id ? { ...row, bathrooms: e.target.value } : row
                        )
                      )
                    }
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px]"
                  >
                    <option value="">Not set</option>
                    <option value="1 Bath">1 Bath</option>
                    <option value="1.5 Bath">1.5 Bath</option>
                    <option value="2 Bath">2 Bath</option>
                    <option value="2.5+ Bath">2.5+ Bath</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Market rent
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    data-testid={`rentals.add-property.unit.${idx}.rent`}
                    value={unit.marketRent}
                    onChange={(e) =>
                      setInitialUnits((prev) =>
                        prev.map((row) =>
                          row.id === unit.id ? { ...row, marketRent: e.target.value } : row
                        )
                      )
                    }
                    placeholder="0.00"
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px]"
                  />
                </div>
                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    aria-label="Remove unit row"
                    disabled={initialUnits.length <= 1}
                    onClick={() => handleRemoveUnitRow(unit.id)}
                    className="rounded p-1.5 text-[#7a8793] hover:bg-[#edf1f4] hover:text-[#c84337] disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex items-center gap-3 pt-1">
          <Button variant="primary" type="submit" data-testid="rentals.add-property.action.save">
            Create property
          </Button>
          <Button
            variant="secondary"
            type="button"
            data-testid="rentals.add-property.action.cancel"
            onClick={() => navigate('/rentals/properties')}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
};
