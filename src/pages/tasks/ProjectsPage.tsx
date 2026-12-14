import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { SelectDropdown } from '../../components/primitives/Dropdowns';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import type { ProjectItem } from '../../types/domain';
import { formatCurrency, formatMatchCount } from '../../utils/formatters';
import { getTasksForProject, isOpenTaskStatus } from '../../utils/tasksMaintenance';

export const ProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const taskProjectLinks = useAppStore((s) => s.taskProjectLinks);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const staffMembers = useAppStore((s) => s.staffMembers);

  const [propertyFilter, setPropertyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const propMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const staffMap = useMemo(() => new Map(staffMembers.map((s) => [s.id, s])), [staffMembers]);

  const filteredProjects = useMemo(() => {
    return projects.filter((proj) => {
      if (propertyFilter !== 'all' && proj.propertyId !== propertyFilter) return false;
      if (statusFilter !== 'all' && proj.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const propName = propMap.get(proj.propertyId)?.name ?? '';
        const hay = `${proj.name} ${proj.category} ${propName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, propertyFilter, statusFilter, search, propMap]);

  const columns = useMemo<TableColumn<ProjectItem>[]>(
    () => [
      {
        key: 'name',
        header: 'PROJECT',
        width: '28%',
        render: (proj) => (
          <div>
            <button
              type="button"
              data-testid={`tasks.projects.row.${proj.id}.link`}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/tasks/all-projects/${proj.id}`);
              }}
              className="text-left font-medium text-[#2974a6] hover:underline"
            >
              {proj.name}
            </button>
            <div className="mt-0.5 text-[11.5px] text-[#6d7a87]">{proj.category}</div>
          </div>
        ),
      },
      {
        key: 'location',
        header: 'PROPERTY / UNIT',
        width: '22%',
        render: (proj) => {
          const prop = propMap.get(proj.propertyId);
          const unit = proj.unitId ? unitMap.get(proj.unitId) : undefined;
          return (
            <span>
              {prop?.name ?? proj.propertyId}
              {unit ? ` - ${unit.label}` : ''}
            </span>
          );
        },
      },
      {
        key: 'status',
        header: 'STATUS',
        width: '12%',
        render: (proj) => (
          <StatusBadge variant={proj.status === 'Completed' ? 'success' : 'neutral'}>
            {proj.status}
          </StatusBadge>
        ),
      },
      {
        key: 'lead',
        header: 'PROJECT LEAD',
        width: '14%',
        render: (proj) =>
          proj.leadStaffId ? staffMap.get(proj.leadStaffId)?.name ?? proj.leadStaffId : '—',
      },
      {
        key: 'tasks',
        header: 'OPEN TASKS',
        width: '10%',
        render: (proj) => {
          const linked = getTasksForProject(proj.id, tasks, taskProjectLinks);
          const openCount = linked.filter((t) => isOpenTaskStatus(t.status)).length;
          return <span className="font-medium text-[#22292f]">{openCount}</span>;
        },
      },
      {
        key: 'dueBudget',
        header: 'DUE / BUDGET',
        width: '14%',
        render: (proj) => (
          <div className="text-[12px] text-[#45505a]">
            <div>{proj.dueDate ?? '—'}</div>
            <div className="text-[11px] text-[#7a8691]">
              {proj.budget !== null ? formatCurrency(proj.budget) : '—'}
            </div>
          </div>
        ),
      },
    ],
    [navigate, propMap, unitMap, staffMap, tasks, taskProjectLinks]
  );

  return (
    <div className="p-6" data-testid="tasks.projects.page">
      <PageHeader
        title="All projects"
        actions={
          <Button
            variant="primary"
            data-testid="tasks.projects.createBtn"
            onClick={() => navigate('/tasks/all-projects/new')}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Create project
          </Button>
        }
      />

      <div className="mb-4 rounded-[3px] border border-[#dce1e5] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <SelectDropdown
            testId="tasks.projects.filter.property"
            value={propertyFilter}
            onChange={setPropertyFilter}
            options={[
              { value: 'all', label: 'All properties' },
              ...properties.map((p) => ({ value: p.id, label: p.name })),
            ]}
            className="w-[220px]"
          />

          <SelectDropdown
            testId="tasks.projects.filter.status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'In progress', label: 'In progress' },
              { value: 'Not started', label: 'Not started' },
              { value: 'On hold', label: 'On hold' },
              { value: 'Completed', label: 'Completed' },
            ]}
            className="w-[170px]"
          />

          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a949e]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              data-testid="tasks.projects.filter.search"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white pl-8 pr-3 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div
        className="mb-2 text-[12px] font-medium text-[#5c6873]"
        data-testid="tasks.projects.matchCount"
      >
        {formatMatchCount(filteredProjects.length)}
      </div>

      <DataTable
        columns={columns}
        rows={filteredProjects}
        rowKey={(row) => row.id}
        onRowClick={(row) => navigate(`/tasks/all-projects/${row.id}`)}
        emptyBanner="No projects match your current filters. Click Create project to group existing open tasks for a property or unit."
      />
    </div>
  );
};
