import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FolderKanban, MoreHorizontal, Plus, Wrench } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { PopoverMenu } from '../../components/primitives/Dropdowns';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { Tabs } from '../../components/primitives/Tabs';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { useAppStore } from '../../store/useAppStore';
import type { TaskPriority, TaskStatus, WorkOrderItem } from '../../types/domain';
import {
  getProjectsForTask,
  getWorkOrdersForTask,
  isOpenTaskStatus,
  SCENARIO_TODAY_DATE,
} from '../../utils/tasksMaintenance';
import {
  getEligibleStaffMembers,
  isProjectTaskScopeCompatible,
} from '../../utils/operationalValidation';

export const TaskDetailPage: React.FC = () => {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();

  const tasks = useAppStore((s) => s.tasks);
  const workOrders = useAppStore((s) => s.workOrders);
  const projects = useAppStore((s) => s.projects);
  const taskProjectLinks = useAppStore((s) => s.taskProjectLinks);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const vendors = useAppStore((s) => s.vendors);
  const staffMembers = useAppStore((s) => s.staffMembers);
  const updateTask = useAppStore((s) => s.updateTask);
  const addTaskComment = useAppStore((s) => s.addTaskComment);
  const linkTaskToProject = useAppStore((s) => s.linkTaskToProject);

  const task = useMemo(() => tasks.find((t) => t.id === taskId) ?? null, [tasks, taskId]);
  const [activeTab, setActiveTab] = useState<'summary' | 'work-orders'>('summary');
  const [commentBody, setCommentBody] = useState('');
  const [showAddToProjectModal, setShowAddToProjectModal] = useState(false);
  const [chosenProjectId, setChosenProjectId] = useState('');

  const property = useMemo(
    () => (task?.propertyId ? properties.find((p) => p.id === task.propertyId) ?? null : null),
    [properties, task]
  );
  const unit = useMemo(
    () => (task?.unitId ? units.find((u) => u.id === task.unitId) ?? null : null),
    [units, task]
  );
  const linkedProjects = useMemo(
    () => (task ? getProjectsForTask(task.id, projects, taskProjectLinks) : []),
    [task, projects, taskProjectLinks]
  );
  const taskWorkOrders = useMemo(
    () => (task ? getWorkOrdersForTask(task.id, workOrders) : []),
    [task, workOrders]
  );
  const vendorMap = useMemo(() => new Map(vendors.map((v) => [v.id, v])), [vendors]);
  const eligibleStaff = useMemo(
    () => getEligibleStaffMembers(staffMembers),
    [staffMembers]
  );
  const currentStaff = useMemo(
    () => eligibleStaff.find((s) => s.isCurrentUser) ?? eligibleStaff[0] ?? null,
    [eligibleStaff]
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const eligibleProjectsForModal = useMemo(() => {
    if (!task?.propertyId || !isOpenTaskStatus(task.status)) return [];
    const linkedIds = new Set(linkedProjects.map((p) => p.id));
    return projects.filter(
      (p) =>
        p.status !== 'Completed' &&
        isProjectTaskScopeCompatible(p, task) &&
        !linkedIds.has(p.id)
    );
  }, [task, projects, linkedProjects]);

  if (!task) {
    return (
      <div className="p-6">
        <PageHeader
          title="Task not found"
          breadcrumb={[
            { label: 'Tasks', to: '/tasks/all' },
            { label: 'Not found' },
          ]}
        />
        <div className="rounded-[3px] border border-[#dce1e5] bg-white p-6 text-[13px] text-[#45505a]">
          The requested task could not be found in the current sandbox environment.
          <div className="mt-4">
            <Button variant="secondary" onClick={() => navigate('/tasks/all')}>
              Back to All tasks
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const locationLabel = property
    ? `${property.name}${unit ? ` - ${unit.label}` : ''}`
    : 'Company / Unassigned';

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    addTaskComment(task.id, {
      id: `comment-${Date.now()}`,
      author: currentStaff?.name ?? 'Training Staff',
      body: commentBody.trim(),
      createdAt: SCENARIO_TODAY_DATE,
    });
    setCommentBody('');
  };

  const handleAttachProject = () => {
    if (!chosenProjectId) return;
    const res = linkTaskToProject(task.id, chosenProjectId);
    if (!res.ok) {
      setActionError(res.error ?? 'Could not attach task to project.');
      return;
    }
    setActionError(null);
    setChosenProjectId('');
    setShowAddToProjectModal(false);
  };

  const woColumns: TableColumn<WorkOrderItem>[] = [
    {
      key: 'subject',
      header: 'WORK ORDER',
      width: '36%',
      render: (wo) => (
        <button
          type="button"
          data-testid={`tasks.detail.wo.${wo.id}.link`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/maintenance/work-orders/${wo.id}`);
          }}
          className="text-left font-medium text-[#2974a6] hover:underline"
        >
          {wo.subject}
        </button>
      ),
    },
    {
      key: 'vendor',
      header: 'VENDOR',
      width: '24%',
      render: (wo) => vendorMap.get(wo.vendorId)?.name ?? wo.vendorId,
    },
    {
      key: 'status',
      header: 'STATUS',
      width: '14%',
      render: (wo) => (
        <StatusBadge variant={wo.status === 'Completed' ? 'success' : 'neutral'}>
          {wo.status}
        </StatusBadge>
      ),
    },
    {
      key: 'priority',
      header: 'PRIORITY',
      width: '12%',
      render: (wo) => wo.priority,
    },
    {
      key: 'due',
      header: 'DUE',
      width: '14%',
      render: (wo) => wo.dueDate ?? '—',
    },
  ];

  return (
    <div className="p-6" data-testid="tasks.detail.page">
      <PageHeader
        title={task.subject}
        breadcrumb={[
          { label: 'Tasks', to: '/tasks/all' },
          { label: task.taskType },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge
              variant={
                task.status === 'New'
                  ? 'neutral'
                  : task.status === 'Completed'
                    ? 'success'
                    : 'warning'
              }
            >
              {task.status}
            </StatusBadge>
            <PopoverMenu
              align="right"
              trigger={({ toggle }) => (
                <Button
                  variant="secondary"
                  data-testid="tasks.detail.moreMenu"
                  onClick={toggle}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              )}
              items={[
                {
                  label: 'Add work order',
                  onClick: () => navigate(`/maintenance/work-orders/add?taskId=${task.id}`),
                },
                {
                  label: 'Add to project',
                  onClick: () => setShowAddToProjectModal(true),
                },
                {
                  label: 'Mark In progress',
                  onClick: () => updateTask(task.id, { status: 'In progress' }),
                },
                {
                  label: 'Mark Completed',
                  onClick: () => updateTask(task.id, { status: 'Completed' }),
                },
              ]}
            />
          </div>
        }
      />

      {/* Project association banner matching Lesson 16 screenshot 13-task-after-project.png */}
      {linkedProjects.length > 0 && (
        <div
          data-testid="tasks.detail.projectLinkBanner"
          className="mb-4 flex items-center gap-2 rounded-[3px] border border-[#cfe3d6] bg-[#f3fbf6] px-4 py-2.5 text-[12.5px] text-[#224f35]"
        >
          <FolderKanban className="h-4 w-4 shrink-0 text-[#21a653]" />
          <span>
            Project at {property?.name ?? 'Property'}:{' '}
            {linkedProjects.map((proj, idx) => (
              <React.Fragment key={proj.id}>
                {idx > 0 && ', '}
                <Link
                  to={`/tasks/all-projects/${proj.id}`}
                  data-testid={`tasks.detail.projectLink.${proj.id}`}
                  className="font-semibold text-[#2974a6] hover:underline"
                >
                  {proj.name}
                </Link>
              </React.Fragment>
            ))}
          </span>
        </div>
      )}

      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'summary' | 'work-orders')}
        items={[
          { key: 'summary', label: 'Summary' },
          {
            key: 'work-orders',
            label: `Work orders (${taskWorkOrders.length})`,
          },
        ]}
      />

      {activeTab === 'summary' ? (
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Main details */}
          <div className="space-y-5 lg:col-span-2">
            <div className="rounded-[3px] border border-[#dce1e5] bg-white p-5">
              <h2 className="mb-3 text-[13.5px] font-bold text-[#22292f]">Task details</h2>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-[12.5px] sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                    Task type
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#22292f]" data-testid="tasks.detail.type">
                    {task.taskType}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                    Property / Unit
                  </dt>
                  <dd className="mt-0.5 text-[#22292f]" data-testid="tasks.detail.location">
                    {property ? (
                      <Link
                        to={
                          unit
                            ? `/rentals/properties/${property.id}/units/${unit.id}`
                            : `/rentals/properties/${property.id}`
                        }
                        className="text-[#2974a6] hover:underline"
                      >
                        {locationLabel}
                      </Link>
                    ) : (
                      locationLabel
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                    Category
                  </dt>
                  <dd className="mt-0.5 text-[#22292f]">
                    {task.category}
                    {task.subcategory ? ` — ${task.subcategory}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                    Created date
                  </dt>
                  <dd className="mt-0.5 text-[#22292f]">{task.createdDate || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                    Due date
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#22292f]" data-testid="tasks.detail.dueDate">
                    {task.dueDate ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                    Requested by
                  </dt>
                  <dd className="mt-0.5 text-[#22292f]">
                    {task.requesterName || 'Staff'}
                    {task.requesterEmail ? ` · ${task.requesterEmail}` : ''}
                    {task.requesterPhone ? ` · ${task.requesterPhone}` : ''}
                  </dd>
                </div>
              </dl>

              {task.description && (
                <div className="mt-4 border-t border-[#eceff2] pt-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                    Description
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-[12.5px] text-[#22292f]">
                    {task.description}
                  </p>
                </div>
              )}
            </div>

            {/* Comments & Activity */}
            <div className="rounded-[3px] border border-[#dce1e5] bg-white p-5">
              <h2 className="mb-3 text-[13.5px] font-bold text-[#22292f]">Comments & updates</h2>
              {task.comments.length === 0 ? (
                <p className="text-[12.5px] text-[#6d7a87]">No updates posted yet.</p>
              ) : (
                <ul className="space-y-3">
                  {task.comments.map((c) => (
                    <li
                      key={c.id}
                      className="rounded-[3px] border border-[#e7ebee] bg-[#fafbfc] p-3 text-[12.5px]"
                    >
                      <div className="flex items-center justify-between text-[11.5px] text-[#6d7a87]">
                        <span className="font-semibold text-[#22292f]">{c.author}</span>
                        <span>{c.createdAt}</span>
                      </div>
                      <p className="mt-1 text-[#22292f]">{c.body}</p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleAddComment} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Add an internal note or update..."
                  data-testid="tasks.detail.commentInput"
                  className="h-[34px] flex-1 rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
                <Button type="submit" variant="secondary" data-testid="tasks.detail.commentSubmit">
                  Post update
                </Button>
              </form>
            </div>
          </div>

          {/* Right sidebar controls */}
          <div className="space-y-4">
            <div className="rounded-[3px] border border-[#dce1e5] bg-white p-4">
              <h3 className="mb-3 text-[12.5px] font-bold uppercase tracking-wide text-[#5c6873]">
                Assignment & Status
              </h3>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-[11.5px] font-semibold text-[#45505a]">
                    Status
                  </label>
                  <select
                    data-testid="tasks.detail.statusSelect"
                    value={task.status}
                    onChange={(e) =>
                      updateTask(task.id, { status: e.target.value as TaskStatus })
                    }
                    className="h-[32px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                  >
                    <option value="New">New</option>
                    <option value="In progress">In progress</option>
                    <option value="Deferred">Deferred</option>
                    <option value="Completed">Completed</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11.5px] font-semibold text-[#45505a]">
                    Assigned to
                  </label>
                  <select
                    data-testid="tasks.detail.assigneeSelect"
                    value={task.assigneeId ?? ''}
                    onChange={(e) => {
                      const res = updateTask(task.id, { assigneeId: e.target.value || null });
                      setActionError(res.ok ? null : (res.error ?? 'Could not update assignee.'));
                    }}
                    className="h-[32px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                  >
                    <option value="">Unassigned</option>
                    {task.assigneeId && !eligibleStaff.some((s) => s.id === task.assigneeId) && (
                      <option value={task.assigneeId}>
                        {staffMembers.find((s) => s.id === task.assigneeId)?.name ?? task.assigneeId}{' '}
                        (Observed alias)
                      </option>
                    )}
                    {eligibleStaff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  {actionError && (
                    <p
                      data-testid="tasks.detail.actionError"
                      className="mt-1.5 text-[11.5px] font-medium text-[#c0392b]"
                    >
                      {actionError}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-[11.5px] font-semibold text-[#45505a]">
                    Priority
                  </label>
                  <select
                    data-testid="tasks.detail.prioritySelect"
                    value={task.priority}
                    onChange={(e) =>
                      updateTask(task.id, { priority: e.target.value as TaskPriority })
                    }
                    className="h-[32px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                  >
                    <option value="Low">Low</option>
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="rounded-[3px] border border-[#dce1e5] bg-white p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[12.5px] font-bold uppercase tracking-wide text-[#5c6873]">
                  Work orders
                </h3>
                <span className="text-[12px] font-semibold text-[#22292f]">
                  {taskWorkOrders.length}
                </span>
              </div>
              <p className="mt-1.5 text-[12px] text-[#6d7a87]">
                Create a work order directly from this task to preserve the task link.
              </p>
              <Button
                variant="primary"
                className="mt-3 w-full justify-center"
                data-testid="tasks.detail.quickAddWorkOrder"
                onClick={() => navigate(`/maintenance/work-orders/add?taskId=${task.id}`)}
              >
                <Wrench className="mr-1.5 h-3.5 w-3.5" />
                Add work order
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4" data-testid="tasks.detail.workOrdersTab">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-[12.5px] font-medium text-[#5c6873]">
              {taskWorkOrders.length}{' '}
              {taskWorkOrders.length === 1 ? 'work order' : 'work orders'} linked to this task
            </div>
            <Button
              variant="primary"
              data-testid="tasks.detail.workOrders.addBtn"
              onClick={() => navigate(`/maintenance/work-orders/add?taskId=${task.id}`)}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add work order
            </Button>
          </div>
          <DataTable
            columns={woColumns}
            rows={taskWorkOrders}
            rowKey={(row) => row.id}
            onRowClick={(row) => navigate(`/maintenance/work-orders/${row.id}`)}
            emptyBanner="No work orders have been created for this task yet. Click Add work order to create a work order linked directly to this task."
          />
        </div>
      )}

      {/* Add to project modal */}
      {showAddToProjectModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          data-testid="tasks.detail.addToProjectModal"
        >
          <div className="w-full max-w-[440px] rounded-[4px] bg-white p-5 shadow-xl">
            <h2 className="text-[15px] font-bold text-[#22292f]">Add task to project</h2>
            {eligibleProjectsForModal.length === 0 ? (
              <div className="mt-3 rounded-[3px] border border-[#e3e7eb] bg-[#f8f9fa] p-3 text-[12.5px] text-[#45505a]">
                No open projects found for {locationLabel}.
                <div className="mt-2">
                  <Link
                    to="/tasks/all-projects/new"
                    className="font-semibold text-[#2974a6] hover:underline"
                  >
                    Create project
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                  Select open project
                </label>
                <select
                  value={chosenProjectId}
                  onChange={(e) => setChosenProjectId(e.target.value)}
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
                >
                  <option value="">Choose a project...</option>
                  {eligibleProjectsForModal.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => setShowAddToProjectModal(false)}
              >
                Cancel
              </Button>
              {eligibleProjectsForModal.length > 0 && (
                <Button
                  variant="primary"
                  disabled={!chosenProjectId}
                  onClick={handleAttachProject}
                >
                  Add to project
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
