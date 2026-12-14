import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { useAppStore } from '../store/useAppStore';
import { PRACTICE_PRESETS } from '../data/practicePresets';
import {
  importSanitizedPortfolioSnapshot,
  normalizeImportedProjectStatus,
  normalizeImportedTaskPriority,
  normalizeImportedTaskStatus,
  normalizeImportedTaskType,
  normalizeImportedWorkOrderStatus,
} from './portfolioDatasetImporter';

function seedJuniperStore() {
  const snap = PRACTICE_PRESETS['juniper-task-project-ready']();
  useAppStore.setState({ ...snap });
}

describe('Phase 5.1 — Operational Relationship Validation & Imported Data Accuracy', () => {
  beforeEach(() => {
    seedJuniperStore();
  });

  it('rejects invalid property, unit, staff assignee, and resident requester in addTask directly bypassing UI', () => {
    const store = useAppStore.getState();
    const initialCount = store.tasks.length;

    // 1. Non-existent property
    const badProp = store.addTask({
      id: 'task-bad-prop',
      subject: 'Bad property task',
      taskType: 'To do',
      status: 'New',
      priority: 'Normal',
      category: 'Uncategorized',
      propertyId: 'prop-nonexistent',
      unitId: null,
      assigneeId: 'staff-training',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: null,
      comments: [],
    });
    assert.equal(badProp.ok, false);
    assert.match(badProp.error ?? '', /does not exist/i);

    // 2. Unit does not belong to selected property (unit-juniper-2 paired with prop-sample)
    const mismatchedUnit = store.addTask({
      id: 'task-bad-unit',
      subject: 'Mismatched unit task',
      taskType: 'To do',
      status: 'New',
      priority: 'Normal',
      category: 'Uncategorized',
      propertyId: 'prop-sample',
      unitId: 'unit-juniper-2',
      assigneeId: 'staff-training',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: null,
      comments: [],
    });
    assert.equal(mismatchedUnit.ok, false);
    assert.match(mismatchedUnit.error ?? '', /does not belong to the selected property/i);

    // 3. Contact request missing required staff assignee
    const missingAssignee = store.addTask({
      id: 'task-missing-assignee',
      subject: 'Contact request without staff',
      taskType: 'Contact request',
      status: 'New',
      priority: 'Normal',
      category: 'Maintenance Request',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      assigneeId: null,
      requesterType: 'contact',
      requesterName: 'Training Reporter',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: null,
      comments: [],
    });
    assert.equal(missingAssignee.ok, false);
    assert.match(missingAssignee.error ?? '', /required/i);

    // 4. Non-existent staff assignee
    const fakeStaff = store.addTask({
      id: 'task-fake-staff',
      subject: 'Fake staff task',
      taskType: 'Contact request',
      status: 'New',
      priority: 'Normal',
      category: 'Maintenance Request',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      assigneeId: 'staff-does-not-exist',
      requesterType: 'contact',
      requesterName: 'Training Reporter',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: null,
      comments: [],
    });
    assert.equal(fakeStaff.ok, false);
    assert.match(fakeStaff.error ?? '', /does not exist/i);

    // 5. Resident requester does not belong to vacant Juniper Unit 2
    const activeTenant = useAppStore.getState().tenants[0];
    assert.ok(activeTenant);
    const wrongResident = store.addTask({
      id: 'task-wrong-resident',
      subject: 'Resident on vacant unit',
      taskType: 'Resident request',
      status: 'New',
      priority: 'Normal',
      category: 'Maintenance Request',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      assigneeId: 'staff-training',
      requesterType: 'resident',
      requesterId: activeTenant.id,
      requesterName: activeTenant.name,
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: null,
      comments: [],
    });
    assert.equal(wrongResident.ok, false);
    assert.match(wrongResident.error ?? '', /does not belong to the selected property\/unit/i);

    // Atomic check: zero orphan tasks created
    assert.equal(useAppStore.getState().tasks.length, initialCount);

    // Positive check: valid TASK-016 succeeds
    const validTask = store.addTask({
      id: 'task-valid-016',
      trainingReference: 'TASK-016',
      subject: '[TRAINING] TASK-016 | Juniper Unit 2 supply checklist',
      taskType: 'To do',
      status: 'New',
      priority: 'Normal',
      category: 'Uncategorized',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      assigneeId: 'staff-training',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: '12/15/2026',
      comments: [],
    });
    assert.equal(validTask.ok, true);
    assert.equal(useAppStore.getState().tasks.length, initialCount + 1);
  });

  it('validates updateTask against invalid assignees, mismatched locations, and linked work orders', () => {
    const store = useAppStore.getState();

    // Cannot clear required assignee on Contact request MAINT-015
    const clearAssignee = store.updateTask('task-practice-maint-015', { assigneeId: null });
    assert.equal(clearAssignee.ok, false);

    // Cannot move MAINT-015 to a different property because wo-practice-maint-015 references Juniper Unit 2
    const moveTask = store.updateTask('task-practice-maint-015', {
      propertyId: 'prop-sample',
      unitId: null,
    });
    assert.equal(moveTask.ok, false);
    assert.match(moveTask.error ?? '', /linked work orders/i);

    // Valid status update succeeds
    const validUpdate = store.updateTask('task-practice-maint-015', { status: 'In progress' });
    assert.equal(validUpdate.ok, true);
    assert.equal(
      useAppStore.getState().tasks.find((t) => t.id === 'task-practice-maint-015')?.status,
      'In progress'
    );
  });

  it('enforces parent task existence, vendor existence, and exact location matching in addWorkOrder & updateWorkOrder', () => {
    const store = useAppStore.getState();
    const initialWoCount = store.workOrders.length;

    // 1. Missing parent task
    const badParent = store.addWorkOrder({
      id: 'wo-bad-parent',
      taskId: 'task-does-not-exist',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      vendorId: 'vendor-juniper-test-repairs',
      assigneeId: 'staff-training',
      subject: 'Orphan work order',
      status: 'New',
      priority: 'Normal',
      createdDate: '12/11/2026',
      dueDate: null,
    });
    assert.equal(badParent.ok, false);
    assert.match(badParent.error ?? '', /Parent task .* does not exist/i);

    // 2. Missing vendor
    const badVendor = store.addWorkOrder({
      id: 'wo-bad-vendor',
      taskId: 'task-practice-maint-015',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      vendorId: 'vendor-nonexistent',
      assigneeId: 'staff-training',
      subject: 'Missing vendor WO',
      status: 'New',
      priority: 'Normal',
      createdDate: '12/11/2026',
      dueDate: null,
    });
    assert.equal(badVendor.ok, false);
    assert.match(badVendor.error ?? '', /Selected vendor .* does not exist/i);

    // 3. Location mismatch with parent task (Unit 1 instead of Unit 2)
    const badLoc = store.addWorkOrder({
      id: 'wo-bad-loc',
      taskId: 'task-practice-maint-015',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-1',
      vendorId: 'vendor-juniper-test-repairs',
      assigneeId: 'staff-training',
      subject: 'Mismatched location WO',
      status: 'New',
      priority: 'Normal',
      createdDate: '12/11/2026',
      dueDate: null,
    });
    assert.equal(badLoc.ok, false);
    assert.match(badLoc.error ?? '', /must match its parent task/i);

    // Zero orphan work orders created
    assert.equal(useAppStore.getState().workOrders.length, initialWoCount);

    // 4. updateWorkOrder rejects switching to non-existent vendor or mismatched location
    const badWoUpdateVendor = store.updateWorkOrder('wo-practice-maint-015', {
      vendorId: 'vendor-ghost',
    });
    assert.equal(badWoUpdateVendor.ok, false);

    const badWoUpdateLoc = store.updateWorkOrder('wo-practice-maint-015', {
      unitId: 'unit-juniper-1',
    });
    assert.equal(badWoUpdateLoc.ok, false);

    // Valid updateWorkOrder succeeds
    const okWoUpdate = store.updateWorkOrder('wo-practice-maint-015', { status: 'In progress' });
    assert.equal(okWoUpdate.ok, true);
  });

  it('atomically rejects invalid project creation, incompatible task scopes, closed tasks, and duplicate project-task links', () => {
    const store = useAppStore.getState();

    // Add valid open TASK-016 on Juniper Unit 2 and a Closed task on Juniper Unit 2 and an open task on Sample property
    const t16 = store.addTask({
      id: 'task-016',
      trainingReference: 'TASK-016',
      subject: '[TRAINING] TASK-016 | Juniper Unit 2 supply checklist',
      taskType: 'To do',
      status: 'New',
      priority: 'Normal',
      category: 'Uncategorized',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      assigneeId: 'staff-training',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: '12/15/2026',
      comments: [],
    });
    assert.equal(t16.ok, true);

    const tClosed = store.addTask({
      id: 'task-closed',
      subject: 'Closed Juniper task',
      taskType: 'To do',
      status: 'Closed',
      priority: 'Normal',
      category: 'Uncategorized',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      assigneeId: 'staff-training',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: null,
      comments: [],
    });
    assert.equal(tClosed.ok, true);

    const tOtherProp = store.addTask({
      id: 'task-other-prop',
      subject: 'Other property task',
      taskType: 'To do',
      status: 'New',
      priority: 'Normal',
      category: 'Uncategorized',
      propertyId: 'prop-sample',
      unitId: null,
      assigneeId: 'staff-training',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: null,
      comments: [],
    });
    assert.equal(tOtherProp.ok, true);

    const projectsBefore = useAppStore.getState().projects.length;
    const linksBefore = useAppStore.getState().taskProjectLinks.length;

    // 1. Atomic rejection when initialTaskIds includes ONE valid task and ONE closed task
    const atomicClosedFail = useAppStore.getState().addProject(
      {
        id: 'proj-atomic-fail',
        name: 'Atomic Fail Project',
        category: 'Uncategorized',
        propertyId: 'prop-juniper',
        unitId: 'unit-juniper-2',
        status: 'In progress',
        leadStaffId: 'staff-training',
        createdDate: '12/11/2026',
        dueDate: null,
        budget: null,
      },
      ['task-016', 'task-closed']
    );
    assert.equal(atomicClosedFail.ok, false);
    assert.equal(useAppStore.getState().projects.length, projectsBefore);
    assert.equal(useAppStore.getState().taskProjectLinks.length, linksBefore);

    // 2. Atomic rejection when initialTaskIds contains out-of-scope task (different property)
    const outOfScope = useAppStore.getState().addProject(
      {
        id: 'proj-out-of-scope',
        name: 'Out of Scope Project',
        category: 'Uncategorized',
        propertyId: 'prop-juniper',
        unitId: 'unit-juniper-2',
        status: 'In progress',
        leadStaffId: 'staff-training',
        createdDate: '12/11/2026',
        dueDate: null,
        budget: null,
      },
      ['task-other-prop']
    );
    assert.equal(outOfScope.ok, false);
    assert.equal(useAppStore.getState().projects.length, projectsBefore);
    assert.equal(useAppStore.getState().taskProjectLinks.length, linksBefore);

    // 3. Valid project creation linking ONLY TASK-016 succeeds
    const validProj = useAppStore.getState().addProject(
      {
        id: 'proj-juniper-supply',
        name: 'Juniper Supply Check [TRAINING]',
        category: 'Uncategorized',
        propertyId: 'prop-juniper',
        unitId: 'unit-juniper-2',
        status: 'In progress',
        leadStaffId: 'staff-training',
        createdDate: '12/11/2026',
        dueDate: null,
        budget: null,
      },
      ['task-016']
    );
    assert.equal(validProj.ok, true);
    assert.equal(useAppStore.getState().projects.length, projectsBefore + 1);
    assert.equal(useAppStore.getState().taskProjectLinks.length, linksBefore + 1);

    // 4. Duplicate association prevention via linkTaskToProject
    const dupLink = useAppStore.getState().linkTaskToProject('task-016', 'proj-juniper-supply');
    assert.equal(dupLink.ok, false);
    assert.match(dupLink.error ?? '', /already associated/i);
    assert.equal(useAppStore.getState().taskProjectLinks.length, linksBefore + 1);

    // 5. Reject linking closed task or non-existent task or different-property task
    assert.equal(
      useAppStore.getState().linkTaskToProject('task-closed', 'proj-juniper-supply').ok,
      false
    );
    assert.equal(
      useAppStore.getState().linkTaskToProject('task-nonexistent', 'proj-juniper-supply').ok,
      false
    );
    assert.equal(
      useAppStore.getState().linkTaskToProject('task-other-prop', 'proj-juniper-supply').ok,
      false
    );

    // 6. Reject updateProject moving project to Unit 1 while Unit 2 task is linked
    const badProjMove = useAppStore.getState().updateProject('proj-juniper-supply', {
      unitId: 'unit-juniper-1',
    });
    assert.equal(badProjMove.ok, false);
    assert.match(badProjMove.error ?? '', /out of scope/i);
  });

  it('preserves unknown/unsupported operational enum values and flags imported staff aliases without fabricated active permissions', () => {
    // Unknown values are preserved as 'Unknown' with raw observed tokens instead of coerced defaults
    assert.deepEqual(normalizeImportedTaskType('Custom inspection'), {
      value: 'Unknown',
      rawObserved: 'Custom inspection',
    });
    assert.deepEqual(normalizeImportedTaskType(''), {
      value: 'Unknown',
      rawObserved: 'blank',
    });
    assert.deepEqual(normalizeImportedTaskStatus('Awaiting Vendor'), {
      value: 'Unknown',
      rawObserved: 'Awaiting Vendor',
    });
    assert.deepEqual(normalizeImportedTaskPriority('Urgent'), {
      value: 'Unknown',
      rawObserved: 'Urgent',
    });
    assert.deepEqual(normalizeImportedWorkOrderStatus('Dispatched'), {
      value: 'Unknown',
      rawObserved: 'Dispatched',
    });
    assert.deepEqual(normalizeImportedProjectStatus('Archived'), {
      value: 'Unknown',
      rawObserved: 'Archived',
    });

    // Valid values still map cleanly
    assert.equal(normalizeImportedTaskType('Contact request').value, 'Contact request');
    assert.equal(normalizeImportedTaskStatus('In Progress').value, 'In progress');
    assert.equal(normalizeImportedTaskPriority('High').value, 'High');
    assert.equal(normalizeImportedWorkOrderStatus('New').value, 'New');

    // Imported staff aliases in Portfolio 2026 are explicitly unverified observations, NOT active users
    const imported = importSanitizedPortfolioSnapshot();
    assert.equal(imported.seedData.staffMembers.length, 5);
    for (const alias of imported.seedData.staffMembers) {
      assert.equal(alias.isImportedAlias, true);
      assert.equal(alias.verificationStatus, 'alias-observation');
      assert.equal(alias.isActive, false);
      assert.equal(alias.isCurrentUser, false);
      assert.equal(alias.role, undefined);
    }

    // Store rejects assigning an imported unverified staff alias as active assignee on a new task
    useAppStore.setState({ ...imported.seedData });
    const aliasAssignRes = useAppStore.getState().addTask({
      id: 'task-alias-assign',
      subject: 'Attempt assign to alias',
      taskType: 'Contact request',
      status: 'New',
      priority: 'Normal',
      category: 'Maintenance Request',
      propertyId: imported.seedData.properties[0].id,
      unitId: null,
      assigneeId: imported.seedData.staffMembers[0].id,
      requesterType: 'contact',
      requesterName: 'Training Reporter',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: null,
      comments: [],
    });
    assert.equal(aliasAssignRes.ok, false);
    assert.match(aliasAssignRes.error ?? '', /not an eligible active staff member/i);
  });
});
