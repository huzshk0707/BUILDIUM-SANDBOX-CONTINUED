import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FileText,
  Info,
  Mail,
  MoreHorizontal,
  Paperclip,
  Search,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { formatEmailRecipientSummary } from '../../utils/emailDrafts';

type EmailTabId = 'threads' | 'sent' | 'scheduled' | 'drafts';

export const EmailsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const emailDrafts = useAppStore((s) => s.emailDrafts);
  const properties = useAppStore((s) => s.properties);
  const openEmailComposer = useAppStore((s) => s.openEmailComposer);
  const deleteEmailDraft = useAppStore((s) => s.deleteEmailDraft);

  const initialTab = (searchParams.get('tab') as EmailTabId) || 'threads';
  const [activeTab, setActiveTab] = useState<EmailTabId>(
    ['threads', 'sent', 'scheduled', 'drafts'].includes(initialTab) ? initialTab : 'threads'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [boundaryNotice, setBoundaryNotice] = useState<string | null>(null);

  const switchTab = (tab: EmailTabId) => {
    setActiveTab(tab);
    setSearchParams(tab === 'threads' ? {} : { tab });
  };

  const filteredDrafts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return emailDrafts;
    return emailDrafts.filter((draft) => {
      const summary = formatEmailRecipientSummary(draft, properties);
      const haystack = `${draft.subject} ${draft.fromName} ${draft.createdBy} ${summary.shortSummary} ${summary.propertyNames.join(' ')} ${draft.attachments.map((a) => a.fileName).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [emailDrafts, properties, searchQuery]);

  return (
    <div className="px-6 py-5" data-testid="comm.emails.page">
      {/* Header matching Lesson 17 01-communication-emails-default.png */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-normal text-[#22292f]">Emails</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="comm.emails.action.compose"
            onClick={() => openEmailComposer()}
            className="h-[36px] rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#55a265]"
          >
            Compose email
          </button>
          <button
            type="button"
            data-testid="comm.emails.action.add-template"
            onClick={() =>
              setBoundaryNotice(
                'Template authoring is preview-only in this offline training pass. You can select existing sample templates inside the email composer.'
              )
            }
            className="h-[36px] rounded-[4px] border border-[#cfd7de] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f7f9]"
          >
            Add template
          </button>
          <button
            type="button"
            data-testid="comm.emails.action.automated-settings"
            onClick={() => navigate('/communication/automated-email-settings')}
            className="h-[36px] rounded-[4px] border border-[#cfd7de] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f7f9]"
          >
            Automated email settings
          </button>
          <button
            type="button"
            aria-label="More email actions"
            onClick={() =>
              setBoundaryNotice(
                'Outbound email delivery and scheduled sending are disabled in this local training sandbox.'
              )
            }
            className="flex h-[36px] w-[36px] items-center justify-center rounded-[4px] border border-[#cfd7de] bg-white text-[#5c6873] hover:bg-[#f4f7f9]"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>

      {boundaryNotice && (
        <div
          role="status"
          data-testid="comm.emails.boundary-notice"
          className="mb-4 flex items-start justify-between gap-3 rounded-[4px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-2.5 text-[12.5px] text-[#284b68]"
        >
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2d72b8]" />
            <span>{boundaryNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setBoundaryNotice(null)}
            className="text-[12px] font-medium text-[#2974a6] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs: Threads | Sent | Scheduled (0) | Drafts (N) */}
      <div className="mb-4 flex items-center gap-6 border-b border-[#dce1e6]">
        {(
          [
            { id: 'threads', label: 'Threads' },
            { id: 'sent', label: 'Sent' },
            { id: 'scheduled', label: 'Scheduled (0)' },
            { id: 'drafts', label: `Drafts (${emailDrafts.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`comm.emails.tab.${tab.id}`}
            onClick={() => switchTab(tab.id)}
            className={`border-b-2 pb-2.5 text-[13.5px] font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-[#2f9a87] text-[#22292f]'
                : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Card */}
      <div className="rounded-[4px] border border-[#dce1e6] bg-white">
        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8ecef] px-4 py-3">
          <div className="relative w-full max-w-[320px]">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-[#8a97a4]" />
            <input
              type="text"
              data-testid="comm.emails.search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject, recipient, or attachment..."
              className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] pr-3 pl-8 text-[13px] text-[#22292f]"
            />
          </div>
          <div className="text-[12px] text-[#6d7a87]" data-testid="comm.emails.result-count">
            {activeTab === 'drafts'
              ? `${filteredDrafts.length} ${filteredDrafts.length === 1 ? 'draft' : 'drafts'}`
              : '0 messages'}
          </div>
        </div>

        {activeTab === 'drafts' ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#e2e7ec] bg-[#f7f9fa] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  <th className="px-4 py-2.5">EMAIL</th>
                  <th className="w-[150px] px-4 py-2.5">LAST EDITED</th>
                  <th className="w-[180px] px-4 py-2.5">CREATED BY</th>
                  <th className="w-[140px] px-4 py-2.5 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody>
                {filteredDrafts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-[#7a8793]">
                      No saved email drafts in this environment yet. Click{' '}
                      <button
                        type="button"
                        onClick={() => openEmailComposer()}
                        className="font-medium text-[#2974a6] hover:underline"
                      >
                        Compose email
                      </button>{' '}
                      to create a local draft.
                    </td>
                  </tr>
                ) : (
                  filteredDrafts.map((draft) => {
                    const summary = formatEmailRecipientSummary(draft, properties);
                    return (
                      <tr
                        key={draft.id}
                        data-testid={`comm.emails.draft-row.${draft.id}`}
                        className="border-b border-[#eef1f4] last:border-b-0 hover:bg-[#fafbfc]"
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-2">
                            {draft.isImportedObservation ? (
                              <span className="font-medium text-[#22292f]">
                                {draft.subject || '[redacted text]'}
                              </span>
                            ) : (
                              <button
                                type="button"
                                data-testid={`comm.emails.draft-subject.${draft.id}`}
                                onClick={() => openEmailComposer({ draftId: draft.id })}
                                className="text-left font-medium text-[#2974a6] hover:underline"
                              >
                                {draft.subject || '(No subject)'}
                              </button>
                            )}
                            {draft.isImportedObservation && (
                              <span className="rounded bg-[#eef2f6] px-1.5 py-0.5 text-[10.5px] font-medium text-[#5c6873]">
                                Read-only snapshot observation
                              </span>
                            )}
                          </div>
                          <div className="mt-1 space-y-0.5 text-[12px] text-[#5c6873]">
                            <div>
                              <span className="text-[#7a8793]">From:</span> {draft.fromName}
                              {draft.fromEmail ? ` <${draft.fromEmail}>` : ''}
                            </div>
                            <div data-testid={`comm.emails.draft-to.${draft.id}`}>
                              <span className="text-[#7a8793]">To:</span>{' '}
                              <span className="font-medium text-[#3d4852]">
                                {summary.shortSummary}
                              </span>
                              {summary.propertyNames.length > 0 && (
                                <span className="ml-1.5 text-[#7a8793]">
                                  ({summary.propertyNames.join(', ')})
                                </span>
                              )}
                            </div>
                            {draft.attachments.length > 0 && (
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <Paperclip className="h-3.5 w-3.5 text-[#5c6873]" />
                                {draft.attachments.map((att) => (
                                  <span
                                    key={att.id}
                                    className="inline-flex items-center gap-1 rounded bg-[#edf6fc] px-2 py-0.5 text-[11.5px] text-[#1c5980]"
                                  >
                                    <FileText className="h-3 w-3" />
                                    {att.fileName}
                                  </span>
                                ))}
                              </div>
                            )}
                            {draft.isImportedObservation && draft.attachmentsObservationNote && (
                              <div className="text-[11.5px] text-[#7a8793]">
                                Attachments: {draft.attachmentsObservationNote}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top text-[#5c6873]">
                          {draft.lastEdited || '—'}
                        </td>
                        <td className="px-4 py-3 align-top text-[#5c6873]">
                          {draft.createdBy || '—'}
                        </td>
                        <td className="px-4 py-3 align-top text-right">
                          {draft.isImportedObservation ? (
                            <span className="text-[12px] text-[#7a8793]">Observation only</span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                data-testid={`comm.emails.draft-edit.${draft.id}`}
                                onClick={() => openEmailComposer({ draftId: draft.id })}
                                className="rounded-[3px] border border-[#cfd7de] bg-white px-2.5 py-1 text-[12px] font-medium text-[#2974a6] hover:bg-[#f2f6fa]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                aria-label="Delete draft"
                                data-testid={`comm.emails.draft-delete.${draft.id}`}
                                onClick={() => deleteEmailDraft(draft.id)}
                                className="rounded p-1 text-[#7a8793] hover:bg-[#fdf2f1] hover:text-[#c0392b]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div
            data-testid={`comm.emails.empty.${activeTab}`}
            className="flex flex-col items-center justify-center px-6 py-12 text-center"
          >
            <Mail className="mb-2.5 h-9 w-9 text-[#b0bcc8]" />
            <h2 className="text-[15px] font-medium text-[#22292f]">
              {activeTab === 'threads'
                ? 'No email threads'
                : activeTab === 'sent'
                  ? 'No sent emails'
                  : 'No scheduled emails'}
            </h2>
            <p className="mt-1 max-w-[460px] text-[12.5px] text-[#6d7a87]">
              Outbound email delivery and scheduled sending are disabled in this offline training
              sandbox. Use{' '}
              <button
                type="button"
                onClick={() => openEmailComposer()}
                className="font-medium text-[#2974a6] hover:underline"
              >
                Compose email
              </button>{' '}
              and review saved drafts in the{' '}
              <button
                type="button"
                onClick={() => switchTab('drafts')}
                className="font-medium text-[#2974a6] hover:underline"
              >
                Drafts ({emailDrafts.length})
              </button>{' '}
              tab.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
