import type { ReconciliationRecord } from '../types/domain';

export const REC_RENT_1: ReconciliationRecord = {
  id: 'rec-rent-1',
  bankAccountId: 'acct-rent',
  statementEndingDate: '10/31/2026',
  statementEndingBalance: 0,
  fileCount: 0,
};

export const reconciliations: ReconciliationRecord[] = [REC_RENT_1];
