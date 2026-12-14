import type { BankAccount } from '../types/domain';

export const RENT_ACCOUNT: BankAccount = {
  id: 'acct-rent',
  name: 'Rent account',
  accountType: 'Checking',
  maskedNumber: '••••1042',
  propertyIds: ['prop-sample'],
  isActive: true,
};

export const TRUST_ACCOUNT: BankAccount = {
  id: 'acct-trust',
  name: 'Trust account',
  accountType: 'Checking',
  maskedNumber: '••••8871',
  propertyIds: ['prop-sample'],
  isActive: true,
};

export const bankAccounts: BankAccount[] = [RENT_ACCOUNT, TRUST_ACCOUNT];
