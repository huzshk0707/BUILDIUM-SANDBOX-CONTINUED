import React from 'react';
import { Button } from '../../primitives/Button';
import type { Lease } from '../../../types/domain';

interface LeaseHeaderProps {
  lease: Lease;
  onEdit?: () => void;
  onAddAddendum?: () => void;
  onRenewLease?: () => void;
  onEndLease?: () => void;
  onDeleteLease?: () => void;
}

export const LeaseHeader: React.FC<LeaseHeaderProps> = ({
  lease,
  onEdit,
  onAddAddendum,
  onRenewLease,
  onEndLease,
  onDeleteLease,
}) => {
  const statusPrefix = `${lease.status} lease`;

  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1
          data-testid="rentals.ledger.header.title"
          className="text-[22px] leading-[1.25] font-normal tracking-[-0.01em] text-[#22292f]"
        >
          {lease.displayName}
        </h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[#5c6873]">
          <span data-testid="rentals.ledger.header.subtitle">
            {statusPrefix} | Lease ID hidden | {lease.leaseType} | {lease.startDate} -{' '}
            {lease.endDate || 'At will'}
          </span>
          <button
            type="button"
            data-testid="rentals.ledger.action.edit"
            onClick={onEdit}
            className="ml-1 font-medium text-[#2974a6] hover:underline"
          >
            Edit
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          data-testid="rentals.ledger.action.add-addendum"
          onClick={onAddAddendum}
        >
          Add addendum
        </Button>
        <Button
          variant="secondary"
          data-testid="rentals.ledger.action.renew-lease"
          onClick={onRenewLease}
        >
          Renew lease
        </Button>
        <Button
          variant="secondary"
          data-testid="rentals.ledger.action.end-lease"
          onClick={onEndLease}
        >
          End lease
        </Button>
        <Button
          variant="secondary"
          data-testid="rentals.ledger.action.delete-lease"
          onClick={onDeleteLease}
        >
          Delete lease
        </Button>
      </div>
    </div>
  );
};
