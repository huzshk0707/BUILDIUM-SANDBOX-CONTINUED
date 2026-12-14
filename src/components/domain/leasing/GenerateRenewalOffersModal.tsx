import React, { useState } from 'react';
import { X } from 'lucide-react';
import type {
  Lease,
  LeaseType,
  Property,
  RenewalOfferOption,
  Tenant,
  Unit,
} from '../../../types/domain';
import { useAppStore } from '../../../store/useAppStore';
import { Button } from '../../primitives/Button';
import { formatCurrency } from '../../../utils/formatters';
import {
  computeNextDayUsDate,
  computeOfferEndDate,
  parseStrictUsDate,
} from '../../../utils/leasingLifecycle';

interface GenerateRenewalOffersModalProps {
  lease: Lease;
  property?: Property;
  unit?: Unit;
  tenants: Tenant[];
  onClose: () => void;
  onSaved: () => void;
}

export const GenerateRenewalOffersModal: React.FC<GenerateRenewalOffersModalProps> = ({
  lease,
  property,
  unit,
  tenants,
  onClose,
  onSaved,
}) => {
  const createRenewalOffer = useAppStore((s) => s.createRenewalOffer);

  const defaultStart = computeNextDayUsDate(lease.endDate, '1/1/2027');
  const [offerExpirationDate, setOfferExpirationDate] = useState('12/28/2026');

  // Offer 1 — Fixed 12-month renewal option (green-bordered card matching 14-offer-review.png)
  const [offer1Type, setOffer1Type] = useState<LeaseType>('Fixed');
  const [offer1Duration, setOffer1Duration] = useState('12');
  const [offer1Start, setOffer1Start] = useState(defaultStart);
  const [offer1Rent, setOffer1Rent] = useState(
    lease.rentAmount !== null && lease.rentAmount > 0 ? String(lease.rentAmount + 50) : ''
  );

  // Offer 2 — At-will option (Duration & End Date disabled per PR #13)
  const [includeOffer2, setIncludeOffer2] = useState(true);
  const [offer2Type, setOffer2Type] = useState<LeaseType>('At will');
  const [offer2Duration, setOffer2Duration] = useState('');
  const [offer2Start, setOffer2Start] = useState(defaultStart);
  const [offer2Rent, setOffer2Rent] = useState(
    lease.rentAmount !== null && lease.rentAmount > 0 ? String(lease.rentAmount + 100) : ''
  );

  const [deliveryNotice, setDeliveryNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const offer1End = computeOfferEndDate(
    offer1Start,
    offer1Type,
    offer1Type === 'At will' ? null : Number(offer1Duration) || 12
  );
  const offer2End = computeOfferEndDate(
    offer2Start,
    offer2Type,
    offer2Type === 'At will' ? null : Number(offer2Duration) || 12
  );

  const handleSave = () => {
    setError(null);
    if (!parseStrictUsDate(offer1Start)) {
      setError('Offer 1 start date must be a valid date in MM/DD/YYYY format.');
      return;
    }
    const rent1 = Number(offer1Rent);
    if (!Number.isFinite(rent1) || rent1 <= 0) {
      setError('Offer 1 rent amount must be greater than $0.');
      return;
    }

    const offers: RenewalOfferOption[] = [
      {
        id: `opt-1-${Date.now()}`,
        label: 'Offer 1',
        leaseType: offer1Type,
        durationMonths: offer1Type === 'At will' ? null : Number(offer1Duration) || 12,
        startDate: offer1Start.trim(),
        endDate: offer1Type === 'At will' ? '' : offer1End,
        rentAmount: rent1,
      },
    ];

    if (includeOffer2) {
      if (!parseStrictUsDate(offer2Start)) {
        setError('Offer 2 start date must be a valid date in MM/DD/YYYY format.');
        return;
      }
      const rent2 = Number(offer2Rent);
      if (!Number.isFinite(rent2) || rent2 <= 0) {
        setError('Offer 2 rent amount must be greater than $0.');
        return;
      }
      offers.push({
        id: `opt-2-${Date.now()}`,
        label: 'Offer 2',
        leaseType: offer2Type,
        durationMonths: offer2Type === 'At will' ? null : Number(offer2Duration) || 12,
        startDate: offer2Start.trim(),
        endDate: offer2Type === 'At will' ? '' : offer2End,
        rentAmount: rent2,
      });
    }

    // Verified PR #13 Buildium behavior (08-saved-offer-after-reload.png):
    // Saving a renewal offer without sending emails/mailings persists status as 'Not sent'.
    createRenewalOffer({
      id: `ro-${Date.now()}`,
      leaseId: lease.id,
      propertyId: lease.propertyId,
      unitId: lease.unitId,
      status: 'Not sent',
      offerExpirationDate: offerExpirationDate.trim() || '12/28/2026',
      createdAt: '12/13/2026',
      offers,
      movedToAcceptedOffersQueue: false,
    });

    onSaved();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Generate renewal offers"
      data-testid="leasing.renewal-offers.modal"
      className="fixed inset-0 z-[80] flex flex-col bg-white"
    >
      {/* Top close bar */}
      <div className="flex items-center justify-between border-b border-[#e2e7ec] px-8 py-4">
        <div className="text-[12px] font-semibold tracking-wider text-[#5c6873] uppercase">
          Lease renewals
        </div>
        <button
          type="button"
          aria-label="Close generate renewal offers"
          onClick={onClose}
          className="rounded p-1.5 text-[#5c6873] hover:bg-[#f0f3f6]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main scrollable body matching 14-offer-review.png */}
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-[820px] space-y-6">
          <div className="text-center">
            <h1 className="text-[26px] font-normal text-[#22292f]">
              Generate renewal offers
            </h1>
            <p className="mt-1 text-[13px] text-[#5c6873]">
              {property?.name ?? 'Property'} - {unit?.label ?? lease.unitId} ·{' '}
              {tenants.map((t) => t.name).join(', ') || lease.displayName}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-4 py-2.5 text-[13px] text-[#a32c22]"
            >
              {error}
            </div>
          )}

          {deliveryNotice && (
            <div
              data-testid="leasing.renewal-offers.delivery-notice"
              className="rounded-[3px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-3 text-[13px] text-[#284b68]"
            >
              {deliveryNotice}
            </div>
          )}

          {/* Current terms summary card */}
          <div className="rounded-[4px] border border-[#dce1e6] bg-[#f8fafb] p-5">
            <div className="mb-3 text-[12px] font-semibold tracking-wider text-[#5c6873] uppercase">
              Current terms
            </div>
            <div className="grid grid-cols-2 gap-4 text-[13px] sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-[#6d7a86] uppercase">Lease type</div>
                <div className="mt-0.5 font-medium text-[#22292f]">{lease.leaseType}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6d7a86] uppercase">Term dates</div>
                <div className="mt-0.5 font-medium text-[#22292f]">
                  {lease.startDate} – {lease.endDate}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6d7a86] uppercase">Current rent</div>
                <div className="mt-0.5 font-medium text-[#22292f]">
                  {lease.rentAmount !== null ? `${formatCurrency(lease.rentAmount)} / mo` : 'Unknown'}
                </div>
              </div>
              <div>
                <label
                  htmlFor="offer-expiration-date"
                  className="block text-[11px] text-[#6d7a86] uppercase"
                >
                  Offer expiration
                </label>
                <input
                  id="offer-expiration-date"
                  type="text"
                  data-testid="leasing.renewal-offers.input.expiration"
                  value={offerExpirationDate}
                  onChange={(e) => setOfferExpirationDate(e.target.value)}
                  className="mt-0.5 h-[30px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2 text-[12.5px]"
                />
              </div>
            </div>
          </div>

          {/* Offer 1 — Green-bordered card */}
          <div
            data-testid="leasing.renewal-offers.card.offer-1"
            className="rounded-[4px] border border-[#66b376] border-l-[4px] bg-white p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[16px] font-medium text-[#22292f]">Offer 1</h2>
              <span className="text-[12px] font-medium text-[#2d7a43]">Primary term option</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Lease type
                </label>
                <select
                  data-testid="leasing.renewal-offers.offer1.type"
                  value={offer1Type}
                  onChange={(e) => setOffer1Type(e.target.value as LeaseType)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px]"
                >
                  <option value="Fixed">Fixed</option>
                  <option value="Fixed w/rollover">Fixed w/rollover</option>
                  <option value="At will">At will</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Duration (mo)
                </label>
                <input
                  type="number"
                  min="1"
                  disabled={offer1Type === 'At will'}
                  data-testid="leasing.renewal-offers.offer1.duration"
                  value={offer1Type === 'At will' ? '' : offer1Duration}
                  onChange={(e) => setOffer1Duration(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[13px] disabled:bg-[#f1f4f7] disabled:text-[#8a96a3]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Start date
                </label>
                <input
                  type="text"
                  data-testid="leasing.renewal-offers.offer1.start"
                  value={offer1Start}
                  onChange={(e) => setOffer1Start(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  End date
                </label>
                <input
                  type="text"
                  disabled={offer1Type === 'At will'}
                  readOnly
                  data-testid="leasing.renewal-offers.offer1.end"
                  value={offer1Type === 'At will' ? '' : offer1End}
                  placeholder={offer1Type === 'At will' ? 'Disabled' : ''}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-[#f8fafb] px-2.5 text-[13px] disabled:bg-[#f1f4f7] disabled:text-[#8a96a3]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Monthly rent ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  data-testid="leasing.renewal-offers.offer1.rent"
                  value={offer1Rent}
                  onChange={(e) => setOffer1Rent(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[13px]"
                />
              </div>
            </div>
          </div>

          {/* Offer 2 — At-will green-bordered card (Duration & End Date disabled per PR #13) */}
          <div
            data-testid="leasing.renewal-offers.card.offer-2"
            className="rounded-[4px] border border-[#66b376] border-l-[4px] bg-white p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <input
                  id="include-offer-2"
                  type="checkbox"
                  checked={includeOffer2}
                  onChange={(e) => setIncludeOffer2(e.target.checked)}
                  className="h-4 w-4 rounded border-[#cfd7de] text-[#66b376]"
                />
                <label htmlFor="include-offer-2" className="text-[16px] font-medium text-[#22292f]">
                  Offer 2
                </label>
              </div>
              <span className="text-[12px] text-[#5c6873]">
                {offer2Type === 'At will'
                  ? 'At-will disables Duration and End date'
                  : 'Fixed term option'}
              </span>
            </div>

            {includeOffer2 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Lease type
                  </label>
                  <select
                    data-testid="leasing.renewal-offers.offer2.type"
                    value={offer2Type}
                    onChange={(e) => setOffer2Type(e.target.value as LeaseType)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px]"
                  >
                    <option value="At will">At will</option>
                    <option value="Fixed">Fixed</option>
                    <option value="Fixed w/rollover">Fixed w/rollover</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Duration (mo)
                  </label>
                  <input
                    type="number"
                    min="1"
                    disabled={offer2Type === 'At will'}
                    data-testid="leasing.renewal-offers.offer2.duration"
                    value={offer2Type === 'At will' ? '' : offer2Duration}
                    onChange={(e) => setOffer2Duration(e.target.value)}
                    placeholder={offer2Type === 'At will' ? '—' : '12'}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[13px] disabled:bg-[#f1f4f7] disabled:text-[#8a96a3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Start date
                  </label>
                  <input
                    type="text"
                    data-testid="leasing.renewal-offers.offer2.start"
                    value={offer2Start}
                    onChange={(e) => setOffer2Start(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    End date
                  </label>
                  <input
                    type="text"
                    disabled={offer2Type === 'At will'}
                    readOnly
                    data-testid="leasing.renewal-offers.offer2.end"
                    value={offer2Type === 'At will' ? '' : offer2End}
                    placeholder={offer2Type === 'At will' ? '—' : ''}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-[#f8fafb] px-2.5 text-[13px] disabled:bg-[#f1f4f7] disabled:text-[#8a96a3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Monthly rent ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    data-testid="leasing.renewal-offers.offer2.rent"
                    value={offer2Rent}
                    onChange={(e) => setOffer2Rent(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[13px]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dark navy sticky bottom action bar (#102638) matching 14-offer-review.png */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#102638] px-8 py-4 text-white">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="leasing.renewal-offers.action.compose-emails"
            onClick={() =>
              setDeliveryNotice(
                'Outbound renewal offer emails are disabled in this offline training simulator. Click Save to record the Not sent renewal offer locally.'
              )
            }
            className="rounded-[3px] border border-white/30 bg-white/10 px-4 py-2 text-[13px] font-medium text-white hover:bg-white/15"
          >
            Compose offer emails
          </button>
          <button
            type="button"
            data-testid="leasing.renewal-offers.action.generate-mailings"
            onClick={() =>
              setDeliveryNotice(
                'Postal mailings are disabled in this offline training simulator. Click Save to record the Not sent renewal offer locally.'
              )
            }
            className="rounded-[3px] border border-white/30 bg-white/10 px-4 py-2 text-[13px] font-medium text-white hover:bg-white/15"
          >
            Generate offer mailings
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 text-[13px] font-medium text-[#c5d4e2] hover:text-white"
          >
            Cancel
          </button>
          <Button
            type="button"
            variant="primary"
            data-testid="leasing.renewal-offers.action.save"
            onClick={handleSave}
          >
            Save
          </Button>
        </div>
      </div>
    </div>
  );
};
