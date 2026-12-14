import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSeedSnapshot } from '../data/seed';
import {
  computeCashFlowStatement,
  computeDelinquentTenants,
  computeRentRollReport,
  computeUnpaidBillsByProperty,
  resolveDateRange,
} from './reportComputations';

describe('reportComputations pure helpers', () => {
  it('resolves Cash flow date ranges against SANDBOX_NOW (12/9/2026)', () => {
    const lastMonth = resolveDateRange('Last Month');
    assert.equal(lastMonth.fromDate, '11/1/2026');
    assert.equal(lastMonth.toDate, '11/30/2026');
    assert.equal(lastMonth.periodLabel, '11-2026');

    const ytd = resolveDateRange('Year to Date');
    assert.equal(ytd.fromDate, '1/1/2026');
    assert.equal(ytd.toDate, '12/9/2026');

    const lastQ = resolveDateRange('Last Quarter');
    assert.equal(lastQ.fromDate, '7/1/2026');
    assert.equal(lastQ.toDate, '9/30/2026');
  });

  it('computes Rent roll details and Summary totals ($2,500 market rent, $2,250 rent)', () => {
    const seed = createSeedSnapshot();
    const res = computeRentRollReport(seed.leases, seed.units, seed.tenants, seed.properties);
    assert.equal(res.rows.length, 2);
    assert.equal(res.rows[0].unitLabel, 'A');
    assert.equal(res.rows[0].rent, 1100);
    assert.equal(res.rows[1].unitLabel, 'B');
    assert.equal(res.rows[1].rent, 1150);
    assert.equal(res.summary.marketRent, 2500);
    assert.equal(res.summary.rent, 2250);
    assert.equal(res.summary.balanceDue, 2250);
  });

  it('computes Cash flow statement for Last Month / Month / Cash basis', () => {
    const seed = createSeedSnapshot();
    const res = computeCashFlowStatement(seed.cashFlowRecords, seed.properties, {
      propertyId: 'prop-sample',
      unitIds: ['unit-a', 'unit-b', 'unit-training-05'],
      dateRange: 'Last Month',
      interval: 'Month',
      basis: 'Cash',
    });
    assert.equal(res.hasResults, true);
    assert.equal(res.periodLabel, '11-2026');
    assert.equal(res.netIncome, 1495.95);
    assert.equal(res.cashPeriodStart, 6650);
    assert.equal(res.cashPeriodEnd, 8145.95);
  });

  it('computes Unpaid bills aging into 1-30 Days for Sample vendor and empty for Buildium', () => {
    const seed = createSeedSnapshot();
    const res = computeUnpaidBillsByProperty(seed.vendorBills, seed.vendors, seed.properties, {
      propertyId: 'prop-sample',
      vendorIds: ['vnd-sample'],
      asOfDate: '11/30/2026',
    });
    assert.equal(res.rows.length, 1);
    const captured = res.rows[0];
    assert.equal(captured.refNo, 'MC-102');
    assert.equal(captured.description, 'Practice repair - leave unpaid');
    assert.equal(captured.total, 75);
    assert.equal(captured.days1To30, 75);
    assert.equal(captured.current, 0);
    assert.equal(res.grandTotal.days1To30, 75);

    const empty = computeUnpaidBillsByProperty(seed.vendorBills, seed.vendors, seed.properties, {
      propertyId: 'prop-sample',
      vendorIds: ['vnd-buildium'],
      asOfDate: '11/30/2026',
    });
    assert.equal(empty.rows.length, 0);
    assert.equal(empty.grandTotal.total, 0);
  });

  it('computes Delinquent tenants for TRAINING-05 as of 11/30/2026 ($450 in 0-30 DAYS, last payment 25 days ago)', () => {
    const seed = createSeedSnapshot();
    const res = computeDelinquentTenants(seed.leases, seed.units, seed.tenants, seed.properties, {
      propertyId: 'prop-sample',
      unitIds: ['unit-training-05'],
      asOfDate: '11/30/2026',
      tenantStatuses: ['Active'],
    });
    assert.equal(res.rows.length, 1);
    const row = res.rows[0];
    assert.equal(row.unitLabel, 'TRAINING-05');
    assert.equal(row.tenantName, 'Practice tenant');
    assert.equal(row.currentRent, 0);
    assert.equal(row.lastPaymentAmount, 750);
    assert.equal(row.lastPaymentDaysAgo, 25);
    assert.equal(row.lastPaymentDate, '11/5/2026');
    assert.equal(row.total, 450);
    assert.equal(row.days0To30, 450);
    assert.equal(row.days31To60, 0);
  });
});
