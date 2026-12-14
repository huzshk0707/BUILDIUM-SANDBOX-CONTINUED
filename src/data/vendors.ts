import type { Vendor } from '../types/domain';

export const VND_SAMPLE: Vendor = {
  id: 'vnd-sample',
  name: 'Sample vendor',
  isActive: true,
};

export const VND_BUILDIUM: Vendor = {
  id: 'vnd-buildium',
  name: 'Buildium',
  isActive: true,
};

export const vendors: Vendor[] = [VND_SAMPLE, VND_BUILDIUM];
