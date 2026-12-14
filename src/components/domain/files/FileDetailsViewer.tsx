import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, Info, MoreHorizontal, Trash2, X } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import type { PropertyFile } from '../../../types/domain';
import { formatExactFileSize } from '../../../utils/documentBlobStore';
import { FILE_CATEGORY_OPTIONS } from '../../../utils/emailDrafts';

interface FileDetailsViewerProps {
  fileId: string;
  textPreview: string | null;
  sha256: string;
  sizeBytes: number;
  testIdPrefix?: 'files.view-modal' | 'rentals.property.files.view-modal';
  onClose: () => void;
  onDownload: (file: PropertyFile) => void;
  onDelete: (file: PropertyFile) => void;
}

export const FileDetailsViewer: React.FC<FileDetailsViewerProps> = ({
  fileId,
  textPreview,
  sha256,
  sizeBytes,
  testIdPrefix = 'files.view-modal',
  onClose,
  onDownload,
  onDelete,
}) => {
  const file = useAppStore((s) => s.propertyFiles.find((f) => f.id === fileId) ?? null);
  const properties = useAppStore((s) => s.properties);
  const updatePropertyFile = useAppStore((s) => s.updatePropertyFile);
  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const environmentSwitchToken = useAppStore((s) => s.environmentSwitchToken);
  const portalRole = useAppStore((s) => s.portalRole);

  const [initialContext] = useState(() => ({
    activeEnvironmentId,
    environmentSwitchToken,
    portalRole,
  }));

  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftCategory, setDraftCategory] = useState('Uncategorized');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (
      activeEnvironmentId !== initialContext.activeEnvironmentId ||
      environmentSwitchToken !== initialContext.environmentSwitchToken ||
      portalRole !== initialContext.portalRole
    ) {
      onClose();
    }
  }, [activeEnvironmentId, environmentSwitchToken, portalRole, initialContext, onClose]);

  useEffect(() => {
    if (file && !isEditing) {
      setDraftTitle(file.title || file.fileName);
      setDraftDescription(file.description || '');
      setDraftCategory(file.category || 'Uncategorized');
    }
  }, [file, isEditing]);

  if (!file) return null;

  const property = file.propertyId
    ? properties.find((p) => p.id === file.propertyId) ?? null
    : null;
  const locationType = file.locationType ?? (file.propertyId ? 'Rental' : 'Account');
  const displayTitle = file.title || file.fileName;
  const extension = file.fileName.includes('.')
    ? file.fileName.split('.').pop()?.toUpperCase() || 'FILE'
    : 'FILE';
  const sharingDisabled = Boolean(file.isMetadataOnlySnapshot || !file.propertyId);

  const startEdit = () => {
    setError(null);
    setNotice(null);
    setDraftTitle(file.title || file.fileName);
    setDraftDescription(file.description || '');
    setDraftCategory(file.category || 'Uncategorized');
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setDraftTitle(file.title || file.fileName);
    setDraftDescription(file.description || '');
    setDraftCategory(file.category || 'Uncategorized');
    setIsEditing(false);
    setError(null);
  };

  const saveEdit = () => {
    setError(null);
    const res = updatePropertyFile(file.id, {
      title: draftTitle,
      description: draftDescription,
      category: draftCategory,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not save file details.');
      return;
    }
    setIsEditing(false);
    setNotice('File details saved. Stored binary bytes and SHA-256 checksum remain unchanged.');
  };

  const handleToggleShare = (audience: 'owners' | 'tenants') => {
    setError(null);
    setNotice(null);
    if (sharingDisabled) {
      setNotice(
        file.isMetadataOnlySnapshot
          ? 'Metadata-only snapshot observations have no stored binary bytes and cannot be shared.'
          : 'Portal audience sharing is only available for property-scoped files.'
      );
      return;
    }
    const patch =
      audience === 'owners'
        ? { sharedWithOwners: !file.sharedWithOwners }
        : { sharedWithTenants: !file.sharedWithTenants };
    const res = updatePropertyFile(file.id, patch);
    if (!res.ok) {
      setError(res.error ?? 'Could not update sharing setting.');
    }
  };

  const downloadTestId =
    testIdPrefix === 'files.view-modal'
      ? 'files.view-modal.action.download'
      : 'rentals.property.files.view-modal.download';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`File details: ${displayTitle}`}
      data-testid={testIdPrefix}
      className="fixed inset-0 z-[85] flex flex-col bg-[#e6eaee]"
    >
      {/* Top dark viewer bar matching Lesson 18 04-file-viewer-details-and-sharing.png */}
      <header className="flex h-[54px] shrink-0 items-center justify-between bg-[#313942] px-4 text-white shadow-sm">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label="Close file viewer"
            data-testid="files.details.action.close"
            onClick={onClose}
            className="rounded p-1.5 text-white/85 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2
              data-testid="files.details.header.title"
              className="truncate text-[15px] font-medium text-white"
            >
              {displayTitle}
            </h2>
            <p className="truncate text-[11.5px] text-white/70">
              {file.fileName} · {formatExactFileSize(sizeBytes)} · SHA-256 verified (
              {sha256.slice(0, 12)}…)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid={downloadTestId}
            onClick={() => onDownload(file)}
            className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white hover:bg-[#55a265]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>
        </div>
      </header>

      {/* Main split body: Preview canvas on left + 360px details & sharing drawer on right */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Document Preview Surface */}
        <div className="flex flex-1 flex-col items-center overflow-y-auto p-6">
          <div className="w-full max-w-[760px] rounded-[4px] border border-[#cfd7de] bg-white shadow-[0_2px_10px_rgba(16,38,56,0.08)]">
            <div className="flex items-center justify-between border-b border-[#e8ecef] bg-[#f8fafb] px-5 py-3 text-[12px] text-[#5c6873]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#22292f]">
                <FileText className="h-4 w-4 text-[#2974a6]" />
                {file.fileName}
              </span>
              <span data-testid="files.details.sha256" className="font-mono text-[11px]">
                SHA-256: {sha256.slice(0, 16)}…
              </span>
            </div>
            <div className="p-6">
              {textPreview !== null ? (
                <pre
                  data-testid={`${testIdPrefix}.content`}
                  className="min-h-[280px] overflow-x-auto whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-[#22292f]"
                >
                  {textPreview}
                </pre>
              ) : (
                <div className="py-12 text-center text-[13px] text-[#5c6873]">
                  Binary file verified ({file.mimeType || 'application/octet-stream'} ·{' '}
                  {formatExactFileSize(sizeBytes)}). Click <strong>Download</strong> to save the
                  exact stored bytes locally.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right File Details & Sharing Panel (360px) */}
        <aside
          data-testid="files.details.panel"
          className="w-full shrink-0 overflow-y-auto border-t border-[#d6dde4] bg-white p-5 md:w-[360px] md:border-t-0 md:border-l"
        >
          {error && (
            <div
              role="alert"
              data-testid="files.details.error"
              className="mb-3 rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-3 py-2 text-[12px] text-[#a32c22]"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              data-testid="files.details.notice"
              className="mb-3 flex items-start gap-2 rounded-[3px] border border-[#c8ddef] bg-[#f2f7fc] px-3 py-2 text-[12px] text-[#284b68]"
            >
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2d72b8]" />
              <span>{notice}</span>
            </div>
          )}

          {/* File details section header */}
          <div className="mb-4 flex items-center justify-between border-b border-[#e8ecef] pb-3">
            <h3 className="text-[16px] font-medium text-[#22292f]">File details</h3>
            <div className="relative flex items-center gap-1.5">
              {!isEditing && (
                <button
                  type="button"
                  data-testid="files.details.action.edit"
                  onClick={startEdit}
                  className="rounded px-2.5 py-1 text-[13px] font-medium text-[#2974a6] hover:bg-[#edf5fa]"
                >
                  Edit
                </button>
              )}
              <button
                type="button"
                aria-label="More file options"
                data-testid="files.details.action.more"
                onClick={() => setMoreMenuOpen((v) => !v)}
                className="rounded p-1 text-[#5c6873] hover:bg-[#edf1f4]"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {moreMenuOpen && (
                <div
                  data-testid="files.details.more-menu"
                  className="absolute top-[34px] right-0 z-20 w-[160px] rounded-[4px] border border-[#cfd7de] bg-white py-1 shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setNotice(
                        'Direct outbound file emailing is disabled in this offline training sandbox. Attach this file inside a local Email Draft instead.'
                      );
                    }}
                    className="block w-full px-3 py-1.5 text-left text-[12.5px] text-[#22292f] hover:bg-[#f2f6fa]"
                  >
                    Email
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onDelete(file);
                      onClose();
                    }}
                    className="flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-[12.5px] text-[#c0392b] hover:bg-[#fdf2f1]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete file</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Editable or Read-only details body */}
          {isEditing ? (
            <div className="space-y-3.5 text-[13px]" data-testid="files.details.edit-form">
              <div>
                <label
                  htmlFor="file-details-title"
                  className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
                >
                  Title
                </label>
                <input
                  id="file-details-title"
                  type="text"
                  data-testid="files.details.edit.title"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[13px] text-[#22292f]"
                />
              </div>

              <div>
                <label
                  htmlFor="file-details-description"
                  className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
                >
                  Description
                </label>
                <textarea
                  id="file-details-description"
                  rows={3}
                  data-testid="files.details.edit.description"
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  className="w-full rounded-[3px] border border-[#cfd7de] px-2.5 py-2 text-[13px] text-[#22292f]"
                />
              </div>

              <div>
                <label
                  htmlFor="file-details-category"
                  className="mb-1 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
                >
                  Category
                </label>
                <select
                  id="file-details-category"
                  data-testid="files.details.edit.category"
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px] text-[#22292f]"
                >
                  {FILE_CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  data-testid="files.details.action.save"
                  onClick={saveEdit}
                  className="h-[34px] rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white hover:bg-[#55a265]"
                >
                  Save
                </button>
                <button
                  type="button"
                  data-testid="files.details.action.cancel"
                  onClick={cancelEdit}
                  className="h-[34px] px-3 text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <dl className="space-y-3.5 text-[13px]">
              <div>
                <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                  TITLE
                </dt>
                <dd data-testid="files.details.value.title" className="mt-0.5 text-[#22292f]">
                  {displayTitle}
                </dd>
              </div>

              <div>
                <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                  DESCRIPTION
                </dt>
                <dd
                  data-testid="files.details.value.description"
                  className="mt-0.5 text-[#3d4852]"
                >
                  {file.description || '—'}
                </dd>
              </div>

              <div className="grid grid-cols-3 gap-2 border-y border-[#eef1f4] py-3">
                <div>
                  <dt className="text-[10px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    CATEGORY
                  </dt>
                  <dd
                    data-testid="files.details.value.category"
                    className="mt-0.5 font-medium text-[#22292f]"
                  >
                    {file.category}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    SIZE
                  </dt>
                  <dd className="mt-0.5 text-[#22292f]">{formatExactFileSize(sizeBytes)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    TYPE
                  </dt>
                  <dd className="mt-0.5 text-[#22292f]">{extension}</dd>
                </div>
              </div>

              <div>
                <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                  UPDATED
                </dt>
                <dd className="mt-0.5 text-[#3d4852]">
                  {file.updatedAt || file.uploadedAt || '—'} by{' '}
                  {file.updatedBy || file.uploadedBy}
                </dd>
              </div>

              <div>
                <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                  FILE NAME
                </dt>
                <dd className="mt-0.5 break-all text-[#3d4852]">{file.fileName}</dd>
              </div>

              <div>
                <dt className="text-[10.5px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                  LOCATION
                </dt>
                <dd className="mt-0.5">
                  {property ? (
                    <Link
                      to={`/rentals/properties/${property.id}`}
                      onClick={onClose}
                      className="font-medium text-[#2974a6] hover:underline"
                    >
                      {property.name} ({locationType})
                    </Link>
                  ) : (
                    <span className="text-[#3d4852]">{locationType}</span>
                  )}
                </dd>
              </div>
            </dl>
          )}

          {/* Sharing Section matching Lesson 18 06-audience-switches-off.png */}
          <div
            data-testid="files.details.sharing"
            className="mt-6 border-t border-[#e2e7ec] pt-5"
          >
            <h3 className="text-[15px] font-medium text-[#22292f]">Sharing</h3>
            <p className="mt-1 text-[12px] text-[#6d7a87]">
              Control local simulator portal visibility for associated audiences. Both switches
              default to Off when a file is uploaded without sharing.
            </p>

            <div className="mt-4 space-y-3">
              {/* Rental owners switch */}
              <div className="flex items-center justify-between rounded-[4px] border border-[#e5eaef] px-3.5 py-2.5">
                <div>
                  <div className="text-[13px] font-medium text-[#22292f]">Rental owners</div>
                  <div className="text-[11.5px] text-[#6d7a87]">
                    {file.sharedWithOwners ? 'Shared with property owners' : 'Off'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(file.sharedWithOwners)}
                  aria-label="Share with Rental owners"
                  data-testid="files.details.share.owners"
                  disabled={sharingDisabled}
                  onClick={() => handleToggleShare('owners')}
                  className={`relative inline-flex h-[22px] w-[40px] shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    file.sharedWithOwners ? 'bg-[#2f9a87]' : 'bg-[#c7d0d8]'
                  }`}
                >
                  <span
                    className={`inline-block h-[16px] w-[16px] transform rounded-full bg-white shadow transition-transform ${
                      file.sharedWithOwners ? 'translate-x-[20px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </div>

              {/* Tenants switch */}
              <div className="flex items-center justify-between rounded-[4px] border border-[#e5eaef] px-3.5 py-2.5">
                <div>
                  <div className="text-[13px] font-medium text-[#22292f]">Tenants</div>
                  <div className="text-[11.5px] text-[#6d7a87]">
                    {file.sharedWithTenants ? 'Shared in Resident Center' : 'Off'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(file.sharedWithTenants)}
                  aria-label="Share with Tenants"
                  data-testid="files.details.share.tenants"
                  disabled={sharingDisabled}
                  onClick={() => handleToggleShare('tenants')}
                  className={`relative inline-flex h-[22px] w-[40px] shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    file.sharedWithTenants ? 'bg-[#2f9a87]' : 'bg-[#c7d0d8]'
                  }`}
                >
                  <span
                    className={`inline-block h-[16px] w-[16px] transform rounded-full bg-white shadow transition-transform ${
                      file.sharedWithTenants ? 'translate-x-[20px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
