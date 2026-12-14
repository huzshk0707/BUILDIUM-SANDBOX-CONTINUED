import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, Play } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { useAppStore } from '../../store/useAppStore';
import type { TaskStatus, TaskType } from '../../types/domain';
import { exportFinancialReport } from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';
import { formatMatchCount } from '../../utils/formatters';
import {
  computeOpenTasksReport,
  OPEN_TASKS_LAST_90_END,
  OPEN_TASKS_LAST_90_START,
  TASK_CATEGORIES,
  type OpenTasksReportFilters,
  type OpenTasksReportRow,
} from '../../utils/tasksMaintenance';

type DatePreset = 'last-90-days' | 'this-month' | 'custom';

export const OpenTasksReportPage: React.FC = () => {
  const tasks = useAppStore((s) => s.tasks);
  const workOrders = useAppStore((s) => s.workOrders);
  const projects = useAppStore((s) => s.projects);
  const taskProjectLinks = useAppStore((s) => s.taskProjectLinks);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const vendors = useAppStore((s) => s.vendors);
  const staffMembers = useAppStore((s) => s.staffMembers);
  const reportSettings = useAppStore((s) => s.reportSettings);

  // Filter draft controls (Lesson 20: defaults to Last 90 Days: 9/12/2026 – 12/11/2026)
  const [propertyId, setPropertyId] = useState<string>('all');
  const [assigneeId, setAssigneeId] = useState<string>('all');
  const [category, setCategory] = useState<string>('all');
  const [taskType, setTaskType] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all-open');
  const [datePreset, setDatePreset] = useState<DatePreset>('last-90-days');
  const [fromDate, setFromDate] = useState<string>(OPEN_TASKS_LAST_90_START);
  const [toDate, setToDate] = useState<string>(OPEN_TASKS_LAST_90_END);
  const [isPartOfProject, setIsPartOfProject] = useState<'all' | 'yes' | 'no'>('all');
  const [reportMessage, setReportMessage] = useState<string>('');

  // Applied filters snapshot (updated immediately when clicking Run report)
  const [appliedFilters, setAppliedFilters] = useState<OpenTasksReportFilters>({
    propertyIds: [],
    assigneeIds: [],
    categories: [],
    taskTypes: [],
    statuses: ['New', 'In progress', 'Deferred'],
    fromDate: OPEN_TASKS_LAST_90_START,
    toDate: OPEN_TASKS_LAST_90_END,
    isPartOfProject: 'all',
  });
  const [appliedMessage, setAppliedMessage] = useState<string>('');
  const [hasRun, setHasRun] = useState<boolean>(true);

  const handleDatePresetChange = (next: DatePreset) => {
    setDatePreset(next);
    if (next === 'last-90-days') {
      setFromDate(OPEN_TASKS_LAST_90_START);
      setToDate(OPEN_TASKS_LAST_90_END);
    } else if (next === 'this-month') {
      setFromDate('12/1/2026');
      setToDate('12/31/2026');
    }
  };

  const buildCurrentFilters = (): OpenTasksReportFilters => {
    const statuses: TaskStatus[] =
      statusFilter === 'all-open'
        ? ['New', 'In progress', 'Deferred']
        : [statusFilter as TaskStatus];
    return {
      propertyIds: propertyId === 'all' ? [] : [propertyId],
      assigneeIds: assigneeId === 'all' ? [] : [assigneeId],
      categories: category === 'all' ? [] : [category],
      taskTypes: taskType === 'all' ? [] : [taskType as TaskType],
      statuses,
      fromDate,
      toDate,
      isPartOfProject,
    };
  };

  const handleRunReport = (e?: React.FormEvent) => {
    e?.preventDefault();
    setAppliedFilters(buildCurrentFilters());
    setAppliedMessage(reportMessage.trim());
    setHasRun(true);
  };

  const rows = useMemo(
    () =>
      computeOpenTasksReport({
        tasks,
        workOrders,
        projects,
        taskProjectLinks,
        properties,
        units,
        vendors,
        staffMembers,
        filters: appliedFilters,
      }),
    [
      tasks,
      workOrders,
      projects,
      taskProjectLinks,
      properties,
      units,
      vendors,
      staffMembers,
      appliedFilters,
    ]
  );

  const selectedPropertyLabel = useMemo(() => {
    if (appliedFilters.propertyIds.length === 0) return 'All properties';
    return (
      properties.find((p) => p.id === appliedFilters.propertyIds[0])?.name ??
      appliedFilters.propertyIds[0]
    );
  }, [appliedFilters.propertyIds, properties]);

  const buildOpenTasksExportSpec = () => ({
    fileBaseName: 'open-tasks-report',
    reportName: 'Open tasks',
    companyHeader: resolveHeaderCompany(reportSettings),
    filters: [
      { label: 'Property', value: selectedPropertyLabel },
      {
        label: 'Date range',
        value: `${appliedFilters.fromDate || 'Any'} to ${appliedFilters.toDate || 'Any'}`,
      },
      { label: 'Task status', value: appliedFilters.statuses.join(', ') },
      {
        label: 'Category',
        value: appliedFilters.categories.length > 0 ? appliedFilters.categories.join(', ') : 'All',
      },
      {
        label: 'Type',
        value: appliedFilters.taskTypes.length > 0 ? appliedFilters.taskTypes.join(', ') : 'All',
      },
      { label: 'Project filter', value: appliedFilters.isPartOfProject },
    ],
    reportMessage: reportMessage.trim() || undefined,
    headers: [
      'Property',
      'Unit',
      'Task',
      'Type',
      'Category',
      'Status',
      'Assigned To',
      'Vendor',
      'Project',
      'Created',
      'Due Date',
    ],
    rows: rows.map((r) => [
      r.propertyName,
      r.unitLabel,
      r.subject,
      r.taskType,
      r.category,
      r.status,
      r.assigneeName,
      r.vendorDisplay,
      r.projectNames.join(', '),
      r.createdDate,
      r.dueDate ?? '',
    ]),
    totalsRows: [
      ['Total open tasks', String(rows.length), '', '', '', '', '', '', '', '', ''],
    ],
  });

  const handleExportCsv = () => {
    void exportFinancialReport('csv', buildOpenTasksExportSpec());
  };

  const handleExportPdf = () => {
    void exportFinancialReport('pdf-landscape', buildOpenTasksExportSpec());
  };

  const columns = useMemo<TableColumn<OpenTasksReportRow>[]>(
    () => [
      {
        key: 'property',
        header: 'PROPERTY / UNIT',
        width: '18%',
        render: (r) => (
          <div>
            <div className="font-medium text-[#22292f]">{r.propertyName}</div>
            {r.unitLabel && <div className="text-[11px] text-[#6d7a87]">Unit {r.unitLabel}</div>}
          </div>
        ),
      },
      {
        key: 'subject',
        header: 'TASK',
        width: '26%',
        render: (r) => (
          <div>
            <Link
              to={`/tasks/${r.taskId}`}
              data-testid={`reports.openTasks.row.${r.taskId}.link`}
              className="font-medium text-[#2974a6] hover:underline"
            >
              {r.subject}
            </Link>
            <div className="text-[11px] text-[#6d7a87]">
              {r.taskType} · {r.category}
            </div>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'STATUS',
        width: '9%',
        render: (r) => (
          <StatusBadge variant={r.status === 'New' ? 'neutral' : 'warning'}>
            {r.status}
          </StatusBadge>
        ),
      },
      {
        key: 'assignee',
        header: 'ASSIGNED TO',
        width: '13%',
        render: (r) => r.assigneeName,
      },
      {
        key: 'vendor',
        header: 'VENDOR',
        width: '14%',
        render: (r) =>
          r.vendorDisplay ? (
            <span className="font-medium text-[#22292f]">{r.vendorDisplay}</span>
          ) : (
            <span className="text-[#8a949e]">—</span>
          ),
      },
      {
        key: 'project',
        header: 'PROJECT',
        width: '10%',
        render: (r) =>
          r.projectNames.length > 0 ? (
            <span className="text-[#2974a6]">{r.projectNames.join(', ')}</span>
          ) : (
            <span className="text-[#8a949e]">—</span>
          ),
      },
      {
        key: 'createdDate',
        header: 'CREATED',
        width: '5%',
        render: (r) => r.createdDate || '—',
      },
      {
        key: 'dueDate',
        header: 'DUE DATE',
        width: '5%',
        render: (r) => r.dueDate ?? '—',
      },
    ],
    []
  );

  return (
    <div className="p-6" data-testid="reports.openTasks.page">
      <PageHeader
        title="Open tasks"
        breadcrumb={[
          { label: 'Reports', to: '/reports' },
          { label: 'Open tasks' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              data-testid="reports.openTasks.exportCsv"
              onClick={handleExportCsv}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button
              variant="secondary"
              data-testid="reports.openTasks.printPdf"
              onClick={handleExportPdf}
            >
              <FileText className="mr-1.5 h-3.5 w-3.5" />
              Export PDF
            </Button>
          </div>
        }
      />

      {/* Filter Panel matching Lesson 20 */}
      <form
        onSubmit={handleRunReport}
        className="mb-5 rounded-[3px] border border-[#dce1e5] bg-white p-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="ot-property"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Properties
            </label>
            <select
              id="ot-property"
              data-testid="reports.openTasks.filter.property"
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              <option value="all">All properties</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ot-assignee"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Assigned to
            </label>
            <select
              id="ot-assignee"
              data-testid="reports.openTasks.filter.assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              <option value="all">All ({staffMembers.length + 1})</option>
              <option value="__unassigned__">Unassigned</option>
              {staffMembers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ot-category"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Category
            </label>
            <select
              id="ot-category"
              data-testid="reports.openTasks.filter.category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              <option value="all">All ({TASK_CATEGORIES.length})</option>
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ot-status"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Task status
            </label>
            <select
              id="ot-status"
              data-testid="reports.openTasks.filter.status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              <option value="all-open">All open (New, In progress, Deferred)</option>
              <option value="New">New</option>
              <option value="In progress">In progress</option>
              <option value="Deferred">Deferred</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="ot-date-preset"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Date range
            </label>
            <select
              id="ot-date-preset"
              data-testid="reports.openTasks.filter.datePreset"
              value={datePreset}
              onChange={(e) => handleDatePresetChange(e.target.value as DatePreset)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              <option value="last-90-days">Last 90 Days (9/12/2026 – 12/11/2026)</option>
              <option value="this-month">This Month (12/1/2026 – 12/31/2026)</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="ot-from"
                className="mb-1 block text-[12px] font-semibold text-[#333d47]"
              >
                From
              </label>
              <input
                id="ot-from"
                type="text"
                data-testid="reports.openTasks.filter.fromDate"
                value={fromDate}
                onChange={(e) => {
                  setDatePreset('custom');
                  setFromDate(e.target.value);
                }}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
              />
            </div>
            <div>
              <label
                htmlFor="ot-to"
                className="mb-1 block text-[12px] font-semibold text-[#333d47]"
              >
                To
              </label>
              <input
                id="ot-to"
                type="text"
                data-testid="reports.openTasks.filter.toDate"
                value={toDate}
                onChange={(e) => {
                  setDatePreset('custom');
                  setToDate(e.target.value);
                }}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ot-type"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Task type
            </label>
            <select
              id="ot-type"
              data-testid="reports.openTasks.filter.taskType"
              value={taskType}
              onChange={(e) => setTaskType(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              <option value="all">All task types</option>
              <option value="To do">To do</option>
              <option value="Resident request">Resident request</option>
              <option value="Rental owner request">Rental owner request</option>
              <option value="Contact request">Contact request</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="ot-project-filter"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Is part of project?
            </label>
            <select
              id="ot-project-filter"
              data-testid="reports.openTasks.filter.isPartOfProject"
              value={isPartOfProject}
              onChange={(e) =>
                setIsPartOfProject(e.target.value as 'all' | 'yes' | 'no')
              }
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              <option value="all">Show all</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-[#eceff2] pt-4">
          <div className="min-w-[260px] flex-1">
            <label
              htmlFor="ot-message"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Report message (optional)
            </label>
            <input
              id="ot-message"
              type="text"
              value={reportMessage}
              onChange={(e) => setReportMessage(e.target.value)}
              placeholder="Optional note displayed in the report header..."
              className="h-[34px] w-full max-w-[460px] rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            data-testid="reports.openTasks.runBtn"
          >
            <Play className="mr-1.5 h-3.5 w-3.5" />
            Run report
          </Button>
        </div>
      </form>

      {/* Report Results Container */}
      {hasRun && (
        <div
          className="rounded-[3px] border border-[#dce1e5] bg-white"
          data-testid="reports.openTasks.results"
        >
          <div className="border-b border-[#e5e9ec] bg-[#fafbfc] px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#6d7a87]">
                  {reportSettings.mode === 'custom'
                    ? reportSettings.lines[0] || reportSettings.accountName
                    : reportSettings.accountName}
                </div>
                <h2 className="mt-0.5 text-[16px] font-bold text-[#22292f]">Open tasks</h2>
                <div
                  className="mt-1 text-[12px] text-[#45505a]"
                  data-testid="reports.openTasks.activeSummary"
                >
                  Properties: <strong>{selectedPropertyLabel}</strong> · Created date range:{' '}
                  <strong>
                    {appliedFilters.fromDate} – {appliedFilters.toDate}
                  </strong>{' '}
                  · {formatMatchCount(rows.length)}
                </div>
                {appliedMessage && (
                  <p className="mt-1 text-[12px] italic text-[#5c6873]">{appliedMessage}</p>
                )}
              </div>
              <div className="rounded bg-[#eef5fb] px-2.5 py-1 text-[11px] font-medium text-[#355269]">
                Task-list report (linked work orders shown under Vendor)
              </div>
            </div>
          </div>

          <div className="p-4">
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(r) => r.taskId}
              emptyBanner="No open tasks matched the selected filters and date range. Try broadening the property filter or date range and clicking Run report."
            />
          </div>
        </div>
      )}
    </div>
  );
};
