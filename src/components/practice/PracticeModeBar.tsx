import React from 'react';
import { BookOpen, Database, GraduationCap, Play, RotateCcw, X } from 'lucide-react';
import { getLessonById } from '../../data/practiceLessons';
import { usePracticeStore } from '../../store/usePracticeStore';
import { useAppStore } from '../../store/useAppStore';

export const PracticeModeBar: React.FC = () => {
  const mode = usePracticeStore((s) => s.mode);
  const activeLessonId = usePracticeStore((s) => s.activeLessonId);
  const currentStepIndex = usePracticeStore((s) => s.currentStepIndex);
  const setMode = usePracticeStore((s) => s.setMode);
  const openCatalog = usePracticeStore((s) => s.openCatalog);
  const exitLesson = usePracticeStore((s) => s.exitLesson);

  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const isResettingEnvironment = useAppStore((s) => s.isResettingEnvironment);
  const lastEnvironmentError = useAppStore((s) => s.lastEnvironmentError);
  const switchEnvironment = useAppStore((s) => s.switchEnvironment);
  const resetCurrentEnvironment = useAppStore((s) => s.resetCurrentEnvironment);
  const clearEnvironmentError = useAppStore((s) => s.clearEnvironmentError);

  const activeLesson = getLessonById(activeLessonId);
  const isLessonComplete = Boolean(
    activeLesson && currentStepIndex >= activeLesson.steps.length
  );

  const isPortfolio = activeEnvironmentId === 'portfolio-2026-12';
  const isPractice = activeEnvironmentId === 'practice' && mode === 'practice';
  const isLive = activeEnvironmentId === 'live';

  const handleSelectLive = () => {
    setMode('live');
    switchEnvironment('live');
  };

  const handleSelectPractice = () => {
    setMode('practice');
    openCatalog();
  };

  const handleSelectPortfolio = () => {
    setMode('live');
    switchEnvironment('portfolio-2026-12');
  };

  return (
    <div
      data-testid="practice.mode-bar"
      data-active-environment={activeEnvironmentId}
      className="fixed right-[254px] bottom-2.5 z-[70] flex items-center gap-1 rounded-full border border-[#244e6b] bg-[#14364d] p-1 text-[11.5px] text-white shadow-[0_6px_20px_rgba(14,35,51,0.32)]"
    >
      <div className="flex items-center rounded-full bg-[#0e2738] p-0.5">
        <button
          type="button"
          data-testid="practice.mode-bar.toggle-live"
          aria-pressed={isLive}
          onClick={handleSelectLive}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-colors ${
            isLive
              ? 'bg-white text-[#14364d] shadow-xs'
              : 'text-[#b7cbda] hover:text-white'
          }`}
        >
          <Play className="h-3 w-3" />
          <span>Live Mode</span>
        </button>

        <button
          type="button"
          data-testid="practice.mode-bar.toggle-practice"
          aria-pressed={isPractice}
          onClick={handleSelectPractice}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-colors ${
            isPractice
              ? 'bg-[#66b376] text-white shadow-xs'
              : 'text-[#b7cbda] hover:text-white'
          }`}
        >
          <GraduationCap className="h-3.5 w-3.5" />
          <span>Practice Mode</span>
        </button>

        <button
          type="button"
          data-testid="practice.mode-bar.toggle-portfolio"
          aria-pressed={isPortfolio}
          title="Buildium Portfolio Snapshot — December 2026 (52 tables, 3,810 rows)"
          onClick={handleSelectPortfolio}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-colors ${
            isPortfolio
              ? 'bg-[#2974a6] text-white shadow-xs'
              : 'text-[#b7cbda] hover:text-white'
          }`}
        >
          <Database className="h-3 w-3" />
          <span>Portfolio 2026</span>
        </button>
      </div>

      {isPortfolio && (
        <button
          type="button"
          disabled={isResettingEnvironment}
          data-testid="practice.mode-bar.reset-portfolio"
          title="Reset December 2026 portfolio exploration copy without affecting Live Mode"
          onClick={() => void resetCurrentEnvironment()}
          className="ml-0.5 flex items-center gap-1 rounded-full border border-[#325d7a] bg-[#1d4866] px-2 py-1 text-[11px] font-medium text-[#d8e6f0] transition-colors hover:bg-[#255779] hover:text-white disabled:opacity-60"
        >
          <RotateCcw className={`h-3 w-3 ${isResettingEnvironment ? 'animate-spin' : ''}`} />
          <span>{isResettingEnvironment ? 'Resetting...' : 'Reset'}</span>
        </button>
      )}

      {lastEnvironmentError && (
        <div
          role="alert"
          data-testid="practice.mode-bar.env-error"
          className="ml-1 flex items-center gap-1.5 rounded-full border border-[#e69b96] bg-[#7f231c] px-2.5 py-0.5 text-[11px] text-white"
        >
          <span className="max-w-[200px] truncate" title={lastEnvironmentError}>
            {lastEnvironmentError}
          </span>
          <button
            type="button"
            data-testid="practice.mode-bar.retry-reset"
            onClick={() => void resetCurrentEnvironment()}
            className="font-semibold underline hover:text-[#ffd6d3]"
          >
            Retry
          </button>
          <button
            type="button"
            aria-label="Dismiss environment error"
            onClick={clearEnvironmentError}
            className="text-white/80 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {isPractice && !activeLesson && (
        <button
          type="button"
          data-testid="practice.mode-bar.open-lessons"
          onClick={openCatalog}
          className="ml-0.5 flex items-center gap-1.5 rounded-full border border-[#325d7a] bg-[#1d4866] px-3 py-1 font-medium text-white transition-colors hover:bg-[#255779]"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#8fd49c]" />
          <span>Lessons</span>
        </button>
      )}

      {isPractice && activeLesson && (
        <>
          <span
            data-testid="practice.mode-bar.step-indicator"
            className="ml-1 rounded-full bg-[#1d4866] px-2.5 py-1 text-[11.5px] font-medium text-[#d8e6f0]"
          >
            {isLessonComplete
              ? 'Complete ✓'
              : `Step ${currentStepIndex + 1} of ${activeLesson.steps.length}`}
          </span>

          <button
            type="button"
            data-testid="practice.mode-bar.exit-lesson"
            onClick={exitLesson}
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-[#c7d7e3] transition-colors hover:bg-[#23506e] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            <span>Exit lesson</span>
          </button>
        </>
      )}
    </div>
  );
};
