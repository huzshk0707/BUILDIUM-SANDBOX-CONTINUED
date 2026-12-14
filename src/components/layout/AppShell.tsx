import React from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { AppFooter } from './AppFooter';
import { ComposeEmailButton } from './ComposeEmailButton';
import { GlobalSearchOverlay } from './GlobalSearchOverlay';
import { OwnerPortalShell } from './OwnerPortalShell';
import { ResidentPortalShell } from './ResidentPortalShell';
import { TaskModeContextBar } from '../task-mode/TaskModeContextBar';

interface AppShellProps {
  children: React.ReactNode;
  hideFooter?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({ children, hideFooter = false }) => {
  const location = useLocation();
  const isDashboard = location.pathname === '/dashboard';
  const isOwnerPortal = location.pathname.startsWith('/owner-portal');
  const isResidentPortal = location.pathname.startsWith('/resident-center');

  if (isOwnerPortal) {
    return <OwnerPortalShell>{children}</OwnerPortalShell>;
  }

  if (isResidentPortal) {
    return <ResidentPortalShell>{children}</ResidentPortalShell>;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white">
      <Sidebar />

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <TaskModeContextBar />

        <main
          className={`relative flex-1 overflow-y-auto bg-white ${
            isDashboard ? 'pr-[46px] pb-14 pl-[30px]' : 'px-8 pt-6 pb-14'
          }`}
        >
          <div className={isDashboard ? 'w-full max-w-[1380px]' : 'mx-auto max-w-[1260px]'}>
            {children}
            {!hideFooter && <AppFooter />}
          </div>
        </main>
      </div>

      <GlobalSearchOverlay />
      <ComposeEmailButton />
    </div>
  );
};
