import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { EmailComposerModal } from '../domain/communication/EmailComposerModal';

export const ComposeEmailButton: React.FC = () => {
  const navigate = useNavigate();
  const emailDrafts = useAppStore((s) => s.emailDrafts);
  const emailComposer = useAppStore((s) => s.emailComposer);
  const openEmailComposer = useAppStore((s) => s.openEmailComposer);

  const draftCount = emailDrafts.length;

  return (
    <>
      <EmailComposerModal />

      {!emailComposer.isOpen && (
        <div
          data-testid="nav.dock.container"
          className="fixed right-5 bottom-0 z-30 flex items-center overflow-hidden rounded-t-[4px] border border-b-0 border-[#c9d2da] bg-white shadow-[0_-2px_12px_rgba(16,38,56,0.14)]"
        >
          <button
            type="button"
            data-testid="nav.dock.drafts"
            onClick={() => navigate('/communication/emails?tab=drafts')}
            className="flex items-center gap-1.5 border-r border-[#dce2e8] px-3.5 py-2 text-[12.5px] font-medium text-[#3d4852] transition-colors hover:bg-[#f4f7f9]"
          >
            <Mail className="h-3.5 w-3.5 text-[#5c6873]" />
            <span>
              {draftCount} {draftCount === 1 ? 'Draft' : 'Drafts'}
            </span>
          </button>

          <button
            type="button"
            data-testid="nav.dock.compose-email"
            onClick={() => openEmailComposer()}
            className="flex items-center gap-1.5 bg-[#313942] px-4 py-2 text-[12.5px] font-medium text-white transition-colors hover:bg-[#232a31]"
          >
            + Compose email
          </button>
        </div>
      )}
    </>
  );
};
