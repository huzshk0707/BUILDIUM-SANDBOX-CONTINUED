import React from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/primitives/PageHeader';

interface PlaceholderPageProps {
  title: string;
  plannedPhase?: string;
  description?: string;
}

export const PlaceholderPage: React.FC<PlaceholderPageProps> = ({
  title,
  plannedPhase,
  description,
}) => {
  return (
    <div>
      <PageHeader title={title} />
      <div
        data-testid="sandbox.placeholder"
        className="max-w-[720px] rounded-[4px] border border-[#dce2e8] bg-[#f8fafc] p-5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[14px] font-semibold text-[#22292f]">
            Not yet built in this training simulator
          </span>
          {plannedPhase && (
            <span className="rounded-[3px] border border-[#cad7e3] bg-[#edf4fa] px-2 py-0.5 text-[11.5px] font-semibold text-[#1b5e8a]">
              {plannedPhase}
            </span>
          )}
        </div>
        <p className="mt-2 text-[13.5px] leading-relaxed text-[#52606d]">
          {description ??
            'This navigation destination is wired for menu fidelity in the independent Buildium-style staff training sandbox. Its full workflow is scheduled for a later build phase and uses fictional training data only.'}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4 text-[13px]">
          <Link to="/dashboard" className="font-medium text-[#2974a6] hover:underline">
            Return to Dashboard
          </Link>
          <Link to="/rentals/rent-roll" className="font-medium text-[#2974a6] hover:underline">
            Open Rent roll
          </Link>
          <Link to="/reports" className="font-medium text-[#2974a6] hover:underline">
            Open Reports
          </Link>
        </div>
      </div>
    </div>
  );
};
