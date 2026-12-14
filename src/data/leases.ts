import type { Lease, LeaseTransaction } from '../types/domain';

export const CHARGE_1: LeaseTransaction = {
  id: 'tx-charge-1',
  type: 'charge',
  date: '11/1/2026',
  amount: 1200,
  memo: 'Lesson 5 November rent',
  statusLabel: 'Charge',
  allocations: [
    {
      accountId: 'rent-income',
      accountName: 'Rent Income',
      amount: 1200,
    },
  ],
  depositId: null,
};

export const PAYMENT_1: LeaseTransaction = {
  id: 'tx-payment-1',
  type: 'payment',
  date: '11/5/2026',
  amount: -750,
  paymentMethod: 'Check',
  receivedFrom: 'Practice tenant',
  memo: 'Lesson 5 offline rent receipt',
  statusLabel: 'Manual check payment successful',
  allocations: [
    {
      accountId: 'rent-income',
      accountName: 'Rent Income',
      amount: 750,
    },
  ],
  depositId: null,
};

export const leasesSeed: Lease[] = [
  {
    id: 'lease-a',
    displayName: 'Sample lease A',
    status: 'Active',
    leaseType: 'Fixed w/rollover',
    startDate: '4/1/2026',
    endDate: '3/31/2027',
    daysLeft: null,
    rentAmount: 1100,
    propertyId: 'prop-sample',
    unitId: 'unit-a',
    tenantIds: [],
    ledgerEntries: [],
  },
  {
    id: 'lease-b',
    displayName: 'Sample lease B',
    status: 'Active',
    leaseType: 'Fixed w/rollover',
    startDate: '3/1/2026',
    endDate: '2/28/2027',
    daysLeft: 82,
    rentAmount: 1150,
    propertyId: 'prop-sample',
    unitId: 'unit-b',
    tenantIds: [],
    ledgerEntries: [],
  },
  {
    id: 'lease-training-05',
    displayName: 'Sample property / TRAINING-05 / Practice tenant',
    status: 'Active',
    leaseType: 'Fixed w/rollover',
    startDate: '11/1/2026',
    endDate: '10/31/2027',
    daysLeft: null,
    rentAmount: 1200,
    propertyId: 'prop-sample',
    unitId: 'unit-training-05',
    tenantIds: ['tenant-practice'],
    ledgerEntries: [CHARGE_1, PAYMENT_1],
  },
];
