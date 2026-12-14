import type {
  EmailDraft,
  EmailDraftAttachment,
  FileLocationType,
  Property,
  PropertyFile,
} from '../types/domain';
import { formatExactFileSize, loadAndVerifyArtifactBytes } from './documentBlobStore';

/**
 * Exact 7 Buildium File Categories verified in Lesson 18 screenshot 05-edit-category-dropdown.png
 */
export const FILE_CATEGORY_OPTIONS = [
  'Applicant File',
  'Bill Files',
  'eSignature Documents',
  'Leases',
  'Mobile Uploads',
  'Shared Reports',
  'Uncategorized',
] as const;

export type FileCategoryOption = (typeof FILE_CATEGORY_OPTIONS)[number];

export function computeFileSharingDisplay(file: {
  sharedWithOwners?: boolean;
  sharedWithTenants?: boolean;
  sharing?: string;
}): string {
  const audiences: string[] = [];
  if (file.sharedWithOwners) audiences.push('Rental owners');
  if (file.sharedWithTenants) audiences.push('Tenants');
  if (audiences.length > 0) return audiences.join(', ');
  // If explicit booleans are both false, Sharing is blank (Lesson 14 & Lesson 18 verified behavior)
  if (file.sharedWithOwners === false || file.sharedWithTenants === false) {
    return '';
  }
  return (file.sharing ?? '').trim();
}

export function formatEmailRecipientSummary(
  draft: Pick<EmailDraft, 'recipientPropertyIds' | 'individualRecipients' | 'recipientSelectionNote' | 'isImportedObservation'>,
  properties: Property[]
): {
  shortSummary: string;
  propertyNames: string[];
  propertyCount: number;
  individualCount: number;
  isPropertyOnly: boolean;
} {
  const propertyIds = Array.isArray(draft.recipientPropertyIds) ? draft.recipientPropertyIds : [];
  const individuals = Array.isArray(draft.individualRecipients) ? draft.individualRecipients : [];
  const propertyMap = new Map(properties.map((p) => [p.id, p.name]));
  const propertyNames = propertyIds.map((id) => propertyMap.get(id) ?? id);

  if (draft.isImportedObservation && propertyIds.length === 0 && individuals.length === 0) {
    return {
      shortSummary: draft.recipientSelectionNote || 'Unknown (sanitized observation)',
      propertyNames: [],
      propertyCount: 0,
      individualCount: 0,
      isPropertyOnly: false,
    };
  }

  const parts: string[] = [];
  if (propertyIds.length > 0) {
    parts.push(`${propertyIds.length} ${propertyIds.length === 1 ? 'Property' : 'Properties'}`);
  }
  if (individuals.length > 0) {
    parts.push(`${individuals.length} ${individuals.length === 1 ? 'Individual' : 'Individuals'}`);
  }

  return {
    shortSummary: parts.length > 0 ? parts.join(', ') : 'No recipients selected',
    propertyNames,
    propertyCount: propertyIds.length,
    individualCount: individuals.length,
    isPropertyOnly: propertyIds.length > 0 && individuals.length === 0,
  };
}

/**
 * Offline training simulator guard:
 * - Send is NEVER enabled in this offline simulator.
 * - Specifically preserves the Buildium observed behavior from Lesson 17 (07-after-recipient-save-send-disabled.png):
 *   when only a Property is selected and 0 individuals are selected, Send remains disabled.
 */
export function evaluateEmailSendAvailability(draft: EmailDraft): {
  canSend: false;
  reason: string;
  code: 'property-only-zero-individuals' | 'missing-recipients' | 'offline-training-boundary';
} {
  const propCount = draft.recipientPropertyIds.length;
  const indCount = draft.individualRecipients.length;
  if (propCount > 0 && indCount === 0) {
    return {
      canSend: false,
      code: 'property-only-zero-individuals',
      reason:
        'Send is disabled: selecting only a property resolves to 0 individual email recipients (and outbound sending is permanently disabled in this offline training sandbox).',
    };
  }
  if (propCount === 0 && indCount === 0) {
    return {
      canSend: false,
      code: 'missing-recipients',
      reason:
        'Send is disabled: no recipients selected (and outbound email delivery is disabled in this offline training sandbox).',
    };
  }
  return {
    canSend: false,
    code: 'offline-training-boundary',
    reason:
      'Send is disabled in this offline training simulator. Save and review drafts locally without sending real emails.',
  };
}

export function validateEmailAttachmentCandidate(file: PropertyFile): {
  ok: boolean;
  error?: string;
} {
  if (file.isMetadataOnlySnapshot) {
    return {
      ok: false,
      error: `"${file.fileName}" is a read-only metadata observation from the sanitized snapshot and has no stored binary bytes to attach.`,
    };
  }
  if (!file.artifactId) {
    return {
      ok: false,
      error: `"${file.fileName}" has no durable binary artifact reference and cannot be attached.`,
    };
  }
  if (!file.sha256) {
    return {
      ok: false,
      error: `"${file.fileName}" is missing its integrity SHA-256 digest and cannot be attached.`,
    };
  }
  return { ok: true };
}

export interface EmailAttachmentScopeOptions {
  activeEnvironmentId: string;
  portalRole?: 'staff' | 'owner' | 'resident';
  validPropertyIds?: ReadonlySet<string>;
}

/**
 * Verifies actual durable binary bytes and SHA-256 digest in IndexedDB BEFORE
 * attaching a Buildium file to an email draft (Phase 6.1 integrity gate).
 * Blocks metadata-only records, missing binary artifacts, corrupted/hash-mismatched
 * artifacts, cross-environment files, and out-of-scope files.
 */
export async function verifyEmailAttachmentCandidateBytes(
  file: PropertyFile,
  sourceEnvironmentId: string,
  options: EmailAttachmentScopeOptions
): Promise<{ ok: true; attachment: EmailDraftAttachment } | { ok: false; error: string }> {
  const metaCheck = validateEmailAttachmentCandidate(file);
  if (!metaCheck.ok) {
    return { ok: false, error: metaCheck.error ?? 'File cannot be attached.' };
  }

  if (options.portalRole && options.portalRole !== 'staff') {
    return {
      ok: false,
      error: `Attachment blocked: email composition is only authorized in Staff View (active role: ${options.portalRole}).`,
    };
  }

  if (sourceEnvironmentId !== options.activeEnvironmentId) {
    return {
      ok: false,
      error: `Attachment blocked: "${file.fileName}" belongs to environment "${sourceEnvironmentId}", not active environment "${options.activeEnvironmentId}".`,
    };
  }

  if (
    file.propertyId &&
    options.validPropertyIds &&
    !options.validPropertyIds.has(file.propertyId)
  ) {
    return {
      ok: false,
      error: `Attachment blocked: "${file.fileName}" references a property outside the active environment scope.`,
    };
  }

  const verified = await loadAndVerifyArtifactBytes(
    file.artifactId,
    file.sha256,
    file.title || file.fileName,
    sourceEnvironmentId
  );
  if (!verified.ok) {
    return {
      ok: false,
      error: `Cannot attach "${file.fileName}": ${verified.error}`,
    };
  }

  const sizeBytes = verified.bytes.byteLength;
  return {
    ok: true,
    attachment: {
      id: `att-${file.id}`,
      fileId: file.id,
      artifactId: file.artifactId!,
      environmentId: sourceEnvironmentId,
      fileName: file.fileName,
      title: file.title || file.fileName,
      category: file.category || 'Uncategorized',
      locationType: file.locationType ?? (file.propertyId ? 'Rental' : 'Account'),
      propertyId: file.propertyId,
      sizeBytes,
      sizeLabel: formatExactFileSize(sizeBytes),
      sha256: verified.sha256,
      mimeType: file.mimeType || 'application/octet-stream',
      source: 'buildium',
      sourceDeleted: false,
    },
  };
}

/**
 * When a source PropertyFile is deleted, preserve any draft's attachment metadata
 * with an explicit `sourceDeleted: true` unavailable marker instead of silently
 * replacing bytes or hiding the broken reference.
 */
export function markDeletedSourceAttachmentsInDrafts(
  drafts: EmailDraft[],
  deletedFileId: string
): EmailDraft[] {
  let changed = false;
  const next = drafts.map((draft) => {
    if (!draft.attachments.some((att) => att.fileId === deletedFileId && !att.sourceDeleted)) {
      return draft;
    }
    changed = true;
    return {
      ...draft,
      attachments: draft.attachments.map((att) =>
        att.fileId === deletedFileId ? { ...att, sourceDeleted: true } : att
      ),
    };
  });
  return changed ? next : drafts;
}

export function buildEmailDraftAttachmentFromPropertyFile(
  file: PropertyFile,
  environmentId: string
): { ok: true; attachment: EmailDraftAttachment } | { ok: false; error: string } {
  const check = validateEmailAttachmentCandidate(file);
  if (!check.ok) {
    return { ok: false, error: check.error ?? 'File cannot be attached.' };
  }
  const sizeBytes = file.sizeBytes ?? 0;
  return {
    ok: true,
    attachment: {
      id: `att-${file.id}`,
      fileId: file.id,
      artifactId: file.artifactId!,
      environmentId,
      fileName: file.fileName,
      title: file.title || file.fileName,
      category: file.category || 'Uncategorized',
      locationType: file.locationType ?? (file.propertyId ? 'Rental' : 'Account'),
      propertyId: file.propertyId,
      sizeBytes,
      sizeLabel: file.sizeLabel || formatExactFileSize(sizeBytes),
      sha256: file.sha256,
      mimeType: file.mimeType || 'application/octet-stream',
      source: 'buildium',
      sourceDeleted: false,
    },
  };
}

/**
 * Matches Buildium's "Upload attachments from Buildium" modal behavior (Lesson 17):
 * - Associated with defaults to 'Account' (so property-scoped Rental files return 0 matches until switched to 'Rental').
 * - Filtering by category and search query matches title, fileName, and property name.
 */
export function filterBuildiumAttachableFiles(
  files: PropertyFile[],
  properties: Property[],
  options: {
    associatedWith: FileLocationType;
    category?: string;
    query?: string;
  }
): PropertyFile[] {
  const propMap = new Map(properties.map((p) => [p.id, p.name]));
  const queryNorm = (options.query ?? '').trim().toLowerCase();
  const catFilter = (options.category ?? 'All').trim();

  return files.filter((file) => {
    const loc: FileLocationType =
      file.locationType ?? (file.propertyId ? 'Rental' : 'Account');
    if (loc !== options.associatedWith) return false;
    if (catFilter && catFilter !== 'All' && catFilter !== 'All categories') {
      if ((file.category || 'Uncategorized') !== catFilter) return false;
    }
    if (queryNorm) {
      const propName = file.propertyId ? propMap.get(file.propertyId) ?? '' : '';
      const haystack = `${file.title ?? ''} ${file.fileName} ${file.category} ${propName}`.toLowerCase();
      if (!haystack.includes(queryNorm)) return false;
    }
    return true;
  });
}

export function upsertEmailDraftInList(drafts: EmailDraft[], nextDraft: EmailDraft): EmailDraft[] {
  const existingIdx = drafts.findIndex((d) => d.id === nextDraft.id);
  if (existingIdx === -1) {
    return [nextDraft, ...drafts];
  }
  const updated = [...drafts];
  updated[existingIdx] = nextDraft;
  return updated;
}

export function createEmptyEmailDraft(options: {
  id: string;
  fromName?: string;
  fromEmail?: string;
  createdBy?: string;
  nowStamp?: string;
  initialPropertyIds?: string[];
  initialSubject?: string;
  initialBody?: string;
}): EmailDraft {
  const stamp = options.nowStamp ?? '12/13/2026';
  return {
    id: options.id,
    fromName: options.fromName ?? 'Training Staff',
    fromEmail: options.fromEmail ?? 'training-staff@sandbox.local',
    recipientPropertyIds: options.initialPropertyIds ? [...options.initialPropertyIds] : [],
    individualRecipients: [],
    alternateReplyTo: '',
    bccAddresses: [],
    subject: options.initialSubject ?? '',
    templateName: '',
    body: options.initialBody ?? '',
    attachments: [],
    createdBy: options.createdBy ?? 'Training Staff',
    createdAt: stamp,
    lastEdited: stamp,
    status: 'Draft',
    isImportedObservation: false,
  };
}
