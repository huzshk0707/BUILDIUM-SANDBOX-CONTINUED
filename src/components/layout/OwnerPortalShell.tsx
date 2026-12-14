import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  DollarSign,
  FileSignature,
  FolderOpen,
  Wrench,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

interface OwnerPortalShellProps {
  children: React.ReactNode;
}

const OWNER_NAV_ITEMS = [
  { key: 'financials', label: 'Financials', path: '/owner-portal/financials', icon: DollarSign },
  {
    key: 'ledger',
    label: 'Rental owner ledger',
    path: '/owner-portal/ledger',
    icon: BookOpen,
  },
  { key: 'documents', label: 'Documents', path: '/owner-portal/documents', icon: FolderOpen },
  {
    key: 'esignatures',
    label: 'eSignatures Documents',
    path: '/owner-portal/esignatures',
    icon: FileSignature,
  },
  { key: 'requests', label: 'Requests', path: '/owner-portal/requests', icon: Wrench },
  { key: 'reports', label: 'Reports', path: '/owner-portal/reports', icon: BarChart3 },
];

export const OwnerPortalShell: React.FC<OwnerPortalShellProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const activePortalOwnerId = useAppStore((s) => s.activePortalOwnerId);
  const setPortalRole = useAppStore((s) => s.setPortalRole);

  const activeOwner = rentalOwners.find((o) => o.id === activePortalOwnerId);

  const initials = (activeOwner?.name ?? 'RO')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const handleReturnToStaff = () => {
    setPortalRole('staff');
    navigate('/reports/batched');
  };

  return (
    <div
      data-testid="owner-portal.shell"
      className="flex h-screen w-screen overflow-hidden bg-[#f5f7f9]"
    >
      {/* Exact 6-item dark navy Owner Portal sidebar matching role-views/08 & 09 */}
      <aside className="flex w-[228px] shrink-0 flex-col bg-[#122b3e] text-white">
        <div className="border-b border-white/10 px-5 py-4">
          <div className="text-[14px] font-semibold tracking-tight text-white">
            Rental Owner Portal
          </div>
          <div className="mt-0.5 text-[11px] text-[#9eb4c6]">
            Buildium Training Sandbox
          </div>
        </div>

        <nav aria-label="Rental owner portal navigation" className="flex-1 space-y-0.5 px-2.5 py-4">
          {OWNER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              location.pathname === item.path ||
              (item.key === 'financials' && location.pathname === '/owner-portal');
            return (
              <Link
                key={item.key}
                to={item.path}
                data-testid={`owner-portal.nav.${item.key}`}
                className={`flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-[13px] transition-colors ${
                  active
                    ? 'bg-[#1d425e] font-semibold text-white'
                    : 'text-[#c9d7e3] hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom PT Account & Return to Staff View */}
        <div className="border-t border-white/10 p-3.5">
          <div className="flex items-center gap-2.5 px-1.5 py-1.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#66b376] text-[11px] font-bold text-white">
              {initials || 'PT'}
            </span>
            <div className="min-w-0">
              <div className="truncate text-[12px] font-medium text-white">
                {activeOwner?.name ?? 'No owner selected'}
              </div>
              <div className="text-[10.5px] text-[#9eb4c6]">Account</div>
            </div>
          </div>

          <button
            type="button"
            data-testid="owner-portal.action.return-staff"
            onClick={handleReturnToStaff}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-[4px] border border-white/20 bg-white/10 px-3 py-2 text-[12px] font-medium text-white transition-colors hover:bg-white/20"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Return to Staff View</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-[54px] shrink-0 items-center justify-between border-b border-[#dce1e6] bg-white px-7">
          <div className="text-[13px] text-[#5c6873]">
            Signed in locally as{' '}
            <strong className="text-[#22292f]">
              {activeOwner?.name ?? 'No owner selected'}
            </strong>{' '}
            (Local Training Simulation)
          </div>
          <span className="rounded bg-[#eef9f1] px-2.5 py-1 text-[11px] font-medium text-[#2c723c]">
            Owner-Scoped View
          </span>
        </header>

        <main className="flex-1 overflow-y-auto px-8 py-7">
          <div className="mx-auto max-w-[1100px]">{children}</div>
        </main>
      </div>
    </div>
  );
};
