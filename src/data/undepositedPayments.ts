import type { UndepositedPayment } from '../types/domain';

export const UNDEP_PAYMENT_1: UndepositedPayment = {
  id: 'tx-payment-1',
  leaseId: 'lease-training-05',
  date: '11/5/2026',
  method: 'Check',
  amount: 750,
  memo: 'Lesson 5 offline rent receipt',
  depositId: null,
};

export const undepositedPayments: UndepositedPayment[] = [UNDEP_PAYMENT_1];
