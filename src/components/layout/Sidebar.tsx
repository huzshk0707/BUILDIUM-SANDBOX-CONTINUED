import React, { useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Gauge,
  Building2,
  FilePenLine,
  Calculator,
  Wrench,
  ClipboardCheck,
  Send,
  Calendar,
  Folder,
  FileBarChart2,
  PieChart,
  Puzzle,
  Bookmark,
  HelpCircle,
  Settings,
  ChevronLeft,
  ChevronRight,
  Circle,
} from 'lucide-react';
import {
  FOOTER_SIDEBAR_MODULES,
  NAVIGATION_MENUS,
  PRIMARY_SIDEBAR_MODULES,
} from '../../data/navigationMenu';
import { useAppStore } from '../../store/useAppStore';
import { SidebarFlyout } from './SidebarFlyout';

const MODULE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: Gauge,
  rentals: Building2,
  leasing: FilePenLine,
  accounting: Calculator,
  maintenance: Wrench,
  tasks: ClipboardCheck,
  communication: Send,
  calendars: Calendar,
  files: Folder,
  reports: FileBarChart2,
  'analytics-hub': PieChart,
  'add-on-services': Puzzle,
  shortcuts: Bookmark,
};

function resolveActiveModule(pathname: string): string {
  for (const mod of PRIMARY_SIDEBAR_MODULES) {
    if (pathname === mod.path || pathname.startsWith(`${mod.path}/`)) {
      return mod.id;
    }
  }
  for (const footerMod of FOOTER_SIDEBAR_MODULES) {
    if (pathname === footerMod.path || pathname.startsWith(`${footerMod.path}/`)) {
      return footerMod.id;
    }
  }
  return '';
}

export const Sidebar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const setCollapsed = useAppStore((s) => s.setSidebarCollapsed);

  const activeModule = resolveActiveModule(location.pathname);

  const [openFlyoutModule, setOpenFlyoutModule] = useState<string | null>(null);
  const [flyoutTop, setFlyoutTop] = useState<number>(96);
  const closeTimerRef = useRef<number | null>(null);

  const moduleLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const mod of PRIMARY_SIDEBAR_MODULES) map[mod.id] = mod.label;
    for (const mod of FOOTER_SIDEBAR_MODULES) map[mod.id] = mod.label;
    return map;
  }, []);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleCloseFlyout = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenFlyoutModule(null);
    }, 170);
  };

  const openFlyoutFor = (modId: string, el: HTMLElement) => {
    clearCloseTimer();
    const items = NAVIGATION_MENUS[modId];
    if (!items || items.length === 0) return;

    if (modId === 'shortcuts') {
      setFlyoutTop(6);
      setOpenFlyoutModule(modId);
      return;
    }

    const rect = el.getBoundingClientRect();
    const dividerCount = items.filter((i) => i.dividerBefore).length;
    const estimatedHeight = items.length * 38 + dividerCount * 9 + 14;
    const maxTop = Math.max(12, window.innerHeight - estimatedHeight - 12);
    setFlyoutTop(Math.min(Math.max(12, rect.top), maxTop));
    setOpenFlyoutModule(modId);
  };

  const activeFlyoutItems = openFlyoutModule ? NAVIGATION_MENUS[openFlyoutModule] : undefined;
  const sidebarWidth = collapsed ? 64 : 228;

  return (
    <aside
      aria-label="Primary navigation"
      data-testid="nav.sidebar"
      data-collapsed={collapsed ? 'true' : 'false'}
      style={{ width: sidebarWidth }}
      className="relative flex h-full shrink-0 flex-col bg-[#153d57] text-[#c7d6e2] select-none transition-[width] duration-150"
    >
      {/* Independent Training Simulator Brand Header (58px height matching TopBar seam) */}
      <button
        type="button"
        onClick={() => {
          setOpenFlyoutModule(null);
          navigate('/dashboard');
        }}
        aria-label="Training Sandbox home"
        className="flex h-[58px] w-full shrink-0 items-center border-b border-[#113349] px-[15px] text-left hover:bg-[#1b4865]/40"
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="4" fill="#ffffff" />
            <path
              d="M7.5 10.5L14 6.5L20.5 10.5V20.5H15.8V15H12.2V20.5H7.5V10.5Z"
              stroke="#153d57"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <rect x="12.5" y="10.2" width="3" height="2.4" rx="0.5" fill="#66b376" />
          </svg>
          {!collapsed && (
            <div className="flex flex-col leading-none">
              <span className="text-[15.5px] font-bold tracking-tight text-white">
                Training Sandbox
              </span>
              <span className="mt-1 text-[9.5px] font-medium tracking-wide text-[#9db6c9]">
                Independent Simulator
              </span>
            </div>
          )}
        </div>
      </button>

      {/* Collapse toggle pill on right edge centered on y=58px top header border */}
      <button
        type="button"
        data-testid="nav.sidebar.collapse-toggle"
        onClick={() => {
          setOpenFlyoutModule(null);
          setCollapsed(!collapsed);
        }}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="absolute top-[47px] -right-[11px] z-30 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#2e719c] text-white shadow-sm hover:bg-[#3a80ad]"
      >
        {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
      </button>

      {/* Main 13 module links in exact staff-trial-navigation.json order (y=67 start, 36px pitch) */}
      <nav aria-label="Main modules" className="min-h-0 flex-1 overflow-y-auto px-[12px] pt-[9px] pb-2">
        <ul className="space-y-0">
          {PRIMARY_SIDEBAR_MODULES.map((mod) => {
            const Icon = MODULE_ICONS[mod.id] ?? Circle;
            const isActive = activeModule === mod.id;
            const isFlyoutOpen = openFlyoutModule === mod.id;

            return (
              <li key={mod.id}>
                <button
                  type="button"
                  data-testid={`nav.sidebar.${mod.id}`}
                  aria-current={isActive ? 'page' : undefined}
                  aria-haspopup={mod.hasFlyout ? 'menu' : undefined}
                  aria-expanded={mod.hasFlyout ? isFlyoutOpen : undefined}
                  title={collapsed ? mod.label : undefined}
                  onMouseEnter={(e) => {
                    if (mod.hasFlyout) {
                      openFlyoutFor(mod.id, e.currentTarget);
                    } else {
                      scheduleCloseFlyout();
                    }
                  }}
                  onMouseLeave={() => {
                    if (mod.hasFlyout) scheduleCloseFlyout();
                  }}
                  onClick={(e) => {
                    if (mod.hasFlyout) {
                      openFlyoutFor(mod.id, e.currentTarget);
                    } else {
                      setOpenFlyoutModule(null);
                      navigate(mod.path);
                    }
                  }}
                  className={`flex h-[36px] w-full items-center gap-[14px] rounded-[4px] px-[10px] text-left text-[13px] transition-colors ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    isActive || isFlyoutOpen
                      ? 'bg-[#264b65] font-medium text-white'
                      : 'text-[#b7cad8] hover:bg-[#1f4762] hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-[15px] w-[15px] shrink-0 ${
                      isActive || isFlyoutOpen ? 'text-white' : 'text-[#c2d4e2]'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{mod.label}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Trial countdown & exact Buildium orange BUY NOW CTA (non-transactional; y=657..747) */}
      {!collapsed && (
        <div className="shrink-0 border-t border-[#1e4660] px-[21px] pt-[13px] pb-[15px] text-center">
          <div
            data-testid="nav.trial-banner.days-remaining"
            className="text-[11.5px] leading-[16px] font-medium text-[#bfd0de]"
          >
            9 days remaining
          </div>
          <button
            type="button"
            data-testid="nav.trial-banner.buy-now"
            onClick={() => {
              setOpenFlyoutModule(null);
              navigate('/billing');
            }}
            className="mt-[9px] flex h-[37px] w-full items-center justify-center rounded-[4px] bg-[#cd4a1c] text-[12px] font-semibold tracking-wider text-white uppercase shadow-xs transition-colors hover:bg-[#b83f15]"
          >
            BUY NOW
          </button>
        </div>
      )}

      {/* Bottom 3 utility links positioned to match 01-dashboard.png (y=748..870 with clean bottom rail margin) */}
      <div className="shrink-0 border-t border-[#1e4660] px-[12px] pt-[10px] pb-[56px]">
        <ul className="space-y-0">
          {FOOTER_SIDEBAR_MODULES.map((footerMod) => {
            const isAccount = footerMod.id === 'account';
            const isSettings = footerMod.id === 'settings';
            const isActive = activeModule === footerMod.id;
            const isFlyoutOpen = openFlyoutModule === footerMod.id;

            return (
              <li key={footerMod.id}>
                <button
                  type="button"
                  data-testid={`nav.sidebar.${footerMod.id}`}
                  aria-haspopup="menu"
                  aria-expanded={isFlyoutOpen}
                  title={collapsed ? footerMod.label : undefined}
                  onMouseEnter={(e) => openFlyoutFor(footerMod.id, e.currentTarget)}
                  onMouseLeave={scheduleCloseFlyout}
                  onClick={(e) => openFlyoutFor(footerMod.id, e.currentTarget)}
                  className={`flex h-[38px] w-full items-center gap-[14px] rounded-[4px] px-[10px] text-left text-[13px] transition-colors ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    isActive || isFlyoutOpen
                      ? 'bg-[#264b65] font-medium text-white'
                      : 'text-[#b7cad8] hover:bg-[#1f4762] hover:text-white'
                  }`}
                >
                  {isAccount ? (
                    <span
                      aria-hidden="true"
                      data-testid="nav.sidebar.account-avatar"
                      className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-white text-[9.5px] font-bold tracking-tight text-[#153d57]"
                    >
                      BP
                    </span>
                  ) : isSettings ? (
                    <Settings className="h-[15px] w-[15px] shrink-0 text-[#c2d4e2]" />
                  ) : (
                    <HelpCircle className="h-[15px] w-[15px] shrink-0 text-[#c2d4e2]" />
                  )}
                  {!collapsed && <span className="truncate">{footerMod.label}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Active flyout submenu (supports all 12 menus including scrollable Shortcuts) */}
      {openFlyoutModule && activeFlyoutItems && activeFlyoutItems.length > 0 && (
        <SidebarFlyout
          moduleId={openFlyoutModule}
          moduleLabel={moduleLabels[openFlyoutModule] ?? openFlyoutModule}
          items={activeFlyoutItems}
          anchorTop={flyoutTop}
          leftOffset={sidebarWidth}
          onClose={() => setOpenFlyoutModule(null)}
          onMouseEnter={clearCloseTimer}
          onMouseLeave={scheduleCloseFlyout}
        />
      )}
    </aside>
  );
};
