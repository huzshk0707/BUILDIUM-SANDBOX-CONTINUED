import React from 'react';
import { formatCurrency } from '../../../utils/formatters';

interface BalanceSummaryCardProps {
  balance: number;
}

export const BalanceSummaryCard: React.FC<BalanceSummaryCardProps> = ({ balance }) => {
  return (
    <div className="inline-block min-w-[178px] rounded-[4px] border border-[#dce1e6] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
      <div className="text-[12.5px] font-normal text-[#5c6873]">Current balance</div>
      <div
        data-testid="rentals.ledger.balance.current"
        className="mt-1 text-[24px] leading-tight font-normal tracking-[-0.01em] text-[#22292f]"
      >
        {formatCurrency(balance)}
      </div>
    </div>
  );
};
