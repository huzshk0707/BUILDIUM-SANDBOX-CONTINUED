import type {
  Lease,
  ProjectItem,
  Property,
  RentalOwner,
  StaffMember,
  TaskItem,
  TaskProjectLink,
  Tenant,
  Unit,
  Vendor,
  WorkOrderItem,
} from '../types/domain';
import { getEligibleResidentsForUnit, isOpenTaskStatus } from './tasksMaintenance';

export interface OperationalValidationState {
  properties: Property[];
  units: Unit[];
  tenants: Tenant[];
  leases: Lease[];
  rentalOwners: RentalOwner[];
  staffMembers: StaffMember[];
  vendors: Vendor[];
  tasks: TaskItem[];
  workOrders: WorkOrderItem[];
  projects: ProjectItem[];
  taskProjectLinks: TaskProjectLink[];
}

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

/**
 * An eligible staff assignee/lead must exist in `staffMembers`, be active,
 * and NOT be an unverified imported staff alias observation.
 */
export function isEligibleStaffMember(staff: StaffMember | undefined | null): boolean {
  if (!staff) return false;
  if (!staff.isActive) return false;
  if (staff.isImportedAlias || staff.verificationStatus === 'alias-observation') {
    return false;
  }
  return true;
}

export function getEligibleStaffMembers(staffMembers: StaffMember[]): StaffMember[] {
  return staffMembers.filter((s) => isEligibleStaffMember(s));
}

/**
 * Checks whether a project and task have compatible property and unit scopes:
 * - Both must reference the same existing propertyId.
 * - If the project is scoped to a specific unitId, the task must reference that exact unitId.
 * - If the project is property-level (unitId === null), any task at that property is compatible.
 */
export function isProjectTaskScopeCompatible(
  project: Pick<ProjectItem, 'propertyId' | 'unitId'>,
  task: Pick<TaskItem, 'propertyId' | 'unitId'>
): boolean {
  if (!project.propertyId || !task.propertyId) return false;
  if (project.propertyId !== task.propertyId) return false;
  if (project.unitId) {
    return task.unitId === project.unitId;
  }
  return true;
}

function validatePropertyAndUnit(
  state: OperationalValidationState,
  propertyId: string | null | undefined,
  unitId: string | null | undefined,
  requireProperty = false
): ValidationResult {
  const normPropId = propertyId?.trim() || null;
  const normUnitId = unitId?.trim() || null;

  if (requireProperty && !normPropId) {
    return { ok: false, error: 'Property is required.' };
  }

  if (normPropId) {
    const property = state.properties.find((p) => p.id === normPropId);
    if (!property) {
      return { ok: false, error: `Selected property (${normPropId}) does not exist.` };
    }
  }

  if (normUnitId) {
    if (!normPropId) {
      return { ok: false, error: 'A property must be selected before choosing a unit.' };
    }
    const unit = state.units.find((u) => u.id === normUnitId);
    if (!unit) {
      return { ok: false, error: `Selected unit (${normUnitId}) does not exist.` };
    }
    if (unit.propertyId !== normPropId) {
      return {
        ok: false,
        error: `Selected unit (${unit.label}) does not belong to the selected property.`,
      };
    }
  }

  return { ok: true };
}

function validateStaffAssignee(
  state: OperationalValidationState,
  staffId: string | null | undefined,
  required: boolean,
  fieldLabel: string
): ValidationResult {
  const normStaffId = staffId?.trim() || null;
  if (!normStaffId) {
    if (required) {
      return { ok: false, error: `${fieldLabel} is required.` };
    }
    return { ok: true };
  }
  const staff = state.staffMembers.find((s) => s.id === normStaffId);
  if (!staff) {
    return { ok: false, error: `${fieldLabel} (${normStaffId}) does not exist.` };
  }
  if (!isEligibleStaffMember(staff)) {
    return {
      ok: false,
      error: `${fieldLabel} (${staff.name}) is not an eligible active staff member.`,
    };
  }
  return { ok: true };
}

function validateTaskRequester(
  state: OperationalValidationState,
  task: Pick<
    TaskItem,
    'taskType' | 'propertyId' | 'unitId' | 'requesterId' | 'requesterName' | 'isImportedObservation'
  >
): ValidationResult {
  if (task.taskType === 'Resident request') {
    if (!task.propertyId) {
      return { ok: false, error: 'Resident request requires an existing property.' };
    }
    if (!task.requesterId) {
      return { ok: false, error: 'Resident requester is required for a Resident request.' };
    }
    const tenant = state.tenants.find((t) => t.id === task.requesterId);
    if (!tenant) {
      return { ok: false, error: `Resident requester (${task.requesterId}) does not exist.` };
    }
    const eligible = getEligibleResidentsForUnit(
      task.propertyId,
      task.unitId ?? '',
      state.leases,
      state.tenants
    );
    if (!eligible.some((r) => r.id === tenant.id)) {
      return {
        ok: false,
        error: `Resident requester (${tenant.name}) does not belong to the selected property/unit.`,
      };
    }
  } else if (task.taskType === 'Rental owner request') {
    if (!task.requesterId) {
      return { ok: false, error: 'Rental owner requester is required.' };
    }
    const owner = state.rentalOwners.find((o) => o.id === task.requesterId);
    if (!owner) {
      return { ok: false, error: `Rental owner (${task.requesterId}) does not exist.` };
    }
    if (task.propertyId) {
      const propOwners = state.rentalOwners.filter((o) =>
        o.propertyIds.includes(task.propertyId!)
      );
      if (propOwners.length > 0 && !owner.propertyIds.includes(task.propertyId)) {
        return {
          ok: false,
          error: `Rental owner (${owner.name}) is not linked to the selected property.`,
        };
      }
    }
  } else if (task.taskType === 'Contact request') {
    if (!task.requesterName?.trim()) {
      return { ok: false, error: 'Contact name is required for a Contact request.' };
    }
  }
  return { ok: true };
}

export function validateAddTask(
  state: OperationalValidationState,
  task: TaskItem
): ValidationResult {
  if (!task.subject?.trim()) {
    return { ok: false, error: 'Task subject is required.' };
  }
  if (task.taskType === 'Unknown') {
    return { ok: false, error: 'Task type must be a valid operational task type.' };
  }
  const loc = validatePropertyAndUnit(state, task.propertyId, task.unitId, false);
  if (!loc.ok) return loc;

  const staffCheck = validateStaffAssignee(
    state,
    task.assigneeId,
    task.taskType === 'Contact request',
    'Assigned staff member'
  );
  if (!staffCheck.ok) return staffCheck;

  const requesterCheck = validateTaskRequester(state, task);
  if (!requesterCheck.ok) return requesterCheck;

  return { ok: true };
}

export function validateUpdateTask(
  state: OperationalValidationState,
  taskId: string,
  patch: Partial<TaskItem>
): ValidationResult {
  const existing = state.tasks.find((t) => t.id === taskId);
  if (!existing) {
    return { ok: false, error: `Task (${taskId}) does not exist.` };
  }

  const nextTask: TaskItem = { ...existing, ...patch };
  if (patch.subject !== undefined && !nextTask.subject.trim()) {
    return { ok: false, error: 'Task subject is required.' };
  }

  const locationChanged = patch.propertyId !== undefined || patch.unitId !== undefined;
  if (locationChanged) {
    const loc = validatePropertyAndUnit(state, nextTask.propertyId, nextTask.unitId, false);
    if (!loc.ok) return loc;

    // Ensure existing child work orders remain location-consistent with parent task
    const linkedWOs = state.workOrders.filter((w) => w.taskId === taskId);
    for (const wo of linkedWOs) {
      if (
        (wo.propertyId ?? null) !== (nextTask.propertyId ?? null) ||
        (wo.unitId ?? null) !== (nextTask.unitId ?? null)
      ) {
        return {
          ok: false,
          error:
            'Cannot change task property/unit because linked work orders reference the original location.',
        };
      }
    }

    // Ensure existing project links remain scope-compatible
    const linkedProjectIds = state.taskProjectLinks
      .filter((l) => l.taskId === taskId)
      .map((l) => l.projectId);
    for (const pid of linkedProjectIds) {
      const proj = state.projects.find((p) => p.id === pid);
      if (proj && !isProjectTaskScopeCompatible(proj, nextTask)) {
        return {
          ok: false,
          error: `Cannot change task property/unit because it conflicts with linked project (${proj.name}).`,
        };
      }
    }
  }

  if (patch.assigneeId !== undefined || patch.taskType !== undefined) {
    const requireAssignee = nextTask.taskType === 'Contact request';
    if (patch.assigneeId !== undefined || (requireAssignee && !nextTask.assigneeId)) {
      const staffCheck = validateStaffAssignee(
        state,
        nextTask.assigneeId,
        requireAssignee,
        'Assigned staff member'
      );
      if (!staffCheck.ok) return staffCheck;
    }
  }

  const requesterOrTypeChanged =
    patch.requesterId !== undefined ||
    patch.requesterName !== undefined ||
    patch.taskType !== undefined ||
    locationChanged;
  if (requesterOrTypeChanged && !existing.isImportedObservation) {
    const requesterCheck = validateTaskRequester(state, nextTask);
    if (!requesterCheck.ok) return requesterCheck;
  }

  return { ok: true };
}

export function validateAddWorkOrder(
  state: OperationalValidationState,
  workOrder: WorkOrderItem
): ValidationResult {
  if (!workOrder.taskId?.trim()) {
    return { ok: false, error: 'Work order must reference an existing parent task.' };
  }
  const parentTask = state.tasks.find((t) => t.id === workOrder.taskId);
  if (!parentTask) {
    return { ok: false, error: `Parent task (${workOrder.taskId}) does not exist.` };
  }
  if (!isOpenTaskStatus(parentTask.status)) {
    return {
      ok: false,
      error: `Cannot add a work order to a ${parentTask.status.toLowerCase()} or ineligible task.`,
    };
  }
  if (!workOrder.vendorId?.trim()) {
    return { ok: false, error: 'Vendor is required.' };
  }
  const vendor = state.vendors.find((v) => v.id === workOrder.vendorId);
  if (!vendor) {
    return { ok: false, error: `Selected vendor (${workOrder.vendorId}) does not exist.` };
  }
  if (!workOrder.subject?.trim()) {
    return { ok: false, error: 'Work order subject is required.' };
  }

  const loc = validatePropertyAndUnit(state, workOrder.propertyId, workOrder.unitId, false);
  if (!loc.ok) return loc;

  if (
    (workOrder.propertyId ?? null) !== (parentTask.propertyId ?? null) ||
    (workOrder.unitId ?? null) !== (parentTask.unitId ?? null)
  ) {
    return {
      ok: false,
      error: 'Work order property and unit must match its parent task.',
    };
  }

  const staffCheck = validateStaffAssignee(state, workOrder.assigneeId, false, 'Assigned staff');
  if (!staffCheck.ok) return staffCheck;

  return { ok: true };
}

export function validateUpdateWorkOrder(
  state: OperationalValidationState,
  workOrderId: string,
  patch: Partial<WorkOrderItem>
): ValidationResult {
  const existing = state.workOrders.find((w) => w.id === workOrderId);
  if (!existing) {
    return { ok: false, error: `Work order (${workOrderId}) does not exist.` };
  }

  const nextWo: WorkOrderItem = { ...existing, ...patch };
  if (patch.subject !== undefined && !nextWo.subject.trim()) {
    return { ok: false, error: 'Work order subject is required.' };
  }

  const parentTask = state.tasks.find((t) => t.id === nextWo.taskId);
  if (!parentTask) {
    return { ok: false, error: `Parent task (${nextWo.taskId}) does not exist.` };
  }

  const vendor = state.vendors.find((v) => v.id === nextWo.vendorId);
  if (!vendor) {
    return { ok: false, error: `Selected vendor (${nextWo.vendorId}) does not exist.` };
  }

  if (patch.propertyId !== undefined || patch.unitId !== undefined || patch.taskId !== undefined) {
    const loc = validatePropertyAndUnit(state, nextWo.propertyId, nextWo.unitId, false);
    if (!loc.ok) return loc;

    if (
      (nextWo.propertyId ?? null) !== (parentTask.propertyId ?? null) ||
      (nextWo.unitId ?? null) !== (parentTask.unitId ?? null)
    ) {
      return {
        ok: false,
        error: 'Work order property and unit must match its parent task.',
      };
    }
  }

  if (patch.assigneeId !== undefined) {
    const staffCheck = validateStaffAssignee(state, nextWo.assigneeId, false, 'Assigned staff');
    if (!staffCheck.ok) return staffCheck;
  }

  return { ok: true };
}

export function validateLinkTaskToProject(
  state: OperationalValidationState,
  taskId: string,
  projectId: string
): ValidationResult {
  if (!taskId?.trim() || !projectId?.trim()) {
    return { ok: false, error: 'Both task and project are required.' };
  }
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) {
    return { ok: false, error: `Task (${taskId}) does not exist.` };
  }
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) {
    return { ok: false, error: `Project (${projectId}) does not exist.` };
  }
  if (state.taskProjectLinks.some((l) => l.taskId === taskId && l.projectId === projectId)) {
    return { ok: false, error: 'Task is already associated with this project.' };
  }
  if (!isOpenTaskStatus(task.status)) {
    return {
      ok: false,
      error: `Closed or ineligible task (${task.status}) cannot be associated with a project.`,
    };
  }
  if (project.status === 'Completed') {
    return { ok: false, error: 'Cannot associate tasks with a completed project.' };
  }
  if (!isProjectTaskScopeCompatible(project, task)) {
    return {
      ok: false,
      error: 'Task property/unit scope is incompatible with the selected project.',
    };
  }
  return { ok: true };
}

export function validateAddProject(
  state: OperationalValidationState,
  project: ProjectItem,
  initialTaskIds: string[] = []
): ValidationResult {
  if (!project.name?.trim()) {
    return { ok: false, error: 'Project name is required.' };
  }
  const loc = validatePropertyAndUnit(state, project.propertyId, project.unitId, true);
  if (!loc.ok) return loc;

  const leadCheck = validateStaffAssignee(state, project.leadStaffId, false, 'Project lead');
  if (!leadCheck.ok) return leadCheck;

  const seenTaskIds = new Set<string>();
  for (const tid of initialTaskIds) {
    if (seenTaskIds.has(tid)) {
      return { ok: false, error: `Duplicate task association (${tid}) is not permitted.` };
    }
    seenTaskIds.add(tid);

    const task = state.tasks.find((t) => t.id === tid);
    if (!task) {
      return { ok: false, error: `Associated task (${tid}) does not exist.` };
    }
    if (!isOpenTaskStatus(task.status)) {
      return {
        ok: false,
        error: `Closed or ineligible task (${task.subject}) cannot be associated with a project.`,
      };
    }
    if (!isProjectTaskScopeCompatible(project, task)) {
      return {
        ok: false,
        error: `Task (${task.subject}) property/unit scope is incompatible with the project.`,
      };
    }
  }

  return { ok: true };
}

export function validateUpdateProject(
  state: OperationalValidationState,
  projectId: string,
  patch: Partial<ProjectItem>
): ValidationResult {
  const existing = state.projects.find((p) => p.id === projectId);
  if (!existing) {
    return { ok: false, error: `Project (${projectId}) does not exist.` };
  }

  const nextProject: ProjectItem = { ...existing, ...patch };
  if (patch.name !== undefined && !nextProject.name.trim()) {
    return { ok: false, error: 'Project name is required.' };
  }

  const locationChanged = patch.propertyId !== undefined || patch.unitId !== undefined;
  if (locationChanged) {
    const loc = validatePropertyAndUnit(state, nextProject.propertyId, nextProject.unitId, true);
    if (!loc.ok) return loc;

    // Ensure all currently linked tasks remain compatible with updated project scope
    const linkedTaskIds = state.taskProjectLinks
      .filter((l) => l.projectId === projectId)
      .map((l) => l.taskId);
    for (const tid of linkedTaskIds) {
      const task = state.tasks.find((t) => t.id === tid);
      if (task && !isProjectTaskScopeCompatible(nextProject, task)) {
        return {
          ok: false,
          error: `Cannot change project property/unit because linked task (${task.subject}) would become out of scope.`,
        };
      }
    }
  }

  if (patch.leadStaffId !== undefined) {
    const leadCheck = validateStaffAssignee(state, nextProject.leadStaffId, false, 'Project lead');
    if (!leadCheck.ok) return leadCheck;
  }

  return { ok: true };
}
