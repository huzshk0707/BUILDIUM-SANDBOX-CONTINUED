import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileText,
  Lock,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { PAM_SKILLS, TASK_BANK_INDEX } from '../../data/taskBankIndex';
import { useTaskModeStore } from '../../store/useTaskModeStore';
import {
  computeOverallProgress,
  generateDraftUpdateForPam,
  resolveTaskOutcome,
} from '../../taskMode/progressAnalytics';
import { loadVerifiedExp01InvoiceBytes } from '../../taskMode/scenarios/exp01Scenario';
import { formatExactFileSize } from '../../utils/documentBlobStore';
import { triggerBlobDownload } from '../../utils/reportExport';
import type { PamSkillCode, TaskOutcomeStatus } from '../../types/taskMode';

type HubTab = 'inbox' | 'progress';

function formatOutcomePill(outcome: TaskOutcomeStatus) {
  switch (outcome) {
    case 'passed_independently':
      return {
        label: 'Passed independently',
        className: 'border-[#a9dbb6] bg-[#e6f5ea] text-[#1f6b35]',
      };
    case 'completed_with_help':
      return {
        label: 'Completed with help',
        className: 'border-[#b5d4ea] bg-[#e8f2fa] text-[#1b5784]',
      };
    case 'retry':
      return {
        label: 'Retry needed',
        className: 'border-[#e8b4af] bg-[#fdeeed] text-[#a32c20]',
      };
    case 'in_progress':
      return {
        label: 'In progress',
        className: 'border-[#ebd29a] bg-[#fef7e6] text-[#8a5d10]',
      };
    default:
      return {
        label: 'Unattempted',
        className: 'border-[#dce1e6] bg-[#f4f6f8] text-[#5c6873]',
      };
  }
}

export const TaskModeHubPage: React.FC = () => {
  const navigate = useNavigate();
  const learnerAlias = useTaskModeStore((s) => s.learnerAlias);
  const activeAttemptId = useTaskModeStore((s) => s.activeAttemptId);
  const attempts = useTaskModeStore((s) => s.attempts);
  const startNewAttempt = useTaskModeStore((s) => s.startNewAttempt);
  const resumeAttempt = useTaskModeStore((s) => s.resumeAttempt);
  const setDrawerOpen = useTaskModeStore((s) => s.setDrawerOpen);

  const [activeTab, setActiveTab] = useState<HubTab>('inbox');
  const [skillFilter, setSkillFilter] = useState<'ALL' | PamSkillCode>('ALL');
  const [readinessFilter, setReadinessFilter] = useState<'all' | 'executable' | 'planned'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [startingTaskId, setStartingTaskId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const progress = useMemo(
    () => computeOverallProgress(PAM_SKILLS, TASK_BANK_INDEX, attempts),
    [attempts]
  );

  const draftUpdateText = useMemo(
    () => generateDraftUpdateForPam(learnerAlias, PAM_SKILLS, TASK_BANK_INDEX, attempts),
    [learnerAlias, attempts]
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TASK_BANK_INDEX.filter((task) => {
      if (skillFilter !== 'ALL' && task.skillCode !== skillFilter) return false;
      if (readinessFilter !== 'all' && task.readiness !== readinessFilter) return false;
      if (q) {
        const hay = `${task.id} ${task.skillName} ${task.area} ${task.request} ${task.propertyContext}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [skillFilter, readinessFilter, searchQuery]);

  const executableTasks = filteredTasks.filter((t) => t.readiness === 'executable');
  const plannedTasks = filteredTasks.filter((t) => t.readiness === 'planned');

  const handleStartTask = async (taskId: string) => {
    if (startingTaskId) return;
    setStartingTaskId(taskId);
    setStatusNotice(null);
    try {
      const res = await startNewAttempt(taskId);
      if (!res.ok) {
        setStatusNotice(res.error ?? 'Unable to start assignment.');
        return;
      }
      navigate('/accounting/bills/unpaid');
    } finally {
      setStartingTaskId(null);
    }
  };

  const handleResumeTask = (attemptId: string) => {
    const res = resumeAttempt(attemptId);
    if (!res.ok) {
      setStatusNotice(res.error ?? 'Unable to resume attempt.');
      return;
    }
    setDrawerOpen(true, 'brief');
    navigate('/accounting/bills/unpaid');
  };

  const handleDownloadExp01Invoice = async () => {
    setStatusNotice(null);
    try {
      const { bytes, sha256 } = await loadVerifiedExp01InvoiceBytes();
      triggerBlobDownload(bytes, 'application/pdf', 'CC-318.pdf');
      setStatusNotice(
        `Verified original CC-318.pdf (SHA-256 ${sha256.slice(0, 12)}…) and downloaded.`
      );
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Unable to download original CC-318.pdf.'
      );
    }
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draftUpdateText);
      setCopiedDraft(true);
      window.setTimeout(() => setCopiedDraft(false), 2000);
    } catch {
      // Fallback: offer download
    }
  };

  return (
    <div data-testid="task-mode.hub-page" className="pb-12">
      {/* Header */}
      <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[#e2e7ec] pb-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#14364d] px-2 py-0.5 text-[11px] font-semibold tracking-wider text-white uppercase">
              <Briefcase className="h-3 w-3 text-[#7ad08b]" />
              <span>Phase 8A · Accounting Task Mode</span>
            </span>
            <span className="rounded-[3px] border border-[#dce1e6] bg-[#f7f9fa] px-2 py-0.5 text-[11px] text-[#5c6873]">
              Separate from Buildium Staff Tasks module
            </span>
          </div>
          <h1 className="mt-1.5 text-[24px] font-normal tracking-tight text-[#22292f]">
            Pam&apos;s Accounting Task Inbox
          </h1>
          <p className="mt-1 max-w-3xl text-[13px] text-[#5c6873]">
            Complete realistic client accounting assignments inside the existing Buildium
            accounting screens. Each attempt runs in its own isolated namespace without changing
            Live Mode, Practice Mode, or Portfolio 2026.
          </p>
        </div>

        <div className="shrink-0 text-[12px]">
          <div className="rounded-[4px] border border-[#dce1e6] bg-[#f8fafc] px-3.5 py-2 text-right">
            <div className="text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
              Executable / Syllabus
            </div>
            <div
              data-testid="task-mode.hub.readiness-count"
              className="text-[15px] font-semibold whitespace-nowrap text-[#14364d]"
            >
              {progress.executableCount} executable · {progress.plannedCount} planned (
              {progress.totalBriefs} total)
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-5 flex items-center gap-6 border-b border-[#dce1e6]">
        <button
          type="button"
          data-testid="task-mode.hub.tab.inbox"
          onClick={() => setActiveTab('inbox')}
          className={`border-b-2 pb-2.5 text-[13.5px] font-semibold transition-colors ${
            activeTab === 'inbox'
              ? 'border-[#66b376] text-[#14364d]'
              : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
          }`}
        >
          Assignment Inbox ({progress.totalBriefs})
        </button>
        <button
          type="button"
          data-testid="task-mode.hub.tab.progress"
          onClick={() => setActiveTab('progress')}
          className={`border-b-2 pb-2.5 text-[13.5px] font-semibold transition-colors ${
            activeTab === 'progress'
              ? 'border-[#66b376] text-[#14364d]'
              : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
          }`}
        >
          Progress Dashboard ({progress.passedSoloCount + progress.completedWithHelpCount}/
          {progress.totalBriefs})
        </button>
      </div>

      {statusNotice && (
        <div
          role="status"
          data-testid="task-mode.hub.notice"
          className="mb-4 rounded-[4px] border border-[#c7dce9] bg-[#f2f8fc] px-4 py-2.5 text-[12.5px] text-[#1f5578]"
        >
          {statusNotice}
        </div>
      )}

      {activeTab === 'inbox' ? (
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="flex flex-wrap items-end gap-3 rounded-[4px] border border-[#dce1e6] bg-[#f8fafc] p-4">
            <div className="min-w-[240px] flex-1">
              <label className="mb-1 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                Search Assignments
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a96a3]" />
                <input
                  type="text"
                  data-testid="task-mode.inbox.search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Task ID (e.g. EXP-01), skill, or request..."
                  className="h-[36px] w-full rounded-[4px] border border-[#cfd7de] bg-white pr-3 pl-8 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
              </div>
            </div>

            <div className="w-[260px]">
              <label className="mb-1 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                Pam&apos;s Skill Area
              </label>
              <select
                data-testid="task-mode.inbox.filter-skill"
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value as 'ALL' | PamSkillCode)}
                className="h-[36px] w-full rounded-[4px] border border-[#cfd7de] bg-white px-2.5 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="ALL">All 12 skills (96 briefs)</option>
                {PAM_SKILLS.map((skill) => (
                  <option key={skill.code} value={skill.code}>
                    {skill.code} — {skill.name} (8)
                  </option>
                ))}
              </select>
            </div>

            <div className="w-[180px]">
              <label className="mb-1 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                Availability
              </label>
              <select
                data-testid="task-mode.inbox.filter-readiness"
                value={readinessFilter}
                onChange={(e) =>
                  setReadinessFilter(e.target.value as 'all' | 'executable' | 'planned')
                }
                className="h-[36px] w-full rounded-[4px] border border-[#cfd7de] bg-white px-2.5 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
              >
                <option value="all">All (96)</option>
                <option value="executable">Available now (1)</option>
                <option value="planned">Planned (95)</option>
              </select>
            </div>
          </div>

          {/* Available Now Section */}
          {executableTasks.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#14364d]">
                  Available Assignments ({executableTasks.length})
                </h2>
                <span className="text-[12px] text-[#5c6873]">
                  State-based grading · Original source documents · Isolated attempts
                </span>
              </div>

              {executableTasks.map((task) => {
                const outcome = resolveTaskOutcome(task.id, attempts);
                const pill = formatOutcomePill(outcome);
                const taskAttempts = attempts
                  .filter((a) => a.taskId === task.id)
                  .sort((a, b) => b.attemptNumber - a.attemptNumber);
                const resumableAttempt =
                  taskAttempts.find((a) => a.id === activeAttemptId) ?? taskAttempts[0];

                return (
                  <article
                    key={task.id}
                    data-testid={`task-mode.card.${task.id}`}
                    className="rounded-[4px] border-2 border-[#66b376]/70 bg-white p-5 shadow-[0_2px_8px_rgba(16,38,56,0.06)]"
                  >
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-[3px] bg-[#14364d] px-2 py-0.5 text-[11.5px] font-bold text-white">
                            {task.id}
                          </span>
                          <span className="text-[12px] font-semibold text-[#2974a6]">
                            {task.skillName}
                          </span>
                          <span className="rounded-[3px] border border-[#a9dbb6] bg-[#eef9f0] px-2 py-0.5 text-[11px] font-semibold text-[#1f6b35]">
                            Executable · Phase 8A
                          </span>
                          <span
                            data-testid={`task-mode.card.${task.id}.outcome`}
                            className={`rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold ${pill.className}`}
                          >
                            {pill.label}
                          </span>
                        </div>
                        <p
                          data-testid={`task-mode.card.${task.id}.request`}
                          className="pt-1.5 text-[14.5px] leading-relaxed font-medium text-[#22292f]"
                        >
                          &ldquo;{task.request}&rdquo;
                        </p>
                      </div>

                      <div className="shrink-0 space-y-0.5 text-[12px] text-[#5c6873] md:text-right">
                        <div>
                          Due: <strong className="text-[#22292f]">{task.dueDate}</strong>
                        </div>
                        <div>Property: {task.propertyContext}</div>
                        <div>Deliverable: {task.deliverableLabel}</div>
                      </div>
                    </div>

                    {/* Source files */}
                    {task.sourceArtifacts.length > 0 && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#e2e7ec] bg-[#f8fafc] px-3.5 py-2.5">
                        {task.sourceArtifacts.map((doc) => (
                          <div key={doc.id} className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2 text-[12.5px]">
                              <FileText className="h-4 w-4 text-[#2974a6]" />
                              <span className="font-semibold text-[#22292f]">{doc.fileName}</span>
                              <span className="text-[11.5px] text-[#5c6873]">
                                ({formatExactFileSize(doc.sizeBytes)} · SHA-256{' '}
                                <span className="font-mono">{doc.sha256.slice(0, 12)}</span>)
                              </span>
                            </div>
                            <button
                              type="button"
                              data-testid={`task-mode.inbox.download.${doc.fileName}`}
                              onClick={() => void handleDownloadExp01Invoice()}
                              className="inline-flex items-center gap-1 rounded-[3px] border border-[#cfd7de] bg-white px-2.5 py-1 text-[12px] font-medium text-[#2974a6] hover:bg-[#edf5fa]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Download original PDF</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {resumableAttempt ? (
                          <>
                            <button
                              type="button"
                              data-testid={`task-mode.action.resume.${task.id}`}
                              onClick={() => handleResumeTask(resumableAttempt.id)}
                              className="inline-flex h-[36px] items-center gap-1.5 rounded-[4px] bg-[#66b376] px-4 text-[13px] font-semibold text-white hover:bg-[#55a265]"
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>Resume Attempt #{resumableAttempt.attemptNumber}</span>
                            </button>
                            <button
                              type="button"
                              disabled={startingTaskId === task.id}
                              data-testid={`task-mode.action.retry.${task.id}`}
                              onClick={() => void handleStartTask(task.id)}
                              className="inline-flex h-[36px] items-center gap-1.5 rounded-[4px] border border-[#cfd7de] bg-white px-3.5 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                            >
                              <RotateCcw className="h-3.5 w-3.5 text-[#2974a6]" />
                              <span>Start Clean Retry</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={startingTaskId === task.id}
                            data-testid={`task-mode.action.start.${task.id}`}
                            onClick={() => void handleStartTask(task.id)}
                            className="inline-flex h-[36px] items-center gap-1.5 rounded-[4px] bg-[#66b376] px-4 text-[13px] font-semibold text-white hover:bg-[#55a265] disabled:opacity-60"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>
                              {startingTaskId === task.id ? 'Preparing scenario...' : 'Start Assignment'}
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-[11.5px] text-[#5c6873]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#66b376]" />
                        <span>
                          {taskAttempts.length} attempt{taskAttempts.length === 1 ? '' : 's'}{' '}
                          recorded · Isolated from Live &amp; Practice Modes
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          {/* Planned Assignments Section (95 of 96) */}
          {plannedTasks.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-[#22292f]">
                  Planned Syllabus Assignments ({plannedTasks.length} of 95)
                </h2>
                <span className="text-[12px] text-[#5c6873]">
                  Indexed from phase-8-task-bank.csv — unavailable until their fixtures and graders
                  are implemented in Phases 8B–8D
                </span>
              </div>

              <div className="overflow-x-auto rounded-[4px] border border-[#dce1e6] bg-white">
                <table
                  data-testid="task-mode.planned-table"
                  className="w-full border-collapse text-left text-[12.5px]"
                >
                  <thead>
                    <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                      <th className="px-4 py-2.5">Task ID</th>
                      <th className="px-3 py-2.5">Skill</th>
                      <th className="px-3 py-2.5">Client Request (Simulated)</th>
                      <th className="px-3 py-2.5">Deliverable</th>
                      <th className="px-4 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1f4]">
                    {plannedTasks.map((task) => (
                      <tr
                        key={task.id}
                        data-testid={`task-mode.planned-row.${task.id}`}
                        className="bg-white text-[#4a5560]"
                      >
                        <td className="px-4 py-2.5 font-mono text-[12px] font-semibold whitespace-nowrap text-[#22292f]">
                          {task.id}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{task.skillName}</td>
                        <td className="px-3 py-2.5">{task.request}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{task.deliverableLabel}</td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 rounded-[3px] border border-[#dce1e6] bg-[#f4f6f8] px-2 py-0.5 text-[11px] font-medium text-[#6d7a87]">
                            <Lock className="h-3 w-3" />
                            <span>Planned ({task.plannedMilestone})</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Progress Dashboard Tab */
        <div data-testid="task-mode.progress-dashboard" className="space-y-6">
          {/* Summary Cards: Application Readiness vs Learner Performance */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            <div className="rounded-[4px] border border-[#dce1e6] bg-white p-3.5">
              <div className="text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                Executable
              </div>
              <div
                data-testid="task-mode.metric.executable"
                className="mt-1 text-[22px] font-semibold text-[#14364d]"
              >
                {progress.executableCount}
                <span className="text-[13px] font-normal text-[#6d7a87]">
                  /{progress.totalBriefs}
                </span>
              </div>
            </div>
            <div className="rounded-[4px] border border-[#dce1e6] bg-white p-3.5">
              <div className="text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                Planned
              </div>
              <div
                data-testid="task-mode.metric.planned"
                className="mt-1 text-[22px] font-semibold text-[#5c6873]"
              >
                {progress.plannedCount}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#dce1e6] bg-white p-3.5">
              <div className="text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                Attempted
              </div>
              <div
                data-testid="task-mode.metric.attempted"
                className="mt-1 text-[22px] font-semibold text-[#2974a6]"
              >
                {progress.attemptedCount}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#b9dfc2] bg-[#f4fbf6] p-3.5">
              <div className="text-[10.5px] font-semibold tracking-wider text-[#1f6b35] uppercase">
                Passed Solo
              </div>
              <div
                data-testid="task-mode.metric.passed-solo"
                className="mt-1 text-[22px] font-semibold text-[#1f6b35]"
              >
                {progress.passedSoloCount}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#b5d4ea] bg-[#f2f8fc] p-3.5">
              <div className="text-[10.5px] font-semibold tracking-wider text-[#1b5784] uppercase">
                With Help
              </div>
              <div
                data-testid="task-mode.metric.with-help"
                className="mt-1 text-[22px] font-semibold text-[#1b5784]"
              >
                {progress.completedWithHelpCount}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#e8b4af] bg-[#fff8f8] p-3.5">
              <div className="text-[10.5px] font-semibold tracking-wider text-[#a32c20] uppercase">
                Needs Retry
              </div>
              <div
                data-testid="task-mode.metric.retry"
                className="mt-1 text-[22px] font-semibold text-[#a32c20]"
              >
                {progress.retryCount}
              </div>
            </div>
          </div>

          {/* 12-Skill Breakdown Table (matching Fiza-task-tracker.xlsx) */}
          <section className="overflow-x-auto rounded-[4px] border border-[#dce1e6] bg-white">
            <div className="flex items-center justify-between border-b border-[#e2e7ec] px-4 py-3">
              <h2 className="text-[14px] font-semibold text-[#22292f]">
                Pam&apos;s 12 Required Accounting Skills (8 Briefs Each)
              </h2>
              <span className="text-[12px] text-[#5c6873]">
                Counts reflect actual verified attempts only — no fabricated results
              </span>
            </div>
            <table
              data-testid="task-mode.progress.skills-table"
              className="w-full border-collapse text-left text-[12.5px]"
            >
              <thead>
                <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-3 py-2.5">Pam&apos;s Required Skill</th>
                  <th className="px-3 py-2.5 text-right">Executable</th>
                  <th className="px-3 py-2.5 text-right">Briefs</th>
                  <th className="px-3 py-2.5 text-right">Attempted</th>
                  <th className="px-3 py-2.5 text-right">Passed Solo</th>
                  <th className="px-3 py-2.5 text-right">With Help</th>
                  <th className="px-3 py-2.5 text-right">Retry</th>
                  <th className="px-4 py-2.5 text-right">Solo Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1f4]">
                {progress.bySkill.map((row) => (
                  <tr key={row.code} data-testid={`task-mode.progress.skill.${row.code}`}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#14364d]">
                      {row.code}
                    </td>
                    <td className="px-3 py-2.5 text-[#22292f]">{row.name}</td>
                    <td className="px-3 py-2.5 text-right">{row.executableCount}</td>
                    <td className="px-3 py-2.5 text-right">{row.totalBriefs}</td>
                    <td className="px-3 py-2.5 text-right">{row.attemptedCount}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-[#1f6b35]">
                      {row.passedSoloCount}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#1b5784]">
                      {row.completedWithHelpCount}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#a32c20]">{row.retryCount}</td>
                    <td className="px-4 py-2.5 text-right">{row.soloRate.toFixed(1)}%</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-[#cfd7de] bg-[#f8fafc] font-semibold text-[#14364d]">
                  <td colSpan={2} className="px-4 py-2.5">
                    All Assigned Skills (96 total)
                  </td>
                  <td className="px-3 py-2.5 text-right">{progress.executableCount}</td>
                  <td className="px-3 py-2.5 text-right">{progress.totalBriefs}</td>
                  <td className="px-3 py-2.5 text-right">{progress.attemptedCount}</td>
                  <td className="px-3 py-2.5 text-right text-[#1f6b35]">
                    {progress.passedSoloCount}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#1b5784]">
                    {progress.completedWithHelpCount}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#a32c20]">{progress.retryCount}</td>
                  <td className="px-4 py-2.5 text-right">{progress.soloRate.toFixed(1)}%</td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Attempt History Log */}
          <section className="rounded-[4px] border border-[#dce1e6] bg-white">
            <div className="border-b border-[#e2e7ec] px-4 py-3">
              <h2 className="text-[14px] font-semibold text-[#22292f]">
                Recorded Attempt History ({attempts.length})
              </h2>
            </div>
            {attempts.length === 0 ? (
              <div
                data-testid="task-mode.progress.no-attempts"
                className="px-4 py-8 text-center text-[13px] text-[#6d7a87]"
              >
                No assignments attempted yet. Start <strong>EXP-01</strong> from the Assignment
                Inbox to record verified evidence.
              </div>
            ) : (
              <div className="divide-y divide-[#edf1f4]">
                {attempts.map((att) => {
                  const pill = formatOutcomePill(att.status);
                  const lastSub = att.submissions[att.submissions.length - 1];
                  return (
                    <div
                      key={att.id}
                      data-testid={`task-mode.history.item.${att.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[12.5px]"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#14364d]">
                            {att.taskId} · Attempt #{att.attemptNumber}
                          </span>
                          <span
                            className={`rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold ${pill.className}`}
                          >
                            {pill.label}
                          </span>
                          <span className="text-[11.5px] text-[#5c6873]">
                            Hints: {att.hintsUsed} · Submissions: {att.submissions.length} ·
                            Artifacts: {att.generatedArtifacts.length}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-[#6d7a87]">
                          {att.namespace} · Started {att.startedAt.slice(0, 19).replace('T', ' ')}
                        </div>
                        {lastSub && (
                          <div className="text-[12px] text-[#3d4852]">
                            Last grading: {lastSub.checks.filter((c) => c.passed).length}/
                            {lastSub.checks.length} checks passed — {lastSub.summaryFeedback}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleResumeTask(att.id)}
                        className="inline-flex items-center gap-1 rounded-[3px] border border-[#cfd7de] bg-white px-3 py-1.5 text-[12px] font-medium text-[#2974a6] hover:bg-[#edf5fa]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Open attempt</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Reviewable Draft Progress Update for Pam */}
          <section className="rounded-[4px] border border-[#dce1e6] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold text-[#22292f]">
                  Reviewable Draft Update for Pam
                </h2>
                <p className="text-[12px] text-[#5c6873]">
                  Generated strictly from recorded sandbox attempts. Local draft only — never sent
                  automatically.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="task-mode.progress.copy-draft"
                  onClick={() => void handleCopyDraft()}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#cfd7de] bg-white px-3 py-1.5 text-[12px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                >
                  {copiedDraft ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#4aa35f]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-3.5 w-3.5 text-[#2974a6]" />
                      <span>Copy draft</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="task-mode.progress.download-draft"
                  onClick={() =>
                    triggerBlobDownload(
                      draftUpdateText,
                      'text/plain;charset=utf-8;',
                      `pam-accounting-progress-draft-${new Date().toISOString().slice(0, 10)}.txt`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#2974a6] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#1f5e88]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download .txt</span>
                </button>
              </div>
            </div>
            <pre
              data-testid="task-mode.progress.draft-text"
              className="mt-3 max-h-[260px] overflow-auto rounded-[4px] border border-[#e2e7ec] bg-[#f8fafc] p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-[#22292f]"
            >
              {draftUpdateText}
            </pre>
          </section>
        </div>
      )}
    </div>
  );
};
