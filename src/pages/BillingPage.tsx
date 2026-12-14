import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PageHeader } from '../components/primitives/PageHeader';

export const BillingPage: React.FC = () => {
  return (
    <div data-testid="billing.page">
      <PageHeader title="Trial & Subscription Preview" />

      <div
        data-testid="billing.training-notice"
        className="max-w-[720px] rounded-[4px] border border-[#dce2e8] bg-white p-6 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#edf4fa] text-[#14364d]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[15.5px] font-semibold text-[#22292f]">
              Non-transactional training sandbox
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#52606d]">
              The sidebar countdown (&ldquo;9 days remaining&rdquo;) and orange{' '}
              <strong>BUY NOW</strong> button mirror the observed Buildium staff trial shell for
              training familiarity only. This application is an independent staff training
              simulator using fictional data—no subscription checkout, payment processing, or
              external account connection exists here.
            </p>
            <div className="mt-4 flex items-center gap-4 text-[13px]">
              <Link to="/dashboard" className="font-medium text-[#2974a6] hover:underline">
                Return to Dashboard
              </Link>
              <Link to="/rentals/rent-roll" className="font-medium text-[#2974a6] hover:underline">
                Open Rent roll
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
