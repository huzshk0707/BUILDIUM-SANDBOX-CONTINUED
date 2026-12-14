import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from '../primitives/Button';
import { ComposeEmailButton } from './ComposeEmailButton';

interface FullScreenOverlayProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  overlayTestId?: string;
  closeTestId?: string;
  doneTestId?: string;
  children: React.ReactNode;
}

export const FullScreenOverlay: React.FC<FullScreenOverlayProps> = ({
  title,
  subtitle,
  onClose,
  overlayTestId,
  closeTestId,
  doneTestId,
  children,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={overlayTestId}
      className="fixed inset-0 z-50 flex flex-col bg-white"
    >
      {/* Top header bar matching #42 */}
      <header className="flex h-[56px] shrink-0 items-center justify-between border-b border-[#e2e7ec] bg-white px-7">
        <div className="flex min-w-0 items-center gap-3">
          <h2 className="shrink-0 text-[16px] font-semibold text-[#22292f]">{title}</h2>
          {subtitle && (
            <>
              <span className="text-[#c5cdd5]" aria-hidden="true">
                |
              </span>
              <span className="truncate text-[14.5px] font-normal text-[#33414e]">{subtitle}</span>
            </>
          )}
        </div>

        <button
          type="button"
          data-testid={closeTestId}
          aria-label="Close overlay"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded text-[#6d7a87] transition-colors hover:bg-[#f2f5f8] hover:text-[#22292f]"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      {/* Main content area */}
      <div className="flex min-h-0 flex-1 overflow-hidden bg-white">{children}</div>

      {/* Bottom dark navy bar with Done button (offset right of PracticeModeBar) */}
      <footer className="flex h-[68px] shrink-0 items-center bg-[#14364d] pr-7 pl-[292px]">
        <Button variant="primary" data-testid={doneTestId} onClick={onClose} className="px-6">
          Done
        </Button>
      </footer>

      <ComposeEmailButton />
    </div>
  );
};
