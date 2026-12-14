import type { TaskArtifactRecord } from '../../types/taskMode';
import { loadAndVerifyArtifactBytes } from '../../utils/documentBlobStore';
import {
  parseFinancialReportPdfBytes,
  type ParsedPdfVerificationResult,
} from '../../utils/reportExport';

/**
 * Reusable artifact and PDF report validation utilities for Phase 8A.1+.
 *
 * Enforces:
 * - Validation of EVERY selected artifact (never just the last selected file).
 * - Rejection of cross-attempt artifacts (namespace mismatch or provenance.originalAttemptId mismatch).
 * - Rejection of missing or corrupted binary bytes / SHA-256 mismatches.
 * - Rejection of extra documents containing unauthorized property data.
 * - Connected-record PDF row matching (verifying bill/row fields together on the same row).
 */

export interface VerifiedSelectedArtifact {
  record: TaskArtifactRecord;
  bytes: Uint8Array;
  sha256: string;
  parsedPdf?: ParsedPdfVerificationResult;
  normalizedCompactText?: string;
}

export interface AllSelectedArtifactsValidationResult {
  ok: boolean;
  verifiedArtifacts: VerifiedSelectedArtifact[];
  errors: string[];
}

export function normalizePdfCompactText(compactText: string): string {
  // Portrait multi-column PDFs can wrap a date across two lines (e.g. "11/25/202 6").
  return compactText
    .replace(/(\b\d{1,2}\/\d{1,2}\/\d{1,3})\s+(\d{1,3}\b)/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function validateAllSelectedArtifacts(input: {
  attemptId: string;
  namespace: string;
  selectedArtifacts: TaskArtifactRecord[];
  requirePdf?: boolean;
  forbiddenLeakTerms?: string[];
  expectedReportTitleSubstring?: string;
}): Promise<AllSelectedArtifactsValidationResult> {
  const {
    attemptId,
    namespace,
    selectedArtifacts,
    requirePdf = true,
    forbiddenLeakTerms = [],
    expectedReportTitleSubstring,
  } = input;

  const errors: string[] = [];
  const verifiedArtifacts: VerifiedSelectedArtifact[] = [];

  if (selectedArtifacts.length === 0) {
    if (requirePdf) {
      errors.push(
        'No deliverable PDF was selected for this submission. Generate and select the required report PDF.'
      );
    }
    return { ok: errors.length === 0, verifiedArtifacts, errors };
  }

  for (const art of selectedArtifacts) {
    // 1. Cross-attempt isolation check (namespace + provenance originalAttemptId)
    if (art.namespace !== namespace) {
      errors.push(
        `Artifact "${art.fileName}" belongs to namespace "${art.namespace}" rather than this attempt ("${namespace}").`
      );
      continue;
    }
    if (art.provenance && art.provenance.originalAttemptId !== attemptId) {
      errors.push(
        `Artifact "${art.fileName}" was generated for attempt "${art.provenance.originalAttemptId}" and cannot be reused in attempt "${attemptId}".`
      );
      continue;
    }

    // 2. Actual binary bytes + SHA-256 verification
    const verified = await loadAndVerifyArtifactBytes(
      art.artifactId,
      art.sha256,
      art.fileName,
      namespace
    );
    if (!verified.ok) {
      errors.push(`Artifact "${art.fileName}" failed binary verification: ${verified.error}`);
      continue;
    }
    if (art.provenance && art.provenance.sha256 !== verified.sha256) {
      errors.push(
        `Artifact "${art.fileName}" provenance hash (${art.provenance.sha256.slice(0, 12)}) does not match stored bytes (${verified.sha256.slice(0, 12)}).`
      );
      continue;
    }

    const isPdf =
      art.mimeType.toLowerCase().includes('pdf') || art.fileName.toLowerCase().endsWith('.pdf');
    if (requirePdf && !isPdf) {
      errors.push(`Submitted artifact "${art.fileName}" is not a PDF file.`);
      continue;
    }

    if (isPdf) {
      try {
        const parsedPdf = await parseFinancialReportPdfBytes(verified.bytes);
        const normalizedCompactText = normalizePdfCompactText(parsedPdf.compactText);

        // Reject ANY selected PDF that leaks forbidden / unauthorized property terms
        for (const term of forbiddenLeakTerms) {
          if (normalizedCompactText.includes(term)) {
            errors.push(
              `Submitted PDF "${art.fileName}" contains unauthorized data ("${term}"). Remove extra or cross-property documents before submitting.`
            );
          }
        }

        if (expectedReportTitleSubstring) {
          const titleLower = (parsedPdf.title ?? '').toLowerCase();
          const expectedLower = expectedReportTitleSubstring.toLowerCase();
          const matchesTitle =
            titleLower.includes(expectedLower) ||
            normalizedCompactText.toLowerCase().includes(expectedLower);
          if (!matchesTitle) {
            errors.push(
              `Submitted PDF "${art.fileName}" is not a "${expectedReportTitleSubstring}" report.`
            );
          }
        }

        verifiedArtifacts.push({
          record: art,
          bytes: verified.bytes,
          sha256: verified.sha256,
          parsedPdf,
          normalizedCompactText,
        });
      } catch (err) {
        errors.push(
          `Submitted file "${art.fileName}" could not be parsed as a valid PDF: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    } else {
      verifiedArtifacts.push({
        record: art,
        bytes: verified.bytes,
        sha256: verified.sha256,
      });
    }
  }

  return {
    ok: errors.length === 0,
    verifiedArtifacts,
    errors,
  };
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Verifies that an Unpaid Bills by Property PDF row contains ALL connected record fields
 * in contiguous row order (Property -> Bill Date -> Vendor -> Ref No -> Description -> Due Date
 * -> Total -> Current -> 1-30 Days -> 31-60 Days -> Over 60), rather than unrelated fragments
 * appearing scattered across the document.
 */
export function matchesConnectedUnpaidBillRow(
  normalizedPdfText: string,
  expected: {
    propertyName: string;
    billDate: string;
    vendorName: string;
    refNo: string;
    dueDate: string;
    total: string;
    current: string;
    days1To30: string;
    days31To60: string;
    over60: string;
  }
): boolean {
  // Allow wrapped description words between Ref No and Due Date (bounded to 180 chars so it cannot jump across rows)
  const pattern = new RegExp(
    [
      escapeRegExp(expected.propertyName),
      escapeRegExp(expected.billDate),
      escapeRegExp(expected.vendorName),
      escapeRegExp(expected.refNo),
      '[^\\n]{0,180}?',
      escapeRegExp(expected.dueDate),
      escapeRegExp(expected.total),
      escapeRegExp(expected.current),
      escapeRegExp(expected.days1To30),
      escapeRegExp(expected.days31To60),
      escapeRegExp(expected.over60),
    ].join('\\s+')
  );
  return pattern.test(normalizedPdfText);
}
