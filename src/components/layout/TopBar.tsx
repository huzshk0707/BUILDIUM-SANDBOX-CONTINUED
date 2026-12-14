import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Bell, MessageSquare, Search, UserCheck, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

type OpenTopPanel = 'activity' | 'messages' | 'notifications' | null;

export const TopBar: React.FC = () => {
  const navigate = useNavigate();
  const globalSearchQuery = useAppStore((s) => s.globalSearchQuery);
  const setGlobalSearchQuery = useAppStore((s) => s.setGlobalSearchQuery);
  const setGlobalSearchOpen = useAppStore((s) => s.setGlobalSearchOpen);
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const setPortalRole = useAppStore((s) => s.setPortalRole);

  const [openPanel, setOpenPanel] = useState<OpenTopPanel>(null);
  const [activityFilterOpen, setActivityFilterOpen] = useState(false);
  const [roleSwitchOpen, setRoleSwitchOpen] = useState(false);
  const rightControlsRef = useRef<HTMLDivElement>(null);

  const defaultOwner = rentalOwners[0];

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (rightControlsRef.current && !rightControlsRef.current.contains(e.target as Node)) {
        setOpenPanel(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPanel(null);
        setRoleSwitchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const togglePanel = (panel: Exclude<OpenTopPanel, null>) => {
    setOpenPanel((prev) => (prev === panel ? null : panel));
  };

  return (
    <>
      <header className="relative z-20 flex h-[58px] shrink-0 items-center justify-between border-b border-[#e2e2e2] bg-white px-[16px]">
        {/* Global search trigger bar matching 01-dashboard.png & 28-full-working-rent-roll.jpg */}
        <div className="relative flex w-full max-w-[440px] items-center">
          <Search className="pointer-events-none absolute top-1/2 left-1.5 h-[16px] w-[16px] -translate-y-1/2 text-[#8f9aa3]" />
          <input
            type="search"
            value={globalSearchQuery}
            onFocus={() => {
              setOpenPanel(null);
              setGlobalSearchOpen(true);
            }}
            onClick={() => {
              setOpenPanel(null);
              setGlobalSearchOpen(true);
            }}
            onChange={(e) => {
              setGlobalSearchQuery(e.target.value);
              setGlobalSearchOpen(true);
            }}
            placeholder="Search Buildium"
            aria-label="Search Buildium"
            data-testid="nav.topbar.search"
            className="h-[36px] w-full rounded-[4px] border border-transparent bg-transparent pr-3 pl-8 text-[13.5px] text-[#22292f] placeholder:text-[#8f9aa3] hover:bg-[#f7f9fb] focus:border-[#d6dde3] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Right utility icons: subtle Training Owner View switcher + divider + Activity Feed + Message + Notification */}
        <div ref={rightControlsRef} className="relative flex items-center pr-2">
          <button
            type="button"
            data-testid="nav.topbar.owner-portal-switch"
            title="Switch to Rental Owner Portal (Local Training View)"
            onClick={() => {
              setOpenPanel(null);
              setRoleSwitchOpen(true);
            }}
            className="mr-3 inline-flex h-[30px] items-center gap-1.5 rounded-[3px] border border-[#dce1e6] bg-white px-2.5 text-[12px] font-medium text-[#3f4a54] transition-colors hover:bg-[#f4f6f8] hover:text-[#153d57]"
          >
            <UserCheck className="h-3.5 w-3.5 text-[#2974a6]" />
            <span>Owner Portal</span>
          </button>

          <div aria-hidden="true" className="mr-4 h-7 w-px bg-[#e4e9ee]" />

          <div className="flex items-center gap-3.5 text-[#495158]">
            <button
              type="button"
              aria-label="Activity feed"
              aria-expanded={openPanel === 'activity'}
              data-testid="nav.topbar.activity-badge"
              onClick={() => togglePanel('activity')}
              className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                openPanel === 'activity' ? 'bg-[#edf3f8] text-[#153d57]' : 'hover:bg-[#f1f4f7]'
              }`}
            >
              <Activity className="h-[19px] w-[19px]" strokeWidth={1.9} />
              <span className="absolute -top-0.5 -right-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#c63527] px-1 text-[10px] font-bold text-white">
                3
              </span>
            </button>

            <button
              type="button"
              aria-label="Messages"
              aria-expanded={openPanel === 'messages'}
              data-testid="nav.topbar.messages"
              onClick={() => togglePanel('messages')}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                openPanel === 'messages' ? 'bg-[#edf3f8] text-[#153d57]' : 'hover:bg-[#f1f4f7]'
              }`}
            >
              <MessageSquare className="h-[17px] w-[17px] fill-current" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              aria-label="Notifications"
              aria-expanded={openPanel === 'notifications'}
              data-testid="nav.topbar.notifications"
              onClick={() => togglePanel('notifications')}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                openPanel === 'notifications' ? 'bg-[#edf3f8] text-[#153d57]' : 'hover:bg-[#f1f4f7]'
              }`}
            >
              <Bell className="h-[17px] w-[17px] fill-current" strokeWidth={1.6} />
            </button>
          </div>

          {openPanel === 'activity' && (
            <div
              role="dialog"
              aria-label="Activity Feed"
              data-testid="nav.topbar.activity-panel"
              className="absolute top-[46px] right-0 z-50 w-[340px] rounded-[4px] border border-[#d6dde3] bg-white shadow-[0_8px_24px_rgba(16,38,56,0.16)]"
            >
              <div className="flex items-center justify-between border-b border-[#e5eaef] px-4 py-3">
                <h2 className="text-[14px] font-semibold text-[#22292f]">Activity Feed</h2>
                <button
                  type="button"
                  onClick={() => setActivityFilterOpen((v) => !v)}
                  className="text-[12.5px] font-medium text-[#2974a6] hover:underline"
                >
                  Filter
                </button>
              </div>
              {activityFilterOpen && (
                <div className="border-b border-[#eef2f5] bg-[#f8fafc] px-4 py-2 text-[12px] text-[#5c6873]">
                  Activity filter options are read-only in this training sandbox.
                </div>
              )}
              <div className="px-4 py-8 text-center">
                <p className="text-[13px] font-medium text-[#4a5763]">
                  No recent activity to display.
                </p>
                <p className="mt-1 text-[12px] text-[#7c8995]">
                  New sandbox training updates appear inside each module.
                </p>
              </div>
            </div>
          )}

          {openPanel === 'messages' && (
            <div
              role="dialog"
              aria-label="Messages"
              data-testid="nav.topbar.messages-panel"
              className="absolute top-[46px] right-0 z-50 w-[300px] rounded-[4px] border border-[#d6dde3] bg-white p-4 shadow-[0_8px_24px_rgba(16,38,56,0.16)]"
            >
              <h2 className="text-[13.5px] font-semibold text-[#22292f]">Messages</h2>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5c6873]">
                Live messaging is disabled in this independent training simulator. Communication
                surfaces are scheduled for Phase 6.
              </p>
            </div>
          )}

          {openPanel === 'notifications' && (
            <div
              role="dialog"
              aria-label="Notifications"
              data-testid="nav.topbar.notifications-panel"
              className="absolute top-[46px] right-0 z-50 w-[300px] rounded-[4px] border border-[#d6dde3] bg-white p-4 shadow-[0_8px_24px_rgba(16,38,56,0.16)]"
            >
              <h2 className="text-[13.5px] font-semibold text-[#22292f]">Notifications</h2>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5c6873]">
                No new notifications in this training sandbox.
              </p>
            </div>
          )}
        </div>
      </header>

      {/* Owner Role Switch Modal matching role-views/07-owner-role-switch-notice.png */}
      {roleSwitchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Switch to Rental Owner Portal"
          data-testid="owner-portal.role-switch-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="w-full max-w-[460px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]">
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <h2 className="text-[16px] font-semibold text-[#22292f]">Switch portal view</h2>
              <button
                type="button"
                aria-label="Close role switch modal"
                onClick={() => setRoleSwitchOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-6 py-5 text-[13.5px] leading-relaxed text-[#22292f]">
              <p>
                Sign out, then sign back in as{' '}
                <strong>
                  &apos;{defaultOwner?.name ?? 'Packet Test Owner [TRAINING]'}&apos;
                </strong>
                ?
              </p>
              <p className="mt-2 text-[12px] text-[#5c6873]">
                Local training role switch only — no real authentication or external account is
                modified.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setRoleSwitchOpen(false)}
                className="h-[36px] rounded-[4px] border border-[#d4dbe1] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f2f5f7]"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="owner-portal.role-switch.confirm"
                onClick={() => {
                  setRoleSwitchOpen(false);
                  setPortalRole('owner', defaultOwner?.id ?? 'owner-packet-test');
                  navigate('/owner-portal/financials');
                }}
                className="h-[36px] rounded-[4px] bg-[#66b376] px-5 text-[13px] font-medium text-white hover:bg-[#55a265]"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
