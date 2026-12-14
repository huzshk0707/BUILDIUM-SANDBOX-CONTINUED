import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, GraduationCap, RotateCcw, X } from 'lucide-react';
import {
  PRACTICE_LESSONS,
  type PracticeLesson,
  type PracticeLessonModule,
} from '../../data/practiceLessons';
import { usePracticeStore } from '../../store/usePracticeStore';

interface LessonCatalogModalProps {
  onStartLesson: (lessonId: string) => void;
  onResumeLesson: (lessonId: string) => void;
}

const MODULE_TABS: Array<{ key: PracticeLessonModule; label: string }> = [
  { key: 'rentals', label: 'Rentals' },
  { key: 'leasing', label: 'Leasing & Files' },
  { key: 'maintenance-tasks', label: 'Maintenance & Tasks' },
  { key: 'communication-roles', label: 'Comm, Files & Roles' },
  { key: 'accounting', label: 'Accounting' },
  { key: 'reports', label: 'Reports' },
];

export const LessonCatalogModal: React.FC<LessonCatalogModalProps> = ({
  onStartLesson,
  onResumeLesson,
}) => {
  const catalogOpen = usePracticeStore((s) => s.catalogOpen);
  const closeCatalog = usePracticeStore((s) => s.closeCatalog);
  const activeLessonId = usePracticeStore((s) => s.activeLessonId);
  const currentStepIndex = usePracticeStore((s) => s.currentStepIndex);
  const completedLessonIds = usePracticeStore((s) => s.completedLessonIds);
  const completedStepIds = usePracticeStore((s) => s.completedStepIds);
  const resetPracticeProgress = usePracticeStore((s) => s.resetPracticeProgress);

  const [selectedTab, setSelectedTab] = useState<PracticeLessonModule>('rentals');

  if (!catalogOpen) return null;

  const lessonsInTab = PRACTICE_LESSONS.filter((l) => l.module === selectedTab);

  const getLessonState = (lesson: PracticeLesson) => {
    const totalSteps = lesson.steps.length;
    const isCompleted = completedLessonIds.includes(lesson.id);
    const completedStepsInLesson = lesson.steps.filter((s) =>
      completedStepIds.includes(s.id)
    ).length;

    const isActiveInProgress =
      activeLessonId === lesson.id && currentStepIndex < totalSteps;

    const stepProgress = isActiveInProgress
      ? Math.max(currentStepIndex, completedStepsInLesson)
      : completedStepsInLesson;

    const isInProgress = !isCompleted && (isActiveInProgress || completedStepsInLesson > 0);

    return {
      totalSteps,
      isCompleted,
      isInProgress,
      stepProgress,
    };
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          closeCatalog();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Practice Mode lessons"
        data-testid="practice.catalog.modal"
        className="flex max-h-[85vh] w-full max-w-[680px] flex-col overflow-hidden rounded-[6px] border border-[#dce1e6] bg-white shadow-[0_18px_48px_rgba(16,38,56,0.28)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e4e8ec] bg-[#14364d] px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="h-5 w-5 text-[#8fd49c]" />
            <div>
              <h2 className="text-[16px] font-semibold leading-tight">Practice Mode Lessons</h2>
              <p className="mt-0.5 text-[12px] text-[#bfd0de]">
                Step-by-step guided walkthroughs over the live Buildium sandbox
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close lesson catalog"
            onClick={closeCatalog}
            className="rounded-[4px] p-1 text-[#bfd0de] transition-colors hover:bg-[#1e4661] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Module tabs */}
        <div className="flex border-b border-[#dce1e6] bg-[#f7f9fa] px-6">
          {MODULE_TABS.map((tab) => {
            const active = selectedTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`practice.catalog.tab.${tab.key}`}
                onClick={() => setSelectedTab(tab.key)}
                className={`border-b-2 px-4 py-3 text-[13px] font-medium transition-colors ${
                  active
                    ? 'border-[#66b376] text-[#14364d]'
                    : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Lesson list */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {lessonsInTab.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-[#d4dbe1] bg-[#f9fbfc] px-6 py-12 text-center text-[13.5px] text-[#5c6873]">
              No lessons available yet.
            </div>
          ) : (
            <div className="space-y-3">
              {lessonsInTab.map((lesson, idx) => {
                const { totalSteps, isCompleted, isInProgress, stepProgress } =
                  getLessonState(lesson);

                const ctaLabel = isCompleted
                  ? 'Replay'
                  : isInProgress
                    ? 'Resume'
                    : 'Start';

                return (
                  <div
                    key={lesson.id}
                    data-testid={`practice.catalog.lesson.${lesson.id}`}
                    className="flex items-start justify-between gap-4 rounded-[5px] border border-[#dce1e6] bg-white p-4 transition-colors hover:border-[#b7c4cf]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                          Lesson {idx + 1}
                        </span>
                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#e9f6ec] px-2 py-0.5 text-[11px] font-semibold text-[#2d7a3f]">
                            <CheckCircle2 className="h-3 w-3" />
                            Completed ✓
                          </span>
                        ) : (
                          <span className="text-[11.5px] text-[#5c6873]">
                            {stepProgress} of {totalSteps} steps
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1 text-[14.5px] font-semibold text-[#22292f]">
                        {lesson.title}
                      </h3>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[#5c6873]">
                        {lesson.objective}
                      </p>
                    </div>

                    <div className="shrink-0 pt-1">
                      <button
                        type="button"
                        data-testid="practice.catalog.action.start-lesson"
                        onClick={() => {
                          if (isInProgress) {
                            onResumeLesson(lesson.id);
                          } else {
                            onStartLesson(lesson.id);
                          }
                        }}
                        className={`rounded-[4px] px-4 py-2 text-[13px] font-medium transition-colors ${
                          isCompleted
                            ? 'border border-[#cfd7de] bg-white text-[#22292f] hover:bg-[#f4f6f8]'
                            : 'bg-[#66b376] text-white hover:bg-[#56a366]'
                        }`}
                      >
                        {ctaLabel}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#e4e8ec] bg-[#f7f9fa] px-6 py-3">
          <span className="text-[12px] text-[#5c6873]">
            {completedLessonIds.length} of {PRACTICE_LESSONS.length} lessons completed
          </span>
          <button
            type="button"
            data-testid="practice.catalog.action.reset-progress"
            onClick={resetPracticeProgress}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#2974a6] hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset all progress</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
