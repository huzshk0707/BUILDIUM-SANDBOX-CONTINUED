import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings } from 'lucide-react';
import type { NavSubmenuItem } from '../../data/navigationMenu';

interface SidebarFlyoutProps {
  moduleId: string;
  moduleLabel: string;
  items: NavSubmenuItem[];
  anchorTop: number;
  leftOffset: number;
  onClose: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

const WIDE_LABEL_FLYOUTS = new Set(['communication', 'help-support', 'settings']);

export const SidebarFlyout: React.FC<SidebarFlyoutProps> = ({
  moduleId,
  moduleLabel,
  items,
  anchorTop,
  leftOffset,
  onClose,
  onMouseEnter,
  onMouseLeave,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [customizeHintOpen, setCustomizeHintOpen] = useState(false);

  const isShortcuts = moduleId === 'shortcuts';

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  if (isShortcuts) {
    /* Exact 282px x 646px scrollable flyout matching 08-shortcuts.png (requires internal scrolling for 19 items) */
    return (
      <div
        ref={menuRef}
        role="menu"
        aria-label="Shortcuts menu"
        data-testid="nav.flyout.shortcuts.panel"
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        style={{ top: 0, left: leftOffset }}
        className="fixed z-50 flex h-[646px] max-h-[calc(100vh-16px)] w-[282px] flex-col rounded-[2px] border border-[#d5dbe0] bg-white shadow-[0_4px_18px_rgba(0,0,0,0.18)]"
      >
        <div className="flex h-[44px] shrink-0 items-center justify-between border-b border-[#e5e8ec] px-[16px]">
          <span className="text-[13px] font-medium text-[#22292f]">Shortcuts</span>
          <button
            type="button"
            aria-label="Customize shortcuts"
            onClick={() => setCustomizeHintOpen((prev) => !prev)}
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#3b4248] transition-colors hover:bg-[#f2f6f9]"
          >
            <Settings className="h-[15px] w-[15px]" strokeWidth={2.2} />
          </button>
        </div>

        {customizeHintOpen && (
          <div className="shrink-0 border-b border-[#e5e8ec] bg-[#f6f9fc] px-[16px] py-2 text-[11.5px] text-[#4a5763]">
            Shortcuts reflect the fixed Buildium staff trial menu order in this training sandbox.
          </div>
        )}

        <div className="flex-1 overflow-y-scroll py-[6px] [scrollbar-color:#7d7d7d_#f1f1f1] [scrollbar-width:thin]">
          {items.map((item) => (
            <Link
              key={item.id}
              to={item.path}
              role="menuitem"
              data-testid={`nav.flyout.shortcuts.${item.slug}`}
              onClick={onClose}
              className="block px-[16px] py-[10.5px] text-[12.5px] leading-[1.35] font-normal text-[#22292f] transition-colors hover:bg-[#f2f6f9] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#111111]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  /* Standard flyout: 170px width matching 01-rentals-menu.png (167px) & 25-full-accounting-menu.jpg (172px) */
  const widthClass = WIDE_LABEL_FLYOUTS.has(moduleId) ? 'w-[204px]' : 'w-[170px]';

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={`${moduleLabel} menu`}
      data-testid={`nav.flyout.${moduleId}.panel`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ top: anchorTop, left: leftOffset + 3 }}
      className={`fixed z-50 max-h-[calc(100vh-24px)] ${widthClass} overflow-y-auto rounded-[3px] border border-[#d5dbe0] bg-white py-[7px] shadow-[0_4px_16px_rgba(0,0,0,0.16)]`}
    >
      {items.map((item) => {
        const testId = `nav.flyout.${moduleId}.${item.slug}`;

        return (
          <React.Fragment key={item.id}>
            {item.dividerBefore && <div className="my-[4px] border-t border-[#eceff2]" />}
            <Link
              to={item.path}
              role="menuitem"
              data-testid={testId}
              onClick={onClose}
              className="block px-[14px] py-[9.5px] text-[12.5px] leading-[1.35] font-normal text-[#22292f] transition-colors hover:bg-[#f2f6f9] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#111111]"
            >
              {item.label}
            </Link>
          </React.Fragment>
        );
      })}
    </div>
  );
};
