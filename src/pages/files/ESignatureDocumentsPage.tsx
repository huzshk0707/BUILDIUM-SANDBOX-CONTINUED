import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileSignature, Info, Search } from 'lucide-react';

type ESignTabId = 'documents' | 'templates' | 'merge-fields' | 'settings' | 'event-history';

const MERGE_FIELDS = [
  { token: '<<Tenant First Name>>', category: 'Tenant', description: 'Primary tenant first name' },
  { token: '<<Tenant Last Name>>', category: 'Tenant', description: 'Primary tenant last name' },
  { token: '<<Property Name>>', category: 'Property', description: 'Rental property display name' },
  { token: '<<Unit Number>>', category: 'Property', description: 'Leased unit number or label' },
  { token: '<<Lease Start Date>>', category: 'Lease', description: 'Lease term start date' },
  { token: '<<Lease End Date>>', category: 'Lease', description: 'Lease term end date' },
  { token: '<<Monthly Rent>>', category: 'Lease', description: 'Contractual recurring rent amount' },
  { token: '<<Security Deposit>>', category: 'Lease', description: 'Security deposit amount' },
];

export const ESignatureDocumentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ESignTabId>('documents');
  const [docTypeFilter, setDocTypeFilter] = useState('All types');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [searchQuery, setSearchQuery] = useState('');
  const [boundaryNotice, setBoundaryNotice] = useState<string | null>(null);

  return (
    <div className="px-6 py-5" data-testid="files.esignature.page">
      {/* Header matching Lesson 18 09-esignature-documents-tab.png */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[24px] font-normal text-[#22292f]">eSignature Documents</h1>
            <span className="rounded-[3px] border border-[#d6dde4] bg-[#f7f9fa] px-2 py-0.5 text-[11px] font-medium text-[#5c6873]">
              Powered by Dropbox Sign
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="files.esign.action.add-other"
            onClick={() =>
              setBoundaryNotice(
                'Dropbox Sign eSignature requests and external signing packets are disabled in this offline training sandbox.'
              )
            }
            className="h-[36px] rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white hover:bg-[#55a265]"
          >
            Add other document
          </button>
          <button
            type="button"
            data-testid="files.esign.action.add-draft-lease"
            onClick={() => navigate('/rentals/draft-leases')}
            className="h-[36px] rounded-[4px] border border-[#cfd7de] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f7f9]"
          >
            Add draft lease
          </button>
        </div>
      </div>

      {boundaryNotice && (
        <div
          role="status"
          data-testid="files.esign.boundary-notice"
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

      {/* Tabs: Documents | Templates | Merge fields | Settings | Event history */}
      <div className="mb-4 flex flex-wrap items-center gap-6 border-b border-[#dce1e6]">
        {(
          [
            { id: 'documents', label: 'Documents' },
            { id: 'templates', label: 'Templates' },
            { id: 'merge-fields', label: 'Merge fields' },
            { id: 'settings', label: 'Settings' },
            { id: 'event-history', label: 'Event history' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`files.esign.tab.${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`border-b-2 pb-2.5 text-[13.5px] font-medium ${
              activeTab === tab.id
                ? 'border-[#2f9a87] text-[#22292f]'
                : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Documents */}
      {activeTab === 'documents' && (
        <section
          data-testid="files.esign.panel.documents"
          className="rounded-[4px] border border-[#dce1e6] bg-white"
        >
          <div className="flex flex-wrap items-end gap-3 border-b border-[#e8ecef] bg-[#f8fafb] px-4 py-3.5">
            <div>
              <label
                htmlFor="esign-doc-types"
                className="mb-1 block text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Document types
              </label>
              <select
                id="esign-doc-types"
                value={docTypeFilter}
                onChange={(e) => setDocTypeFilter(e.target.value)}
                className="h-[34px] min-w-[160px] rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px]"
              >
                <option value="All types">All types</option>
                <option value="Lease">Lease</option>
                <option value="Addendum">Addendum</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="esign-status"
                className="mb-1 block text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                eSignature status
              </label>
              <select
                id="esign-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-[34px] min-w-[160px] rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px]"
              >
                <option value="All statuses">All statuses</option>
                <option value="Not sent">Not sent</option>
                <option value="Sent">Sent</option>
                <option value="Signed">Signed</option>
                <option value="Voided">Voided</option>
              </select>
            </div>
            <div className="min-w-[200px] flex-1 max-w-[300px]">
              <label
                htmlFor="esign-search"
                className="mb-1 block text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase"
              >
                Search
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#8a97a4]" />
                <input
                  id="esign-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search document title..."
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white pr-3 pl-8 text-[13px]"
                />
              </div>
            </div>
          </div>

          <div className="border-b border-[#ebeff2] px-4 py-2 text-[12px] text-[#5c6873]">
            0 results
          </div>

          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <FileSignature className="mb-2.5 h-9 w-9 text-[#b0bcc8]" />
            <h2 className="text-[15px] font-medium text-[#22292f]">No eSignature documents</h2>
            <p className="mt-1 max-w-[460px] text-[12.5px] text-[#6d7a87]">
              There are 0 eSignature documents in this environment. External Dropbox Sign delivery
              and signature requests are disabled in this offline training sandbox.
            </p>
          </div>
        </section>
      )}

      {/* Tab 2: Templates (matches 10-esignature-templates-tab.png) */}
      {activeTab === 'templates' && (
        <section
          data-testid="files.esign.panel.templates"
          className="space-y-3"
        >
          <div className="flex items-start gap-2.5 rounded-[4px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-3 text-[13px] text-[#284b68]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2d72b8]" />
            <span>Templates are currently only available for leases and addenda.</span>
          </div>

          <div className="rounded-[4px] border border-[#dce1e6] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8ecef] px-4 py-3">
              <div className="flex items-center gap-2 text-[12.5px] text-[#5c6873]">
                <span className="rounded-[3px] border border-[#cfd7de] bg-[#f7f9fa] px-2.5 py-1 font-medium text-[#22292f]">
                  (2) Lease, Addendum
                </span>
                <span>0 matches</span>
              </div>
              <button
                type="button"
                data-testid="files.esign.action.create-template"
                onClick={() =>
                  setBoundaryNotice(
                    'Creating Dropbox Sign eSignature templates is disabled in this offline training sandbox.'
                  )
                }
                className="h-[34px] rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white hover:bg-[#55a265]"
              >
                Create template
              </button>
            </div>
            <div className="px-6 py-12 text-center text-[13px] text-[#7a8793]">
              No eSignature lease or addendum templates exist in this environment.
            </div>
          </div>
        </section>
      )}

      {/* Tab 3: Merge fields */}
      {activeTab === 'merge-fields' && (
        <section
          data-testid="files.esign.panel.merge-fields"
          className="rounded-[4px] border border-[#dce1e6] bg-white"
        >
          <div className="border-b border-[#e8ecef] px-4 py-3 text-[13px] text-[#5c6873]">
            Read-only reference of standard Buildium lease and document merge fields.
          </div>
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e2e7ec] bg-[#f7f9fa] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-2.5">MERGE FIELD</th>
                <th className="px-4 py-2.5">CATEGORY</th>
                <th className="px-4 py-2.5">DESCRIPTION</th>
              </tr>
            </thead>
            <tbody>
              {MERGE_FIELDS.map((mf) => (
                <tr key={mf.token} className="border-b border-[#eef1f4] last:border-b-0">
                  <td className="px-4 py-2.5 font-mono text-[12px] text-[#1c5980]">{mf.token}</td>
                  <td className="px-4 py-2.5 text-[#5c6873]">{mf.category}</td>
                  <td className="px-4 py-2.5 text-[#22292f]">{mf.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Tab 4: Settings (matches 12-esignature-settings-tab.png) */}
      {activeTab === 'settings' && (
        <section
          data-testid="files.esign.panel.settings"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-6"
        >
          <h2 className="text-[16px] font-medium text-[#22292f]">Document Settings</h2>
          <p className="mt-2 text-[13px] text-[#3d4852]">
            Automatically share fully signed documents with recipients?
          </p>
          <p className="mt-1 text-[12px] text-[#6d7a87]">
            Read-only offline simulator view. External eSignature auto-sharing cannot be enabled in
            local training mode.
          </p>

          <div className="mt-4 space-y-3">
            <label className="flex cursor-not-allowed items-center gap-2.5 text-[13px] text-[#5c6873]">
              <input
                type="checkbox"
                disabled
                checked={false}
                readOnly
                data-testid="files.esign.settings.residents"
                className="h-4 w-4 rounded border-[#cfd7de]"
              />
              <span>Residents</span>
            </label>
            <label className="flex cursor-not-allowed items-center gap-2.5 text-[13px] text-[#5c6873]">
              <input
                type="checkbox"
                disabled
                checked={false}
                readOnly
                data-testid="files.esign.settings.owners"
                className="h-4 w-4 rounded border-[#cfd7de]"
              />
              <span>Rental Owners</span>
            </label>
          </div>
        </section>
      )}

      {/* Tab 5: Event history (matches 13-esignature-event-history-tab.png) */}
      {activeTab === 'event-history' && (
        <section
          data-testid="files.esign.panel.event-history"
          className="rounded-[4px] border border-[#dce1e6] bg-white"
        >
          <div className="border-b border-[#e8ecef] px-4 py-3 text-[12px] text-[#5c6873]">
            0 signature events
          </div>
          <div className="px-6 py-12 text-center text-[13px] text-[#7a8793]">
            No eSignature audit events have been recorded. External Dropbox Sign signing requests
            and webhook callbacks are disabled in this offline simulator.
          </div>
        </section>
      )}
    </div>
  );
};
