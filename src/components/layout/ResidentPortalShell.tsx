import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Calendar,
  CreditCard,
  FileText,
  Home,
  Phone,
  Shield,
  Users,
  Wrench,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { resolveAuthorizedResident } from '../../utils/roleIsolation';

const RESIDENT_NAV = [
  { label: 'Home', to: '/resident-center/home', icon: Home, testId: 'resident-portal.nav.home' },
  {
    label: 'Payments',
    to: '/resident-center/payments',
    icon: CreditCard,
    testId: 'resident-portal.nav.payments',
  },
  {
    label: 'Requests',
    to: '/resident-center/requests',
    icon: Wrench,
    testId: 'resident-portal.nav.requests',
  },
  {
    label: 'Announcements',
    to: '/resident-center/announcements',
    icon: Bell,
    testId: 'resident-portal.nav.announcements',
  },
  {
    label: 'Documents',
    to: '/resident-center/documents',
    icon: FileText,
    testId: 'resident-portal.nav.documents',
  },
  {
    label: 'Contacts',
    to: '/resident-center/contacts',
    icon: Phone,
    testId: 'resident-portal.nav.contacts',
  },
  {
    label: 'Community',
    to: '/resident-center/community',
    icon: Users,
    testId: 'resident-portal.nav.community',
  },
  {
    label: 'Calendar',
    to: '/resident-center/calendar',
    icon: Calendar,
    testId: 'resident-portal.nav.calendar',
  },
  {
    label: 'Renters Insurance',
    to: '/resident-center/renters-insurance',
    icon: Shield,
    testId: 'resident-portal.nav.insurance',
  },
];

export const ResidentPortalShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const tenants = useAppStore((s) => s.tenants);
  const activePortalResidentId = useAppStore((s) => s.activePortalResidentId);
  const setPortalRole = useAppStore((s) => s.setPortalRole);

  const activeResident = resolveAuthorizedResident(tenants, activePortalResidentId);
  const displayName = activeResident?.searchAliases?.[0] ?? activeResident?.name ?? 'Resident';

  const handleReturnToStaff = () => {
    setPortalRole('staff');
    navigate('/rentals/tenants');
  };

  return (
    <div
      data-testid="resident-portal.shell"
      className="flex h-screen w-screen overflow-hidden bg-[#f4f6f8]"
    >
      {/* Independent Resident Center white sidebar (matches role-views/03-resident-center-home.png) */}
      <aside className="flex w-[228px] shrink-0 flex-col border-r border-[#dce1e6] bg-white">
        <div className="border-b border-[#e5eaef] px-5 py-4">
          <div className="text-[15px] font-semibold text-[#22292f]">Resident Center</div>
          <div className="mt-0.5 text-[11.5px] text-[#6d7a87]">Buildium Training Sandbox</div>
        </div>

        <nav aria-label="Resident Center navigation" className="flex-1 overflow-y-auto px-3 py-3">
          <ul className="space-y-1">
            {RESIDENT_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/resident-center'}
                    data-testid={item.testId}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-[13px] font-medium ${
                        isActive
                          ? 'bg-[#edf7f4] text-[#1e7b6a]'
                          : 'text-[#3d4852] hover:bg-[#f4f6f8] hover:text-[#22292f]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-[#e5eaef] p-3">
          <button
            type="button"
            data-testid="resident-portal.action.return-staff"
            onClick={handleReturnToStaff}
            className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#cfd7de] bg-[#f8fafb] px-3 py-2 text-[12.5px] font-medium text-[#22292f] hover:bg-[#edf1f4]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#2974a6]" />
            <span>Return to Staff View</span>
          </button>
        </div>
      </aside>

      {/* Main Resident Center viewport */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-[54px] shrink-0 items-center justify-between border-b border-[#dce1e6] bg-white px-6">
          <div className="text-[12.5px] text-[#5c6873]">
            Local preview signed in as{' '}
            <strong data-testid="resident-portal.active-user" className="text-[#22292f]">
              {displayName}
            </strong>
          </div>
          <button
            type="button"
            onClick={handleReturnToStaff}
            className="text-[12.5px] font-medium text-[#2974a6] hover:underline"
          >
            Exit Resident Center
          </button>
        </header>

        <main className="flex-1 overflow-y-auto px-7 py-6">
          <div className="mx-auto max-w-[1140px]">{children}</div>
        </main>
      </div>
    </div>
  );
};
