import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  ClipboardList,
  DoorOpen,
  FileText,
  FolderKanban,
  Mail,
  Search,
  User,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  GLOBAL_SEARCH_CATEGORIES,
  searchSandboxRecords,
  type GlobalSearchCategory,
  type GlobalSearchResult,
} from '../../utils/globalSearch';

function EntityIcon({ entityType }: { entityType: GlobalSearchResult['entityType'] }) {
  const iconClass = 'h-[16px] w-[16px] text-[#8b96a0]';
  switch (entityType) {
    case 'rental-owners':
      return <User className={iconClass} strokeWidth={1.8} />;
    case 'properties':
      return <Building2 className={iconClass} strokeWidth={1.8} />;
    case 'units':
      return <DoorOpen className={iconClass} strokeWidth={1.8} />;
    case 'tenants':
      return <UserCheck className={iconClass} strokeWidth={1.8} />;
    case 'vendors':
      return <Briefcase className={iconClass} strokeWidth={1.8} />;
    case 'tasks':
      return <ClipboardList className={iconClass} strokeWidth={1.8} />;
    case 'work-orders':
      return <Wrench className={iconClass} strokeWidth={1.8} />;
    case 'projects':
      return <FolderKanban className={iconClass} strokeWidth={1.8} />;
    case 'files':
      return <FileText className={iconClass} strokeWidth={1.8} />;
    case 'email-drafts':
      return <Mail className={iconClass} strokeWidth={1.8} />;
  }
}

/**
 * Original SVG empty-state cloud illustration matching the observed geometry
 * in 09-no-results.png (156x99 pale gray organic pebble with two white clouds).
 */
function EmptySearchCloudIllustration() {
  return (
    <svg
      width="156"
      height="99"
      viewBox="0 0 156 99"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M35.5 14.5C57.5 2.5 96.5 -2.5 123 11C144.5 22 158 46.5 153 69.5C148.5 90.5 122 97.5 91.5 98.5C61 99.5 21 94.5 8 74C-5 53.5 13.5 26.5 35.5 14.5Z"
        fill="#e7ebee"
      />
      {/* Larger white fluffy cloud lower-left */}
      <path
        d="M27.5 68H63C67.4 68 71 64.5 71 60.2C71 56.2 67.9 52.9 63.9 52.5C62.8 46.8 57.8 42.5 51.8 42.5C47.4 42.5 43.5 44.8 41.3 48.3C39.8 47.4 38.1 46.9 36.2 46.9C30.8 46.9 26.4 51.1 26.2 56.4C22.4 57.1 19.5 60.3 19.5 64.2C19.5 66.3 23.1 68 27.5 68Z"
        fill="#ffffff"
      />
      {/* Smaller white fluffy cloud upper-right */}
      <path
        d="M107.5 46.5H127.5C130.1 46.5 132.2 44.5 132.2 42C132.2 39.7 130.4 37.8 128.1 37.6C127.4 34.4 124.5 32 121 32C118.4 32 116.1 33.4 114.9 35.4C114 34.9 113 34.6 111.9 34.6C108.8 34.6 106.3 37.1 106.2 40.1C104 40.5 102.3 42.3 102.3 44.5C102.3 45.6 104.6 46.5 107.5 46.5Z"
        fill="#ffffff"
      />
    </svg>
  );
}

export const GlobalSearchOverlay: React.FC = () => {
  const navigate = useNavigate();
  const isOpen = useAppStore((s) => s.globalSearchOpen);
  const setOpen = useAppStore((s) => s.setGlobalSearchOpen);
  const query = useAppStore((s) => s.globalSearchQuery);
  const setQuery = useAppStore((s) => s.setGlobalSearchQuery);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);

  const properties = useAppStore((s) => s.properties);
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const units = useAppStore((s) => s.units);
  const tenants = useAppStore((s) => s.tenants);
  const leases = useAppStore((s) => s.leases);
  const vendors = useAppStore((s) => s.vendors);
  const tasks = useAppStore((s) => s.tasks);
  const workOrders = useAppStore((s) => s.workOrders);
  const projects = useAppStore((s) => s.projects);
  const propertyFiles = useAppStore((s) => s.propertyFiles);
  const emailDrafts = useAppStore((s) => s.emailDrafts);

  const [category, setCategory] = useState<GlobalSearchCategory>('all');
  // -1 so initial pointer state has NO default highlighted row (matches 02-search.png)
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(
    () =>
      searchSandboxRecords(
        {
          properties,
          rentalOwners,
          units,
          tenants,
          leases,
          vendors,
          tasks,
          workOrders,
          projects,
          propertyFiles,
          emailDrafts,
        },
        query,
        category
      ),
    [
      properties,
      rentalOwners,
      units,
      tenants,
      leases,
      vendors,
      tasks,
      workOrders,
      projects,
      propertyFiles,
      emailDrafts,
      query,
      category,
    ]
  );

  useEffect(() => {
    if (isOpen) {
      setActiveIndex(-1);
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [query, category]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (results.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev < 0 ? 0 : (prev + 1) % results.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev <= 0 ? results.length - 1 : (prev - 1 + results.length) % results.length
        );
      } else if (e.key === 'Enter' && document.activeElement === inputRef.current) {
        const idx = activeIndex >= 0 ? activeIndex : 0;
        const selected = results[idx];
        if (selected) {
          e.preventDefault();
          setOpen(false);
          navigate(selected.to);
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, results, activeIndex, navigate, setOpen]);

  if (!isOpen) return null;

  const sidebarWidth = sidebarCollapsed ? 64 : 228;
  const hasQuery = query.trim().length > 0;

  const handleNavigate = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  return (
    /* Full-viewport dimmed backdrop covering sidebar, right topbar, and entire app (02-search.png) */
    <div
      data-testid="global-search.backdrop"
      className="fixed inset-0 z-50 bg-black/62"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      {/* Single contained 790px overlay panel starting at x=228 (right edge x=1018) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global search"
        data-testid="global-search.overlay"
        style={{ left: sidebarWidth }}
        className="fixed top-0 w-[790px] max-w-[calc(100vw-240px)] rounded-b-[4px] bg-white shadow-[0_10px_30px_rgba(0,0,0,0.34)]"
      >
        {/* Contained 58px search header row inside the 790px overlay */}
        <div className="flex h-[58px] items-center gap-3 border-b border-[#e0e0e0] px-[20px]">
          <Search className="h-[16px] w-[16px] shrink-0 text-[#8f9aa3]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            aria-label="Search Buildium records"
            data-testid="global-search.input"
            className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-[#22292f] placeholder:text-[#8f9aa3] focus:outline-none"
          />

          <select
            aria-label="Search category"
            data-testid="global-search.category"
            value={category}
            onChange={(e) => setCategory(e.target.value as GlobalSearchCategory)}
            className="h-[34px] w-[152px] rounded-[3px] border border-[#d0d6dc] bg-white px-3 pr-6 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
          >
            {GLOBAL_SEARCH_CATEGORIES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-testid="global-search.clear"
            onClick={() => {
              setQuery('');
              setCategory('all');
              inputRef.current?.focus();
            }}
            className="px-2 text-[12.5px] font-medium text-[#2974a6] hover:underline"
          >
            Clear
          </button>
        </div>

        {/* Results / Empty state area (ends around y=263 for 3 Cedar Court rows, y=256 for empty state) */}
        <div className="max-h-[460px] overflow-y-auto">
          {!hasQuery ? (
            <div className="px-6 py-7 text-center text-[12.5px] text-[#6b7885]">
              Type a property, unit, rental owner, or tenant name to search shared sandbox records.
            </div>
          ) : results.length === 0 ? (
            <div
              data-testid="global-search.empty"
              className="flex flex-col items-center justify-center px-6 pt-[22px] pb-[24px] text-center"
            >
              <EmptySearchCloudIllustration />
              <p className="mt-[12px] text-[13px] font-bold text-[#22292f]">
                No matching results found
              </p>
              <p className="mt-[4px] text-[12px] font-normal text-[#4a5560]">
                Check your spelling and filter options, or search for a different keyword
              </p>
            </div>
          ) : (
            <ul
              role="listbox"
              aria-label="Search results"
              data-testid="global-search.results"
              onMouseLeave={() => setActiveIndex(-1)}
              className="divide-y divide-[#efefef]"
            >
              {results.map((result, idx) => {
                const isHighlighted = idx === activeIndex;
                return (
                  <li
                    key={result.id}
                    role="option"
                    aria-selected={isHighlighted}
                    data-testid={`global-search.result.${result.id}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`flex items-start gap-[14px] px-[20px] py-[10px] transition-colors ${
                      isHighlighted ? 'bg-[#f4f8fb]' : 'bg-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-[#d5dce2] bg-white"
                    >
                      <EntityIcon entityType={result.entityType} />
                    </span>

                    <div className="min-w-0 flex-1 leading-[1.35]">
                      <div className="flex flex-wrap items-baseline gap-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleNavigate(result.to)}
                          className="text-left text-[12.5px] font-bold text-[#22292f] hover:text-[#2974a6] hover:underline"
                        >
                          {result.title}
                        </button>
                        <span className="text-[11.5px] text-[#6b747d]">· {result.subtitle}</span>
                      </div>

                      {result.address && (
                        <div className="mt-[1px] text-[11.5px] text-[#4a5560]">{result.address}</div>
                      )}

                      {result.quickLinks.length > 0 && (
                        <div className="mt-[3px] flex flex-wrap items-center gap-x-[12px] gap-y-0.5 text-[11.5px]">
                          {result.quickLinks.map((ql) => (
                            <button
                              key={`${result.id}-${ql.label}`}
                              type="button"
                              onClick={() => handleNavigate(ql.to)}
                              className="font-medium text-[#2974a6] hover:underline"
                            >
                              {ql.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
