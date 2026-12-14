import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData } from '../data/seed';
import {
  computeDashboardOutstandingBalances,
  computeExpiringLeasesCounts,
  computeRentersInsuranceSummary,
} from './dashboardMetrics';

test('computeDashboardOutstandingBalances computes live $450.00 balance from TRAINING-05 ledger', () => {
  const summary = computeDashboardOutstandingBalances(
    seedData.leases,
    seedData.properties,
    seedData.units
  );
  assert.equal(summary.totalCount, 1);
  assert.equal(summary.totalBalance, 450);
  assert.equal(summary.rows[0]?.label, 'Sample property - TRAINING-05');
  assert.equal(summary.rows[0]?.to, '/rentals/leases/lease-training-05/financials/ledger');
});

test('computeExpiringLeasesCounts buckets active leases across 0-30, 31-60, 61-90, and all', () => {
  const d0_30 = computeExpiringLeasesCounts(seedData.leases, '0-30');
  const d31_60 = computeExpiringLeasesCounts(seedData.leases, '31-60');
  const d61_90 = computeExpiringLeasesCounts(seedData.leases, '61-90');
  const all = computeExpiringLeasesCounts(seedData.leases, 'all');

  assert.equal(d0_30.totalLeases, 0);
  assert.equal(d31_60.totalLeases, 0);
  assert.equal(d61_90.totalLeases, 1); // lease-b has daysLeft: 82
  assert.equal(d61_90.notStarted, 1);
  assert.equal(all.totalLeases, 3);
});

test('computeRentersInsuranceSummary totals active leases cleanly', () => {
  const summary = computeRentersInsuranceSummary(seedData.leases);
  assert.equal(summary.total, 3);
  assert.equal(summary.msiPolicy, 0);
  assert.equal(summary.thirdParty, 0);
  assert.equal(summary.uninsuredRequired + summary.uninsuredNotRequired, 3);
});
