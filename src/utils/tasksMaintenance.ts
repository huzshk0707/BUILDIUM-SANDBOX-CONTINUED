import type {
  Lease,
  ProjectItem,
  Property,
  StaffMember,
  TaskItem,
  TaskProjectLink,
  TaskStatus,
  TaskType,
  Tenant,
  Unit,
  Vendor,
  WorkOrderItem,
} from '../types/domain';

/** Controlled training scenario clock matching Buildium Lesson 15, 16 & 20 evidence (December 11, 2026) */
export const SCENARIO_TODAY_DATE = '12/11/2026';
export const OPEN_TASKS_LAST_90_START = '9/12/2026';
export const OPEN_TASKS_LAST_90_END = '12/11/2026';

export const TASK_CATEGORIES = [
  'Maintenance Request',
  'General Inquiry',
  'Complaint',
  'Other',
  'Uncategorized',
  'Leasing',
  'Accounting',
] as const;

export const TASK_SUBCATEGORIES: Record<string, string[]> = {
  'Maintenance Request': ['General', 'Plumbing', 'Electrical', 'HVAC', 'Appliance', 'Doors & Locks'],
  'General Inquiry': ['General', 'Billing', 'Lease Terms'],
  Complaint: ['General', 'Noise', 'Common Area'],
  Other: ['General'],
  Uncategorized: ['General'],
  Leasing: ['General', 'Renewal', 'Move-in / Move-out'],
  Accounting: ['General', 'Charges', 'Payments'],
};

export const VENDOR_CATEGORIES = [
  'Uncategorized',
  'Contractors - General',
  'Contractors - Plumbing',
  'Contractors - Electrical',
  'Contractors - Painting',
  'Contractors - Flooring',
  'Contractors - Roofing',
  'Contractors - Landscaping',
  'Contractors - Windows',
  'Contractors - Dry Wall',
  'Contractors - Masonry',
  'Contractors - Paving',
  'Contractors - Trash',
  'Suppliers - General',
  'Suppliers - Plumbing',
  'Suppliers - Electrical',
  'Suppliers - Office',
  'Utilities - Gas & Electric',
  'Utilities - Water and Sewer',
  'Utilities - Internet & Phone',
  'Utilities - Insurance',
  'Professionals - Accounting',
  'Professionals - Legal',
  'Professionals - Realtor',
  'Lenders - Bank',
  'Tax - Federal',
  'Tax - State',
  'Tax - Town',
] as const;

export const WORK_ORDER_COMPLETION_STANDARD =
  'Work-order closeout and billing remain outside this verified training boundary. In the trial walkthrough, field completion would require adjusting the strike plate and confirming the latch engages on three consecutive attempts before any separate closeout or bill entry.';

export const MISSING_VENDOR_INSURANCE_WARNING =
  'The selected vendor is missing insurance information. If you would like to add this information, you can do so on the vendor’s summary page.';

export const NO_OPEN_TASKS_FOR_PROPERTY_ERROR =
  'There are no open tasks for this property. Create a new task instead.';

export const FORM_ERROR_ABOVE_MESSAGE = 'There is an error above that needs fixing.';

export const STAFF_TASK_NOTIFICATION_DISCLOSURE =
  'Email staff members who opted into task notifications.';

export function parseUsOrIsoDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    return new Date(Date.UTC(year, month - 1, day));
  }
  const usMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (usMatch) {
    const month = Number(usMatch[1]);
    const day = Number(usMatch[2]);
    const year = Number(usMatch[3]);
    return new Date(Date.UTC(year, month - 1, day));
  }
  return null;
}

export function formatUsDateFromIso(raw: string | null | undefined): string {
  if (!raw) return '';
  const d = parseUsOrIsoDate(raw);
  if (!d) return raw;
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
}

export function toIsoInputDate(raw: string | null | undefined): string {
  const d = parseUsOrIsoDate(raw);
  if (!d) return '';
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isOpenTaskStatus(status: TaskStatus): boolean {
  return status === 'New' || status === 'In progress' || status === 'Deferred';
}

export function isTaskOverdue(
  task: TaskItem,
  referenceDate: string = SCENARIO_TODAY_DATE
): boolean {
  if (!isOpenTaskStatus(task.status)) return false;
  if (!task.dueDate) return false;
  const due = parseUsOrIsoDate(task.dueDate);
  const ref = parseUsOrIsoDate(referenceDate);
  if (!due || !ref) return false;
  return due.getTime() < ref.getTime();
}

export function isDateWithinInclusiveRange(
  candidate: string | null | undefined,
  fromDate: string,
  toDate: string
): boolean {
  const c = parseUsOrIsoDate(candidate);
  const start = parseUsOrIsoDate(fromDate);
  const end = parseUsOrIsoDate(toDate);
  if (!c) return false;
  if (start && c.getTime() < start.getTime()) return false;
  if (end && c.getTime() > end.getTime()) return false;
  return true;
}

export function isVendorMissingInsurance(vendor: Vendor | null | undefined): boolean {
  if (!vendor) return false;
  if (vendor.insuranceStatus === 'Active') return false;
  if (vendor.insuranceProvider?.trim() || vendor.insurancePolicyNumber?.trim()) {
    return false;
  }
  return true;
}

export function getEligibleResidentsForUnit(
  propertyId: string,
  unitId: string,
  leases: Lease[],
  tenants: Tenant[]
): Tenant[] {
  if (!propertyId) return [];
  const matchingLeases = leases.filter((lease) => {
    if (lease.propertyId !== propertyId) return false;
    if (unitId && lease.unitId !== unitId) return false;
    return lease.status === 'Active' || lease.status === 'Future';
  });
  const tenantIds = new Set<string>();
  for (const lease of matchingLeases) {
    for (const tid of lease.tenantIds) {
      tenantIds.add(tid);
    }
  }
  return tenants.filter((t) => tenantIds.has(t.id));
}

export function getOpenTasksForProperty(tasks: TaskItem[], propertyId: string): TaskItem[] {
  if (!propertyId) return [];
  return tasks.filter((t) => t.propertyId === propertyId && isOpenTaskStatus(t.status));
}

export function getProjectsForTask(
  taskId: string,
  projects: ProjectItem[],
  links: TaskProjectLink[]
): ProjectItem[] {
  const linkedProjectIds = new Set(
    links.filter((l) => l.taskId === taskId).map((l) => l.projectId)
  );
  return projects.filter((p) => linkedProjectIds.has(p.id));
}

export function getTasksForProject(
  projectId: string,
  tasks: TaskItem[],
  links: TaskProjectLink[]
): TaskItem[] {
  const linkedTaskIds = new Set(
    links.filter((l) => l.projectId === projectId).map((l) => l.taskId)
  );
  return tasks.filter((t) => linkedTaskIds.has(t.id));
}

export function getWorkOrdersForTask(taskId: string, workOrders: WorkOrderItem[]): WorkOrderItem[] {
  return workOrders.filter((wo) => wo.taskId === taskId);
}

export interface OpenTasksReportFilters {
  propertyIds: string[]; // empty means all properties
  assigneeIds: string[]; // empty means all assignees (including unassigned)
  categories: string[]; // empty means all categories
  taskTypes: TaskType[]; // empty means all types
  statuses: TaskStatus[]; // default ['New', 'In progress', 'Deferred']
  fromDate: string;
  toDate: string;
  isPartOfProject: 'all' | 'yes' | 'no';
}

export interface OpenTasksReportRow {
  taskId: string;
  trainingReference?: string;
  subject: string;
  taskType: TaskType;
  category: string;
  status: TaskStatus;
  priority: TaskItem['priority'];
  propertyId: string | null;
  propertyName: string;
  unitId: string | null;
  unitLabel: string;
  assigneeId: string | null;
  assigneeName: string;
  vendorNames: string[];
  vendorDisplay: string;
  createdDate: string;
  dueDate: string | null;
  projectIds: string[];
  projectNames: string[];
  isPartOfProject: boolean;
  linkedWorkOrderCount: number;
}

/**
 * Dynamically computes the Lesson 20 Open Tasks report from operational tasks, joined with
 * linked work orders (for Vendor column) and task-project links (for project membership).
 *
 * Critical trial rules enforced:
 * - Lists tasks ONLY (never emits work orders as additional rows).
 * - Filters by task createdDate within [fromDate, toDate]; a future dueDate (e.g. 12/15/2026)
 *   NEVER excludes a task created inside the date range (e.g. 12/11/2026 in 9/12–12/11/2026).
 * - Never reads from captured report-open-tasks.csv observations.
 */
export function computeOpenTasksReport(params: {
  tasks: TaskItem[];
  workOrders: WorkOrderItem[];
  projects: ProjectItem[];
  taskProjectLinks: TaskProjectLink[];
  properties: Property[];
  units: Unit[];
  vendors: Vendor[];
  staffMembers: StaffMember[];
  filters: OpenTasksReportFilters;
}): OpenTasksReportRow[] {
  const {
    tasks,
    workOrders,
    projects,
    taskProjectLinks,
    properties,
    units,
    vendors,
    staffMembers,
    filters,
  } = params;

  const propMap = new Map(properties.map((p) => [p.id, p]));
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const vendorMap = new Map(vendors.map((v) => [v.id, v]));
  const staffMap = new Map(staffMembers.map((s) => [s.id, s]));
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  const allowedStatuses =
    filters.statuses.length > 0
      ? new Set<TaskStatus>(filters.statuses)
      : new Set<TaskStatus>(['New', 'In progress', 'Deferred']);

  const rows: OpenTasksReportRow[] = [];

  for (const task of tasks) {
    if (!allowedStatuses.has(task.status)) continue;
    if (
      filters.propertyIds.length > 0 &&
      (!task.propertyId || !filters.propertyIds.includes(task.propertyId))
    ) {
      continue;
    }
    if (filters.assigneeIds.length > 0) {
      const assigneeKey = task.assigneeId ?? '__unassigned__';
      if (!filters.assigneeIds.includes(assigneeKey)) continue;
    }
    if (
      filters.categories.length > 0 &&
      !filters.categories.includes(task.category || 'Uncategorized')
    ) {
      continue;
    }
    if (filters.taskTypes.length > 0 && !filters.taskTypes.includes(task.taskType)) {
      continue;
    }
    if (filters.fromDate || filters.toDate) {
      if (!isDateWithinInclusiveRange(task.createdDate, filters.fromDate, filters.toDate)) {
        continue;
      }
    }

    const linkedProjects = taskProjectLinks
      .filter((l) => l.taskId === task.id)
      .map((l) => projectMap.get(l.projectId))
      .filter((p): p is ProjectItem => Boolean(p));
    const isPartOfProject = linkedProjects.length > 0;

    if (filters.isPartOfProject === 'yes' && !isPartOfProject) continue;
    if (filters.isPartOfProject === 'no' && isPartOfProject) continue;

    const linkedWOs = workOrders.filter((wo) => wo.taskId === task.id);
    const vendorNames: string[] = [];
    for (const wo of linkedWOs) {
      const vName = vendorMap.get(wo.vendorId)?.name;
      if (vName && !vendorNames.includes(vName)) {
        vendorNames.push(vName);
      }
    }

    const prop = task.propertyId ? propMap.get(task.propertyId) : undefined;
    const unit = task.unitId ? unitMap.get(task.unitId) : undefined;
    const staff = task.assigneeId ? staffMap.get(task.assigneeId) : undefined;

    rows.push({
      taskId: task.id,
      trainingReference: task.trainingReference,
      subject: task.subject,
      taskType: task.taskType,
      category: task.category || 'Uncategorized',
      status: task.status,
      priority: task.priority,
      propertyId: task.propertyId,
      propertyName: prop?.name ?? (task.propertyId ? task.propertyId : 'Company / Unassigned'),
      unitId: task.unitId,
      unitLabel: unit?.label ?? '',
      assigneeId: task.assigneeId,
      assigneeName: staff?.name ?? (task.assigneeId ? task.assigneeId : 'Unassigned'),
      vendorNames,
      vendorDisplay: vendorNames.join(', '),
      createdDate: task.createdDate,
      dueDate: task.dueDate,
      projectIds: linkedProjects.map((p) => p.id),
      projectNames: linkedProjects.map((p) => p.name),
      isPartOfProject,
      linkedWorkOrderCount: linkedWOs.length,
    });
  }

  return rows;
}
