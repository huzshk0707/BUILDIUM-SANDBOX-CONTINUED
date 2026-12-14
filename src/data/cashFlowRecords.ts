import type { CashFlowPeriodRecord } from '../types/domain';

export const CASH_FLOW_SAMPLE: CashFlowPeriodRecord = {
  id: 'cf-sample-2026-11',
  propertyId: 'prop-sample',
  unitIds: ['unit-a', 'unit-b', 'unit-training-05'],
  periodLabel: '11-2026',
  fromDate: '11/1/2026',
  toDate: '11/30/2026',
  basis: 'Cash',
  netIncome: 1495.95,
  cashPeriodStart: 6650.0,
  cashPeriodEnd: 8145.95,
};

export const cashFlowRecords = [CASH_FLOW_SAMPLE];
