import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '../../primitives/Button';
import type { Lease, Property, Tenant, Unit } from '../../../types/domain';
import { useAppStore } from '../../../store/useAppStore';

interface MoveOutTenantsModalProps {
  lease: Lease;
  property?: Property;
  unit?: Unit;
  tenants: Tenant[];
  onClose: () => void;
  onSuccess?: (toastMessage: string) => void;
}

export const MoveOutTenantsModal: React.FC<MoveOutTenantsModalProps> = ({
  lease,
  property,
  unit,
  tenants,
  onClose,
  onSuccess,
}) => {
  const scheduleMoveOut = useAppStore((s) => s.scheduleMoveOut);

  const [selectedTenantIds, setSelectedTenantIds] = useState<string[]>(
    tenants.length > 0 ? tenants.map((t) => t.id) : lease.tenantIds
  );
  const [noticeGivenDate, setNoticeGivenDate] = useState('12/13/2026');
  const [moveOutDate, setMoveOutDate] = useState('12/31/2026');
  const [reason, setReason] = useState('Lease expiring');
  const [submissionNote, setSubmissionNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const toggleTenant = (id: string) => {
    setSelectedTenantIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeGivenDate.trim() || !moveOutDate.trim()) {
      setError('Both Notice Given Date and Move-Out Date are required.');
      return;
    }
    scheduleMoveOut({
      id: `mo-${Date.now()}`,
      leaseId: lease.id,
      propertyId: lease.propertyId,
      unitId: lease.unitId,
      tenantIds: selectedTenantIds.length > 0 ? selectedTenantIds : lease.tenantIds,
      status: 'Notice given',
      noticeGivenDate: noticeGivenDate.trim(),
      moveOutDate: moveOutDate.trim(),
      reason,
      // PR #14 observed Buildium readback: Move outs list leaves Comments blank initially
      queueComments: '',
      submissionNote: submissionNote.trim() || undefined,
      createdAt: '12/13/2026',
    });
    // Exact PR #14 observed toast message
    onSuccess?.('Tenants moved out');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Move out tenants"
      data-testid="leasing.move-out.modal"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[540px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]"
      >
        <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
          <div>
            <h2 className="text-[17px] font-semibold text-[#22292f]">Move out tenants</h2>
            <p className="mt-0.5 text-[12px] text-[#5c6873]">
              {property?.name ?? 'Property'} - Unit {unit?.label ?? lease.unitId}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close move out modal"
            onClick={onClose}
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

          <div>
            <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
              Tenants moving out
            </div>
            <div className="space-y-2 rounded-[3px] border border-[#e2e7ec] bg-[#fafbfc] p-3">
              {tenants.length === 0 ? (
                <div className="text-[12.5px] text-[#5c6873]">{lease.displayName}</div>
              ) : (
                tenants.map((tenant) => (
                  <label key={tenant.id} className="flex items-center gap-2.5 text-[#22292f]">
                    <input
                      type="checkbox"
                      checked={selectedTenantIds.includes(tenant.id)}
                      onChange={() => toggleTenant(tenant.id)}
                      className="h-4 w-4 rounded border-[#cfd7de] text-[#66b376]"
                    />
                    <span className="font-medium">{tenant.name}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="moveout-notice-date"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Notice given date *
              </label>
              <input
                id="moveout-notice-date"
                type="text"
                data-testid="leasing.move-out.input.notice-date"
                value={noticeGivenDate}
                onChange={(e) => setNoticeGivenDate(e.target.value)}
                placeholder="MM/DD/YYYY"
                className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
              />
            </div>

            <div>
              <label
                htmlFor="moveout-date"
                className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Move-out date *
              </label>
              <input
                id="moveout-date"
                type="text"
                data-testid="leasing.move-out.input.move-out-date"
                value={moveOutDate}
                onChange={(e) => setMoveOutDate(e.target.value)}
                placeholder="MM/DD/YYYY"
                className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="moveout-reason"
              className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Reason for leaving
            </label>
            <select
              id="moveout-reason"
              data-testid="leasing.move-out.select.reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3"
            >
              <option value="Lease expiring">Lease expiring</option>
              <option value="Relocation">Relocation</option>
              <option value="Non-renewal">Non-renewal</option>
              <option value="Purchased home">Purchased home</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="moveout-comments"
              className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Comments
            </label>
            <textarea
              id="moveout-comments"
              rows={2}
              data-testid="leasing.move-out.input.comments"
              value={submissionNote}
              onChange={(e) => setSubmissionNote(e.target.value)}
              placeholder="Optional move-out notice details..."
              className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2"
            />
          </div>

          <p className="rounded-[3px] border border-[#d8e6f2] bg-[#f4f8fc] px-3 py-2 text-[12px] text-[#35536b]">
            Scheduling a future move-out marks the tenant as <strong>MOVING OUT</strong> and adds a{' '}
            <strong>Notice given</strong> row in Lease Management while keeping the lease Active,
            the unit Occupied, and the accounting ledger unchanged.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            data-testid="leasing.move-out.action.submit"
          >
            Save
          </Button>
        </div>
      </form>
    </div>
  );
};
