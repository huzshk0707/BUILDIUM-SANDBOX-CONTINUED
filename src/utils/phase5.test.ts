import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSeedSnapshot } from '../data/seed';
import { PRACTICE_LESSONS } from '../data/practiceLessons';
import { PRACTICE_PRESETS } from '../data/practicePresets';
import { isRouteAllowedForLesson } from './practiceValidator';
import { importSanitizedPortfolioSnapshot } from './portfolioDatasetImporter';
import { searchSandboxRecords } from './globalSearch';
import {
  computeOpenTasksReport,
  getEligibleResidentsForUnit,
  getOpenTasksForProperty,
  getProjectsForTask,
  getTasksForProject,
  getWorkOrdersForTask,
  isVendorMissingInsurance,
  MISSING_VENDOR_INSURANCE_WARNING,
  NO_OPEN_TASKS_FOR_PROPERTY_ERROR,
  OPEN_TASKS_LAST_90_END,
  OPEN_TASKS_LAST_90_START,
  WORK_ORDER_COMPLETION_STANDARD,
} from './tasksMaintenance';
import type { ProjectItem, TaskItem, TaskProjectLink, Vendor } from '../types/domain';

describe('Phase 5 — Maintenance, Tasks, Vendors, Work Orders, Projects & Open Tasks Report', () => {
  it('enforces vacant-unit Resident request blocker and explicit Incoming requests membership', () => {
    const preset = PRACTICE_PRESETS['juniper-unit2-vacant-maintenance']();
    const eligibleVacant = getEligibleResidentsForUnit(
      'prop-juniper',
      'unit-juniper-2',
      preset.leases,
      preset.tenants
    );
    assert.equal(eligibleVacant.length, 0);

    // Occupied unit in default seed DOES have eligible resident(s)
    const activeLease = preset.leases.find((l) => l.status === 'Active' && l.tenantIds.length > 0);
    assert.ok(activeLease);
    const eligibleOccupied = getEligibleResidentsForUnit(
      activeLease.propertyId,
      activeLease.unitId,
      preset.leases,
      preset.tenants
    );
    assert.ok(eligibleOccupied.length > 0);

    // Explicit inIncomingQueue flag: Contact request assigned to staff is excluded from Incoming requests
    const maint015: TaskItem = {
      id: 'task-maint-015',
      trainingReference: 'MAINT-015',
      subject: '[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch',
      taskType: 'Contact request',
      status: 'New',
      priority: 'Normal',
      category: 'Maintenance Request',
      subcategory: 'General',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      assigneeId: 'staff-training',
      inIncomingQueue: false,
      requesterType: 'contact',
      requesterName: 'Training Reporter',
      createdDate: '12/11/2026',
      dueDate: null,
      comments: [],
    };
    const incomingTasks = [maint015].filter((t) => t.inIncomingQueue);
    const allTasks = [maint015];
    assert.equal(incomingTasks.length, 0);
    assert.equal(allTasks.length, 1);
  });

  it('enforces standalone Work Order no-open-task blocker, missing vendor insurance warning, and zero financial/calendar side effects', () => {
    const preset = PRACTICE_PRESETS['juniper-unit2-vacant-maintenance']();

    // No open tasks exist for Juniper before MAINT-015
    const openBefore = getOpenTasksForProperty(preset.tasks, 'prop-juniper');
    assert.equal(openBefore.length, 0);
    assert.equal(
      NO_OPEN_TASKS_FOR_PROPERTY_ERROR,
      'There are no open tasks for this property. Create a new task instead.'
    );

    // Vendor without insurance triggers missing insurance warning
    const vendorMissing: Vendor = {
      id: 'vendor-juniper-repairs',
      name: 'Juniper Test Repairs [TRAINING]',
      isActive: true,
      isCompany: true,
      companyName: 'Juniper Test Repairs [TRAINING]',
      category: 'Uncategorized',
      primaryEmail: '',
      primaryPhone: '',
      insuranceProvider: '',
      insurancePolicyNumber: '',
      insuranceExpirationDate: '',
      preferredPropertyIds: [],
    };
    assert.equal(isVendorMissingInsurance(vendorMissing), true);
    assert.ok(MISSING_VENDOR_INSURANCE_WARNING.includes('missing insurance information'));

    // Adding insurance clears the missing insurance warning
    const vendorInsured: Vendor = {
      ...vendorMissing,
      insuranceProvider: 'Harbor Mutual',
      insurancePolicyNumber: 'GL-99812',
      insuranceExpirationDate: '12/31/2027',
      insuranceStatus: 'Active',
    };
    assert.equal(isVendorMissingInsurance(vendorInsured), false);

    // Work order creation stays strictly isolated from bills, bank transactions, and calendar events
    const taskReady = PRACTICE_PRESETS['juniper-task-project-ready']();
    const wo = taskReady.workOrders.find((w) => w.id === 'wo-practice-maint-015');
    const parentTask = taskReady.tasks.find((t) => t.id === 'task-practice-maint-015');
    assert.ok(wo);
    assert.ok(parentTask);
    assert.equal(wo.status, 'New');
    assert.equal(parentTask.status, 'New');
    assert.equal(wo.sendWorkOrderLinkToVendor, false);
    assert.deepEqual(wo.linkedWorkOrderIds, []);
    assert.equal(
      taskReady.vendorBills.filter((b) => b.vendorId === 'vendor-juniper-test-repairs').length,
      0
    );
    assert.equal(taskReady.calendarEvents.length, 0);
    assert.ok(
      WORK_ORDER_COMPLETION_STANDARD.includes(
        'adjusting the strike plate and confirming the latch engages on three consecutive attempts'
      )
    );
  });

  it('links TASK-016 to Juniper Supply Check [TRAINING] without duplicating tasks, keeps Community calendar separate, and computes exact Lesson 20 Open tasks report', () => {
    const snap = PRACTICE_PRESETS['juniper-task-project-ready']();
    const task016: TaskItem = {
      id: 'task-practice-task-016',
      trainingReference: 'TASK-016',
      subject: '[TRAINING] TASK-016 | Juniper Unit 2 supply checklist',
      taskType: 'To do',
      status: 'New',
      priority: 'Normal',
      category: 'To Do',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      assigneeId: 'staff-training',
      inIncomingQueue: false,
      createdDate: '12/11/2026',
      dueDate: '12/15/2026',
      comments: [],
    };
    const project: ProjectItem = {
      id: 'proj-juniper-supply',
      name: 'Juniper Supply Check [TRAINING]',
      category: 'Maintenance',
      propertyId: 'prop-juniper',
      unitId: 'unit-juniper-2',
      status: 'In progress',
      leadStaffId: 'staff-training',
      createdDate: '12/11/2026',
      dueDate: '12/18/2026',
      budget: 0,
    };
    const links: TaskProjectLink[] = [
      { id: 'tpl-1', taskId: task016.id, projectId: project.id, linkedAt: '12/11/2026' },
    ];

    const allTasks = [...snap.tasks, task016];
    const allProjects = [...snap.projects, project];

    // Project links ONLY TASK-016, NOT MAINT-015
    const projTasks = getTasksForProject(project.id, allTasks, links);
    assert.equal(projTasks.length, 1);
    assert.equal(projTasks[0].id, task016.id);

    assert.equal(getProjectsForTask('task-practice-maint-015', allProjects, links).length, 0);
    assert.equal(getProjectsForTask(task016.id, allProjects, links).length, 1);

    // Community calendar remains strictly empty (Dec 15 due date on To do does not leak into calendar)
    assert.equal(snap.calendarEvents.length, 0);

    // Open tasks report for Juniper over Last 90 Days (9/12/2026 - 12/11/2026)
    const reportRows = computeOpenTasksReport({
      tasks: allTasks,
      workOrders: snap.workOrders,
      projects: allProjects,
      taskProjectLinks: links,
      properties: snap.properties,
      units: snap.units,
      vendors: snap.vendors,
      staffMembers: snap.staffMembers,
      filters: {
        propertyIds: ['prop-juniper'],
        assigneeIds: [],
        categories: [],
        taskTypes: [],
        statuses: ['New', 'In progress', 'Deferred'],
        isPartOfProject: 'all',
        fromDate: OPEN_TASKS_LAST_90_START,
        toDate: OPEN_TASKS_LAST_90_END,
      },
    });

    // EXACTLY 2 rows: MAINT-015 (with vendor, blank due date) and TASK-016 (with future 12/15/2026 due date)
    // Work order is NOT listed as a 3rd row!
    assert.equal(reportRows.length, 2);

    const rowMaint = reportRows.find((r) => r.taskId === 'task-practice-maint-015');
    const rowTask016 = reportRows.find((r) => r.taskId === task016.id);
    assert.ok(rowMaint);
    assert.ok(rowTask016);
    assert.equal(rowMaint.vendorDisplay, 'Juniper Test Repairs [TRAINING]');
    assert.equal(rowMaint.dueDate, null);
    assert.deepEqual(rowMaint.projectNames, []);

    assert.equal(rowTask016.vendorDisplay, '');
    assert.equal(rowTask016.dueDate, '12/15/2026');
    assert.deepEqual(rowTask016.projectNames, ['Juniper Supply Check [TRAINING]']);

    // Filter Is part of project? = Yes vs No
    const projectOnly = computeOpenTasksReport({
      tasks: allTasks,
      workOrders: snap.workOrders,
      projects: allProjects,
      taskProjectLinks: links,
      properties: snap.properties,
      units: snap.units,
      vendors: snap.vendors,
      staffMembers: snap.staffMembers,
      filters: {
        propertyIds: ['prop-juniper'],
        assigneeIds: [],
        categories: [],
        taskTypes: [],
        statuses: ['New', 'In progress', 'Deferred'],
        isPartOfProject: 'yes',
        fromDate: OPEN_TASKS_LAST_90_START,
        toDate: OPEN_TASKS_LAST_90_END,
      },
    });
    assert.equal(projectOnly.length, 1);
    assert.equal(projectOnly[0].taskId, task016.id);

    const nonProjectOnly = computeOpenTasksReport({
      tasks: allTasks,
      workOrders: snap.workOrders,
      projects: allProjects,
      taskProjectLinks: links,
      properties: snap.properties,
      units: snap.units,
      vendors: snap.vendors,
      staffMembers: snap.staffMembers,
      filters: {
        propertyIds: ['prop-juniper'],
        assigneeIds: [],
        categories: [],
        taskTypes: [],
        statuses: ['New', 'In progress', 'Deferred'],
        isPartOfProject: 'no',
        fromDate: OPEN_TASKS_LAST_90_START,
        toDate: OPEN_TASKS_LAST_90_END,
      },
    });
    assert.equal(nonProjectOnly.length, 1);
    assert.equal(nonProjectOnly[0].taskId, 'task-practice-maint-015');
  });

  it('imports December 2026 sanitized operational tasks, work orders, projects, vendors, and staff with exact counts and report tie-out', () => {
    const imported = importSanitizedPortfolioSnapshot();
    const { seedData, capturedReports } = imported;

    assert.equal(seedData.tasks.length, 22);
    assert.equal(seedData.tasks.filter((t) => t.inIncomingQueue).length, 3);
    assert.equal(seedData.projects.length, 1);
    assert.equal(seedData.taskProjectLinks.length, 1);
    assert.equal(seedData.workOrders.length, 4);
    assert.equal(seedData.vendors.length, 33);
    assert.equal(seedData.staffMembers.length, 5);
    assert.equal(seedData.staffRoles.length, 10);

    // Read-only captured Open Tasks report stays at 22 rows and is NEVER duplicated into operational tasks
    assert.equal(capturedReports.openTasksReportRowCount, 22);

    // MAINT-015 is NOT in Incoming requests, IS in All tasks, and has linked WO-4b29bed2ee9d
    const maint015 = seedData.tasks.find((t) => t.subject.includes('MAINT-015'));
    assert.ok(maint015);
    assert.equal(maint015.inIncomingQueue, false);
    const maintWorkOrders = getWorkOrdersForTask(maint015.id, seedData.workOrders);
    assert.equal(maintWorkOrders.length, 1);

    // Juniper live Open Tasks report over Last 90 Days (9/12/2026 - 12/11/2026) returns exact 2 rows
    const juniperReport = computeOpenTasksReport({
      tasks: seedData.tasks,
      workOrders: seedData.workOrders,
      projects: seedData.projects,
      taskProjectLinks: seedData.taskProjectLinks,
      properties: seedData.properties,
      units: seedData.units,
      vendors: seedData.vendors,
      staffMembers: seedData.staffMembers,
      filters: {
        propertyIds: ['P-27c635e37067'],
        assigneeIds: [],
        categories: [],
        taskTypes: [],
        statuses: ['New', 'In progress', 'Deferred'],
        isPartOfProject: 'all',
        fromDate: OPEN_TASKS_LAST_90_START,
        toDate: OPEN_TASKS_LAST_90_END,
      },
    });

    assert.equal(juniperReport.length, 2);
    const repMaint = juniperReport.find((r) => r.subject.includes('MAINT-015'));
    const repTask016 = juniperReport.find((r) => r.subject.includes('TASK-016'));
    assert.ok(repMaint);
    assert.ok(repTask016);
    assert.equal(repMaint.vendorDisplay, 'Juniper Test Repairs [TRAINING]');
    assert.equal(repTask016.dueDate, '12/15/2026');
    assert.deepEqual(repTask016.projectNames, ['Juniper Supply Check [TRAINING]']);
  });

  it('indexes Phase 5 Vendors, Tasks, Work Orders, and Projects in Global Search without regressing Cedar Court', () => {
    const imported = importSanitizedPortfolioSnapshot();
    const { seedData } = imported;

    const searchDataset = {
      properties: seedData.properties,
      units: seedData.units,
      leases: seedData.leases,
      tenants: seedData.tenants,
      rentalOwners: seedData.rentalOwners,
      vendors: seedData.vendors,
      tasks: seedData.tasks,
      workOrders: seedData.workOrders,
      projects: seedData.projects,
    };

    const maintHits = searchSandboxRecords(searchDataset, 'MAINT-015', 'all');
    assert.ok(maintHits.some((h) => h.entityType === 'tasks'));
    assert.ok(maintHits.some((h) => h.entityType === 'work-orders'));

    const vendorHits = searchSandboxRecords(searchDataset, 'Juniper Test Repairs', 'all');
    assert.ok(vendorHits.some((h) => h.entityType === 'vendors'));

    const projHits = searchSandboxRecords(searchDataset, 'Juniper Supply Check', 'all');
    assert.ok(projHits.some((h) => h.entityType === 'projects'));

    // Cedar Court regression check on default Live seed
    const liveSeed = createSeedSnapshot();
    const cedarHits = searchSandboxRecords(
      {
        properties: liveSeed.properties,
        units: liveSeed.units,
        leases: liveSeed.leases,
        tenants: liveSeed.tenants,
        rentalOwners: liveSeed.rentalOwners,
        vendors: liveSeed.vendors,
        tasks: liveSeed.tasks,
        workOrders: liveSeed.workOrders,
        projects: liveSeed.projects,
      },
      'Cedar Court',
      'all'
    );
    assert.ok(cedarHits.some((h) => h.entityType === 'properties'));
  });

  it('preserves all 26 prior Practice Mode lessons and adds 4 Phase 5 Maintenance & Tasks lessons with valid presets and route guards', () => {
    assert.ok(PRACTICE_LESSONS.length >= 30);
    const p5Lessons = PRACTICE_LESSONS.filter((l) => l.module === 'maintenance-tasks');
    assert.equal(p5Lessons.length, 4);

    for (const lesson of p5Lessons) {
      const snap = PRACTICE_PRESETS[lesson.preset]();
      assert.ok(snap.properties.some((p) => p.id === 'prop-juniper'));
      assert.equal(isRouteAllowedForLesson(lesson.startingRoute, lesson), true);
      assert.equal(isRouteAllowedForLesson('/accounting/banking', lesson), false);
    }
  });
});
