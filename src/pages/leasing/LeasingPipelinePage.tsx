import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileText,
  KeyRound,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const LeasingPipelinePage: React.FC = () => {
  const units = useAppStore((s) => s.units);
  const prospects = useAppStore((s) => s.prospects);
  const applicants = useAppStore((s) => s.applicants);
  const leases = useAppStore((s) => s.leases);
  const renewalOffers = useAppStore((s) => s.renewalOffers);
  const moveOutRecords = useAppStore((s) => s.moveOutRecords);

  const listedUnitsCount = units.filter((u) => u.listingStatus === 'Listed').length;
  const unlistedVacantCount = units.filter(
    (u) => (u.occupancyStatus ?? 'Vacant') === 'Vacant' && (u.listingStatus ?? 'Unlisted') === 'Unlisted'
  ).length;
  const draftLeasesCount = leases.filter((l) => l.status === 'Draft').length;
  const approvedApplicantsCount = applicants.filter((a) => a.decisionStatus === 'Approved').length;

  const cards = [
    {
      title: 'Listings',
      metric: `${listedUnitsCount} listed · ${unlistedVacantCount} unlisted vacant`,
      description: 'Review vacant unit details, manage listing descriptions, and prepare units for market.',
      to: '/leasing/listings',
      icon: Building2,
    },
    {
      title: 'Prospects',
      metric: `${prospects.length} ${prospects.length === 1 ? 'prospect' : 'prospects'}`,
      description: 'Track inquiries, record required contact details, and attach properties to requests.',
      to: '/leasing/prospects',
      icon: Users,
    },
    {
      title: 'Applicants',
      metric: `${applicants.length} total · ${approvedApplicantsCount} approved`,
      description: 'Review applicants, transition Undecided to Approved, and log manual applications.',
      to: '/leasing/applicants',
      icon: UserCheck,
    },
    {
      title: 'Draft leases',
      metric: `${draftLeasesCount} unsigned ${draftLeasesCount === 1 ? 'draft' : 'drafts'}`,
      description: 'Prepare unsigned draft leases without modifying active Rent Roll or unit occupancy.',
      to: '/leasing/draft-leases',
      icon: FileText,
    },
    {
      title: 'Lease renewals',
      metric: `${renewalOffers.length} active renewal ${renewalOffers.length === 1 ? 'offer' : 'offers'}`,
      description: 'Generate multi-option renewal offers and update offer statuses in Lease Management.',
      to: '/leasing/lease-renewals',
      icon: RefreshCw,
    },
    {
      title: 'Move outs & Move ins',
      metric: `${moveOutRecords.length} notice given · ${draftLeasesCount} upcoming move-ins`,
      description: 'Coordinate future tenant move-outs, incoming draft leases, and vacancy readiness.',
      to: '/leasing/management',
      icon: KeyRound,
    },
  ];

  return (
    <div data-testid="leasing.pipeline.page">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-normal tracking-[-0.01em] text-[#22292f]">
            Leasing pipeline
          </h1>
          <p className="mt-0.5 text-[13px] text-[#5c6873]">
            Live overview of every stage in the Buildium leasing, draft lease, renewal, and
            turnover workflow.
          </p>
        </div>
        <Link
          to="/leasing/draft-leases/add?signature=unsigned"
          className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#66b376] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#55a165]"
        >
          <ClipboardCheck className="h-4 w-4" />
          Add draft lease
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className="group flex flex-col justify-between rounded-[4px] border border-[#dce1e6] bg-white p-5 transition-colors hover:border-[#66b376]"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[4px] bg-[#eef7f0] text-[#2d7a43]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#8a96a3] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2d7a43]" />
                </div>
                <h2 className="text-[16px] font-medium text-[#22292f]">{card.title}</h2>
                <div className="mt-1 text-[13px] font-semibold text-[#2d72b8]">{card.metric}</div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[#5c6873]">
                  {card.description}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
