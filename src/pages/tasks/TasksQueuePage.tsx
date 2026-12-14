import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Search } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { PopoverMenu, SelectDropdown } from '../../components/primitives/Dropdowns';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import type { TaskItem, TaskStatus, TaskType } from '../../types/domain';
import { formatMatchCount } from '../../utils/formatters';
import { downloadCsvReport } from '../../utils/reportExport';
import {
  getProjectsForTask,
  getWorkOrdersForTask,
  isOpenTaskStatus,
  isTaskOverdue,
} from '../../utils/tasksMaintenance';

export interface TasksQueuePageProps {
  mode: 'incoming' | 'my-tasks' | 'all';
}

function mapStatusVariant(status: TaskStatus): 'warning' | 'success' | 'neutral' {
  if (status === 'In progress') return 'warning';
  if (status === 'Completed') return 'success';
  return 'neutral';
}

export const TasksQueuePage: React.FC<TasksQueuePageProps> = ({ mode }) => {
  const navigate = useNavigate();
  const tasks = useAppStore((s) => s.tasks);
  const workOrders = useAppStore((s) => s.workOrders);
  const projects = useAppStore((s) => s.projects);
  const taskProjectLinks = useAppStore((s) => s.taskProjectLinks);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const staffMembers = useAppStore((s) => s.staffMembers);

  const currentStaff = useMemo(
    () =>
      staffMembers.find((s) => s.isCurrentUser && s.isActive && !s.isImportedAlias) ?? null,
    [staffMembers]
  );

  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('open');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const staffMap = useMemo(() => new Map(staffMembers.map((s) => [s.id, s])), [staffMembers]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      // CRITICAL Buildium rule: Incoming requests membership is explicit (inIncomingQueue),
      // NEVER auto-derived from taskType (Contact request MAINT-015 stays out of Incoming requests).
      if (mode === 'incoming' && !task.inIncomingQueue) {
        return false;
      }
      if (mode === 'my-tasks') {
        if (!currentStaff) return false;
        if (task.assigneeId !== currentStaff.id) return false;
      }
      if (propertyFilter !== 'all' && task.propertyId !== propertyFilter) {
        return false;
      }
      if (statusFilter === 'open' && !isOpenTaskStatus(task.status)) {
        return false;
      }
      if (
        statusFilter !== 'open' &&
        statusFilter !== 'all' &&
        task.status !== (statusFilter as TaskStatus)
      ) {
        return false;
      }
      if (typeFilter !== 'all' && task.taskType !== (typeFilter as TaskType)) {
        return false;
      }
      if (assigneeFilter === '__unassigned__' && task.assigneeId) {
        return false;
      }
      if (
        assigneeFilter !== 'all' &&
        assigneeFilter !== '__unassigned__' &&
        task.assigneeId !== assigneeFilter
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const propName = task.propertyId ? propMap.get(task.propertyId)?.name ?? '' : '';
        const unitLabel = task.unitId ? unitMap.get(task.unitId)?.label ?? '' : '';
        const assigneeName = task.assigneeId ? staffMap.get(task.assigneeId)?.name ?? '' : '';
        const hay =
          `${task.subject} ${task.trainingReference ?? ''} ${task.taskType} ${task.category} ${propName} ${unitLabel} ${assigneeName} ${task.requesterName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    tasks,
    mode,
    currentStaff,
    propertyFilter,
    statusFilter,
    typeFilter,
    assigneeFilter,
    search,
    propMap,
    unitMap,
    staffMap,
  ]);

  const pageTitle =
    mode === 'incoming'
      ? 'Incoming requests'
      : mode === 'my-tasks'
        ? 'My tasks'
        : 'All tasks';

  const pageTestPrefix =
    mode === 'incoming'
      ? 'tasks.incoming'
      : mode === 'my-tasks'
        ? 'tasks.my'
        : 'tasks.all';

  const handleExportCsv = () => {
    downloadCsvReport(
      `${mode}-tasks.csv`,
      ['TASK', 'TYPE', 'CATEGORY', 'PROPERTY', 'UNIT', 'STATUS', 'PRIORITY', 'DUE DATE', 'ASSIGNED TO'],
      filteredTasks.map((t) => [
        t.subject,
        t.taskType,
        t.category,
        t.propertyId ? propMap.get(t.propertyId)?.name ?? t.propertyId : '',
        t.unitId ? unitMap.get(t.unitId)?.label ?? t.unitId : '',
        t.status,
        t.priority,
        t.dueDate ?? '',
        t.assigneeId ? staffMap.get(t.assigneeId)?.name ?? t.assigneeId : 'Unassigned',
      ])
    );
  };

  const columns = useMemo<TableColumn<TaskItem>[]>(
    () => [
      {
        key: 'subject',
        header: 'TASK',
        width: '32%',
        render: (task) => {
          const linkedProjects = getProjectsForTask(task.id, projects, taskProjectLinks);
          return (
            <div>
              <button
                type="button"
                data-testid={`${pageTestPrefix}.row.${task.id}.link`}
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/tasks/${task.id}`);
                }}
                className="text-left font-medium text-[#2974a6] hover:underline"
              >
                {task.subject}
              </button>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-[#6d7a87]">
                <span>{task.taskType}</span>
                <span>·</span>
                <span>{task.category}</span>
                {linkedProjects.length > 0 && (
                  <>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/tasks/all-projects/${linkedProjects[0].id}`);
                      }}
                      className="text-[#2974a6] hover:underline"
                    >
                      Project: {linkedProjects[0].name}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        },
      },
      {
        key: 'location',
        header: 'UNIT / PROPERTY',
        width: '22%',
        render: (task) => {
          const prop = task.propertyId ? propMap.get(task.propertyId) : undefined;
          const unit = task.unitId ? unitMap.get(task.unitId) : undefined;
          if (!prop) return <span className="text-[#7a8691]">Company / Unassigned</span>;
          return (
            <div className="text-[#22292f]">
              {prop.name}
              {unit ? ` - ${unit.label}` : ''}
            </div>
          );
        },
      },
      {
        key: 'status',
        header: 'STATUS',
        width: '11%',
        render: (task) => (
          <StatusBadge variant={mapStatusVariant(task.status)}>{task.status}</StatusBadge>
        ),
      },
      {
        key: 'dueDate',
        header: 'DUE',
        width: '11%',
        render: (task) => {
          if (!task.dueDate) return <span className="text-[#7a8691]">—</span>;
          const overdue = isTaskOverdue(task);
          return (
            <span className={overdue ? 'font-medium text-[#c0392b]' : 'text-[#22292f]'}>
              {task.dueDate}
              {overdue && <span className="ml-1 text-[10.5px]">(Overdue)</span>}
            </span>
          );
        },
      },
      {
        key: 'priority',
        header: 'PRIORITY',
        width: '9%',
        render: (task) => (
          <span
            className={
              task.priority === 'High' ? 'font-semibold text-[#c0392b]' : 'text-[#45505a]'
            }
          >
            {task.priority}
          </span>
        ),
      },
      {
        key: 'assignee',
        header: 'ASSIGNED TO',
        width: '15%',
        render: (task) => {
          const staff = task.assigneeId ? staffMap.get(task.assigneeId) : undefined;
          const woCount = getWorkOrdersForTask(task.id, workOrders).length;
          return (
            <div>
              <div className="text-[#22292f]">{staff?.name ?? 'Unassigned'}</div>
              {woCount > 0 && (
                <div className="text-[11px] text-[#6d7a87]">
                  {woCount} {woCount === 1 ? 'work order' : 'work orders'}
                </div>
              )}
            </div>
          );
        },
      },
    ],
    [
      navigate,
      pageTestPrefix,
      propMap,
      unitMap,
      staffMap,
      projects,
      taskProjectLinks,
      workOrders,
    ]
  );

  return (
    <div className="p-6" data-testid={`${pageTestPrefix}.page`}>
      <PageHeader
        title={pageTitle}
        actions={
          <div className="flex items-center gap-2">
            <PopoverMenu
              align="right"
              trigger={({ toggle }) => (
                <Button
                  variant="primary"
                  data-testid={`${pageTestPrefix}.addTaskMenu`}
                  onClick={toggle}
                >
                  <span>Add task</span>
                  <ChevronDown className="ml-1 h-3.5 w-3.5" />
                </Button>
              )}
              items={[
                {
                  label: 'To do',
                  onClick: () => navigate('/tasks/add/to-do'),
                },
                {
                  label: 'Resident request',
                  onClick: () => navigate('/tasks/add/resident-request'),
                },
                {
                  label: 'Rental owner request',
                  onClick: () => navigate('/tasks/add/rental-owner-request'),
                },
                {
                  label: 'Contact request',
                  onClick: () => navigate('/tasks/add/contact-request'),
                },
              ]}
            />
            <Button variant="secondary" onClick={handleExportCsv}>
              Export
            </Button>
          </div>
        }
      />

      {mode === 'incoming' && (
        <div className="mb-4 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-4 py-2.5 text-[12px] text-[#355269]">
          Incoming requests displays unassigned resident, owner, or explicitly queued requests.
          Staff-entered Contact requests assigned directly to staff appear in{' '}
          <button
            type="button"
            onClick={() => navigate('/tasks/all')}
            className="font-semibold text-[#2974a6] hover:underline"
          >
            All tasks
          </button>
          .
        </div>
      )}

      {mode === 'my-tasks' && !currentStaff && (
        <div
          data-testid="tasks.my.unverifiedStaffNotice"
          className="mb-4 rounded-[3px] border border-[#e5d2a8] bg-[#fffaf0] px-4 py-2.5 text-[12px] text-[#7c5c1e]"
        >
          No verified active staff user is bound to this imported snapshot (source{' '}
          <code>staff-identity-aliases.csv</code> contains read-only alias observations only). View{' '}
          <button
            type="button"
            onClick={() => navigate('/tasks/all')}
            className="font-semibold text-[#2974a6] hover:underline"
          >
            All tasks
          </button>{' '}
          to filter by observed staff alias.
        </div>
      )}

      {/* Filter Bar */}
      <div className="mb-4 rounded-[3px] border border-[#dce1e5] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <SelectDropdown
            testId={`${pageTestPrefix}.filter.property`}
            value={propertyFilter}
            onChange={setPropertyFilter}
            options={[
              { value: 'all', label: 'All properties' },
              ...properties.map((p) => ({ value: p.id, label: p.name })),
            ]}
            className="w-[210px]"
          />

          <SelectDropdown
            testId={`${pageTestPrefix}.filter.status`}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'open', label: 'Open statuses (New, In progress, Deferred)' },
              { value: 'all', label: 'All statuses' },
              { value: 'New', label: 'New' },
              { value: 'In progress', label: 'In progress' },
              { value: 'Deferred', label: 'Deferred' },
              { value: 'Completed', label: 'Completed' },
              { value: 'Closed', label: 'Closed' },
            ]}
            className="w-[210px]"
          />

          <SelectDropdown
            testId={`${pageTestPrefix}.filter.type`}
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: 'All task types' },
              { value: 'To do', label: 'To do' },
              { value: 'Resident request', label: 'Resident request' },
              { value: 'Rental owner request', label: 'Rental owner request' },
              { value: 'Contact request', label: 'Contact request' },
            ]}
            className="w-[175px]"
          />

          {mode !== 'my-tasks' && (
            <SelectDropdown
              testId={`${pageTestPrefix}.filter.assignee`}
              value={assigneeFilter}
              onChange={setAssigneeFilter}
              options={[
                { value: 'all', label: 'All assignees' },
                { value: '__unassigned__', label: 'Unassigned' },
                ...staffMembers.map((s) => ({ value: s.id, label: s.name })),
              ]}
              className="w-[170px]"
            />
          )}

          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a949e]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks, references, properties..."
              data-testid={`${pageTestPrefix}.filter.search`}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white pl-8 pr-3 text-[12.5px] text-[#22292f] placeholder:text-[#8f9aa3] focus:border-[#2974a6] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Match count */}
      <div
        className="mb-2 text-[12px] font-medium text-[#5c6873]"
        data-testid={`${pageTestPrefix}.matchCount`}
      >
        {formatMatchCount(filteredTasks.length)}
      </div>

      <DataTable
        columns={columns}
        rows={filteredTasks}
        rowKey={(row) => row.id}
        onRowClick={(row) => navigate(`/tasks/${row.id}`)}
        emptyBanner={
          mode === 'incoming'
            ? 'No incoming requests match your current filters. Use Add task to log a request, or check All tasks for staff-assigned Contact requests.'
            : 'No tasks match your current filters. Use Add task to create a To do, Resident request, Rental owner request, or Contact request.'
        }
      />
    </div>
  );
};
