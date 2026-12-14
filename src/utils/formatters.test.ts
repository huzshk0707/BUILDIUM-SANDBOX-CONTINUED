import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData } from '../data/seed';
import { SANDBOX_NOW } from './clock';
import {
  formatCurrency,
  formatMatchCount,
  formatStatusFilterLabel,
  getVisibleRentRollLeases,
} from './formatters';

test('sandbox clock is pinned to 2026-12-09T12:00:00', () => {
  assert.equal(SANDBOX_NOW.getFullYear(), 2026);
  assert.equal(SANDBOX_NOW.getMonth(), 11);
  assert.equal(SANDBOX_NOW.getDate(), 9);
});

test('working rent roll hides lease-training-05 and returns Sample lease A & B sorted asc', () => {
  const rows = getVisibleRentRollLeases(seedData.leases, {
    propertyId: 'prop-sample',
    statuses: ['Active', 'Future'],
    sortDir: 'asc',
  });

  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, 'lease-a');
  assert.equal(rows[0].displayName, 'Sample lease A');
  assert.equal(rows[0].daysLeft, null);
  assert.equal(rows[0].rentAmount, 1100);
  assert.equal(rows[1].id, 'lease-b');
  assert.equal(rows[1].displayName, 'Sample lease B');
  assert.equal(rows[1].daysLeft, 82);
  assert.equal(rows[1].rentAmount, 1150);
});

test('working rent roll toggles sort order to desc cleanly', () => {
  const rows = getVisibleRentRollLeases(seedData.leases, {
    propertyId: 'prop-sample',
    statuses: ['Active', 'Future'],
    sortDir: 'desc',
  });

  assert.equal(rows[0].id, 'lease-b');
  assert.equal(rows[1].id, 'lease-a');
});

test('formatters match exact Buildium copy', () => {
  assert.equal(formatCurrency(1100), '$1,100.00');
  assert.equal(formatCurrency(1150), '$1,150.00');
  assert.equal(formatMatchCount(1), '1 match');
  assert.equal(formatMatchCount(2), '2 matches');
  assert.equal(formatStatusFilterLabel(['Active', 'Future']), '(2) Active, Future');
});
