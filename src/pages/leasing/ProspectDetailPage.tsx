import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, MoreHorizontal, X } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { PopoverMenu } from '../../components/primitives/Dropdowns';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';

export const ProspectDetailPage: React.FC = () => {
  const { prospectId = '' } = useParams<{ prospectId: string }>();
  const navigate = useNavigate();

  const prospects = useAppStore((s) => s.prospects);
  const propertyRequests = useAppStore((s) => s.propertyRequests);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const attachPropertyToRequest = useAppStore((s) => s.attachPropertyToRequest);

  const prospect = useMemo(
    () => prospects.find((p) => p.id === prospectId),
    [prospects, prospectId]
  );
  const requests = useMemo(
    () => propertyRequests.filter((r) => r.prospectId === prospectId),
    [propertyRequests, prospectId]
  );

  // Lesson 11 workflow: More options -> View details -> More details -> Listing summary -> Add
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [showAttachListingForm, setShowAttachListingForm] = useState(false);
  const [chosenPropertyId, setChosenPropertyId] = useState('prop-cedar-court');
  const [chosenUnitId, setChosenUnitId] = useState('unit-cedar-1');

  const availableUnitsForProp = useMemo(
    () => units.filter((u) => u.propertyId === chosenPropertyId),
    [units, chosenPropertyId]
  );

  if (!prospect) {
    return <PlaceholderPage title="Prospect not found" />;
  }

  const activeRequest = requests.find((r) => r.id === selectedRequestId) ?? null;

  const handleConfirmAttach = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest || !chosenPropertyId) return;
    const targetUnit =
      availableUnitsForProp.find((u) => u.id === chosenUnitId) ?? availableUnitsForProp[0];
    attachPropertyToRequest(activeRequest.id, chosenPropertyId, targetUnit?.id ?? '');
    setShowAttachListingForm(false);
  };

  return (
    <div data-testid={`leasing.prospect-detail.page.${prospect.id}`} className="space-y-4">
      <button
        type="button"
        onClick={() => navigate('/leasing/prospects')}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#2974a6] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Prospects</span>
      </button>

      <PageHeader
        title={prospect.name}
        titleTestId="leasing.prospect-detail.title"
        subtitle={`Prospect · ${prospect.email || prospect.phone || 'Training inquiry'}`}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)] lg:col-span-5">
          <h2 className="border-b border-[#e5eaee] pb-2.5 text-[16px] font-medium text-[#22292f]">
            Contact details
          </h2>
          <dl className="mt-4 space-y-3 text-[13px]">
            <div>
              <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">Email</dt>
              <dd className="mt-1 text-[#22292f]">{prospect.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">Phone</dt>
              <dd className="mt-1 text-[#22292f]">{prospect.phone || '—'}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">Lead source</dt>
              <dd className="mt-1 text-[#22292f]">{prospect.leadSource || 'Website'}</dd>
            </div>
          </dl>
        </section>

        {/* Property requests card matching Lesson 11 unassigned New request -> More options -> View details */}
        <section
          data-testid="leasing.prospect-detail.requests-card"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)] lg:col-span-7"
        >
          <h2 className="border-b border-[#e5eaee] pb-2.5 text-[16px] font-medium text-[#22292f]">
            Property inquiries ({requests.length})
          </h2>

          <div className="mt-4 space-y-3">
            {requests.map((req) => {
              const prop = req.propertyId
                ? properties.find((p) => p.id === req.propertyId)
                : undefined;
              const unit = req.unitId ? units.find((u) => u.id === req.unitId) : undefined;
              return (
                <div
                  key={req.id}
                  data-testid={`leasing.prospect-detail.request.${req.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#e2e7ec] bg-[#fafbfc] p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge variant="neutral">{req.status}</StatusBadge>
                      <span
                        data-testid="leasing.prospect-detail.request.property-label"
                        className="text-[14px] font-medium text-[#22292f]"
                      >
                        {prop
                          ? `${prop.name}${unit ? ` Unit ${unit.label}` : ''}`
                          : 'No property selected'}
                      </span>
                    </div>
                    <div className="mt-1 text-[12px] text-[#6d7a87]">
                      Created {req.createdAt}
                    </div>
                  </div>

                  <PopoverMenu
                    align="right"
                    trigger={({ toggle }) => (
                      <Button
                        variant="secondary"
                        data-testid="leasing.prospect-detail.request.more-options"
                        onClick={toggle}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                        <span>More options</span>
                      </Button>
                    )}
                    items={[
                      {
                        label: 'View details',
                        onClick: () => {
                          setSelectedRequestId(req.id);
                          setShowMoreDetails(false);
                          setShowAttachListingForm(false);
                        },
                      },
                    ]}
                  />
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Request Details Drawer (Lesson 11: View details -> More details -> Listing summary -> Add) */}
      {activeRequest && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Property request details"
          data-testid="leasing.prospect-detail.request-drawer"
          className="fixed inset-0 z-[75] flex justify-end bg-[#102638]/50"
        >
          <div className="flex h-full w-full max-w-[500px] flex-col bg-white shadow-[-8px_0_24px_rgba(16,38,56,0.2)]">
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <div>
                <h2 className="text-[17px] font-semibold text-[#22292f]">Inquiry details</h2>
                <p className="text-[12px] text-[#5c6873]">{prospect.name}</p>
              </div>
              <button
                type="button"
                aria-label="Close inquiry details"
                onClick={() => setSelectedRequestId(null)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-[13px]">
              <div className="flex items-center justify-between">
                <StatusBadge variant="neutral">{activeRequest.status}</StatusBadge>
                <button
                  type="button"
                  data-testid="leasing.prospect-detail.action.more-details"
                  onClick={() => setShowMoreDetails(true)}
                  className="font-medium text-[#2974a6] hover:underline"
                >
                  More details
                </button>
              </div>

              {showMoreDetails && (
                <div
                  data-testid="leasing.prospect-detail.listing-summary"
                  className="rounded-[4px] border border-[#dce1e6] bg-[#fafbfc] p-4"
                >
                  <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2">
                    <h3 className="text-[14px] font-semibold text-[#22292f]">Listing summary</h3>
                    {!activeRequest.propertyId && !showAttachListingForm && (
                      <Button
                        variant="secondary"
                        data-testid="leasing.prospect-detail.listing-summary.add"
                        onClick={() => setShowAttachListingForm(true)}
                      >
                        Add
                      </Button>
                    )}
                  </div>

                  {activeRequest.propertyId ? (
                    <div className="mt-3 text-[#22292f]">
                      <div className="font-medium">
                        {properties.find((p) => p.id === activeRequest.propertyId)?.name}{' '}
                        {activeRequest.unitId
                          ? `Unit ${units.find((u) => u.id === activeRequest.unitId)?.label ?? ''}`
                          : ''}
                      </div>
                      <p className="mt-1 text-[12px] text-[#6d7a87]">
                        Property assignment is locked once attached to this inquiry.
                      </p>
                    </div>
                  ) : showAttachListingForm ? (
                    <form onSubmit={handleConfirmAttach} className="mt-3 space-y-3">
                      {/* Irreversible property assignment warning (Lesson 11) */}
                      <div
                        data-testid="leasing.prospect-detail.irreversible-warning"
                        className="flex items-start gap-2 rounded-[3px] border border-[#f0d8a8] bg-[#fff9ec] px-3 py-2 text-[12px] text-[#7a5210]"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          Once you attach a property to this prospect inquiry, the property cannot
                          be changed later.
                        </span>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                          Property *
                        </label>
                        <select
                          data-testid="leasing.prospect-detail.attach.property"
                          value={chosenPropertyId}
                          onChange={(e) => {
                            const nextProp = e.target.value;
                            setChosenPropertyId(nextProp);
                            const firstUnit = units.find((u) => u.propertyId === nextProp);
                            setChosenUnitId(firstUnit?.id ?? '');
                          }}
                          className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5"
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
                          data-testid="leasing.prospect-detail.attach.unit"
                          value={chosenUnitId}
                          onChange={(e) => setChosenUnitId(e.target.value)}
                          className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5"
                        >
                          {availableUnitsForProp.map((u) => (
                            <option key={u.id} value={u.id}>
                              Unit {u.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex gap-2 pt-1">
                        <Button
                          variant="primary"
                          type="submit"
                          data-testid="leasing.prospect-detail.attach.save"
                        >
                          Save property
                        </Button>
                        <Button
                          variant="secondary"
                          type="button"
                          onClick={() => setShowAttachListingForm(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <p className="mt-3 text-[#6d7a87]">No property selected yet.</p>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <Button variant="secondary" onClick={() => setSelectedRequestId(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
