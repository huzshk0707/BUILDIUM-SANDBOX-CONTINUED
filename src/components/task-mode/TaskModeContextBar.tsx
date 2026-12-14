import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HelpCircle,
  Inbox,
  LogOut,
  RotateCcw,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useTaskModeStore } from '../../store/useTaskModeStore';
import { getTaskBriefById } from '../../data/taskBankIndex';

function formatAttemptBadge(status: string, hintsUsed: number) {
  if (status === 'passed_independently') {
    return {
      label: 'Passed independently',
      className: 'bg-[#e6f5ea] text-[#1f6b35] border-[#a9dbb6]',
    };
  }
  if (status === 'completed_with_help') {
    return {
      label: `Completed with help (${hintsUsed} hint${hintsUsed === 1 ? '' : 's'})`,
      className: 'bg-[#e8f2fa] text-[#1b5784] border-[#b5d4ea]',
    };
  }
  if (status === 'instructor_review_required') {
    return {
      label: 'Instructor review required',
      className: 'bg-[#eef0fc] text-[#3a368a] border-[#c4c2ea]',
    };
  }
  if (status === 'retry') {
    return {
      label: 'Retry needed',
      className: 'bg-[#fdeeed] text-[#a32c20] border-[#e8b4af]',
    };
  }
  return {
    label: hintsUsed > 0 ? `In progress (${hintsUsed} hint${hintsUsed === 1 ? '' : 's'})` : 'In progress',
    className: 'bg-[#fef7e6] text-[#8a5d10] border-[#ebd29a]',
  };
}

export const TaskModeContextBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const activeAttemptId = useTaskModeStore((s) => s.activeAttemptId);
  const attempts = useTaskModeStore((s) => s.attempts);
  const lastCaptureNotice = useTaskModeStore((s) => s.lastCaptureNotice);
  const setDrawerOpen = useTaskModeStore((s) => s.setDrawerOpen);
  const exitToLiveMode = useTaskModeStore((s) => s.exitToLiveMode);
  const clearCaptureNotice = useTaskModeStore((s) => s.clearCaptureNotice);

  if (!activeEnvironmentId.startsWith('task-attempt:')) {
    return null;
  }

  const attempt =
    attempts.find((a) => a.id === activeAttemptId && a.namespace === activeEnvironmentId) ??
    attempts.find((a) => a.namespace === activeEnvironmentId);

  if (!attempt) {
    return null;
  }

  const brief = getTaskBriefById(attempt.taskId);
  const badge = formatAttemptBadge(attempt.status, attempt.hintsUsed);
  const isOnInbox = location.pathname === '/task-mode';

  return (
    <div
      data-testid="task-mode.context-bar"
      data-attempt-id={attempt.id}
      data-attempt-namespace={attempt.namespace}
      className="z-20 shrink-0 border-b border-[#c7d9e6] bg-[#eef5fa] px-5 py-2 text-[12.5px] text-[#16364d]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#14364d] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
            <Briefcase className="h-3 w-3 text-[#7ad08b]" />
            <span>Task Mode</span>
          </span>

          <span
            data-testid="task-mode.context-bar.task-id"
            className="font-semibold text-[#14364d]"
          >
            {attempt.taskId}
          </span>

          <span className="text-[#516676]">
            Attempt #{attempt.attemptNumber} · {brief?.propertyContext ?? 'Isolated workspace'}
          </span>

          <span
            data-testid="task-mode.context-bar.status"
            className={`inline-flex items-center gap-1 rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
          >
            {attempt.status === 'passed_independently' ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : attempt.status === 'retry' ? (
              <RotateCcw className="h-3 w-3" />
            ) : null}
            <span>{badge.label}</span>
          </span>

          {attempt.generatedArtifacts.length > 0 && (
            <span
              data-testid="task-mode.context-bar.artifact-count"
              className="rounded-[3px] border border-[#c7d9e6] bg-white px-2 py-0.5 text-[11px] font-medium text-[#295574]"
            >
              {attempt.generatedArtifacts.length} report PDF
              {attempt.generatedArtifacts.length === 1 ? '' : 's'} captured
            </span>
          )}

          {attempt.paymentProposal && (
            <span
              data-testid="task-mode.context-bar.proposal-saved"
              className="rounded-[3px] border border-[#b5d4ea] bg-white px-2 py-0.5 text-[11px] font-medium text-[#1b5784]"
            >
              Proposal saved (${attempt.paymentProposal.totalAmount.toFixed(2)})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="task-mode.context-bar.open-brief"
            onClick={() => setDrawerOpen(true, 'brief')}
            className="inline-flex h-[28px] items-center gap-1.5 rounded-[3px] border border-[#b8cfdf] bg-white px-2.5 text-[12px] font-medium text-[#16364d] hover:bg-[#f6fafc]"
          >
            <FileText className="h-3.5 w-3.5 text-[#2974a6]" />
            <span>Brief &amp; files</span>
          </button>

          <button
            type="button"
            data-testid="task-mode.context-bar.open-hints"
            onClick={() => setDrawerOpen(true, 'brief')}
            className="inline-flex h-[28px] items-center gap-1.5 rounded-[3px] border border-[#b8cfdf] bg-white px-2.5 text-[12px] font-medium text-[#16364d] hover:bg-[#f6fafc]"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#8a5d10]" />
            <span>Hints ({attempt.hintsUsed})</span>
          </button>

          <button
            type="button"
            data-testid="task-mode.context-bar.open-submit"
            onClick={() => setDrawerOpen(true, 'submit')}
            className="inline-flex h-[28px] items-center gap-1.5 rounded-[3px] bg-[#66b376] px-3 text-[12px] font-semibold text-white hover:bg-[#55a265]"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Submit work</span>
          </button>

          {brief?.entryRoute && location.pathname !== brief.entryRoute && (
            <button
              type="button"
              data-testid="task-mode.context-bar.open-route"
              onClick={() => navigate(brief.entryRoute!)}
              className="inline-flex h-[28px] items-center gap-1.5 rounded-[3px] border border-[#b8cfdf] bg-white px-2.5 text-[12px] font-medium text-[#16364d] hover:bg-[#f6fafc]"
            >
              <span>Task screen</span>
            </button>
          )}

          {!isOnInbox && (
            <button
              type="button"
              data-testid="task-mode.context-bar.open-inbox"
              onClick={() => navigate('/task-mode')}
              className="inline-flex h-[28px] items-center gap-1.5 rounded-[3px] border border-[#b8cfdf] bg-white px-2.5 text-[12px] font-medium text-[#16364d] hover:bg-[#f6fafc]"
            >
              <Inbox className="h-3.5 w-3.5 text-[#2974a6]" />
              <span>Inbox</span>
            </button>
          )}

          <button
            type="button"
            data-testid="task-mode.context-bar.exit"
            onClick={() => {
              exitToLiveMode();
              if (isOnInbox) navigate('/dashboard');
            }}
            className="inline-flex h-[28px] items-center gap-1 rounded-[3px] border border-[#d0d8df] bg-white px-2.5 text-[12px] font-medium text-[#4a5560] hover:bg-[#f4f6f8] hover:text-[#16364d]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Exit task</span>
          </button>
        </div>
      </div>

      {lastCaptureNotice && (
        <div
          role="status"
          data-testid="task-mode.context-bar.capture-notice"
          className="mt-1.5 flex items-center justify-between gap-2 rounded-[3px] border border-[#b9dfc2] bg-[#eef9f0] px-2.5 py-1 text-[11.5px] text-[#1f6b35]"
        >
          <span>{lastCaptureNotice}</span>
          <button
            type="button"
            aria-label="Dismiss capture notice"
            onClick={clearCaptureNotice}
            className="text-[#1f6b35]/70 hover:text-[#1f6b35]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
