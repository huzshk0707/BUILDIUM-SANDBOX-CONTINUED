import type {
  GradingCheckResult,
  TaskActionEvidenceRecord,
  TaskActionEvidenceType,
  TaskGradingResult,
  TaskStructuredResponse,
} from '../../types/taskMode';
import { isValidUsDate, parseUsDate } from '../../utils/ledger';

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function sameCalendarDate(actual: string | undefined, expected: string): boolean {
  if (!actual || !isValidUsDate(actual) || !isValidUsDate(expected)) return false;
  return parseUsDate(actual) === parseUsDate(expected);
}

export function normalizeRef(ref: string | undefined): string {
  return (ref ?? '').trim().toUpperCase();
}

export function parseStructuredString(
  response: TaskStructuredResponse,
  key: string
): string {
  const raw = response[key];
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw === 'number') return String(raw);
  return '';
}

export function parseStructuredNumber(
  response: TaskStructuredResponse,
  key: string
): number | null {
  const raw = response[key];
  if (typeof raw === 'number' && Number.isFinite(raw)) return round2(raw);
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[$,\s]/g, '').trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? round2(parsed) : null;
  }
  return null;
}

export function parseStructuredBoolean(
  response: TaskStructuredResponse,
  key: string
): boolean | null {
  const raw = response[key];
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase();
    if (lower === 'true' || lower === 'yes') return true;
    if (lower === 'false' || lower === 'no') return false;
  }
  return null;
}

export function parseStructuredStringArray(
  response: TaskStructuredResponse,
  key: string
): string[] {
  const raw = response[key];
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function approxEqual(actual: number | null | undefined, expected: number, tol = 0.005): boolean {
  if (actual === null || actual === undefined || !Number.isFinite(actual)) return false;
  return Math.abs(actual - expected) <= tol;
}

/**
 * Checks recorded attempt-scoped action evidence for critical prohibited operations
 * (e.g., unauthorized bill payments or owner sharing) so performing and later reversing
 * a prohibited action still leaves objective assessment evidence.
 *
 * Honesty note: Client-side event recording is an educational assessment aid, not
 * tamper-proof server-side security.
 */
export function checkNoProhibitedActionEvidence(
  actionEvidence: TaskActionEvidenceRecord[],
  prohibitedTypes: TaskActionEvidenceType[],
  checkId: string,
  label: string
): GradingCheckResult {
  const prohibitedSet = new Set(prohibitedTypes);
  const violations = actionEvidence.filter((ev) => prohibitedSet.has(ev.actionType));
  return {
    id: checkId,
    label,
    passed: violations.length === 0,
    severity: 'critical',
    detail:
      violations.length === 0
        ? 'No prohibited payment, sharing, or posting action was recorded during this attempt.'
        : `Prohibited action evidence detected during this attempt: ${violations
            .map((v) => `${v.actionType} (${v.summary})`)
            .join('; ')}.`,
  };
}

export function finalizeGradingResult(input: {
  checks: GradingCheckResult[];
  hintsUsed: number;
  instructorReviewRequested: boolean;
  /**
   * When true (for subjective/ambiguous communication tasks when the learner includes a
   * natural-language explanation or flags review), a passing objective result routes to
   * `instructor_review_required` rather than auto-approving as `passed_independently`.
   */
  routeToInstructorReview?: boolean;
  instructorReviewReason?: string;
}): TaskGradingResult {
  const {
    checks,
    hintsUsed,
    instructorReviewRequested,
    routeToInstructorReview = false,
    instructorReviewReason,
  } = input;

  const allPassed = checks.every((c) => c.passed);
  const failedCount = checks.filter((c) => !c.passed).length;

  if (!allPassed) {
    return {
      passed: false,
      outcome: 'retry',
      summaryFeedback: `${failedCount} of ${checks.length} checks need correction. Review the specific findings below, correct the records or structured response, or start a clean retry.`,
      checks,
    };
  }

  // Instructor review request MUST NEVER automatically become passed_independently
  if (instructorReviewRequested || routeToInstructorReview) {
    return {
      passed: false,
      outcome: 'instructor_review_required',
      summaryFeedback:
        instructorReviewReason ??
        `All ${checks.length} objective accounting checks passed, and this submission is queued for Instructor review required (not auto-approved as Passed independently).`,
      checks,
    };
  }

  if (hintsUsed > 0) {
    return {
      passed: true,
      outcome: 'completed_with_help',
      summaryFeedback: `All ${checks.length} objective checks passed. Recorded as Completed with help (${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} used). Start a clean retry without hints to earn Passed independently.`,
      checks,
    };
  }

  return {
    passed: true,
    outcome: 'passed_independently',
    summaryFeedback: `All ${checks.length} objective checks passed without hints. Recorded as Passed independently.`,
    checks,
  };
}
