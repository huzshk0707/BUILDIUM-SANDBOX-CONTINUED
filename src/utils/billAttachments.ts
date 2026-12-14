import type { BillAttachment, VendorBill } from '../types/domain';
import {
  deleteArtifactBytes,
  formatExactFileSize,
  loadAndVerifyArtifactBytes,
  saveVerifiedBinaryFile,
  type VerifiedArtifactResult,
} from './documentBlobStore';

export const MAX_BILL_ATTACHMENTS = 10;
export const MAX_BILL_ATTACHMENT_BYTES = 20 * 1024 * 1024; // 20 MB (Buildium Record Bill limit)

export function validateBillAttachmentCandidate(
  fileName: string,
  bytes: Uint8Array,
  existingCount: number
): { ok: true } | { ok: false; error: string } {
  const trimmedName = fileName.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Attachment file name is required.' };
  }
  if (existingCount >= MAX_BILL_ATTACHMENTS) {
    return {
      ok: false,
      error: `Bills are limited to ${MAX_BILL_ATTACHMENTS} attachments. Remove an existing attachment before adding another.`,
    };
  }
  if (!bytes || bytes.byteLength === 0) {
    return {
      ok: false,
      error: `File "${trimmedName}" is empty (0 bytes) and cannot be attached to a bill.`,
    };
  }
  if (bytes.byteLength > MAX_BILL_ATTACHMENT_BYTES) {
    return {
      ok: false,
      error: `File "${trimmedName}" exceeds the 20 MB bill attachment limit.`,
    };
  }
  return { ok: true };
}

export interface PersistBillAttachmentInput {
  billId: string;
  fileName: string;
  bytes: Uint8Array;
  mimeType: string;
  environmentId: string;
  propertyId?: string | null;
  unitId?: string | null;
  uploadedBy?: string;
  uploadedAt?: string;
  title?: string;
}

/**
 * Durably persists binary attachment bytes in IndexedDB (namespaced by environment) and verifies
 * readback + SHA-256 before returning BillAttachment metadata. Never returns metadata before
 * both write and readback verification succeed.
 */
export async function persistBillAttachmentBytes(
  input: PersistBillAttachmentInput
): Promise<BillAttachment> {
  const validation = validateBillAttachmentCandidate(input.fileName, input.bytes, 0);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const stamp = Date.now();
  const rand = Math.random().toString(36).slice(2, 8);
  const id = `bill-att-${stamp}-${rand}`;
  const artifactId = `artifact-bill-${input.billId}-${stamp}-${rand}`;

  const persisted = await saveVerifiedBinaryFile(artifactId, input.bytes, input.environmentId);

  // Explicit readback verification before surfacing success
  const verified = await loadAndVerifyArtifactBytes(
    artifactId,
    persisted.sha256,
    input.fileName,
    input.environmentId
  );
  if (!verified.ok) {
    await deleteArtifactBytes(artifactId, input.environmentId);
    throw new Error(
      `Bill attachment readback verification failed for "${input.fileName}": ${verified.error}`
    );
  }

  return {
    id,
    billId: input.billId,
    artifactId,
    environmentId: input.environmentId,
    fileName: input.fileName.trim(),
    title: input.title?.trim() || input.fileName.trim(),
    mimeType: input.mimeType || 'application/octet-stream',
    sizeBytes: persisted.sizeBytes,
    sizeLabel: formatExactFileSize(persisted.sizeBytes),
    sha256: persisted.sha256,
    propertyId: input.propertyId ?? null,
    unitId: input.unitId ?? null,
    uploadedAt: input.uploadedAt ?? '12/9/2026',
    uploadedBy: input.uploadedBy ?? 'Staff Admin (Demo)',
  };
}

/**
 * Loads and verifies persisted bytes for a bill attachment.
 * Fails closed on environment mismatch, missing bytes, or SHA-256 mismatch.
 */
export async function loadVerifiedBillAttachmentBytes(
  attachment: BillAttachment,
  expectedEnvironmentId: string
): Promise<VerifiedArtifactResult> {
  if (attachment.environmentId !== expectedEnvironmentId) {
    return {
      ok: false,
      reason: 'corrupted',
      error: `Attachment "${attachment.fileName}" belongs to environment "${attachment.environmentId}" and cannot be opened in "${expectedEnvironmentId}".`,
    };
  }
  return loadAndVerifyArtifactBytes(
    attachment.artifactId,
    attachment.sha256,
    attachment.fileName,
    expectedEnvironmentId
  );
}

/**
 * Pure helper that attaches verified BillAttachment records to a VendorBill without mutating
 * any financial, accounting, line-item, payment, or status field.
 */
export function attachFilesToBillRecord(
  bill: VendorBill,
  newAttachments: BillAttachment[]
): { ok: true; bill: VendorBill } | { ok: false; error: string } {
  const existing = bill.attachments ?? [];
  const existingIds = new Set(existing.map((a) => a.id));
  const uniqueAdditions = newAttachments.filter((a) => !existingIds.has(a.id));

  if (existing.length + uniqueAdditions.length > MAX_BILL_ATTACHMENTS) {
    return {
      ok: false,
      error: `Cannot exceed ${MAX_BILL_ATTACHMENTS} attachments per bill.`,
    };
  }

  for (const att of uniqueAdditions) {
    if (!att.artifactId || !att.sha256 || !att.fileName.trim() || att.sizeBytes <= 0) {
      return {
        ok: false,
        error: `Attachment "${att.fileName || att.id}" is missing verified binary metadata.`,
      };
    }
  }

  const normalizedAdditions = uniqueAdditions.map((att) => ({
    ...att,
    billId: bill.id,
  }));

  return {
    ok: true,
    bill: {
      ...bill,
      attachments: [...existing, ...normalizedAdditions],
    },
  };
}

/**
 * Pure helper that removes an attachment reference from a VendorBill without mutating
 * any financial, accounting, line-item, payment, or status field.
 */
export function removeAttachmentFromBillRecord(
  bill: VendorBill,
  attachmentId: string
): { ok: true; bill: VendorBill; removed?: BillAttachment } {
  const existing = bill.attachments ?? [];
  const removed = existing.find((a) => a.id === attachmentId);
  return {
    ok: true,
    bill: {
      ...bill,
      attachments: existing.filter((a) => a.id !== attachmentId),
    },
    removed,
  };
}
