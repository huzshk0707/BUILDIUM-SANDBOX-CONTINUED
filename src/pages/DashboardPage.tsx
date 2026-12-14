import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal, Settings, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  computeDashboardOutstandingBalances,
  computeExpiringLeasesCounts,
  computeRentersInsuranceSummary,
  type ExpiringLeaseRange,
} from '../utils/dashboardMetrics';
import { formatCurrency } from '../utils/formatters';
import { isOpenTaskStatus, isTaskOverdue } from '../utils/tasksMaintenance';

type TasksTab = 'incoming' | 'assigned';
type OverdueTab = 'mine' | 'all';
type ExpiringInsuranceTab = 'expired' | '0-30' | '31-60' | '61-90';

const EXPIRING_LEASE_TABS: Array<{ id: ExpiringLeaseRange; label: string }> = [
  { id: '0-30', label: '0 - 30 days' },
  { id: '31-60', label: '31 - 60 days' },
  { id: '61-90', label: '61 - 90 days' },
  { id: 'all', label: 'All' },
];

const EXPIRING_INSURANCE_TABS: Array<{ id: ExpiringInsuranceTab; label: string }> = [
  { id: 'expired', label: 'Expired' },
  { id: '0-30', label: '0 - 30 days' },
  { id: '31-60', label: '31 - 60 days' },
  { id: '61-90', label: '61 - 90 days' },
];

function buildiumTabClass(active: boolean): string {
  return active
    ? 'relative z-[1] -mb-px rounded-t-[2px] border border-[#c9cfd4] border-b-white bg-white px-[10px] py-[7px] text-[12px] font-semibold text-[#1f262c] leading-none'
    : 'rounded-t-[2px] border border-[#e0e3e6] border-b-[#d6d9dc] bg-[#f8f9fa] px-[10px] py-[7px] text-[12px] font-normal text-[#757e86] leading-none transition-colors hover:bg-[#f0f2f4] hover:text-[#2b3036]';
}

export const DashboardPage: React.FC = () => {
  const leases = useAppStore((s) => s.leases);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const tasks = useAppStore((s) => s.tasks);
  const staffMembers = useAppStore((s) => s.staffMembers);

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [tasksTab, setTasksTab] = useState<TasksTab>('incoming');
  const [tasksMenuOpen, setTasksMenuOpen] = useState(false);
  const [overdueTab, setOverdueTab] = useState<OverdueTab>('mine');
  // Default to 0 - 30 days matching observed Buildium trial 01-dashboard.png
  const [expiringLeaseRange, setExpiringLeaseRange] = useState<ExpiringLeaseRange>('0-30');
  const [expiringInsuranceTab, setExpiringInsuranceTab] =
    useState<ExpiringInsuranceTab>('expired');

  const outstanding = useMemo(
    () => computeDashboardOutstandingBalances(leases, properties, units, 5),
    [leases, properties, units]
  );

  const expiringLeases = useMemo(
    () => computeExpiringLeasesCounts(leases, expiringLeaseRange),
    [leases, expiringLeaseRange]
  );

  const insurance = useMemo(() => computeRentersInsuranceSummary(leases), [leases]);

  const currentStaffId = useMemo(
    () => staffMembers.find((m) => m.isCurrentUser)?.id ?? staffMembers[0]?.id ?? 'staff-training',
    [staffMembers]
  );

  const dashboardTasks = useMemo(() => {
    const incoming = tasks.filter((t) => t.inIncomingQueue && isOpenTaskStatus(t.status));
    const assigned = tasks.filter(
      (t) => t.assigneeId === currentStaffId && isOpenTaskStatus(t.status)
    );
    const activeList = tasksTab === 'incoming' ? incoming : assigned;
    return {
      rows: activeList.slice(0, 5),
      totalCount: activeList.length,
    };
  }, [tasks, currentStaffId, tasksTab]);

  const dashboardOverdueTasks = useMemo(() => {
    const allOverdue = tasks.filter((t) => isTaskOverdue(t));
    const myOverdue = allOverdue.filter((t) => t.assigneeId === currentStaffId);
    const activeList = overdueTab === 'mine' ? myOverdue : allOverdue;
    return {
      rows: activeList.slice(0, 5),
      totalCount: activeList.length,
    };
  }, [tasks, currentStaffId, overdueTab]);

  // SVG Donut math matching 146px outer diameter, 18px stroke width, 110px inner hole (01-dashboard.png)
  const donutSize = 146;
  const donutStroke = 18;
  const donutRadius = (donutSize - donutStroke) / 2; // 64
  const donutCircumference = 2 * Math.PI * donutRadius;
  const requiredShare =
    insurance.total > 0 ? insurance.uninsuredRequired / insurance.total : 0;
  const notRequiredShare =
    insurance.total > 0 ? insurance.uninsuredNotRequired / insurance.total : 0;
  // Tiny 1.5px white gap between segments matching reference donut crispness
  const segmentGap = insurance.uninsuredRequired > 0 && insurance.uninsuredNotRequired > 0 ? 1.5 : 0;
  const requiredDash = Math.max(0, requiredShare * donutCircumference - segmentGap);
  const notRequiredDash = Math.max(0, notRequiredShare * donutCircumference - segmentGap);

  const barMax = Math.max(3, expiringLeases.notStarted);
  const expiringBars = [
    { label: 'Not started', count: expiringLeases.notStarted },
    { label: 'Offers', count: expiringLeases.offers },
    { label: 'Renewals', count: expiringLeases.renewals },
    { label: 'Move-outs', count: expiringLeases.moveOuts },
  ];

  return (
    <div data-testid="dashboard.page">
      {/* Greeting row matching 01-dashboard.png (TopBar ends y=58; row 1 cards start y=133 -> 75px band) */}
      <div className="flex h-[75px] flex-wrap items-center justify-between gap-3 pt-[12px] pb-[4px]">
        <h1 className="leading-tight text-[#2b3036]">
          <span className="text-[18px] font-normal">Good evening,</span>{' '}
          <span className="ml-0.5 text-[13.5px] font-normal text-[#6a727a]">Staff</span>
        </h1>

        <button
          type="button"
          data-testid="dashboard.customize"
          onClick={() => setCustomizeOpen(true)}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#5c646c] transition-colors hover:text-[#22292f]"
        >
          <Settings className="h-[14px] w-[14px] text-[#8b959e]" strokeWidth={2.1} />
          <span>Customize dashboard</span>
        </button>
      </div>

      {/* 3x2 Buildium Staff Dashboard card grid (y=133..524 row 1, 23px vertical gap, y=547..938 row 2) */}
      <div className="grid grid-cols-1 gap-x-[11px] gap-y-[23px] lg:grid-cols-3">
        {/* Card 1: Outstanding Balances - Rentals */}
        <section
          aria-label="Outstanding Balances - Rentals"
          data-testid="dashboard.card.outstanding-balances"
          className="flex h-[391px] flex-col rounded-[3px] border border-[#d6d9dc] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-[#e0e3e6] px-[15px]">
            <h2 className="text-[18.5px] leading-tight font-normal text-[#2b3036]">
              Outstanding Balances - Rentals
            </h2>
          </div>

          {/* Horizontal total & label strip matching 01-dashboard.png */}
          <div className="flex h-[47px] shrink-0 items-center border-b border-[#dcdcdc] px-[15px]">
            <span
              data-testid="dashboard.outstanding.total"
              className="text-[22px] leading-none font-bold tracking-tight text-[#1f262c] tabular-nums"
            >
              {formatCurrency(outstanding.totalBalance)}
            </span>
            <span aria-hidden="true" className="mx-[14px] h-[24px] w-px bg-[#d6d9dc]" />
            <span className="text-[13px] font-normal text-[#333b42]">Outstanding balances</span>
          </div>

          <div className="flex-1 overflow-hidden p-[14px]">
            {outstanding.rows.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-[2px] border border-[#e2e5e8] bg-[#fafbfc] px-4 text-center text-[12.5px] italic text-[#8a939c]">
                No outstanding rental balances
              </div>
            ) : (
              <div className="divide-y divide-[#d8dcdf] border border-[#d8dcdf] bg-white">
                {outstanding.rows.map((row) => (
                  <div
                    key={row.leaseId}
                    className="flex h-[46px] items-center justify-between gap-3 bg-[#f8f9fa] px-[12px] text-[13px] transition-colors hover:bg-[#f1f4f7]"
                  >
                    <Link
                      to={row.to}
                      className="truncate font-normal text-[#2974a6] hover:underline"
                    >
                      {row.label}
                    </Link>
                    <span className="shrink-0 font-normal text-[#22292f] tabular-nums">
                      {formatCurrency(row.balance)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex h-[38px] shrink-0 items-center justify-end gap-2 px-[15px] text-[12px] text-[#6b747d]">
            <span>
              Showing {outstanding.rows.length} of {outstanding.totalCount}
            </span>
            <span aria-hidden="true" className="text-[#cfd5db]">
              |
            </span>
            <Link
              to="/rentals/outstanding-balances"
              className="font-semibold text-[#2974a6] hover:underline"
            >
              View all →
            </Link>
          </div>
        </section>

        {/* Card 2: Tasks (Title clicks directly to All tasks per Lesson 10) */}
        <section
          aria-label="Tasks"
          data-testid="dashboard.card.tasks"
          className="relative flex h-[391px] flex-col rounded-[3px] border border-[#d6d9dc] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-[#e0e3e6] px-[15px]">
            <h2 className="text-[18.5px] leading-tight font-normal text-[#2b3036]">
              <Link
                to="/tasks/all"
                data-testid="dashboard.card.tasks.title"
                className="text-[#2b3036] hover:text-[#2974a6] hover:underline"
              >
                Tasks
              </Link>
            </h2>

            <div className="relative">
              <button
                type="button"
                aria-label="Tasks card actions"
                onClick={() => setTasksMenuOpen((prev) => !prev)}
                className="flex h-[24px] w-[24px] items-center justify-center rounded-full border border-[#b7c0c8] text-[#6a737b] hover:bg-[#f2f6f9]"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
              {tasksMenuOpen && (
                <div className="absolute top-7 right-0 z-10 w-[160px] rounded-[3px] border border-[#d5dbe0] bg-white py-1 shadow-md">
                  <Link
                    to="/tasks/all"
                    onClick={() => setTasksMenuOpen(false)}
                    className="block px-3 py-1.5 text-[12.5px] text-[#22292f] hover:bg-[#f2f6f9]"
                  >
                    View all tasks
                  </Link>
                  <Link
                    to="/tasks/incoming-requests"
                    onClick={() => setTasksMenuOpen(false)}
                    className="block px-3 py-1.5 text-[12.5px] text-[#22292f] hover:bg-[#f2f6f9]"
                  >
                    Incoming requests
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Tasks views"
            className="flex shrink-0 items-end gap-[5px] border-b border-[#d6d9dc] px-[14px] pt-[12px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tasksTab === 'incoming'}
              onClick={() => setTasksTab('incoming')}
              className={buildiumTabClass(tasksTab === 'incoming')}
            >
              Incoming requests
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tasksTab === 'assigned'}
              onClick={() => setTasksTab('assigned')}
              className={buildiumTabClass(tasksTab === 'assigned')}
            >
              Assigned to me
            </button>
          </div>

          <div className="flex flex-1 flex-col overflow-hidden px-[15px] pt-[14px]">
            {dashboardTasks.rows.length === 0 ? (
              <p className="pt-[2px] text-[12.5px] italic text-[#9aa3ab]">
                {tasksTab === 'incoming'
                  ? 'There are no incoming requests in the last month'
                  : 'There are no tasks assigned to you'}
              </p>
            ) : (
              <div
                data-testid="dashboard.card.tasks.list"
                className="divide-y divide-[#d8dcdf] border border-[#d8dcdf] bg-white"
              >
                {dashboardTasks.rows.map((t) => {
                  const propName =
                    properties.find((p) => p.id === t.propertyId)?.name ?? 'Company';
                  return (
                    <div
                      key={t.id}
                      className="flex h-[44px] items-center justify-between gap-2 bg-[#f8f9fa] px-[10px] text-[12.5px] hover:bg-[#f1f4f7]"
                    >
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/tasks/${t.id}`}
                          className="block truncate font-medium text-[#2974a6] hover:underline"
                        >
                          {t.subject}
                        </Link>
                        <div className="truncate text-[11px] text-[#6b747d]">{propName}</div>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-[#5c6873]">
                        {t.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex h-[38px] shrink-0 items-center justify-end gap-2 px-[15px] text-[12px] text-[#6b747d]">
            <span data-testid="dashboard.card.tasks.count">
              Showing {dashboardTasks.rows.length} of {dashboardTasks.totalCount} in last month
            </span>
            <span aria-hidden="true" className="text-[#cfd5db]">
              |
            </span>
            <Link
              to={tasksTab === 'incoming' ? '/tasks/incoming-requests' : '/tasks/my-tasks'}
              data-testid="dashboard.card.tasks.view-all"
              className="font-semibold text-[#2974a6] hover:underline"
            >
              View all →
            </Link>
          </div>
        </section>

        {/* Card 3: Renters Insurance (146px SVG Donut chart matching 01-dashboard.png) */}
        <section
          aria-label="Renters Insurance"
          data-testid="dashboard.card.renters-insurance"
          className="flex h-[391px] flex-col rounded-[3px] border border-[#d6d9dc] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-[#e0e3e6] px-[15px]">
            <h2 className="text-[18.5px] leading-tight font-normal text-[#2b3036]">
              Renters Insurance
            </h2>
          </div>

          <div className="flex flex-1 items-start gap-[20px] px-[22px] pt-[23px]">
            {/* 146px diameter donut chart with total ABOVE Total label */}
            <div className="relative h-[146px] w-[146px] shrink-0">
              <svg
                viewBox={`0 0 ${donutSize} ${donutSize}`}
                className="h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx={donutSize / 2}
                  cy={donutSize / 2}
                  r={donutRadius}
                  fill="none"
                  stroke="#e8edf2"
                  strokeWidth={donutStroke}
                />
                {insurance.uninsuredRequired > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={donutRadius}
                    fill="none"
                    stroke="#9e3724"
                    strokeWidth={donutStroke}
                    strokeDasharray={`${requiredDash} ${donutCircumference}`}
                    strokeDashoffset={0}
                  />
                )}
                {insurance.uninsuredNotRequired > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={donutRadius}
                    fill="none"
                    stroke="#898989"
                    strokeWidth={donutStroke}
                    strokeDasharray={`${notRequiredDash} ${donutCircumference}`}
                    strokeDashoffset={-(requiredDash + segmentGap)}
                  />
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span className="text-[21px] font-bold text-[#1f262c]">{insurance.total}</span>
                <span className="mt-[4px] text-[12px] font-normal text-[#333b42]">Total</span>
              </div>
            </div>

            {/* Legend matching reference colors (#a568e1, #ffb02f, #9e3724, #898989) */}
            <div className="min-w-0 flex-1 pt-[2px] text-[12px] leading-[1.4]">
              <div>
                <div className="font-bold text-[#1f262c]">Insured</div>
                <div className="mt-[5px] space-y-[5px] text-[#333b42]">
                  <div className="flex items-start gap-[7px]">
                    <span className="mt-[3px] h-[9px] w-[9px] shrink-0 rounded-full bg-[#a568e1]" />
                    <span>
                      <strong className="font-bold text-[#1f262c]">{insurance.msiPolicy}</strong>{' '}
                      MSI policy
                    </span>
                  </div>
                  <div className="flex items-start gap-[7px]">
                    <span className="mt-[3px] h-[9px] w-[9px] shrink-0 rounded-full bg-[#ffb02f]" />
                    <span>
                      <strong className="font-bold text-[#1f262c]">{insurance.thirdParty}</strong>{' '}
                      Third Party
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-[10px]">
                <div className="font-bold text-[#1f262c]">Uninsured</div>
                <div className="mt-[5px] space-y-[5px] text-[#333b42]">
                  <div className="flex items-start gap-[7px]">
                    <span className="mt-[3px] h-[9px] w-[9px] shrink-0 rounded-full bg-[#9e3724]" />
                    <span>
                      <strong className="font-bold text-[#1f262c]">
                        {insurance.uninsuredRequired}
                      </strong>{' '}
                      Uninsured and required
                    </span>
                  </div>
                  <div className="flex items-start gap-[7px]">
                    <span className="mt-[3px] h-[9px] w-[9px] shrink-0 rounded-full bg-[#898989]" />
                    <span>
                      <strong className="font-bold text-[#1f262c]">
                        {insurance.uninsuredNotRequired}
                      </strong>{' '}
                      Uninsured and not required
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex h-[38px] shrink-0 items-center justify-end px-[15px] text-[12px]">
            <Link
              to="/rentals/tenants"
              className="font-semibold text-[#2974a6] hover:underline"
            >
              View all →
            </Link>
          </div>
        </section>

        {/* Card 4: Overdue Tasks */}
        <section
          aria-label="Overdue Tasks"
          data-testid="dashboard.card.overdue-tasks"
          className="flex h-[391px] flex-col rounded-[3px] border border-[#d6d9dc] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-[#e0e3e6] px-[15px]">
            <h2 className="text-[18.5px] leading-tight font-normal text-[#2b3036]">
              Overdue Tasks
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Overdue tasks filter"
            className="flex shrink-0 items-end gap-[5px] border-b border-[#d6d9dc] px-[14px] pt-[12px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={overdueTab === 'mine'}
              onClick={() => setOverdueTab('mine')}
              className={buildiumTabClass(overdueTab === 'mine')}
            >
              My overdue tasks
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={overdueTab === 'all'}
              onClick={() => setOverdueTab('all')}
              className={buildiumTabClass(overdueTab === 'all')}
            >
              All overdue tasks
            </button>
          </div>

          <div className="flex flex-1 flex-col overflow-hidden px-[15px] pt-[14px]">
            {dashboardOverdueTasks.rows.length === 0 ? (
              <p className="pt-[2px] text-[12.5px] italic text-[#9aa3ab]">
                {overdueTab === 'mine'
                  ? 'You have no overdue tasks'
                  : 'There are no overdue tasks'}
              </p>
            ) : (
              <div
                data-testid="dashboard.card.overdue-tasks.list"
                className="divide-y divide-[#d8dcdf] border border-[#d8dcdf] bg-white"
              >
                {dashboardOverdueTasks.rows.map((t) => (
                  <div
                    key={t.id}
                    className="flex h-[44px] items-center justify-between gap-2 bg-[#f8f9fa] px-[10px] text-[12.5px] hover:bg-[#f1f4f7]"
                  >
                    <Link
                      to={`/tasks/${t.id}`}
                      className="truncate font-medium text-[#2974a6] hover:underline"
                    >
                      {t.subject}
                    </Link>
                    <span className="shrink-0 text-[11px] font-medium text-[#b42c2c]">
                      Due {t.dueDate}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex h-[38px] shrink-0 items-center justify-end gap-2 px-[15px] text-[12px] text-[#6b747d]">
            <span data-testid="dashboard.card.overdue-tasks.count">
              Showing {dashboardOverdueTasks.rows.length} of {dashboardOverdueTasks.totalCount}
            </span>
            <span aria-hidden="true" className="text-[#cfd5db]">
              |
            </span>
            <Link to="/tasks/all" className="font-semibold text-[#2974a6] hover:underline">
              View all →
            </Link>
          </div>
        </section>

        {/* Card 5: Expiring Leases (Vertical axis + solid #b36fc6 bars, default 0 - 30 days) */}
        <section
          aria-label="Expiring Leases"
          data-testid="dashboard.card.expiring-leases"
          className="flex h-[391px] flex-col rounded-[3px] border border-[#d6d9dc] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-[#e0e3e6] px-[15px]">
            <h2 className="text-[18.5px] leading-tight font-normal text-[#2b3036]">
              Expiring Leases
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Expiring leases range"
            className="flex shrink-0 items-end gap-[4px] border-b border-[#d6d9dc] px-[12px] pt-[12px]"
          >
            {EXPIRING_LEASE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={expiringLeaseRange === tab.id}
                onClick={() => setExpiringLeaseRange(tab.id)}
                className={`${buildiumTabClass(expiringLeaseRange === tab.id)} px-[8px]! whitespace-nowrap`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-1 flex-col px-[14px] pt-[30px]">
            {/* Observed vertical axis chart without gray zero-value tracks */}
            <div className="flex flex-col">
              {expiringBars.map((bar) => {
                const widthPct = bar.count > 0 ? Math.max(12, Math.round((bar.count / barMax) * 100)) : 0;
                return (
                  <div key={bar.label} className="flex h-[39px] items-center">
                    <span className="w-[74px] shrink-0 pr-[8px] text-right text-[11px] font-normal whitespace-nowrap text-[#3a76a6]">
                      {bar.label}
                    </span>
                    <div className="flex h-full flex-1 items-center border-l border-[#595959] pr-[24px]">
                      {bar.count > 0 && (
                        <div
                          className="h-[22px] bg-[#b36fc6] transition-all"
                          style={{ width: `${widthPct}%` }}
                        />
                      )}
                      <span className="ml-[7px] text-[11.5px] font-bold text-[#22292f] tabular-nums">
                        {bar.count}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-[10px] pl-[82px] text-[12px] text-[#22292f]">
              <span data-testid="dashboard.expiring-leases.count">
                <strong className="font-bold">{expiringLeases.totalLeases}</strong>{' '}
                {expiringLeases.totalLeases === 1 ? 'lease' : 'leases'}
              </span>
            </div>
          </div>

          <div className="flex h-[38px] shrink-0 items-center justify-end px-[15px] text-[12px]">
            <Link
              to="/leasing/lease-renewals"
              className="font-semibold text-[#2974a6] hover:underline"
            >
              View all →
            </Link>
          </div>
        </section>

        {/* Card 6: Expiring Renters Insurance */}
        <section
          aria-label="Expiring Renters Insurance"
          data-testid="dashboard.card.expiring-insurance"
          className="flex h-[391px] flex-col rounded-[3px] border border-[#d6d9dc] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-[#e0e3e6] px-[15px]">
            <h2 className="text-[18.5px] leading-tight font-normal text-[#2b3036]">
              Expiring Renters Insurance
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Expiring insurance range"
            className="flex shrink-0 flex-wrap items-end gap-[5px] border-b border-[#d6d9dc] px-[14px] pt-[12px]"
          >
            {EXPIRING_INSURANCE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={expiringInsuranceTab === tab.id}
                onClick={() => setExpiringInsuranceTab(tab.id)}
                className={buildiumTabClass(expiringInsuranceTab === tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-1 items-start px-[15px] pt-[14px]">
            <p className="text-[12.5px] italic text-[#9aa3ab]">
              {expiringInsuranceTab === 'expired'
                ? 'There are no expired policies'
                : 'There are no expiring policies in this timeframe'}
            </p>
          </div>
        </section>
      </div>

      {/* Customize dashboard non-destructive training notice modal */}
      {customizeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Customize dashboard"
          data-testid="dashboard.customize.modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCustomizeOpen(false);
          }}
        >
          <div className="w-full max-w-[440px] rounded-[4px] border border-[#d6dde3] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e5eaef] px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-[#22292f]">Customize dashboard</h2>
              <button
                type="button"
                aria-label="Close customize dashboard dialog"
                onClick={() => setCustomizeOpen(false)}
                className="rounded p-1 text-[#6b7885] hover:bg-[#f2f6f9] hover:text-[#22292f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 py-4 text-[13.5px] leading-relaxed text-[#4a5763]">
              Dashboard card layout is locked to the observed staff trial arrangement in this
              training sandbox so every learner sees consistent starting cards.
            </div>
            <div className="flex justify-end border-t border-[#e5eaef] px-5 py-3">
              <button
                type="button"
                onClick={() => setCustomizeOpen(false)}
                className="rounded-[3px] border border-[#ccd5dd] bg-white px-4 py-1.5 text-[13px] font-medium text-[#22292f] hover:bg-[#f6f8fa]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
