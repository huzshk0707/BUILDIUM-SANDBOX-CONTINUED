import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Info, MoreHorizontal, Upload } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { FileLocationType, PropertyFile } from '../../types/domain';
import { PopoverMenu } from '../../components/primitives/Dropdowns';
import {
  FILE_CATEGORY_OPTIONS,
  UploadFileModal,
} from '../../components/domain/files/UploadFileModal';
import { FileDetailsViewer } from '../../components/domain/files/FileDetailsViewer';
import {
  deleteArtifactBytes,
  loadAndVerifyArtifactBytes,
} from '../../utils/documentBlobStore';
import {
  captureAsyncAccessContext,
  isAsyncAccessContextValid,
} from '../../utils/roleIsolation';
import { downloadBinaryFile } from '../../utils/pdfZipGenerator';
import { formatMatchCount } from '../../utils/formatters';

export const AllFilesPage: React.FC = () => {
  const propertyFiles = useAppStore((s) => s.propertyFiles);
  const properties = useAppStore((s) => s.properties);
  const addPropertyFile = useAppStore((s) => s.addPropertyFile);
  const deletePropertyFile = useAppStore((s) => s.deletePropertyFile);

  const [locationFilter, setLocationFilter] = useState<'all' | FileLocationType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [uploadedRange, setUploadedRange] = useState<'last-60' | 'all'>('last-60');
  const [searchQuery, setSearchQuery] = useState('');

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewingFile, setViewingFile] = useState<{
    file: PropertyFile;
    textPreview: string | null;
    sha256: string;
    sizeBytes: number;
  } | null>(null);

  const propertyMap = useMemo(
    () => new Map(properties.map((p) => [p.id, p])),
    [properties]
  );

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return propertyFiles.filter((file) => {
      const loc: FileLocationType =
        file.locationType ?? (file.propertyId ? 'Rental' : 'Account');
      if (locationFilter !== 'all' && loc !== locationFilter) return false;
      if (categoryFilter !== 'all' && file.category !== categoryFilter) return false;
      if (q) {
        const propName = file.propertyId ? (propertyMap.get(file.propertyId)?.name ?? '') : '';
        const hay = `${file.title ?? file.fileName} ${file.fileName} ${file.description ?? ''} ${file.category} ${propName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [propertyFiles, locationFilter, categoryFilter, searchQuery, propertyMap]);

  const handleDownload = async (file: PropertyFile) => {
    setErrorMessage(null);
    setNoticeMessage(null);
    if (file.isMetadataOnlySnapshot || !file.artifactId) {
      setErrorMessage(
        `Document unavailable: "${file.title ?? file.fileName}" is a metadata-only record with no persisted binary bytes in browser storage.`
      );
      return;
    }
    const capturedContext = captureAsyncAccessContext(useAppStore.getState());
    const verified = await loadAndVerifyArtifactBytes(
      file.artifactId,
      file.sha256,
      file.title ?? file.fileName,
      capturedContext.environmentId
    );
    const latest = useAppStore.getState();
    if (
      !isAsyncAccessContextValid(capturedContext, latest) ||
      !latest.propertyFiles.some((f) => f.id === file.id)
    ) {
      return;
    }
    if (!verified.ok) {
      setErrorMessage(verified.error);
      return;
    }
    downloadBinaryFile(
      verified.bytes,
      file.fileName,
      file.mimeType || 'application/octet-stream'
    );
  };

  const handleView = async (file: PropertyFile) => {
    setErrorMessage(null);
    setNoticeMessage(null);
    if (file.isMetadataOnlySnapshot || !file.artifactId) {
      setErrorMessage(
        `Document unavailable: "${file.title ?? file.fileName}" is a metadata-only record with no persisted binary bytes in browser storage.`
      );
      return;
    }
    const capturedContext = captureAsyncAccessContext(useAppStore.getState());
    const verified = await loadAndVerifyArtifactBytes(
      file.artifactId,
      file.sha256,
      file.title ?? file.fileName,
      capturedContext.environmentId
    );
    const latest = useAppStore.getState();
    if (
      !isAsyncAccessContextValid(capturedContext, latest) ||
      !latest.propertyFiles.some((f) => f.id === file.id)
    ) {
      return;
    }
    if (!verified.ok) {
      setErrorMessage(verified.error);
      return;
    }
    const isText =
      (file.mimeType ?? '').startsWith('text/') ||
      /\.(txt|csv|md|json|log)$/i.test(file.fileName);
    const textPreview = isText ? new TextDecoder('utf-8').decode(verified.bytes) : null;
    setViewingFile({
      file,
      textPreview,
      sha256: verified.sha256,
      sizeBytes: verified.bytes.byteLength,
    });
  };

  const handleDelete = async (file: PropertyFile) => {
    setErrorMessage(null);
    const capturedEnvId = useAppStore.getState().activeEnvironmentId;
    deletePropertyFile(file.id);
    if (file.artifactId) {
      await deleteArtifactBytes(file.artifactId, capturedEnvId);
    }
    setNoticeMessage(`Deleted "${file.title ?? file.fileName}" from local storage.`);
  };

  return (
    <div data-testid="files.all-files.page" className="space-y-4">
      {/* Page header matching 22-all-files-result.png */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-normal tracking-[-0.01em] text-[#22292f]">Files</h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="files.all-files.action.upload-account-file"
            onClick={() => setUploadModalOpen(true)}
            className="inline-flex h-[36px] items-center gap-1.5 rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#55a265]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload account file</span>
          </button>
          <button
            type="button"
            data-testid="files.all-files.action.manage-categories"
            onClick={() =>
              setNoticeMessage(
                'Manage categories is a read-only training boundary in this simulator pass.'
              )
            }
            className="h-[36px] rounded-[4px] border border-[#cfd7de] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
          >
            Manage categories
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          data-testid="files.all-files.error"
          className="flex items-center justify-between rounded-[4px] border border-[#f0c2be] bg-[#fdf2f1] px-4 py-3 text-[13px] text-[#a32c22]"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="ml-3 text-[12px] font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {noticeMessage && (
        <div
          role="status"
          data-testid="files.all-files.notice"
          className="flex items-center justify-between rounded-[4px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-2.5 text-[13px] text-[#284b68]"
        >
          <span className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-[#2d72b8]" />
            <span>{noticeMessage}</span>
          </span>
          <button
            type="button"
            onClick={() => setNoticeMessage(null)}
            className="ml-3 text-[12px] font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter bar + Table card matching 22-all-files-result.png & 23-file-actions.png */}
      <section className="overflow-visible rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
        <div className="flex flex-wrap items-end gap-3 border-b border-[#e5eaef] bg-[#f8fafb] px-4 py-3.5">
          <div>
            <label
              htmlFor="all-files-location"
              className="mb-1 block text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Location
            </label>
            <select
              id="all-files-location"
              data-testid="files.all-files.filter.location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value as 'all' | FileLocationType)}
              className="h-[34px] min-w-[160px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f]"
            >
              <option value="all">All locations</option>
              <option value="Rental">Rental</option>
              <option value="Account">Account</option>
              <option value="Rental owner">Rental owner</option>
              <option value="Tenant">Tenant</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="all-files-category"
              className="mb-1 block text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Category
            </label>
            <select
              id="all-files-category"
              data-testid="files.all-files.filter.category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-[34px] min-w-[160px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f]"
            >
              <option value="all">All Categories</option>
              {FILE_CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="all-files-uploaded"
              className="mb-1 block text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Uploaded
            </label>
            <select
              id="all-files-uploaded"
              data-testid="files.all-files.filter.uploaded"
              value={uploadedRange}
              onChange={(e) => setUploadedRange(e.target.value as 'last-60' | 'all')}
              className="h-[34px] min-w-[140px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f]"
            >
              <option value="last-60">Last 60 days</option>
              <option value="all">All dates</option>
            </select>
          </div>

          <div className="min-w-[180px] flex-1 max-w-[260px]">
            <label
              htmlFor="all-files-search"
              className="mb-1 block text-[10px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Search
            </label>
            <input
              id="all-files-search"
              type="text"
              data-testid="files.all-files.filter.search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Title, description, property..."
              className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-[#ebeff2] px-4 py-2 text-[12px] text-[#5c6873]">
          <span data-testid="files.all-files.match-count">
            {formatMatchCount(filteredFiles.length)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table
            data-testid="files.all-files.table"
            className="w-full border-collapse text-left text-[13px]"
          >
            <thead>
              <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="w-[36px] px-4 py-2.5">
                  <input type="checkbox" aria-label="Select all files" disabled />
                </th>
                <th className="px-3 py-2.5">TITLE</th>
                <th className="px-3 py-2.5">SHARING</th>
                <th className="px-3 py-2.5">CATEGORY</th>
                <th className="px-3 py-2.5">LOCATION</th>
                <th className="px-3 py-2.5">LAST MODIFIED BY</th>
                <th className="w-[56px] px-4 py-2.5 text-right" />
              </tr>
            </thead>
            <tbody>
              {filteredFiles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#6d7a87]">
                    No files match the current filter.
                  </td>
                </tr>
              ) : (
                filteredFiles.map((file) => {
                  const prop = file.propertyId ? propertyMap.get(file.propertyId) : undefined;
                  const loc: FileLocationType =
                    file.locationType ?? (file.propertyId ? 'Rental' : 'Account');
                  const displayTitle = file.title || file.fileName;

                  return (
                    <tr
                      key={file.id}
                      data-testid={`files.all-files.row.${file.id}`}
                      className="border-b border-[#ebeff2] last:border-b-0 hover:bg-[#fafbfc]"
                    >
                      <td className="px-4 py-3 align-top">
                        <input type="checkbox" aria-label={`Select ${displayTitle}`} />
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="flex items-start gap-2">
                          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#5c6873]" />
                          <div>
                            <button
                              type="button"
                              data-testid={`files.all-files.row.${file.id}.title`}
                              onClick={() => void handleView(file)}
                              className="text-left font-medium text-[#2974a6] hover:underline"
                            >
                              {displayTitle}
                            </button>
                            {file.description && (
                              <div className="mt-0.5 text-[12px] italic text-[#5c6873]">
                                {file.description}
                              </div>
                            )}
                            {file.isMetadataOnlySnapshot && (
                              <div className="mt-0.5 text-[11px] text-[#8a5d10]">
                                Metadata-only snapshot observation (file bytes not in archive)
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td
                        data-testid={`files.all-files.row.${file.id}.sharing`}
                        className="px-3 py-3 align-top text-[#5c6873]"
                      >
                        {file.sharing || ''}
                      </td>
                      <td
                        data-testid={`files.all-files.row.${file.id}.category`}
                        className="px-3 py-3 align-top text-[#22292f]"
                      >
                        {file.category}
                      </td>
                      <td
                        data-testid={`files.all-files.row.${file.id}.location`}
                        className="px-3 py-3 align-top"
                      >
                        {prop ? (
                          <div>
                            <Link
                              to={`/rentals/properties/${prop.id}`}
                              className="font-medium text-[#2974a6] hover:underline"
                            >
                              {prop.name}
                            </Link>
                            <div className="text-[12px] italic text-[#5c6873]">{loc}</div>
                          </div>
                        ) : (
                          <span className="text-[#22292f]">{loc}</span>
                        )}
                      </td>
                      <td className="px-3 py-3 align-top text-[12.5px] text-[#5c6873]">
                        <div className="text-[#22292f]">{file.uploadedBy}</div>
                        <div className="text-[11.5px]">{file.uploadedAt}</div>
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <PopoverMenu
                          align="right"
                          trigger={({ toggle }) => (
                            <button
                              type="button"
                              aria-label={`Actions for ${displayTitle}`}
                              data-testid={`files.all-files.row.${file.id}.menu`}
                              onClick={toggle}
                              className="inline-flex h-[28px] w-[28px] items-center justify-center rounded-full border border-[#cfd7de] bg-white text-[#5c6873] hover:bg-[#f1f4f7]"
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          )}
                          items={[
                            {
                              label: 'Delete',
                              testId: `files.all-files.row.${file.id}.delete`,
                              onClick: () => void handleDelete(file),
                            },
                            {
                              label: 'Email',
                              testId: `files.all-files.row.${file.id}.email`,
                              onClick: () =>
                                setNoticeMessage(
                                  'Outbound file email delivery is disabled in this offline training sandbox.'
                                ),
                            },
                            {
                              label: 'Download',
                              testId: `files.all-files.row.${file.id}.download`,
                              onClick: () => void handleDownload(file),
                            },
                            {
                              label: 'View',
                              testId: `files.all-files.row.${file.id}.view`,
                              onClick: () => void handleView(file),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {uploadModalOpen && (
        <UploadFileModal
          propertyId={null}
          locationType="Account"
          onClose={() => setUploadModalOpen(false)}
          onSaved={(savedFiles) => {
            for (const f of savedFiles) {
              addPropertyFile(f);
            }
            setUploadModalOpen(false);
          }}
        />
      )}

      {/* Verified Full-Screen File Details & Sharing Viewer (Lesson 18) */}
      {viewingFile && (
        <FileDetailsViewer
          fileId={viewingFile.file.id}
          textPreview={viewingFile.textPreview}
          sha256={viewingFile.sha256}
          sizeBytes={viewingFile.sizeBytes}
          testIdPrefix="files.view-modal"
          onClose={() => setViewingFile(null)}
          onDownload={(f) => void handleDownload(f)}
          onDelete={(f) => void handleDelete(f)}
        />
      )}
    </div>
  );
};
