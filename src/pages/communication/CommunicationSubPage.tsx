import React, { useState } from 'react';
import { Bell, Globe, Info, Mail, MessageSquare, Megaphone, Settings, Users } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export type CommunicationSubPageMode =
  | 'text-messages'
  | 'mailings'
  | 'announcements'
  | 'templates'
  | 'automated-email-settings'
  | 'resident-center-settings'
  | 'public-site';

interface CommunicationSubPageProps {
  mode: CommunicationSubPageMode;
}

const META: Record<
  CommunicationSubPageMode,
  {
    title: string;
    subtitle: string;
    boundaryText: string;
    actionLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  'text-messages': {
    title: 'Text messages',
    subtitle: 'SMS communication logs and resident messaging settings.',
    boundaryText:
      'Outbound SMS messaging and carrier delivery are disabled in this offline training sandbox.',
    actionLabel: 'Compose text message',
    icon: MessageSquare,
  },
  mailings: {
    title: 'Mailings',
    subtitle: 'Physical letters, notices, and batch mailing history.',
    boundaryText:
      'EZMail physical mail dispatch and print-mail billing are disabled in this offline training sandbox.',
    actionLabel: 'Create mailing',
    icon: Mail,
  },
  announcements: {
    title: 'Announcements',
    subtitle: 'Resident Center announcements posted to properties.',
    boundaryText:
      'Publishing live Resident Center announcements and email notifications is preview-only in this offline sandbox.',
    actionLabel: 'Add announcement',
    icon: Megaphone,
  },
  templates: {
    title: 'Templates',
    subtitle: 'Reusable email and mailing templates with merge fields.',
    boundaryText:
      'Built-in training templates are available directly in the Compose email dialog. Saving custom templates to external accounts is disabled offline.',
    actionLabel: 'Add template',
    icon: Bell,
  },
  'automated-email-settings': {
    title: 'Automated email settings',
    subtitle: 'Review automated resident, owner, and staff notification rules.',
    boundaryText:
      'Automated email triggers are locked read-only so no real emails are ever queued or dispatched.',
    actionLabel: 'Edit notification rules',
    icon: Settings,
  },
  'resident-center-settings': {
    title: 'Resident Center settings',
    subtitle: 'Configure Resident Center features, contacts, and portal visibility.',
    boundaryText:
      'External portal activation, online payment processing, and welcome invitations remain disabled offline.',
    actionLabel: 'Update Resident Center settings',
    icon: Users,
  },
  'public-site': {
    title: 'Public site',
    subtitle: 'Public marketing website and syndicated rental listings configuration.',
    boundaryText:
      'Public website publishing and external listing syndication are disabled in this offline training sandbox.',
    actionLabel: 'Publish public site',
    icon: Globe,
  },
};

export const CommunicationSubPage: React.FC<CommunicationSubPageProps> = ({ mode }) => {
  const announcements = useAppStore((s) => s.announcements);
  const residentCenterContacts = useAppStore((s) => s.residentCenterContacts);
  const [noticeOpen, setNoticeOpen] = useState(false);

  const meta = META[mode];
  const Icon = meta.icon;

  return (
    <div className="px-6 py-5" data-testid={`comm.subpage.${mode}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-normal text-[#22292f]">{meta.title}</h1>
          <p className="mt-0.5 text-[13px] text-[#5c6873]">{meta.subtitle}</p>
        </div>
        <button
          type="button"
          data-testid={`comm.subpage.${mode}.primary-action`}
          onClick={() => setNoticeOpen(true)}
          className="h-[36px] rounded-[4px] border border-[#cfd7de] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f7f9]"
        >
          {meta.actionLabel}
        </button>
      </div>

      {noticeOpen && (
        <div
          role="status"
          data-testid={`comm.subpage.${mode}.boundary-notice`}
          className="mb-4 flex items-start justify-between gap-3 rounded-[4px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-3 text-[12.5px] text-[#284b68]"
        >
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2d72b8]" />
            <span>
              <strong>Offline training boundary:</strong> {meta.boundaryText}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeOpen(false)}
            className="text-[12px] font-medium text-[#2974a6] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Announcements table (surfaces AN-EXPORT-001 in Portfolio 2026!) */}
      {mode === 'announcements' && (
        <div className="rounded-[4px] border border-[#dce1e6] bg-white">
          <div className="border-b border-[#e8ecef] px-4 py-3 text-[12.5px] font-medium text-[#3d4852]">
            Announcements ({announcements.length})
          </div>
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e2e7ec] bg-[#f7f9fa] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-2.5">ANNOUNCEMENT</th>
                <th className="px-4 py-2.5">CREATED DATE</th>
                <th className="px-4 py-2.5">EXPIRATION DATE</th>
                <th className="px-4 py-2.5">STATUS</th>
              </tr>
            </thead>
            <tbody>
              {announcements.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-[#7a8793]">
                    No announcements in this environment.
                  </td>
                </tr>
              ) : (
                announcements.map((an) => (
                  <tr
                    key={an.id}
                    data-testid={`comm.announcements.row.${an.id}`}
                    className="border-b border-[#eef1f4] last:border-b-0"
                  >
                    <td className="px-4 py-3 font-medium text-[#22292f]">
                      {an.displayLabel}
                      <span className="ml-2 rounded bg-[#eef2f6] px-1.5 py-0.5 text-[10.5px] font-normal text-[#5c6873]">
                        Read-only snapshot observation
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#5c6873]">{an.createdDate || '—'}</td>
                    <td className="px-4 py-3 text-[#5c6873]">{an.expirationDate || 'unknown'}</td>
                    <td className="px-4 py-3 text-[#5c6873]">{an.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Resident Center settings (surfaces RC-EXPORT-001 & RC-EXPORT-002 in Portfolio 2026!) */}
      {mode === 'resident-center-settings' && (
        <div className="space-y-4">
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
            <h2 className="mb-3 text-[15px] font-medium text-[#22292f]">
              Resident Center contacts ({residentCenterContacts.length})
            </h2>
            {residentCenterContacts.length === 0 ? (
              <p className="text-[13px] text-[#7a8793]">
                No custom Resident Center directory contacts configured in this environment.
              </p>
            ) : (
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#e2e7ec] bg-[#f7f9fa] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    <th className="px-3 py-2">CONTACT ID</th>
                    <th className="px-3 py-2">CATEGORY</th>
                    <th className="px-3 py-2">DISPLAY LABEL</th>
                  </tr>
                </thead>
                <tbody>
                  {residentCenterContacts.map((rc) => (
                    <tr
                      key={rc.id}
                      data-testid={`comm.rc-contacts.row.${rc.id}`}
                      className="border-b border-[#eef1f4] last:border-b-0"
                    >
                      <td className="px-3 py-2.5 text-[#5c6873]">{rc.id}</td>
                      <td className="px-3 py-2.5 text-[#5c6873]">{rc.category}</td>
                      <td className="px-3 py-2.5 font-medium text-[#22292f]">{rc.displayLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Automated email settings read-only view */}
      {mode === 'automated-email-settings' && (
        <div className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
          <h2 className="mb-3 text-[15px] font-medium text-[#22292f]">
            Automated notification categories (read-only offline simulator)
          </h2>
          <div className="divide-y divide-[#eef1f4] text-[13px]">
            {[
              { name: 'Resident Center welcome & login reminders', state: 'Disabled offline' },
              { name: 'Rent reminder & overdue balance notifications', state: 'Disabled offline' },
              { name: 'Maintenance task & work order notifications', state: 'Disabled offline' },
              { name: 'Rental owner statement delivery emails', state: 'Disabled offline' },
            ].map((row) => (
              <div key={row.name} className="flex items-center justify-between py-3">
                <span className="text-[#22292f]">{row.name}</span>
                <span className="rounded bg-[#eef2f6] px-2 py-0.5 text-[11.5px] text-[#5c6873]">
                  {row.state}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Default offline boundary card for text-messages, mailings, templates, public-site */}
      {mode !== 'announcements' &&
        mode !== 'resident-center-settings' &&
        mode !== 'automated-email-settings' && (
          <div className="flex flex-col items-center justify-center rounded-[4px] border border-[#dce1e6] bg-white px-6 py-12 text-center">
            <Icon className="mb-2.5 h-9 w-9 text-[#b0bcc8]" />
            <h2 className="text-[15px] font-medium text-[#22292f]">{meta.title}</h2>
            <p className="mt-1 max-w-[480px] text-[12.5px] text-[#6d7a87]">{meta.boundaryText}</p>
          </div>
        )}
    </div>
  );
};
