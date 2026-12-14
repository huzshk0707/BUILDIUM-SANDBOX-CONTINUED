import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePracticeValue,
  doesInputValueMatch,
  doesSelectValueMatch,
  isRouteAllowedForLesson,
} from './practiceValidator';
import { PRACTICE_LESSONS } from '../data/practiceLessons';
import { buildPracticePresetSnapshot } from '../data/practicePresets';

describe('practiceValidator normalization and matching', () => {
  it('normalizes currency and numeric strings consistently', () => {
    assert.equal(normalizePracticeValue('$1,200.00'), '1200');
    assert.equal(normalizePracticeValue('1200.00'), '1200');
    assert.equal(normalizePracticeValue('1,200'), '1200');
    assert.equal(normalizePracticeValue(' 1200 '), '1200');
    assert.equal(normalizePracticeValue('$750.00'), '750');
    assert.equal(normalizePracticeValue('750.50'), '750.5');
  });

  it('preserves dates and text strings while trimming and lowercasing', () => {
    assert.equal(normalizePracticeValue(' 11/1/2026 '), '11/1/2026');
    assert.equal(normalizePracticeValue('Lesson 5 November rent'), 'lesson 5 november rent');
  });

  it('rejects mismatched numbers and accepts equivalent currency formats', () => {
    assert.equal(doesInputValueMatch('100', '1200'), false);
    assert.equal(doesInputValueMatch('$100.00', '1200'), false);
    assert.equal(doesInputValueMatch('1200', '1200'), true);
    assert.equal(doesInputValueMatch('$1,200.00', '1200'), true);
    assert.equal(doesInputValueMatch('Lesson 5 November rent', 'Lesson 5 November rent'), true);
    assert.equal(doesInputValueMatch('Wrong memo', 'Lesson 5 November rent'), false);
  });

  it('matches select values via case-insensitive substring', () => {
    assert.equal(doesSelectValueMatch('Check', 'Check'), true);
    assert.equal(doesSelectValueMatch('  check  ', 'Check'), true);
    assert.equal(doesSelectValueMatch('Cash', 'Check'), false);
    assert.equal(doesSelectValueMatch('Money Order', 'Check'), false);
  });
});

describe('isRouteAllowedForLesson navigation guard', () => {
  const lesson1 = PRACTICE_LESSONS.find((l) => l.id === 'rentals-navigate-rent-roll')!;
  const lesson2 = PRACTICE_LESSONS.find((l) => l.id === 'rentals-enter-charge')!;

  it('allows Dashboard, Rentals, Rent roll, and training lease routes for Lesson 1', () => {
    assert.equal(isRouteAllowedForLesson('/dashboard', lesson1), true);
    assert.equal(isRouteAllowedForLesson('/rentals', lesson1), true);
    assert.equal(isRouteAllowedForLesson('/rentals/rent-roll', lesson1), true);
    assert.equal(
      isRouteAllowedForLesson('/rentals/leases/lease-training-05/financials/ledger', lesson1),
      true
    );
    assert.equal(isRouteAllowedForLesson('/reports', lesson1), false);
    assert.equal(isRouteAllowedForLesson('/accounting/banking', lesson1), false);
  });

  it('allows ledger, charge form, and payment form routes for lease lessons and blocks other modules', () => {
    assert.equal(
      isRouteAllowedForLesson('/rentals/leases/lease-training-05/financials/ledger', lesson2),
      true
    );
    assert.equal(
      isRouteAllowedForLesson('/rentals/leases/lease-training-05/financials/charges/new', lesson2),
      true
    );
    assert.equal(
      isRouteAllowedForLesson('/rentals/leases/lease-training-05/financials/payments/new', lesson2),
      true
    );
    assert.equal(isRouteAllowedForLesson('/reports', lesson2), false);
    assert.equal(isRouteAllowedForLesson('/rentals/rent-roll', lesson2), false);
  });
});

describe('buildPracticePresetSnapshot', () => {
  it('builds deterministic snapshots for all 4 presets without mutating shared seed', () => {
    const emptySnap = buildPracticePresetSnapshot('empty-ledger');
    const afterChargeSnap = buildPracticePresetSnapshot('after-charge');
    const afterPaymentSnap = buildPracticePresetSnapshot('after-payment');
    const defaultSnap = buildPracticePresetSnapshot('default');

    const getTrainingEntries = (snap: ReturnType<typeof buildPracticePresetSnapshot>) =>
      snap.leases.find((l) => l.id === 'lease-training-05')!.ledgerEntries;

    assert.equal(getTrainingEntries(emptySnap).length, 0);
    assert.equal(emptySnap.undepositedPayments.length, 0);

    assert.equal(getTrainingEntries(afterChargeSnap).length, 1);
    assert.equal(getTrainingEntries(afterChargeSnap)[0].id, 'tx-charge-1');
    assert.equal(afterChargeSnap.undepositedPayments.length, 0);

    assert.equal(getTrainingEntries(afterPaymentSnap).length, 2);
    assert.equal(getTrainingEntries(afterPaymentSnap)[1].id, 'tx-payment-1');
    assert.equal(afterPaymentSnap.undepositedPayments.length, 1);

    assert.equal(getTrainingEntries(defaultSnap).length, 2);
    assert.equal(defaultSnap.undepositedPayments.length, 1);
  });
});
