import type { Tenant } from '../types/domain';

export const tenantsSeed: Tenant[] = [
  {
    id: 'tenant-practice',
    name: 'Practice tenant',
    firstName: 'Sandbox',
    lastName: 'Training Five',
    status: 'Active',
    movingOut: false,
    email: 'training.five@sandbox.invalid',
    phone: '(502) 555-0105',
    searchAliases: ['Sandbox Training Five'],
  },
];
