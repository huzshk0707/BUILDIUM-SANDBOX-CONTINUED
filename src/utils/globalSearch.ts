import type {
  EmailDraft,
  Lease,
  ProjectItem,
  Property,
  PropertyFile,
  RentalOwner,
  TaskItem,
  Tenant,
  Unit,
  Vendor,
  WorkOrderItem,
} from '../types/domain';

export type GlobalSearchCategory =
  | 'all'
  | 'rental-owners'
  | 'properties'
  | 'units'
  | 'tenants'
  | 'vendors'
  | 'tasks'
  | 'work-orders'
  | 'projects'
  | 'files'
  | 'email-drafts';

export interface SearchQuickLink {
  label: string;
  to: string;
}

export interface GlobalSearchResult {
  id: string;
  entityType: Exclude<GlobalSearchCategory, 'all'>;
  title: string;
  subtitle: string;
  address?: string;
  to: string;
  quickLinks: SearchQuickLink[];
}

export interface GlobalSearchDataset {
  properties: Property[];
  rentalOwners: RentalOwner[];
  units: Unit[];
  tenants: Tenant[];
  leases: Lease[];
  vendors?: Vendor[];
  tasks?: TaskItem[];
  workOrders?: WorkOrderItem[];
  projects?: ProjectItem[];
  propertyFiles?: PropertyFile[];
  emailDrafts?: EmailDraft[];
}

export const GLOBAL_SEARCH_CATEGORIES: Array<{ value: GlobalSearchCategory; label: string }> = [
  { value: 'all', label: 'All categories' },
  { value: 'rental-owners', label: 'Rental Owners' },
  { value: 'properties', label: 'Properties' },
  { value: 'units', label: 'Units' },
  { value: 'tenants', label: 'Tenants' },
  { value: 'vendors', label: 'Vendors' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'work-orders', label: 'Work Orders' },
  { value: 'projects', label: 'Projects' },
  { value: 'files', label: 'Files' },
  { value: 'email-drafts', label: 'Email Drafts' },
];

function matchesTokens(haystack: string, queryTokens: string[]): boolean {
  const lower = haystack.toLowerCase();
  return queryTokens.every((token) => lower.includes(token));
}

/**
 * Pure global search function indexing live shared sandbox records
 * (Rental Owners, Properties, Units, Tenants) in exact Buildium overlay order.
 */
export function searchSandboxRecords(
  dataset: GlobalSearchDataset,
  rawQuery: string,
  category: GlobalSearchCategory = 'all'
): GlobalSearchResult[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const tokens = trimmed
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const propMap = new Map(dataset.properties.map((p) => [p.id, p]));
  const unitMap = new Map(dataset.units.map((u) => [u.id, u]));
  const results: GlobalSearchResult[] = [];

  // 1. Rental Owners (matches owner name, email, or any owned property name/address)
  if (category === 'all' || category === 'rental-owners') {
    for (const owner of dataset.rentalOwners) {
      const ownedProps = owner.propertyIds
        .map((pid) => propMap.get(pid))
        .filter((p): p is Property => Boolean(p));
      const propNames = ownedProps.map((p) => `${p.name} ${p.address ?? ''}`).join(' ');
      const haystack = `${owner.name} ${owner.email ?? ''} ${propNames}`;

      if (matchesTokens(haystack, tokens)) {
        const count = ownedProps.length;
        results.push({
          id: `owner:${owner.id}`,
          entityType: 'rental-owners',
          title: owner.name,
          subtitle: 'Rental Owner',
          to: `/rentals/rental-owners/${owner.id}`,
          quickLinks: [
            { label: 'Email', to: '/communication/emails' },
            {
              label: `${count} ${count === 1 ? 'property' : 'properties'}`,
              to: `/rentals/rental-owners/${owner.id}`,
            },
            { label: 'Financials', to: `/rentals/rental-owners/${owner.id}` },
            { label: 'Communications', to: `/rentals/rental-owners/${owner.id}` },
          ],
        });
      }
    }
  }

  // 2. Properties (matches property name, address, owner name, or property type)
  if (category === 'all' || category === 'properties') {
    for (const prop of dataset.properties) {
      const propUnits = dataset.units.filter((u) => u.propertyId === prop.id);
      const unitLabels = propUnits.map((u) => u.label).join(' ');
      const haystack = `${prop.name} ${prop.address ?? ''} ${prop.ownerName} ${prop.propertyType ?? ''} ${unitLabels}`;

      if (matchesTokens(haystack, tokens)) {
        const unitCount = propUnits.length;
        results.push({
          id: `property:${prop.id}`,
          entityType: 'properties',
          title: prop.name,
          subtitle: prop.propertyType ?? 'Residential - Multi-Family',
          address: prop.address,
          to: `/rentals/properties/${prop.id}`,
          quickLinks: [
            {
              label: `${unitCount} ${unitCount === 1 ? 'unit' : 'units'}`,
              to: `/rentals/properties/${prop.id}/units`,
            },
          ],
        });
      }
    }
  }

  // 3. Units (matches property name + unit label, address, occupancy, or linked tenant names/aliases)
  if (category === 'all' || category === 'units') {
    for (const unit of dataset.units) {
      const prop = propMap.get(unit.propertyId);
      const propName = prop?.name ?? 'Sample property';
      const unitLeases = dataset.leases.filter((l) => l.unitId === unit.id);
      const linkedTenants = unitLeases.flatMap((l) =>
        l.tenantIds
          .map((tid) => dataset.tenants.find((t) => t.id === tid))
          .filter((t): t is Tenant => Boolean(t))
      );
      const tenantText = linkedTenants
        .map((t) => `${t.name} ${(t.searchAliases ?? []).join(' ')}`)
        .join(' ');
      const displayTitle = `${propName} - ${unit.label}`;
      const statusText = unit.occupancyStatus ?? (unitLeases.length > 0 ? 'Occupied' : 'Vacant');
      const bathPart = unit.bathrooms ? `, ${unit.bathrooms}` : '';
      const haystack = `${displayTitle} ${unit.label} ${unit.address ?? ''} ${statusText} ${tenantText}`;

      if (matchesTokens(haystack, tokens)) {
        const activeLease = unitLeases.find((l) => l.status === 'Active');
        results.push({
          id: `unit:${unit.id}`,
          entityType: 'units',
          title: displayTitle,
          subtitle: `${statusText}${bathPart}`,
          address: unit.address,
          to: `/rentals/properties/${unit.propertyId}/units/${unit.id}`,
          quickLinks: activeLease
            ? [
                {
                  label: 'Lease ledger',
                  to: `/rentals/leases/${activeLease.id}/financials/ledger`,
                },
              ]
            : [
                {
                  label: 'Listing',
                  to: `/leasing/listings/${unit.id}`,
                },
              ],
        });
      }
    }
  }

  // 4. Tenants (matches tenant name, aliases, email, phone, or linked unit/property)
  if (category === 'all' || category === 'tenants') {
    for (const tenant of dataset.tenants) {
      const lease = dataset.leases.find((l) => l.tenantIds.includes(tenant.id));
      const unit = lease ? unitMap.get(lease.unitId) : undefined;
      const prop = lease ? propMap.get(lease.propertyId) : undefined;
      const unitLabel = unit ? `${prop?.name ?? 'Sample property'} - ${unit.label}` : '';
      const aliases = (tenant.searchAliases ?? []).join(' ');
      const haystack = `${tenant.name} ${aliases} ${tenant.email ?? ''} ${tenant.phone ?? ''} ${unitLabel}`;

      if (matchesTokens(haystack, tokens)) {
        const primaryAlias = tenant.searchAliases?.[0];
        const subtitleParts = ['Tenant'];
        if (primaryAlias) subtitleParts.push(primaryAlias);
        if (unitLabel) subtitleParts.push(unitLabel);

        results.push({
          id: `tenant:${tenant.id}`,
          entityType: 'tenants',
          title: tenant.name,
          subtitle: subtitleParts.join(' · '),
          address: unit?.address,
          to: lease
            ? `/rentals/leases/${lease.id}/financials/ledger`
            : `/rentals/tenants/${tenant.id}`,
          quickLinks: lease
            ? [
                {
                  label: 'Lease ledger',
                  to: `/rentals/leases/${lease.id}/financials/ledger`,
                },
                {
                  label: 'Receive payment',
                  to: `/rentals/leases/${lease.id}/financials/payments/new`,
                },
              ]
            : [],
        });
      }
    }
  }

  // 5. Vendors
  if ((category === 'all' || category === 'vendors') && Array.isArray(dataset.vendors)) {
    for (const vendor of dataset.vendors) {
      const haystack = `${vendor.name} ${vendor.category ?? ''} ${vendor.primaryEmail ?? ''}`;
      if (matchesTokens(haystack, tokens)) {
        results.push({
          id: `vendor:${vendor.id}`,
          entityType: 'vendors',
          title: vendor.name,
          subtitle: `Vendor${vendor.category ? ` · ${vendor.category}` : ''}`,
          to: `/maintenance/vendors/${vendor.id}`,
          quickLinks: [{ label: 'Summary', to: `/maintenance/vendors/${vendor.id}` }],
        });
      }
    }
  }

  // 6. Tasks
  if ((category === 'all' || category === 'tasks') && Array.isArray(dataset.tasks)) {
    for (const task of dataset.tasks) {
      const prop = task.propertyId ? propMap.get(task.propertyId) : undefined;
      const unit = task.unitId ? unitMap.get(task.unitId) : undefined;
      const loc = prop ? `${prop.name}${unit ? ` - ${unit.label}` : ''}` : '';
      const haystack = `${task.subject} ${task.trainingReference ?? ''} ${task.taskType} ${task.category} ${loc}`;
      if (matchesTokens(haystack, tokens)) {
        results.push({
          id: `task:${task.id}`,
          entityType: 'tasks',
          title: task.subject,
          subtitle: `${task.taskType} · ${task.status}${loc ? ` · ${loc}` : ''}`,
          to: `/tasks/${task.id}`,
          quickLinks: [{ label: 'Open task', to: `/tasks/${task.id}` }],
        });
      }
    }
  }

  // 7. Work Orders
  if ((category === 'all' || category === 'work-orders') && Array.isArray(dataset.workOrders)) {
    for (const wo of dataset.workOrders) {
      const prop = wo.propertyId ? propMap.get(wo.propertyId) : undefined;
      const unit = wo.unitId ? unitMap.get(wo.unitId) : undefined;
      const loc = prop ? `${prop.name}${unit ? ` - ${unit.label}` : ''}` : '';
      const haystack = `${wo.subject} ${wo.trainingReference ?? ''} ${wo.status} ${loc}`;
      if (matchesTokens(haystack, tokens)) {
        results.push({
          id: `work-order:${wo.id}`,
          entityType: 'work-orders',
          title: wo.subject,
          subtitle: `Work order · ${wo.status}${loc ? ` · ${loc}` : ''}`,
          to: `/maintenance/work-orders/${wo.id}`,
          quickLinks: [{ label: 'Open work order', to: `/maintenance/work-orders/${wo.id}` }],
        });
      }
    }
  }

  // 8. Projects
  if ((category === 'all' || category === 'projects') && Array.isArray(dataset.projects)) {
    for (const project of dataset.projects) {
      const prop = propMap.get(project.propertyId);
      const unit = project.unitId ? unitMap.get(project.unitId) : undefined;
      const loc = prop ? `${prop.name}${unit ? ` - ${unit.label}` : ''}` : '';
      const haystack = `${project.name} ${project.category} ${project.status} ${loc}`;
      if (matchesTokens(haystack, tokens)) {
        results.push({
          id: `project:${project.id}`,
          entityType: 'projects',
          title: project.name,
          subtitle: `Project · ${project.status}${loc ? ` · ${loc}` : ''}`,
          to: `/tasks/all-projects/${project.id}`,
          quickLinks: [{ label: 'Open project', to: `/tasks/all-projects/${project.id}` }],
        });
      }
    }
  }

  // 9. Property Files
  if ((category === 'all' || category === 'files') && Array.isArray(dataset.propertyFiles)) {
    for (const file of dataset.propertyFiles) {
      const prop = file.propertyId ? propMap.get(file.propertyId) : undefined;
      const locLabel = prop?.name ?? file.locationType ?? 'Account';
      const haystack = `${file.title ?? ''} ${file.fileName} ${file.category} ${locLabel}`;
      if (matchesTokens(haystack, tokens)) {
        results.push({
          id: `file:${file.id}`,
          entityType: 'files',
          title: file.title || file.fileName,
          subtitle: `File · ${file.category} · ${locLabel}`,
          to: '/files/all',
          quickLinks: [{ label: 'All files', to: '/files/all' }],
        });
      }
    }
  }

  // 10. Email Drafts
  if ((category === 'all' || category === 'email-drafts') && Array.isArray(dataset.emailDrafts)) {
    for (const draft of dataset.emailDrafts) {
      const propNames = draft.recipientPropertyIds
        .map((pid) => propMap.get(pid)?.name ?? pid)
        .join(' ');
      const haystack = `${draft.subject} ${propNames} ${draft.fromName} ${draft.body}`;
      if (matchesTokens(haystack, tokens)) {
        results.push({
          id: `email-draft:${draft.id}`,
          entityType: 'email-drafts',
          title: draft.subject || '(No subject)',
          subtitle: `Email draft · ${draft.lastEdited}`,
          to: '/communication/emails?tab=drafts',
          quickLinks: [{ label: 'Drafts', to: '/communication/emails?tab=drafts' }],
        });
      }
    }
  }

  return results;
}
