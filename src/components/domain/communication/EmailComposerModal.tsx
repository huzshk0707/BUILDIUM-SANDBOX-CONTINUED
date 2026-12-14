import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bold,
  Check,
  FileText,
  Italic,
  List,
  Maximize2,
  Minimize2,
  Minus,
  MoreHorizontal,
  Paperclip,
  Search,
  Trash2,
  Underline,
  Upload,
  X,
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import type {
  EmailDraft,
  EmailDraftAttachment,
  EmailIndividualRecipient,
  EmailRecipientCategory,
  FileLocationType,
} from '../../../types/domain';
import {
  ArtifactPersistenceError,
  deleteArtifactBytes,
  formatExactFileSize,
  saveVerifiedBinaryFile,
} from '../../../utils/documentBlobStore';
import {
  evaluateEmailSendAvailability,
  FILE_CATEGORY_OPTIONS,
  filterBuildiumAttachableFiles,
  formatEmailRecipientSummary,
  verifyEmailAttachmentCandidateBytes,
} from '../../../utils/emailDrafts';
import {
  captureAsyncAccessContext,
  isAsyncAccessContextValid,
} from '../../../utils/roleIsolation';
import { getEligibleStaffMembers } from '../../../utils/operationalValidation';

const SAMPLE_TEMPLATES: Array<{ id: string; name: string; subject: string; body: string }> = [
  {
    id: 'tpl-maintenance',
    name: 'Maintenance notice (template)',
    subject: 'Scheduled maintenance update',
    body: 'This is a training template draft. Outbound email delivery is disabled in this simulator.',
  },
  {
    id: 'tpl-welcome',
    name: 'Property update (template)',
    subject: 'Property communication update',
    body: 'Hello residents, please review the attached training notice. Do not send real emails.',
  },
];

export const EmailComposerModal: React.FC = () => {
  const emailComposer = useAppStore((s) => s.emailComposer);
  const emailDrafts = useAppStore((s) => s.emailDrafts);
  const properties = useAppStore((s) => s.properties);
  const tenants = useAppStore((s) => s.tenants);
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const vendors = useAppStore((s) => s.vendors);
  const staffMembers = useAppStore((s) => s.staffMembers);
  const applicants = useAppStore((s) => s.applicants);
  const propertyFiles = useAppStore((s) => s.propertyFiles);
  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const environmentSwitchToken = useAppStore((s) => s.environmentSwitchToken);

  const closeEmailComposer = useAppStore((s) => s.closeEmailComposer);
  const setEmailComposerMode = useAppStore((s) => s.setEmailComposerMode);
  const saveEmailDraft = useAppStore((s) => s.saveEmailDraft);
  const deleteEmailDraft = useAppStore((s) => s.deleteEmailDraft);

  const activeDraft = useMemo(
    () => emailDrafts.find((d) => d.id === emailComposer.draftId) ?? null,
    [emailDrafts, emailComposer.draftId]
  );

  const [localDraft, setLocalDraft] = useState<EmailDraft | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showExtraFields, setShowExtraFields] = useState(false);
  const [sendNotice, setSendNotice] = useState<string | null>(null);

  // Recipient picker modal state
  const [recipientModalOpen, setRecipientModalOpen] = useState(false);
  const [recipientTab, setRecipientTab] = useState<'Individual' | 'Property'>('Individual');
  const [individualCategory, setIndividualCategory] = useState<EmailRecipientCategory | ''>('');
  const [recipientSearch, setRecipientSearch] = useState('');
  const [pendingPropertyIds, setPendingPropertyIds] = useState<string[]>([]);
  const [pendingIndividuals, setPendingIndividuals] = useState<EmailIndividualRecipient[]>([]);

  // Attachment popover + Buildium picker modal state
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [buildiumPickerOpen, setBuildiumPickerOpen] = useState(false);
  // Exact Lesson 17 behavior: Associated with defaults to 'Account'
  const [pickerAssociatedWith, setPickerAssociatedWith] = useState<FileLocationType>('Account');
  const [pickerCategory, setPickerCategory] = useState<string>('All');
  const [pickerSearch, setPickerSearch] = useState<string>('');
  const [pickerSelectedFileIds, setPickerSelectedFileIds] = useState<string[]>([]);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [attachingFromBuildium, setAttachingFromBuildium] = useState(false);
  const [uploadingLocal, setUploadingLocal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadedDraftIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!emailComposer.isOpen || !activeDraft) {
      loadedDraftIdRef.current = null;
      setLocalDraft(null);
      setSaveState('idle');
      setSaveError(null);
      setSendNotice(null);
      setRecipientModalOpen(false);
      setBuildiumPickerOpen(false);
      setAttachMenuOpen(false);
      return;
    }
    if (loadedDraftIdRef.current !== activeDraft.id) {
      loadedDraftIdRef.current = activeDraft.id;
      setLocalDraft(structuredClone(activeDraft));
      setSaveState(
        activeDraft.subject || activeDraft.body || activeDraft.recipientPropertyIds.length > 0
          ? 'saved'
          : 'idle'
      );
      setSaveError(null);
      setSendNotice(null);
    } else if (
      localDraft &&
      activeDraft.attachments.some(
        (att, idx) => att.sourceDeleted !== localDraft.attachments[idx]?.sourceDeleted
      )
    ) {
      // Sync sourceDeleted flags if a referenced Buildium file was deleted while composer is open
      setLocalDraft((prev) =>
        prev ? { ...prev, attachments: structuredClone(activeDraft.attachments) } : prev
      );
    }
  }, [emailComposer.isOpen, activeDraft, localDraft]);

  const persistDraftUpdate = (nextDraft: EmailDraft) => {
    setLocalDraft(nextDraft);
    setSaveError(null);
    const capturedEnvId = activeEnvironmentId;
    const capturedToken = environmentSwitchToken;

    try {
      const result = saveEmailDraft(
        {
          ...nextDraft,
          lastEdited: '12/13/2026',
        },
        {
          environmentId: capturedEnvId,
          environmentSwitchToken: capturedToken,
        }
      );
      if (!result.ok) {
        setSaveState('error');
        setSaveError(result.error ?? 'Draft could not be saved.');
      } else {
        setSaveState('saved');
      }
    } catch (err) {
      setSaveState('error');
      setSaveError(
        `Draft save failed: ${err instanceof Error ? err.message : 'Storage unavailable'}`
      );
    }
  };

  const individualDirectory = useMemo<EmailIndividualRecipient[]>(() => {
    if (!individualCategory) return [];
    if (individualCategory === 'Tenants') {
      return tenants.map((t) => ({
        id: `tenant-${t.id}`,
        category: 'Tenants',
        name: t.name,
        email: t.email || `${t.id}@resident.sandbox.local`,
      }));
    }
    if (individualCategory === 'Rental owners') {
      return rentalOwners.map((o) => ({
        id: `owner-${o.id}`,
        category: 'Rental owners',
        name: o.name,
        email: o.email || `${o.id}@owner.sandbox.local`,
      }));
    }
    if (individualCategory === 'Vendors') {
      return vendors.map((v) => ({
        id: `vendor-${v.id}`,
        category: 'Vendors',
        name: v.name,
        email: v.primaryEmail || `${v.id}@vendor.sandbox.local`,
      }));
    }
    if (individualCategory === 'Staff') {
      return getEligibleStaffMembers(staffMembers).map((s) => ({
        id: `staff-${s.id}`,
        category: 'Staff',
        name: s.name,
        email: s.email || `${s.id}@staff.sandbox.local`,
      }));
    }
    return applicants.map((a) => ({
      id: `applicant-${a.id}`,
      category: 'Applicants',
      name: a.name,
      email: a.email || `${a.id}@applicant.sandbox.local`,
    }));
  }, [individualCategory, tenants, rentalOwners, vendors, staffMembers, applicants]);

  const filteredIndividuals = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    if (!q) return individualDirectory;
    return individualDirectory.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.email ?? '').toLowerCase().includes(q)
    );
  }, [individualDirectory, recipientSearch]);

  const filteredProperties = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    const active = properties.filter((p) => p.isActive);
    if (!q) return active;
    return active.filter((p) => p.name.toLowerCase().includes(q));
  }, [properties, recipientSearch]);

  const buildiumFilteredFiles = useMemo(
    () =>
      filterBuildiumAttachableFiles(propertyFiles, properties, {
        associatedWith: pickerAssociatedWith,
        category: pickerCategory,
        query: pickerSearch,
      }),
    [propertyFiles, properties, pickerAssociatedWith, pickerCategory, pickerSearch]
  );

  if (!emailComposer.isOpen || !localDraft) return null;

  const recipientSummary = formatEmailRecipientSummary(localDraft, properties);
  const sendAvailability = evaluateEmailSendAvailability(localDraft);
  const propertyMap = new Map(properties.map((p) => [p.id, p.name]));

  const openRecipientPicker = () => {
    setPendingPropertyIds([...localDraft.recipientPropertyIds]);
    setPendingIndividuals([...localDraft.individualRecipients]);
    setRecipientTab('Individual');
    setIndividualCategory('');
    setRecipientSearch('');
    setRecipientModalOpen(true);
  };

  const togglePendingProperty = (propertyId: string) => {
    setPendingPropertyIds((prev) =>
      prev.includes(propertyId)
        ? prev.filter((id) => id !== propertyId)
        : [...prev, propertyId]
    );
  };

  const togglePendingIndividual = (item: EmailIndividualRecipient) => {
    setPendingIndividuals((prev) =>
      prev.some((i) => i.id === item.id)
        ? prev.filter((i) => i.id !== item.id)
        : [...prev, item]
    );
  };

  const handleSaveRecipients = () => {
    persistDraftUpdate({
      ...localDraft,
      recipientPropertyIds: pendingPropertyIds,
      individualRecipients: pendingIndividuals,
    });
    setRecipientModalOpen(false);
  };

  const removePropertyRecipient = (propertyId: string) => {
    persistDraftUpdate({
      ...localDraft,
      recipientPropertyIds: localDraft.recipientPropertyIds.filter((id) => id !== propertyId),
    });
  };

  const removeIndividualRecipient = (id: string) => {
    persistDraftUpdate({
      ...localDraft,
      individualRecipients: localDraft.individualRecipients.filter((r) => r.id !== id),
    });
  };

  const openBuildiumAttachmentPicker = () => {
    setAttachMenuOpen(false);
    // Reset to exact Buildium observed default: Account
    setPickerAssociatedWith('Account');
    setPickerCategory('All');
    setPickerSearch('');
    setPickerSelectedFileIds([]);
    setPickerError(null);
    setBuildiumPickerOpen(true);
  };

  const handleAttachFromBuildium = async () => {
    setPickerError(null);
    if (pickerSelectedFileIds.length === 0) {
      setPickerError('Select at least one file to attach.');
      return;
    }

    setAttachingFromBuildium(true);
    const startState = useAppStore.getState();
    const capturedContext = captureAsyncAccessContext(startState);
    const validPropertyIds = new Set(startState.properties.map((p) => p.id));

    try {
      const nextAttachments: EmailDraftAttachment[] = [...localDraft.attachments];
      for (const fileId of pickerSelectedFileIds) {
        const file = startState.propertyFiles.find((f) => f.id === fileId);
        if (!file) {
          setPickerError('One of the selected files is no longer available in this environment.');
          return;
        }
        const verified = await verifyEmailAttachmentCandidateBytes(
          file,
          capturedContext.environmentId,
          {
            activeEnvironmentId: capturedContext.environmentId,
            portalRole: capturedContext.portalRole,
            validPropertyIds,
          }
        );

        // Revalidate role & environment after every async verification
        const latest = useAppStore.getState();
        if (!isAsyncAccessContextValid(capturedContext, latest)) {
          setPickerError(
            'Attachment cancelled because the active sandbox role or environment changed.'
          );
          return;
        }

        if (!verified.ok) {
          setPickerError(verified.error);
          return;
        }
        if (!nextAttachments.some((a) => a.fileId === verified.attachment.fileId)) {
          nextAttachments.push(verified.attachment);
        }
      }

      persistDraftUpdate({
        ...localDraft,
        attachments: nextAttachments,
      });
      setBuildiumPickerOpen(false);
    } finally {
      setAttachingFromBuildium(false);
    }
  };

  const handleUploadFromComputer = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    setAttachMenuOpen(false);
    if (files.length === 0) return;

    setUploadingLocal(true);
    setSaveError(null);
    const capturedContext = captureAsyncAccessContext(useAppStore.getState());
    const persistedArtifactIds: string[] = [];

    try {
      const added: EmailDraftAttachment[] = [];
      for (const file of files) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const fileId = `email-file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const artifactId = `artifact-email-${fileId}`;
        const persisted = await saveVerifiedBinaryFile(
          artifactId,
          bytes,
          capturedContext.environmentId
        );
        persistedArtifactIds.push(persisted.artifactId);
        added.push({
          id: `att-${fileId}`,
          fileId,
          artifactId: persisted.artifactId,
          environmentId: capturedContext.environmentId,
          fileName: file.name,
          title: file.name,
          category: 'Uncategorized',
          locationType: 'Account',
          propertyId: null,
          sizeBytes: persisted.sizeBytes,
          sizeLabel: formatExactFileSize(persisted.sizeBytes),
          sha256: persisted.sha256,
          mimeType: file.type || 'application/octet-stream',
          source: 'upload',
          sourceDeleted: false,
        });
      }

      const latest = useAppStore.getState();
      if (!isAsyncAccessContextValid(capturedContext, latest)) {
        for (const id of persistedArtifactIds) {
          await deleteArtifactBytes(id, capturedContext.environmentId);
        }
        setSaveState('error');
        setSaveError('Attachment upload cancelled because the active role or environment changed.');
        return;
      }

      persistDraftUpdate({
        ...localDraft,
        attachments: [...localDraft.attachments, ...added],
      });
    } catch (err) {
      for (const id of persistedArtifactIds) {
        await deleteArtifactBytes(id, capturedContext.environmentId);
      }
      setSaveState('error');
      setSaveError(
        err instanceof ArtifactPersistenceError
          ? `Attachment failed to save: ${err.message}`
          : `Attachment upload failed: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setUploadingLocal(false);
    }
  };

  const removeAttachment = (attachmentId: string) => {
    persistDraftUpdate({
      ...localDraft,
      attachments: localDraft.attachments.filter((a) => a.id !== attachmentId),
    });
  };

  const handleDeleteDraft = () => {
    deleteEmailDraft(localDraft.id);
  };

  // Minimized bar view
  if (emailComposer.isMinimized) {
    return (
      <div
        data-testid="comm.composer.minimized"
        className="fixed right-5 bottom-0 z-[80] flex w-[320px] items-center justify-between rounded-t-[4px] bg-[#313942] px-4 py-2.5 text-white shadow-[0_-4px_18px_rgba(0,0,0,0.22)]"
      >
        <button
          type="button"
          onClick={() => setEmailComposerMode({ isMinimized: false })}
          className="truncate text-left text-[13px] font-medium hover:underline"
        >
          {localDraft.subject || 'New email draft'}
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Restore email composer"
            onClick={() => setEmailComposerMode({ isMinimized: false })}
            className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Close email composer"
            onClick={closeEmailComposer}
            className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        role="dialog"
        aria-modal={emailComposer.isFullScreen}
        aria-label="Compose email"
        data-testid="comm.composer.modal"
        className={
          emailComposer.isFullScreen
            ? 'fixed inset-6 z-[80] flex flex-col overflow-hidden rounded-[4px] border border-[#cfd7de] bg-white shadow-[0_18px_48px_rgba(16,38,56,0.34)]'
            : 'fixed right-5 bottom-0 z-[80] flex h-[590px] max-h-[88vh] w-[620px] max-w-[95vw] flex-col overflow-hidden rounded-t-[4px] border border-[#cfd7de] bg-white shadow-[0_12px_36px_rgba(16,38,56,0.28)]'
        }
      >
        {/* Top bar */}
        <div className="flex items-center justify-between bg-[#313942] px-4 py-2.5 text-white">
          <div className="flex items-center gap-2 text-[14px] font-medium">
            <span>Compose email</span>
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10.5px] font-normal text-white/90">
              Offline Draft Simulator
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Minimize email composer"
              data-testid="comm.composer.action.minimize"
              onClick={() => setEmailComposerMode({ isMinimized: true, isFullScreen: false })}
              className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={emailComposer.isFullScreen ? 'Exit full screen' : 'Full screen'}
              data-testid="comm.composer.action.fullscreen"
              onClick={() => setEmailComposerMode({ isFullScreen: !emailComposer.isFullScreen })}
              className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
            >
              {emailComposer.isFullScreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              aria-label="Close email composer"
              data-testid="comm.composer.action.close"
              onClick={closeEmailComposer}
              className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex flex-1 flex-col overflow-y-auto px-4 py-3 text-[13px]">
          {saveError && (
            <div
              role="alert"
              data-testid="comm.composer.error"
              className="mb-2.5 flex items-start gap-2 rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-3 py-2 text-[12px] text-[#a32c22]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {/* From row */}
          <div className="flex items-center gap-2 border-b border-[#e8ecef] py-1.5">
            <label htmlFor="composer-from" className="w-[62px] shrink-0 text-[12px] text-[#5c6873]">
              From:
            </label>
            <select
              id="composer-from"
              data-testid="comm.composer.from"
              value={`${localDraft.fromName} <${localDraft.fromEmail}>`}
              onChange={(e) => {
                const raw = e.target.value;
                const match = /^(.+?)\s*<(.+)>$/.exec(raw);
                persistDraftUpdate({
                  ...localDraft,
                  fromName: match ? match[1] : raw,
                  fromEmail: match ? match[2] : localDraft.fromEmail,
                });
              }}
              className="flex-1 bg-transparent text-[13px] text-[#22292f] focus:outline-none"
            >
              <option value="Training Staff <training-staff@sandbox.local>">
                Training Staff &lt;training-staff@sandbox.local&gt;
              </option>
              <option value="Maintenance Lead <maintenance@sandbox.local>">
                Maintenance Lead &lt;maintenance@sandbox.local&gt;
              </option>
            </select>
          </div>

          {/* To row */}
          <div className="flex items-start gap-2 border-b border-[#e8ecef] py-2">
            <button
              type="button"
              data-testid="comm.composer.action.to"
              onClick={openRecipientPicker}
              className="mt-0.5 h-[28px] w-[54px] shrink-0 rounded-[3px] border border-[#c8d2dc] bg-[#f7f9fa] text-[12px] font-medium text-[#22292f] hover:bg-[#edf1f4]"
            >
              To
            </button>
            <div className="flex min-h-[28px] flex-1 flex-wrap items-center gap-1.5">
              {localDraft.recipientPropertyIds.map((pid) => (
                <span
                  key={pid}
                  data-testid={`comm.composer.chip.property.${pid}`}
                  className="inline-flex items-center gap-1 rounded-[3px] border border-[#b9d9ee] bg-[#edf6fc] px-2 py-0.5 text-[12px] text-[#1c5980]"
                >
                  <span>{propertyMap.get(pid) ?? pid}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${propertyMap.get(pid) ?? pid}`}
                    onClick={() => removePropertyRecipient(pid)}
                    className="text-[#2974a6] hover:text-[#113750]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {localDraft.individualRecipients.map((ind) => (
                <span
                  key={ind.id}
                  data-testid={`comm.composer.chip.individual.${ind.id}`}
                  className="inline-flex items-center gap-1 rounded-[3px] border border-[#d0d8e0] bg-[#f4f6f8] px-2 py-0.5 text-[12px] text-[#22292f]"
                >
                  <span>{ind.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${ind.name}`}
                    onClick={() => removeIndividualRecipient(ind.id)}
                    className="text-[#5c6873] hover:text-[#22292f]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {localDraft.recipientPropertyIds.length === 0 &&
                localDraft.individualRecipients.length === 0 && (
                  <button
                    type="button"
                    onClick={openRecipientPicker}
                    className="text-[12.5px] text-[#8a97a4] hover:text-[#2974a6]"
                  >
                    Click &ldquo;To&rdquo; to select recipients...
                  </button>
                )}
            </div>
            <button
              type="button"
              aria-label="Toggle alternate address and Bcc"
              data-testid="comm.composer.action.extra-recipients"
              onClick={() => setShowExtraFields((v) => !v)}
              className="mt-0.5 rounded p-1 text-[#5c6873] hover:bg-[#edf1f4]"
              title="Alternate address / Bcc"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>

          {/* Recipient resolution status line */}
          {(recipientSummary.propertyCount > 0 || recipientSummary.individualCount > 0) && (
            <div
              data-testid="comm.composer.recipient-summary"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f3f6] bg-[#fafbfc] px-2 py-1 text-[11.5px] text-[#5c6873]"
            >
              <span>
                To: <strong className="text-[#22292f]">{recipientSummary.shortSummary}</strong>
              </span>
              {recipientSummary.isPropertyOnly && (
                <span data-testid="comm.composer.property-only-note" className="text-[#8a5a10]">
                  0 individual recipients resolved — Send remains disabled
                </span>
              )}
            </div>
          )}

          {showExtraFields && (
            <div className="space-y-1.5 border-b border-[#e8ecef] py-2">
              <div className="flex items-center gap-2">
                <label className="w-[82px] shrink-0 text-[12px] text-[#5c6873]">
                  Reply-to:
                </label>
                <input
                  type="text"
                  value={localDraft.alternateReplyTo ?? ''}
                  onChange={(e) =>
                    persistDraftUpdate({ ...localDraft, alternateReplyTo: e.target.value })
                  }
                  placeholder="Optional alternate reply-to address (local only)"
                  className="flex-1 rounded-[3px] border border-[#d6dde4] px-2 py-1 text-[12.5px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-[82px] shrink-0 text-[12px] text-[#5c6873]">Bcc:</label>
                <input
                  type="text"
                  value={(localDraft.bccAddresses ?? []).join(', ')}
                  onChange={(e) =>
                    persistDraftUpdate({
                      ...localDraft,
                      bccAddresses: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="Optional Bcc addresses (local only)"
                  className="flex-1 rounded-[3px] border border-[#d6dde4] px-2 py-1 text-[12.5px]"
                />
              </div>
            </div>
          )}

          {/* Subject row */}
          <div className="flex items-center gap-2 border-b border-[#e8ecef] py-1.5">
            <label
              htmlFor="composer-subject"
              className="w-[62px] shrink-0 text-[12px] text-[#5c6873]"
            >
              Subject:
            </label>
            <input
              id="composer-subject"
              type="text"
              data-testid="comm.composer.subject"
              value={localDraft.subject}
              onChange={(e) => persistDraftUpdate({ ...localDraft, subject: e.target.value })}
              placeholder="Enter email subject"
              className="flex-1 py-1 text-[13px] text-[#22292f] placeholder:text-[#98a4b0] focus:outline-none"
            />
          </div>

          {/* Template row */}
          <div className="flex items-center gap-2 border-b border-[#e8ecef] py-1.5">
            <label
              htmlFor="composer-template"
              className="w-[62px] shrink-0 text-[12px] text-[#5c6873]"
            >
              Template:
            </label>
            <select
              id="composer-template"
              data-testid="comm.composer.template"
              value={localDraft.templateName ?? ''}
              onChange={(e) => {
                const tpl = SAMPLE_TEMPLATES.find((t) => t.name === e.target.value);
                persistDraftUpdate({
                  ...localDraft,
                  templateName: e.target.value,
                  subject: localDraft.subject || tpl?.subject || '',
                  body: localDraft.body || tpl?.body || '',
                });
              }}
              className="flex-1 bg-transparent py-0.5 text-[12.5px] text-[#22292f] focus:outline-none"
            >
              <option value="">Select a template (optional)</option>
              {SAMPLE_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.name}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>

          {/* Formatting bar */}
          <div className="flex items-center gap-1 border-b border-[#eceff2] py-1.5 text-[#5c6873]">
            <button
              type="button"
              aria-label="Bold"
              onClick={() =>
                persistDraftUpdate({ ...localDraft, body: `${localDraft.body}**bold**` })
              }
              className="rounded p-1 hover:bg-[#edf1f4]"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Italic"
              onClick={() =>
                persistDraftUpdate({ ...localDraft, body: `${localDraft.body}_italic_` })
              }
              className="rounded p-1 hover:bg-[#edf1f4]"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Underline"
              onClick={() =>
                persistDraftUpdate({ ...localDraft, body: `${localDraft.body}__text__` })
              }
              className="rounded p-1 hover:bg-[#edf1f4]"
            >
              <Underline className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Bulleted list"
              onClick={() =>
                persistDraftUpdate({ ...localDraft, body: `${localDraft.body}\n- ` })
              }
              className="rounded p-1 hover:bg-[#edf1f4]"
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Message Body */}
          <textarea
            aria-label="Email body"
            data-testid="comm.composer.body"
            value={localDraft.body}
            onChange={(e) => persistDraftUpdate({ ...localDraft, body: e.target.value })}
            placeholder="Write your email draft here..."
            className="min-h-[170px] flex-1 resize-none py-2.5 text-[13px] leading-relaxed text-[#22292f] placeholder:text-[#98a4b0] focus:outline-none"
          />

          {/* Attachments strip */}
          {localDraft.attachments.length > 0 && (
            <div
              data-testid="comm.composer.attachments"
              className="mt-2 flex flex-wrap gap-2 border-t border-[#eceff2] pt-2.5"
            >
              {localDraft.attachments.map((att) => (
                <div
                  key={att.id}
                  data-testid={`comm.composer.attachment.${att.fileName}`}
                  className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-[12px] ${
                    att.sourceDeleted
                      ? 'border-[#f0c2be] bg-[#fdf2f1] text-[#a32c22]'
                      : 'border-[#cfd7de] bg-[#f4f7f9] text-[#22292f]'
                  }`}
                >
                  <FileText
                    className={`h-3.5 w-3.5 ${att.sourceDeleted ? 'text-[#a32c22]' : 'text-[#2974a6]'}`}
                  />
                  <span className="font-medium">{att.fileName}</span>
                  <span className="text-[11px] opacity-80">({att.sizeLabel})</span>
                  {att.sourceDeleted && (
                    <span
                      data-testid={`comm.composer.attachment.${att.fileName}.deleted-warning`}
                      className="rounded bg-[#a32c22]/10 px-1.5 py-0.5 text-[10.5px] font-medium text-[#a32c22]"
                    >
                      Source file deleted — bytes unavailable
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove attachment ${att.fileName}`}
                    onClick={() => removeAttachment(att.id)}
                    className="ml-0.5 text-[#6d7a87] hover:text-[#c0392b]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {sendNotice && (
            <div
              role="status"
              data-testid="comm.composer.send-boundary"
              className="mt-2 rounded-[3px] border border-[#c8ddef] bg-[#f2f7fc] px-3 py-2 text-[11.5px] text-[#284b68]"
            >
              {sendNotice}
            </div>
          )}
        </div>

        {/* Bottom action toolbar */}
        <div className="relative flex items-center justify-between border-t border-[#e2e7ec] bg-[#f7f9fa] px-4 py-2.5">
          <div className="flex items-center gap-2">
            {/* Send button — ALWAYS disabled in offline training simulator */}
            <span
              onClick={() => setSendNotice(sendAvailability.reason)}
              title={sendAvailability.reason}
              className="inline-block"
            >
              <button
                type="button"
                disabled
                data-testid="comm.composer.action.send"
                aria-disabled="true"
                className="h-[34px] cursor-not-allowed rounded-[4px] bg-[#66b376]/55 px-5 text-[13px] font-medium text-white"
              >
                Send
              </button>
            </span>

            {/* Paperclip attachment popover */}
            <div className="relative">
              <button
                type="button"
                aria-label="Attach file"
                data-testid="comm.composer.action.attach-menu"
                onClick={() => setAttachMenuOpen((v) => !v)}
                disabled={uploadingLocal}
                className="flex h-[34px] items-center gap-1 rounded-[4px] border border-[#cfd7de] bg-white px-2.5 text-[12.5px] text-[#3d4852] hover:bg-[#edf1f4]"
              >
                <Paperclip className="h-4 w-4" />
                <span>{uploadingLocal ? 'Attaching...' : 'Attach'}</span>
              </button>

              {attachMenuOpen && (
                <div
                  data-testid="comm.composer.attach-popover"
                  className="absolute bottom-[40px] left-0 z-20 w-[230px] rounded-[4px] border border-[#cfd7de] bg-white py-1 shadow-[0_8px_24px_rgba(16,38,56,0.18)]"
                >
                  <button
                    type="button"
                    data-testid="comm.composer.action.attach-buildium"
                    onClick={openBuildiumAttachmentPicker}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] text-[#22292f] hover:bg-[#f2f6fa]"
                  >
                    <FileText className="h-4 w-4 text-[#2974a6]" />
                    <span>Attach file from Buildium</span>
                  </button>
                  <button
                    type="button"
                    data-testid="comm.composer.action.attach-upload"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] text-[#22292f] hover:bg-[#f2f6fa]"
                  >
                    <Upload className="h-4 w-4 text-[#5c6873]" />
                    <span>Upload from computer</span>
                  </button>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                data-testid="comm.composer.file-input"
                onChange={(e) => void handleUploadFromComputer(e)}
                className="hidden"
              />
            </div>

            <button
              type="button"
              aria-label="Delete draft"
              data-testid="comm.composer.action.delete-draft"
              onClick={handleDeleteDraft}
              className="rounded p-1.5 text-[#6d7a87] hover:bg-[#fdf2f1] hover:text-[#c0392b]"
              title="Discard draft"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          <div
            data-testid="comm.composer.save-status"
            className="flex items-center gap-1.5 text-[12px]"
          >
            {saveState === 'saved' && (
              <span className="inline-flex items-center gap-1 text-[#2f855a]">
                <Check className="h-3.5 w-3.5" />
                Draft saved
              </span>
            )}
            {saveState === 'error' && (
              <span className="inline-flex items-center gap-1 text-[#c0392b]">
                <AlertCircle className="h-3.5 w-3.5" />
                Not saved
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Recipient Picker Modal (Lesson 17 screenshots 03-06) */}
      {recipientModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select recipients"
          data-testid="comm.recipient-modal"
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="flex max-h-[85vh] w-full max-w-[660px] flex-col overflow-hidden rounded-[4px] bg-white shadow-[0_14px_36px_rgba(16,38,56,0.3)]">
            <div className="flex items-center justify-between border-b border-[#e2e7ec] px-5 py-3.5">
              <h3 className="text-[18px] font-normal text-[#22292f]">Select recipients</h3>
              <button
                type="button"
                aria-label="Close Select recipients modal"
                onClick={() => setRecipientModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#edf1f4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Individual | Property tabs */}
            <div className="flex border-b border-[#e2e7ec] px-5 pt-2">
              {(['Individual', 'Property'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  data-testid={`comm.recipient-modal.tab.${tab.toLowerCase()}`}
                  onClick={() => {
                    setRecipientTab(tab);
                    setRecipientSearch('');
                  }}
                  className={`border-b-2 px-4 py-2 text-[13px] font-medium ${
                    recipientTab === tab
                      ? 'border-[#2f9a87] text-[#22292f]'
                      : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {recipientTab === 'Individual' ? (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="recipient-category-select"
                      className="mb-1 block text-[11.5px] font-semibold text-[#5c6873] uppercase"
                    >
                      Recipient category
                    </label>
                    <select
                      id="recipient-category-select"
                      data-testid="comm.recipient-modal.category"
                      value={individualCategory}
                      onChange={(e) =>
                        setIndividualCategory(e.target.value as EmailRecipientCategory | '')
                      }
                      className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f]"
                    >
                      <option value="">Select a recipient category</option>
                      <option value="Tenants">Tenants</option>
                      <option value="Rental owners">Rental owners</option>
                      <option value="Vendors">Vendors</option>
                      <option value="Staff">Staff</option>
                      <option value="Applicants">Applicants</option>
                    </select>
                  </div>

                  {individualCategory && (
                    <>
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-[#8a97a4]" />
                        <input
                          type="text"
                          data-testid="comm.recipient-modal.individual-search"
                          value={recipientSearch}
                          onChange={(e) => setRecipientSearch(e.target.value)}
                          placeholder={`Search ${individualCategory.toLowerCase()}...`}
                          className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] pr-3 pl-8 text-[13px]"
                        />
                      </div>
                      <div className="max-h-[260px] divide-y divide-[#eef1f4] overflow-y-auto rounded-[3px] border border-[#dce1e6]">
                        {filteredIndividuals.length === 0 ? (
                          <div className="px-4 py-6 text-center text-[12.5px] text-[#7a8793]">
                            No matching {individualCategory.toLowerCase()} found.
                          </div>
                        ) : (
                          filteredIndividuals.map((item) => {
                            const checked = pendingIndividuals.some((i) => i.id === item.id);
                            return (
                              <label
                                key={item.id}
                                className="flex cursor-pointer items-center justify-between px-3 py-2 text-[13px] hover:bg-[#f7f9fa]"
                              >
                                <span className="flex items-center gap-2.5">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => togglePendingIndividual(item)}
                                    className="h-4 w-4 rounded border-[#c0c9d2]"
                                  />
                                  <span className="font-medium text-[#22292f]">{item.name}</span>
                                </span>
                                <span className="text-[11.5px] text-[#7a8793]">{item.email}</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-[#8a97a4]" />
                    <input
                      type="text"
                      data-testid="comm.recipient-modal.property-search"
                      value={recipientSearch}
                      onChange={(e) => setRecipientSearch(e.target.value)}
                      placeholder="Search properties..."
                      className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] pr-3 pl-8 text-[13px]"
                    />
                  </div>
                  <div className="max-h-[280px] divide-y divide-[#eef1f4] overflow-y-auto rounded-[3px] border border-[#dce1e6]">
                    {filteredProperties.length === 0 ? (
                      <div className="px-4 py-6 text-center text-[12.5px] text-[#7a8793]">
                        No matching properties found.
                      </div>
                    ) : (
                      filteredProperties.map((prop) => {
                        const checked = pendingPropertyIds.includes(prop.id);
                        return (
                          <label
                            key={prop.id}
                            data-testid={`comm.recipient-modal.property-row.${prop.id}`}
                            className="flex cursor-pointer items-center justify-between px-3 py-2.5 text-[13px] hover:bg-[#f7f9fa]"
                          >
                            <span className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePendingProperty(prop.id)}
                                className="h-4 w-4 rounded border-[#c0c9d2]"
                              />
                              <span className="font-medium text-[#22292f]">{prop.name}</span>
                            </span>
                            <span className="text-[11.5px] text-[#7a8793]">
                              {prop.propertyType || 'Rental'}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <span className="text-[12px] text-[#5c6873]">
                Selected: {pendingPropertyIds.length} propert
                {pendingPropertyIds.length === 1 ? 'y' : 'ies'}, {pendingIndividuals.length}{' '}
                individual{pendingIndividuals.length === 1 ? '' : 's'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="comm.recipient-modal.action.save"
                  onClick={handleSaveRecipients}
                  className="h-[34px] rounded-[4px] bg-[#66b376] px-5 text-[13px] font-medium text-white hover:bg-[#55a265]"
                >
                  Save
                </button>
                <button
                  type="button"
                  data-testid="comm.recipient-modal.action.cancel"
                  onClick={() => setRecipientModalOpen(false)}
                  className="h-[34px] px-3 text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload attachments from Buildium Modal (Lesson 17 screenshots 08-10) */}
      {buildiumPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Upload attachments from Buildium"
          data-testid="comm.buildium-attach-modal"
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="flex max-h-[86vh] w-full max-w-[780px] flex-col overflow-hidden rounded-[4px] bg-white shadow-[0_14px_36px_rgba(16,38,56,0.3)]">
            <div className="flex items-center justify-between border-b border-[#e2e7ec] px-5 py-3.5">
              <h3 className="text-[18px] font-normal text-[#22292f]">
                Upload attachments from Buildium
              </h3>
              <button
                type="button"
                aria-label="Close Upload attachments from Buildium modal"
                onClick={() => setBuildiumPickerOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#edf1f4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {pickerError && (
                <div
                  role="alert"
                  data-testid="comm.buildium-attach.error"
                  className="mb-3 rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-3 py-2 text-[12.5px] text-[#a32c22]"
                >
                  {pickerError}
                </div>
              )}

              {/* Filters row matching Buildium */}
              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="picker-category"
                    className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase"
                  >
                    Category
                  </label>
                  <select
                    id="picker-category"
                    data-testid="comm.buildium-attach.category"
                    value={pickerCategory}
                    onChange={(e) => setPickerCategory(e.target.value)}
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[12.5px]"
                  >
                    <option value="All">All categories</option>
                    {FILE_CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="picker-associated-with"
                    className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase"
                  >
                    Associated with
                  </label>
                  <select
                    id="picker-associated-with"
                    data-testid="comm.buildium-attach.associated-with"
                    value={pickerAssociatedWith}
                    onChange={(e) => {
                      setPickerAssociatedWith(e.target.value as FileLocationType);
                      setPickerSelectedFileIds([]);
                    }}
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-2.5 text-[12.5px]"
                  >
                    <option value="Account">Account</option>
                    <option value="Rental">Rental</option>
                    <option value="Rental owner">Rental owner</option>
                    <option value="Tenant">Tenant</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="picker-search"
                    className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase"
                  >
                    Search files
                  </label>
                  <input
                    id="picker-search"
                    type="text"
                    data-testid="comm.buildium-attach.search"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Filter by filename or title..."
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] px-2.5 text-[12.5px]"
                  />
                </div>
              </div>

              <div className="mb-2 text-[12px] text-[#5c6873]" data-testid="comm.buildium-attach.count">
                {buildiumFilteredFiles.length} match{buildiumFilteredFiles.length === 1 ? '' : 'es'}
              </div>

              <div className="overflow-x-auto rounded-[4px] border border-[#dce1e6]">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#e2e7ec] bg-[#f7f9fa] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                      <th className="w-[38px] px-3 py-2" />
                      <th className="px-3 py-2">TITLE</th>
                      <th className="px-3 py-2">LOCATION</th>
                      <th className="px-3 py-2">CATEGORY</th>
                      <th className="px-3 py-2 text-right">SIZE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {buildiumFilteredFiles.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-[#7a8793]">
                          We didn&apos;t find any files matching &ldquo;{pickerAssociatedWith}&rdquo;
                          {pickerSearch ? ` and "${pickerSearch}"` : ''}.
                        </td>
                      </tr>
                    ) : (
                      buildiumFilteredFiles.map((file) => {
                        const checked = pickerSelectedFileIds.includes(file.id);
                        const isMetadataOnly = Boolean(file.isMetadataOnlySnapshot);
                        const propName = file.propertyId
                          ? propertyMap.get(file.propertyId) ?? file.propertyId
                          : null;
                        const locLabel = propName
                          ? `${file.locationType ?? 'Rental'} (${propName})`
                          : file.locationType ?? 'Account';

                        return (
                          <tr
                            key={file.id}
                            data-testid={`comm.buildium-attach.row.${file.fileName}`}
                            onClick={() => {
                              if (isMetadataOnly) return;
                              setPickerSelectedFileIds((prev) =>
                                prev.includes(file.id)
                                  ? prev.filter((id) => id !== file.id)
                                  : [...prev, file.id]
                              );
                            }}
                            className={`border-b border-[#eef1f4] last:border-b-0 ${
                              isMetadataOnly
                                ? 'cursor-not-allowed opacity-75'
                                : 'cursor-pointer hover:bg-[#fafbfc]'
                            }`}
                          >
                            <td className="px-3 py-2.5">
                              <input
                                type="checkbox"
                                disabled={isMetadataOnly}
                                checked={checked}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() =>
                                  setPickerSelectedFileIds((prev) =>
                                    prev.includes(file.id)
                                      ? prev.filter((id) => id !== file.id)
                                      : [...prev, file.id]
                                  )
                                }
                                aria-label={`Select ${file.fileName}`}
                                className="h-4 w-4 rounded border-[#c0c9d2]"
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-[#22292f]">
                                {file.title || file.fileName}
                              </div>
                              {isMetadataOnly && (
                                <div className="mt-0.5 text-[11px] text-[#a32c22]">
                                  Metadata-only snapshot observation (no stored bytes to attach)
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-[#5c6873]">{locLabel}</td>
                            <td className="px-3 py-2.5 text-[#5c6873]">{file.category}</td>
                            <td className="px-3 py-2.5 text-right text-[#5c6873]">
                              {file.sizeLabel}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <button
                type="button"
                data-testid="comm.buildium-attach.action.upload"
                onClick={() => void handleAttachFromBuildium()}
                disabled={pickerSelectedFileIds.length === 0 || attachingFromBuildium}
                className="h-[34px] rounded-[4px] bg-[#66b376] px-5 text-[13px] font-medium text-white hover:bg-[#55a265] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {attachingFromBuildium ? 'Verifying...' : 'Upload files'}
              </button>
              <button
                type="button"
                data-testid="comm.buildium-attach.action.cancel"
                onClick={() => setBuildiumPickerOpen(false)}
                className="h-[34px] px-3 text-[13px] font-medium text-[#2974a6] hover:underline"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
