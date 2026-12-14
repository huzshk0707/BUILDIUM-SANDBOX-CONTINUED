import type { PracticeLesson } from '../data/practiceLessons';

const CURRENCY_OR_NUMERIC_RE = /^\$?\s*[\d,]+(?:\.\d+)?$/;

/**
 * Normalizes a user-typed value for Practice Mode input validation:
 * - Trims whitespace
 * - For currency / numeric strings (e.g. "$1,200.00", "1,200", "1200.00"),
 *   strips "$", commas, whitespace, and trailing ".00" / decimal zeros.
 * - For text / date strings, collapses outer whitespace and normalizes case.
 */
export function normalizePracticeValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (CURRENCY_OR_NUMERIC_RE.test(trimmed)) {
    const cleaned = trimmed.replace(/[$,\s]/g, '');
    const numeric = Number(cleaned);
    if (!Number.isNaN(numeric)) {
      return String(numeric);
    }
  }

  return trimmed.toLowerCase();
}

export function doesInputValueMatch(actualValue: string, expectedValue?: string): boolean {
  if (expectedValue === undefined) {
    return actualValue.trim().length > 0;
  }
  return normalizePracticeValue(actualValue) === normalizePracticeValue(expectedValue);
}

export function doesSelectValueMatch(actualText: string, expectedValue?: string): boolean {
  const normalizedActual = actualText.trim().toLowerCase();
  if (expectedValue === undefined) {
    return normalizedActual.length > 0;
  }
  return normalizedActual.includes(expectedValue.trim().toLowerCase());
}

/**
 * Checks whether the current pathname belongs to the active lesson's allowed route scope.
 * Returns false when the user navigates off-track to an unrelated module so the
 * Navigation Guard hides the spotlight and prompts them to return.
 */
export function isRouteAllowedForLesson(pathname: string, lesson: PracticeLesson): boolean {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const cleanStart = lesson.startingRoute.replace(/\/+$/, '') || '/';

  if (lesson.id === 'rentals-navigate-rent-roll') {
    return (
      cleanPath === '/dashboard' ||
      cleanPath === '/rentals' ||
      cleanPath === '/rentals/rent-roll' ||
      cleanPath.startsWith('/rentals/leases/')
    );
  }

  if (lesson.id === 'accounting-review-banking') {
    return (
      cleanPath === '/rentals/rent-roll' ||
      cleanPath === '/accounting' ||
      cleanPath === '/accounting/banking' ||
      cleanPath.startsWith('/accounting/banking/acct-rent')
    );
  }

  if (
    lesson.id === 'accounting-record-deposit' ||
    lesson.id === 'accounting-review-deposit'
  ) {
    return cleanPath.startsWith('/accounting/banking/acct-trust');
  }

  if (lesson.id === 'accounting-record-bill') {
    return cleanPath.startsWith('/accounting/bills');
  }

  if (lesson.id === 'reports-search-rent-roll') {
    return (
      cleanPath === '/dashboard' ||
      cleanPath === '/reports' ||
      cleanPath === '/reports/rent-roll'
    );
  }

  if (lesson.id === 'reports-run-cash-flow') {
    return cleanPath === '/reports' || cleanPath === '/reports/cash-flow-statement';
  }

  if (
    lesson.id === 'reports-unpaid-bills-empty' ||
    lesson.id === 'reports-export-pdf'
  ) {
    return cleanPath === '/reports/unpaid-bills-by-property';
  }

  if (lesson.id === 'reports-delinquent-aging') {
    return cleanPath === '/reports/delinquent-tenants';
  }

  if (lesson.id === 'accounting-pay-bill-by-check') {
    return cleanPath.startsWith('/accounting/bills');
  }

  if (lesson.id === 'accounting-manual-reconciliation') {
    return cleanPath.startsWith('/accounting/banking/acct-recon-practice');
  }

  if (lesson.id === 'reports-multi-property-aging') {
    return cleanPath === '/reports/unpaid-bills-by-property';
  }

  if (lesson.id === 'reports-november-close') {
    return cleanPath === '/reports/income-statement-detailed';
  }

  if (lesson.id === 'reports-owner-packet-wizard') {
    return cleanPath === '/reports' || cleanPath === '/reports/batched';
  }

  if (lesson.id === 'reports-owner-portal-delivery') {
    return (
      cleanPath.startsWith('/rentals/rental-owners') ||
      cleanPath.startsWith('/owner-portal')
    );
  }

  if (lesson.id === 'p4-create-juniper-property') {
    return cleanPath.startsWith('/rentals/properties');
  }

  if (lesson.id === 'p4-property-unit-editing') {
    return (
      cleanPath.startsWith('/rentals/properties/prop-juniper') ||
      cleanPath.startsWith('/rentals/units/')
    );
  }

  if (lesson.id === 'p4-listings-prospects-applicants') {
    return (
      cleanPath.startsWith('/leasing/listings') ||
      cleanPath.startsWith('/leasing/prospects') ||
      cleanPath.startsWith('/leasing/applicants')
    );
  }

  if (lesson.id === 'p4-unsigned-draft-lease') {
    return (
      cleanPath.startsWith('/leasing/draft-leases') ||
      cleanPath.startsWith('/rentals/leases/')
    );
  }

  if (
    lesson.id === 'p4-juniper-unit1-renewal-offer' ||
    lesson.id === 'p4-juniper-unit2-move-out'
  ) {
    return (
      cleanPath.startsWith('/leasing/lease-renewals') ||
      cleanPath.startsWith('/leasing/lease-management') ||
      cleanPath.startsWith('/rentals/leases/')
    );
  }

  if (lesson.id === 'p4-files-014-upload-verify') {
    return (
      cleanPath.startsWith('/rentals/properties/prop-juniper') ||
      cleanPath.startsWith('/files')
    );
  }

  if (lesson.id.startsWith('p5-')) {
    return (
      cleanPath.startsWith('/tasks') ||
      cleanPath.startsWith('/maintenance') ||
      cleanPath.startsWith('/calendars') ||
      cleanPath.startsWith('/reports/open-tasks')
    );
  }

  if (lesson.id.startsWith('p6-')) {
    return (
      cleanPath.startsWith('/communication') ||
      cleanPath.startsWith('/files') ||
      cleanPath.startsWith('/rentals/tenants') ||
      cleanPath.startsWith('/resident-center') ||
      cleanPath.startsWith('/rentals/rental-owners') ||
      cleanPath.startsWith('/owner-portal')
    );
  }

  if (cleanStart.startsWith('/rentals/leases/lease-training-05')) {
    return cleanPath.startsWith('/rentals/leases/lease-training-05');
  }

  return cleanPath === cleanStart || cleanPath.startsWith(`${cleanStart}/`);
}
