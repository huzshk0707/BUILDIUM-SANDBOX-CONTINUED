import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftRight, FileText, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Tabs } from '../../components/primitives/Tabs';
import { getOwnerScopedProperties, getOwnerScopedSharedFiles } from '../../utils/trainingAccounting';
import { getOwnerVisiblePropertyFiles } from '../../utils/roleIsolation';
import { BatchedReportPreviewModal } from '../../components/domain/reports/BatchedReportPreviewModal';

export const RentalOwnerDetailPage: React.FC = () => {
  const { ownerId } = useParams<{ ownerId: string }>();
  const navigate = useNavigate();
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const properties = useAppStore((s) => s.properties);
  const propertyFiles = useAppStore((s) => s.propertyFiles);
  const sharedOwnerFiles = useAppStore((s) => s.sharedOwnerFiles);
  const batchedReports = useAppStore((s) => s.batchedReports);
  const setPortalRole = useAppStore((s) => s.setPortalRole);

  const owner = useMemo(
    () => rentalOwners.find((o) => o.id === ownerId) ?? rentalOwners[0],
    [rentalOwners, ownerId]
  );

  const [activeTab, setActiveTab] = useState<'summary' | 'properties' | 'files'>('files');
  const [confirmSwitchOpen, setConfirmSwitchOpen] = useState(false);
  const [previewFileId, setPreviewFileId] = useState<string | null>(null);

  const ownerProperties = useMemo(
    () => getOwnerScopedProperties(owner, properties),
    [owner, properties]
  );

  const ownerFiles = useMemo(
    () => getOwnerScopedSharedFiles(owner?.id ?? '', sharedOwnerFiles, owner),
    [owner, sharedOwnerFiles]
  );

  const ownerPropertyFiles = useMemo(
    () => (owner ? getOwnerVisiblePropertyFiles(propertyFiles, rentalOwners, owner.id) : []),
    [owner, propertyFiles, rentalOwners]
  );

  const previewFile = useMemo(
    () => ownerFiles.find((f) => f.id === previewFileId) ?? null,
    [ownerFiles, previewFileId]
  );

  const previewSourceBatch = useMemo(
    () => (previewFile ? batchedReports.find((b) => b.id === previewFile.batchId) : undefined),
    [batchedReports, previewFile]
  );

  if (!owner) {
    return (
      <div className="p-6 text-[14px] text-[#5c6873]">Rental owner record not found.</div>
    );
  }

  return (
    <div data-testid="rentals.owner-detail.page" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-normal text-[#22292f]">{owner.name}</h1>
          <p className="mt-0.5 text-[12.5px] text-[#5c6873]">
            Rental owner · {ownerProperties.map((p) => p.name).join(', ') || 'No assigned properties'}
          </p>
        </div>

        <button
          type="button"
          data-testid="rentals.owner-detail.action.sign-in-owner"
          onClick={() => setConfirmSwitchOpen(true)}
          className="inline-flex h-[36px] items-center gap-2 rounded-[4px] border border-[#cfd6dd] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-[#2974a6]" />
          <span>Sign in as Rental Owner</span>
        </button>
      </div>

      <Tabs
        size="primary"
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'summary' | 'properties' | 'files')}
        items={[
          { key: 'summary', label: 'Summary', testId: 'rentals.owner-detail.tab.summary' },
          {
            key: 'properties',
            label: `Properties (${ownerProperties.length})`,
            testId: 'rentals.owner-detail.tab.properties',
          },
          { key: 'files', label: 'Files', testId: 'rentals.owner-detail.tab.files' },
        ]}
      />

      {activeTab === 'summary' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-6 text-[13px] lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  Contact
                </div>
                <div className="mt-1.5 text-[#22292f]">{owner.email || 'Local training account'}</div>
                <div className="text-[#5c6873]">{owner.phone || '—'}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  Assigned Properties
                </div>
                <ul className="mt-1.5 list-inside list-disc text-[#22292f]">
                  {ownerProperties.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/rentals/properties/${p.id}`)}
                        className="text-[#2974a6] hover:underline"
                      >
                        {p.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div
            data-testid="rentals.owner-detail.website-card"
            className="rounded-[4px] border border-[#dce1e6] bg-white p-6 text-[13px] lg:col-span-5"
          >
            <div className="text-[15px] font-medium text-[#22292f]">Rental owner website</div>
            <p className="mt-1.5 text-[12.5px] text-[#5c6873]">
              Preview the isolated Rental Owner Portal for <strong>{owner.name}</strong> locally.
            </p>
            <button
              type="button"
              data-testid="rentals.owner-detail.summary.sign-in-user"
              onClick={() => setConfirmSwitchOpen(true)}
              className="mt-3 inline-flex h-[34px] items-center gap-1.5 rounded-[4px] bg-[#66b376] px-4 text-[12.5px] font-medium text-white hover:bg-[#55a265]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Sign in as user</span>
            </button>
          </div>
        </div>
      ) : activeTab === 'properties' ? (
        <section
          data-testid="rentals.owner-detail.properties-table"
          className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
        >
          <div className="border-b border-[#e2e7ec] bg-[#f8fafb] px-5 py-3 text-[13px] font-semibold text-[#22292f]">
            Owned Properties ({ownerProperties.length})
          </div>
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-5 py-2.5">PROPERTY</th>
                <th className="px-3 py-2.5">ADDRESS</th>
                <th className="px-5 py-2.5">TYPE</th>
              </tr>
            </thead>
            <tbody>
              {ownerProperties.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-6 text-center text-[#6d7985]">
                    No properties assigned to {owner.name}.
                  </td>
                </tr>
              ) : (
                ownerProperties.map((prop) => (
                  <tr
                    key={prop.id}
                    onClick={() => navigate(`/rentals/properties/${prop.id}`)}
                    className="cursor-pointer border-b border-[#ebeff2] hover:bg-[#fafbfc]"
                  >
                    <td className="px-5 py-3 font-medium text-[#2974a6] hover:underline">
                      {prop.name}
                    </td>
                    <td className="px-3 py-3 text-[#22292f]">{prop.address || '—'}</td>
                    <td className="px-5 py-3 text-[#5c6873]">
                      {prop.propertyType || 'Residential - Multi-Family'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      ) : (
        /* Staff-side Owner Files -> Shared Reports readback (matching owner-delivery/owner-files.jpg) */
        <section
          data-testid="rentals.owner-detail.files-section"
          className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
        >
          <div className="border-b border-[#e2e7ec] bg-[#f8fafb] px-5 py-3 text-[13px] font-semibold text-[#22292f]">
            Shared Reports ({ownerFiles.length})
          </div>
          <table
            data-testid="rentals.owner-detail.files-table"
            className="w-full border-collapse text-left text-[13px]"
          >
            <thead>
              <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-5 py-2.5">TITLE</th>
                <th className="px-3 py-2.5">CATEGORY</th>
                <th className="px-3 py-2.5">SHARED WITH</th>
                <th className="px-3 py-2.5">UPLOADED</th>
                <th className="px-5 py-2.5 text-right">SIZE</th>
              </tr>
            </thead>
            <tbody>
              {ownerFiles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#6d7985]">
                    No shared reports have been delivered to {owner.name} yet.
                  </td>
                </tr>
              ) : (
                ownerFiles.map((file) => (
                  <tr
                    key={file.id}
                    data-testid={`rentals.owner-detail.files.row.${file.batchId}`}
                    className="border-b border-[#ebeff2] hover:bg-[#fafbfc]"
                  >
                    <td className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => setPreviewFileId(file.id)}
                        className="inline-flex items-center gap-2 font-medium text-[#2974a6] hover:underline"
                      >
                        <FileText className="h-4 w-4 text-[#c84337]" />
                        <span>{file.fileName}</span>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-[#22292f]">{file.category}</td>
                    <td className="px-3 py-3 text-[#22292f]">{owner.name}</td>
                    <td className="px-3 py-3 text-[#5c6873]">{file.uploadedAt}</td>
                    <td className="px-5 py-3 text-right text-[#5c6873]">{file.sizeLabel}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {ownerPropertyFiles.length > 0 && (
            <div className="border-t border-[#e2e7ec]">
              <div className="border-b border-[#e2e7ec] bg-[#f8fafb] px-5 py-3 text-[13px] font-semibold text-[#22292f]">
                Shared Property Files ({ownerPropertyFiles.length})
              </div>
              <table className="w-full border-collapse text-left text-[13px]">
                <tbody>
                  {ownerPropertyFiles.map((file) => (
                    <tr
                      key={file.id}
                      data-testid={`rentals.owner-detail.property-files.row.${file.id}`}
                      className="border-b border-[#ebeff2] last:border-b-0 hover:bg-[#fafbfc]"
                    >
                      <td className="px-5 py-3 font-medium text-[#22292f]">
                        <span className="inline-flex items-center gap-2">
                          <FileText className="h-4 w-4 text-[#2974a6]" />
                          {file.title || file.fileName}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[#22292f]">{file.category}</td>
                      <td className="px-3 py-3 text-[#5c6873]">{owner.name}</td>
                      <td className="px-3 py-3 text-[#5c6873]">
                        {file.updatedAt || file.uploadedAt || '—'}
                      </td>
                      <td className="px-5 py-3 text-right text-[#5c6873]">{file.sizeLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Owner Role Switch Confirmation Notice (matching role-views/07-owner-role-switch-notice.png) */}
      {confirmSwitchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sign in as rental owner"
          data-testid="owner-portal.role-switch-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="w-full max-w-[460px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]">
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6 py-4">
              <h2 className="text-[16px] font-semibold text-[#22292f]">Switch portal view</h2>
              <button
                type="button"
                aria-label="Close role switch modal"
                onClick={() => setConfirmSwitchOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-6 py-5 text-[13.5px] leading-relaxed text-[#22292f]">
              <p>
                Sign out, then sign back in as <strong>&quot;{owner.name}&quot;</strong>?
              </p>
              <p className="mt-2 text-[12px] text-[#5c6873]">
                Local training simulator switch only — no real credentials or external login are
                used.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setConfirmSwitchOpen(false)}
                className="h-[36px] rounded-[4px] border border-[#d4dbe1] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f2f5f7]"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="owner-portal.role-switch.confirm"
                onClick={() => {
                  setConfirmSwitchOpen(false);
                  setPortalRole('owner', owner.id);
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

      {previewFile && (
        <BatchedReportPreviewModal
          sharedFile={previewFile}
          batch={previewSourceBatch}
          hideShare
          onClose={() => setPreviewFileId(null)}
        />
      )}
    </div>
  );
};
