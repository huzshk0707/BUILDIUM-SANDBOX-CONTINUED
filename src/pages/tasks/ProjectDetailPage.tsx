import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { useAppStore } from '../../store/useAppStore';
import type { TaskItem } from '../../types/domain';
import { formatCurrency, formatMatchCount } from '../../utils/formatters';
import { getTasksForProject, isOpenTaskStatus } from '../../utils/tasksMaintenance';
import { isProjectTaskScopeCompatible } from '../../utils/operationalValidation';

export const ProjectDetailPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const taskProjectLinks = useAppStore((s) => s.taskProjectLinks);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const staffMembers = useAppStore((s) => s.staffMembers);
  const linkTaskToProject = useAppStore((s) => s.linkTaskToProject);
  const unlinkTaskFromProject = useAppStore((s) => s.unlinkTaskFromProject);

  const [selectedTaskToAdd, setSelectedTaskToAdd] = useState('');

  const project = useMemo(
    () => projects.find((p) => p.id === projectId) ?? null,
    [projects, projectId]
  );

  const property = useMemo(
    () => (project ? properties.find((p) => p.id === project.propertyId) ?? null : null),
    [properties, project]
  );

  const unit = useMemo(
    () => (project?.unitId ? units.find((u) => u.id === project.unitId) ?? null : null),
    [units, project]
  );

  const leadStaff = useMemo(
    () => (project?.leadStaffId ? staffMembers.find((s) => s.id === project.leadStaffId) ?? null : null),
    [staffMembers, project]
  );

  const linkedTasks = useMemo(
    () => (project ? getTasksForProject(project.id, tasks, taskProjectLinks) : []),
    [project, tasks, taskProjectLinks]
  );

  const addableOpenTasks = useMemo(() => {
    if (!project || project.status === 'Completed') return [];
    const linkedIds = new Set(linkedTasks.map((t) => t.id));
    return tasks.filter(
      (t) =>
        isProjectTaskScopeCompatible(project, t) &&
        isOpenTaskStatus(t.status) &&
        !linkedIds.has(t.id)
    );
  }, [project, tasks, linkedTasks]);

  const staffMap = useMemo(() => new Map(staffMembers.map((s) => [s.id, s])), [staffMembers]);

  if (!project) {
    return (
      <div className="p-6">
        <PageHeader
          title="Project not found"
          breadcrumb={[
            { label: 'All projects', to: '/tasks/all-projects' },
            { label: 'Not found' },
          ]}
        />
        <div className="rounded-[3px] border border-[#dce1e5] bg-white p-6 text-[13px] text-[#45505a]">
          The requested project could not be found.
          <div className="mt-4">
            <Button variant="secondary" onClick={() => navigate('/tasks/all-projects')}>
              Back to All projects
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const columns: TableColumn<TaskItem>[] = [
    {
      key: 'subject',
      header: 'TASK',
      width: '38%',
      render: (t) => (
        <Link
          to={`/tasks/${t.id}`}
          data-testid={`tasks.projects.detail.task.${t.id}.link`}
          className="font-medium text-[#2974a6] hover:underline"
        >
          {t.subject}
        </Link>
      ),
    },
    {
      key: 'type',
      header: 'TYPE',
      width: '14%',
      render: (t) => t.taskType,
    },
    {
      key: 'status',
      header: 'STATUS',
      width: '12%',
      render: (t) => (
        <StatusBadge variant={t.status === 'Completed' ? 'success' : 'neutral'}>
          {t.status}
        </StatusBadge>
      ),
    },
    {
      key: 'due',
      header: 'DUE DATE',
      width: '14%',
      render: (t) => t.dueDate ?? '—',
    },
    {
      key: 'assignee',
      header: 'ASSIGNED TO',
      width: '16%',
      render: (t) => (t.assigneeId ? staffMap.get(t.assigneeId)?.name ?? t.assigneeId : 'Unassigned'),
    },
    {
      key: 'actions',
      header: '',
      width: '6%',
      align: 'right',
      render: (t) => (
        <button
          type="button"
          title="Remove from project"
          onClick={(e) => {
            e.stopPropagation();
            unlinkTaskFromProject(t.id, project.id);
          }}
          className="rounded p-1 text-[#7a8691] hover:bg-[#f2f4f6] hover:text-[#c0392b]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="p-6" data-testid="tasks.projects.detail.page">
      <PageHeader
        title={project.name}
        breadcrumb={[
          { label: 'All projects', to: '/tasks/all-projects' },
          { label: project.name },
        ]}
        actions={
          <StatusBadge variant={project.status === 'Completed' ? 'success' : 'neutral'}>
            {project.status}
          </StatusBadge>
        }
      />

      {/* Project Summary Card */}
      <div className="mb-5 rounded-[3px] border border-[#dce1e5] bg-white p-5">
        <dl className="grid grid-cols-2 gap-4 text-[12.5px] sm:grid-cols-5">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
              Property / Unit
            </dt>
            <dd className="mt-0.5 font-medium text-[#22292f]">
              {property?.name ?? project.propertyId}
              {unit ? ` - ${unit.label}` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
              Category
            </dt>
            <dd className="mt-0.5 text-[#22292f]">{project.category}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
              Project lead
            </dt>
            <dd className="mt-0.5 text-[#22292f]">{leadStaff?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
              Due date
            </dt>
            <dd className="mt-0.5 text-[#22292f]">{project.dueDate ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#6d7a87]">
              Budget
            </dt>
            <dd className="mt-0.5 text-[#22292f]">
              {project.budget !== null ? formatCurrency(project.budget) : '—'}
            </dd>
          </div>
        </dl>
      </div>

      {/* Add existing task bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div
          className="text-[12.5px] font-semibold text-[#22292f]"
          data-testid="tasks.projects.detail.matchCount"
        >
          Project tasks ({formatMatchCount(linkedTasks.length)})
        </div>

        {addableOpenTasks.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Add open task to project"
              value={selectedTaskToAdd}
              onChange={(e) => setSelectedTaskToAdd(e.target.value)}
              className="h-[32px] w-[260px] rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12px]"
            >
              <option value="">Attach an existing open task...</option>
              {addableOpenTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.subject}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              disabled={!selectedTaskToAdd}
              onClick={() => {
                if (!selectedTaskToAdd) return;
                linkTaskToProject(selectedTaskToAdd, project.id);
                setSelectedTaskToAdd('');
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add task
            </Button>
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={linkedTasks}
        rowKey={(row) => row.id}
        onRowClick={(row) => navigate(`/tasks/${row.id}`)}
        emptyBanner="No tasks are currently associated with this project. Attach an existing open task from the selector above."
      />
    </div>
  );
};
