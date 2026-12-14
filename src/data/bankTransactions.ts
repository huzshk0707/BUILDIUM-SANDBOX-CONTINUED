import type { BankTransaction } from '../types/domain';

export const BT_RENT_OPENING: BankTransaction = {
  id: 'bt-rent-1',
  bankAccountId: 'acct-rent',
  propertyId: 'prop-sample',
  date: '12/2/2026',
  num: 'OTHR',
  paidBy: 'Sample account',
  paidTo: '',
  memo: 'Opening balances entry',
  paymentAmount: null,
  depositAmount: 700,
  cleared: false,
};

export const bankTransactions: BankTransaction[] = [BT_RENT_OPENING];
