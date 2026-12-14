import React from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Info, Package } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';

export interface MaintenancePreviewBoundaryPageProps {
  surface: 'property-inspections' | 'inventory-and-assets';
}

export const MaintenancePreviewBoundaryPage: React.FC<MaintenancePreviewBoundaryPageProps> = ({
  surface,
}) => {
  const isInspections = surface === 'property-inspections';
  const title = isInspections ? 'Property inspections' : 'Inventory and assets';

  return (
    <div className="p-6" data-testid={`maintenance.${surface}.page`}>
      <PageHeader title={title} />

      <div className="max-w-[780px] rounded-[3px] border border-[#dce1e5] bg-white p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eef5fb] text-[#2974a6]">
            {isInspections ? (
              <ClipboardCheck className="h-5 w-5" />
            ) : (
              <Package className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-[#22292f]">
                {title} (Unverified evidence boundary)
              </h2>
              <span className="rounded bg-[#f0f3f5] px-2 py-0.5 text-[11px] font-semibold text-[#5c6873]">
                Preview boundary
              </span>
            </div>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#45505a]">
              {isInspections
                ? 'Property inspections workflows were not executed in the verified Buildium trial corpus. To avoid fabricating unverified inspection templates or pass/fail rules, this surface is explicitly classified as an unverified preview boundary.'
                : 'Inventory and assets tracking was not executed in the verified Buildium trial corpus. To avoid fabricating unverified asset depreciation or inventory schemas, this surface is explicitly classified as an unverified preview boundary.'}
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-3 py-2 text-[12px] text-[#355269]">
              <Info className="h-4 w-4 shrink-0 text-[#2974a6]" />
              <span>
                Use verified Phase 5 workflows in Vendors, Work orders, Tasks, and Projects for
                maintenance tracking.
              </span>
            </div>
            <div className="mt-4 flex gap-2">
              <Link to="/maintenance/work-orders">
                <Button variant="primary">Open Work orders</Button>
              </Link>
              <Link to="/maintenance/vendors">
                <Button variant="secondary">Open Vendors</Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
