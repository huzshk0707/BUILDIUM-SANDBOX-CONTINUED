import type { RentalOwner } from '../types/domain';

export const rentalOwnersSeed: RentalOwner[] = [
  {
    id: 'owner-packet-test',
    name: 'Packet Test Owner [TRAINING]',
    email: 'packet-owner-training@example.invalid',
    propertyIds: ['prop-cedar-court'],
    isActive: true,
  },
  {
    id: 'owner-sample-seeded',
    name: 'Seeded test owner',
    email: 'seeded-owner-training@example.invalid',
    propertyIds: ['prop-sample'],
    isActive: true,
  },
];
