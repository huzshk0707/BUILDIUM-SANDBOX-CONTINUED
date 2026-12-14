import type { VendorBill } from '../types/domain';

export const BILL_1: VendorBill = {
  id: 'bill-1',
  date: '11/18/2026',
  dueDate: '11/25/2026',
  vendorId: 'vnd-sample',
  referenceNumber: 'MC-102',
  memo: 'Buildium training sample - unpaid repair',
  applyMarkups: false,
  status: 'Overdue',
  hasAlert: false,
  lineItems: [
    {
      id: 'li-1',
      propertyId: 'prop-sample',
      unitId: 'property-level',
      accountId: 'repairs',
      description: 'Practice repair - leave unpaid',
      amount: 75,
    },
  ],
  totalAmount: 75,
};

export const vendorBills: VendorBill[] = [BILL_1];
