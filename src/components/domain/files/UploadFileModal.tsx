import React, { useRef, useState } from 'react';
import { CheckCircle2, Info, Trash2, UploadCloud, X } from 'lucide-react';
import type { FileLocationType, PropertyFile } from '../../../types/domain';
import { useAppStore } from '../../../store/useAppStore';
import {
  ArtifactPersistenceError,
  deleteArtifactBytes,
  formatExactFileSize,
  loadAndVerifyArtifactBytes,
  saveVerifiedBinaryFile,
} from '../../../utils/documentBlobStore';

import { FILE_CATEGORY_OPTIONS } from '../../../utils/emailDrafts';

export { FILE_CATEGORY_OPTIONS };

interface StagedUploadRow {
  localId: string;
  file: File;
  title: string;
  category: string;
  description: string;
  sizeBytes: number;
  mimeType: string;
}

interface UploadFileModalProps {
  propertyId: string | null;
  propertyName?: string;
  locationType?: FileLocationType;
  onClose: () => void;
  onSaved: (files: PropertyFile[]) => void | Promise<void>;
}

export const UploadFileModal: React.FC<UploadFileModalProps> = ({
  propertyId,
  propertyName,
  locationType,
  onClose,
  onSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stagedRows, setStagedRows] = useState<StagedUploadRow[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shareBoundaryOpen, setShareBoundaryOpen] = useState(false);

  const effectiveLocation: FileLocationType =
    locationType ?? (propertyId ? 'Rental' : 'Account');

  const stageFiles = (fileList: FileList | File[]) => {
    setErrorMessage(null);
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;
    const nextRows: StagedUploadRow[] = incoming.map((file, idx) => ({
      localId: `stage-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      file,
      title: file.name,
      category: 'Uncategorized',
      description: '',
      sizeBytes: file.size,
      mimeType: file.type || (file.name.endsWith('.txt') ? 'text/plain' : 'application/octet-stream'),
    }));
    setStagedRows((prev) => [...prev, ...nextRows]);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      stageFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      stageFiles(e.dataTransfer.files);
    }
  };

  const updateRow = (localId: string, patch: Partial<StagedUploadRow>) => {
    setStagedRows((prev) =>
      prev.map((row) => (row.localId === localId ? { ...row, ...patch } : row))
    );
  };

  const removeRow = (localId: string) => {
    setStagedRows((prev) => prev.filter((row) => row.localId !== localId));
  };

  const handleSave = async () => {
    setErrorMessage(null);
    setShareBoundaryOpen(false);
    if (stagedRows.length === 0) {
      setErrorMessage('Select at least one file to upload before saving.');
      return;
    }

    setIsSaving(true);
    const { activeEnvironmentId: capturedEnvId, environmentSwitchToken: capturedToken } =
      useAppStore.getState();
    const persistedArtifactIds: string[] = [];

    try {
      const savedRecords: PropertyFile[] = [];
      const nowStamp = '12/13/2026 10:30 AM';

      for (const row of stagedRows) {
        const trimmedTitle = row.title.trim() || row.file.name;
        const arrayBuffer = await row.file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        const fileId = `pfile-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const artifactId = `artifact-file-${fileId}`;

        // Persist bytes durably to IndexedDB in the captured namespace FIRST.
        const persisted = await saveVerifiedBinaryFile(artifactId, bytes, capturedEnvId);
        persistedArtifactIds.push(persisted.artifactId);

        // Verify durable readback + SHA-256 integrity before registering metadata or reporting success
        const readback = await loadAndVerifyArtifactBytes(
          persisted.artifactId,
          persisted.sha256,
          trimmedTitle,
          capturedEnvId
        );
        if (!readback.ok) {
          throw new ArtifactPersistenceError(persisted.artifactId, readback.error);
        }

        savedRecords.push({
          id: fileId,
          propertyId,
          locationType: effectiveLocation,
          fileName: row.file.name,
          title: trimmedTitle,
          description: row.description.trim(),
          category: row.category || 'Uncategorized',
          // Plain Save leaves Sharing blank (PR #14 / Lesson 14 & Lesson 18 verified readback)
          sharing: '',
          sharedWithOwners: false,
          sharedWithTenants: false,
          sizeBytes: persisted.sizeBytes,
          sizeLabel: formatExactFileSize(persisted.sizeBytes),
          sha256: persisted.sha256,
          artifactId: persisted.artifactId,
          isMetadataOnlySnapshot: false,
          uploadedBy: 'Training Staff',
          uploadedAt: nowStamp,
          updatedAt: nowStamp,
          updatedBy: 'Training Staff',
          mimeType: row.mimeType,
        });
      }

      // Guard against mid-flight environment switch or reset before mutating active store
      const latest = useAppStore.getState();
      if (
        latest.activeEnvironmentId !== capturedEnvId ||
        latest.environmentSwitchToken !== capturedToken ||
        latest.portalRole !== 'staff'
      ) {
        for (const id of persistedArtifactIds) {
          await deleteArtifactBytes(id, capturedEnvId);
        }
        setErrorMessage(
          'Upload cancelled because the active sandbox role or environment changed while saving.'
        );
        return;
      }

      await onSaved(savedRecords);
    } catch (err) {
      for (const id of persistedArtifactIds) {
        await deleteArtifactBytes(id, capturedEnvId);
      }
      const msg =
        err instanceof ArtifactPersistenceError
          ? `File could not be saved: ${err.message}`
          : `File upload failed: ${err instanceof Error ? err.message : String(err)}`;
      setErrorMessage(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Upload File"
      data-testid="files.upload-modal"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#102638]/55 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-[4px] bg-white shadow-[0_14px_36px_rgba(16,38,56,0.28)]">
        {/* Header matching 17-upload-default.png & 19-upload-ready-description.png */}
        <div className="flex items-center justify-between border-b border-[#e2e7ec] px-6 py-4">
          <div>
            <h2 className="text-[20px] font-normal text-[#22292f]">Upload File</h2>
            {propertyName && (
              <p className="mt-0.5 text-[12px] text-[#5c6873]">
                Location: {propertyName} ({effectiveLocation})
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={isSaving}
            aria-label="Close Upload File modal"
            onClick={onClose}
            className="rounded p-1 text-[#7a8793] hover:bg-[#edf1f4] hover:text-[#22292f] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {errorMessage && (
            <div
              role="alert"
              data-testid="files.upload-modal.error"
              className="mb-4 rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-4 py-3 text-[13px] text-[#a32c22]"
            >
              {errorMessage}
            </div>
          )}

          {shareBoundaryOpen && (
            <div
              role="status"
              data-testid="files.upload-modal.share-boundary-notice"
              className="mb-4 flex items-start gap-2.5 rounded-[3px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-3 text-[12.5px] text-[#284b68]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2d72b8]" />
              <div>
                <strong>Training boundary:</strong> File sharing and external portal permissions
                are disabled in this offline staff training pass. Use <strong>Save</strong> to store
                the file locally with <strong>Sharing</strong> left blank.
              </div>
            </div>
          )}

          {/* Drag & Drop / Browse area */}
          <div
            data-testid="files.upload-modal.dropzone"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center rounded-[4px] border-2 border-dashed px-6 py-8 text-center transition-colors ${
              isDragging
                ? 'border-[#2f9a87] bg-[#eef8f6]'
                : 'border-[#c8d2dc] bg-[#fafbfc] hover:border-[#9fb2c2]'
            }`}
          >
            <UploadCloud className="mb-2 h-8 w-8 text-[#7c8c9c]" />
            <div className="text-[13.5px] text-[#3d4852]">
              Drag &amp; Drop files here or{' '}
              <button
                type="button"
                data-testid="files.upload-modal.action.browse"
                onClick={() => fileInputRef.current?.click()}
                className="font-medium text-[#2974a6] hover:underline"
              >
                Browse
              </button>
            </div>
            <p className="mt-1 text-[11.5px] text-[#7a8793]">
              Files are stored locally in IndexedDB with SHA-256 verification.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              data-testid="files.upload-modal.file-input"
              onChange={handleFileInputChange}
              className="hidden"
            />
          </div>

          {/* Staged file metadata table matching 19-upload-ready-description.png */}
          {stagedRows.length > 0 && (
            <div className="mt-5 space-y-3" data-testid="files.upload-modal.staged-list">
              <div className="h-[8px] w-full overflow-hidden rounded-full bg-[#e2e7ec]">
                <div className="h-full w-full bg-[#2f9a87] transition-all" />
              </div>

              <div className="overflow-x-auto rounded-[4px] border border-[#dce1e6]">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#e2e7ec] bg-[#f7f9fa] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                      <th className="w-[36%] px-3 py-2.5">TITLE</th>
                      <th className="w-[24%] px-3 py-2.5">CATEGORY</th>
                      <th className="w-[34%] px-3 py-2.5">DESCRIPTION</th>
                      <th className="w-[6%] px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {stagedRows.map((row, idx) => (
                      <tr
                        key={row.localId}
                        data-testid={`files.upload-modal.row.${idx}`}
                        className="border-b border-[#eceff2] last:border-b-0"
                      >
                        <td className="px-3 py-2.5 align-top">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2f9a87]" />
                            <input
                              type="text"
                              aria-label="File title"
                              data-testid={`files.upload-modal.row.${idx}.title`}
                              value={row.title}
                              onChange={(e) => updateRow(row.localId, { title: e.target.value })}
                              className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[13px] text-[#22292f]"
                            />
                          </div>
                          <div className="mt-1 pl-6 text-[11px] text-[#6d7a87]">
                            {row.file.name} · {formatExactFileSize(row.sizeBytes)}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <select
                            aria-label="File category"
                            data-testid={`files.upload-modal.row.${idx}.category`}
                            value={row.category}
                            onChange={(e) => updateRow(row.localId, { category: e.target.value })}
                            className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[13px] text-[#22292f]"
                          >
                            {FILE_CATEGORY_OPTIONS.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <input
                            type="text"
                            aria-label="File description"
                            data-testid={`files.upload-modal.row.${idx}.description`}
                            value={row.description}
                            onChange={(e) =>
                              updateRow(row.localId, { description: e.target.value })
                            }
                            placeholder="Optional description..."
                            className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[13px] text-[#22292f]"
                          />
                        </td>
                        <td className="px-2 py-2.5 align-top text-right">
                          <button
                            type="button"
                            aria-label={`Remove ${row.title}`}
                            onClick={() => removeRow(row.localId)}
                            className="mt-1 rounded p-1 text-[#7a8793] hover:bg-[#fdf2f1] hover:text-[#c84337]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer matching 19-upload-ready-description.png: Save | Save and share | Cancel */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-6 py-3.5">
          <button
            type="button"
            disabled={isSaving || stagedRows.length === 0}
            data-testid="files.upload-modal.action.save"
            onClick={() => void handleSave()}
            className="h-[36px] rounded-[4px] bg-[#66b376] px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#55a265] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            disabled={isSaving || stagedRows.length === 0}
            data-testid="files.upload-modal.action.save-and-share"
            onClick={() => setShareBoundaryOpen(true)}
            className="h-[36px] rounded-[4px] border border-[#cfd7de] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f1f4f7] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save and share
          </button>
          <button
            type="button"
            disabled={isSaving}
            data-testid="files.upload-modal.action.cancel"
            onClick={onClose}
            className="h-[36px] px-3 text-[13px] font-medium text-[#2974a6] hover:underline disabled:cursor-not-allowed disabled:opacity-40"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
