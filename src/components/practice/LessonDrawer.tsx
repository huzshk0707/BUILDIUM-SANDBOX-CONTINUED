import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  HelpCircle,
  SkipForward,
  X,
} from 'lucide-react';
import { getLessonById, getNextLesson } from '../../data/practiceLessons';
import { usePracticeStore } from '../../store/usePracticeStore';
import { isRouteAllowedForLesson } from '../../utils/practiceValidator';

interface LessonDrawerProps {
  onStartLesson: (lessonId: string) => void;
  onReturnToRoute: (route: string) => void;
}

type DockSlot = 'bottom-right' | 'top-right' | 'bottom-inset';

function rectsOverlap(
  a: { left: number; right: number; top: number; bottom: number },
  b: { left: number; right: number; top: number; bottom: number },
  margin = 20
): boolean {
  return !(
    a.right + margin < b.left ||
    a.left - margin > b.right ||
    a.bottom + margin < b.top ||
    a.top - margin > b.bottom
  );
}

export const LessonDrawer: React.FC<LessonDrawerProps> = ({
  onStartLesson,
  onReturnToRoute,
}) => {
  const location = useLocation();
  const mode = usePracticeStore((s) => s.mode);
  const activeLessonId = usePracticeStore((s) => s.activeLessonId);
  const currentStepIndex = usePracticeStore((s) => s.currentStepIndex);
  const showMeActive = usePracticeStore((s) => s.showMeActive);
  const lastValidatorResult = usePracticeStore((s) => s.lastValidatorResult);
  const triggerShowMe = usePracticeStore((s) => s.triggerShowMe);
  const skipStep = usePracticeStore((s) => s.skipStep);
  const exitLesson = usePracticeStore((s) => s.exitLesson);
  const openCatalog = usePracticeStore((s) => s.openCatalog);

  const [hintExpandedStepId, setHintExpandedStepId] = useState<string | null>(null);
  const [dockSlot, setDockSlot] = useState<DockSlot>('bottom-right');
  const drawerRef = useRef<HTMLElement>(null);

  const lesson = getLessonById(activeLessonId);
  const totalSteps = lesson?.steps.length ?? 0;
  const isComplete = Boolean(lesson && currentStepIndex >= totalSteps);
  const activeStep = lesson && !isComplete ? lesson.steps[currentStepIndex] : undefined;

  useEffect(() => {
    if (mode !== 'practice' || !activeStep) {
      setDockSlot('bottom-right');
      return;
    }

    const chooseSafeSlot = () => {
      const target = document.querySelector(
        `[data-testid="${CSS.escape(activeStep.targetTestId)}"]`
      );
      if (!(target instanceof HTMLElement)) {
        setDockSlot('bottom-right');
        return;
      }

      const targetRect = target.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const drawerW = 340;
      const drawerH = drawerRef.current?.offsetHeight || 360;

      const bottomRightBox = {
        left: vw - 16 - drawerW,
        right: vw - 16,
        top: vh - 72 - drawerH,
        bottom: vh - 72,
      };
      if (!rectsOverlap(targetRect, bottomRightBox, 28)) {
        setDockSlot('bottom-right');
        return;
      }

      const topRightBox = {
        left: vw - 16 - drawerW,
        right: vw - 16,
        top: 64,
        bottom: 64 + drawerH,
      };
      if (!rectsOverlap(targetRect, topRightBox, 28)) {
        setDockSlot('top-right');
        return;
      }

      setDockSlot('bottom-inset');
    };

    const raf = window.requestAnimationFrame(chooseSafeSlot);
    const timer = window.setTimeout(chooseSafeSlot, 120);
    window.addEventListener('resize', chooseSafeSlot, { passive: true });
    window.addEventListener('scroll', chooseSafeSlot, { capture: true, passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener('resize', chooseSafeSlot);
      window.removeEventListener('scroll', chooseSafeSlot, true);
    };
  }, [mode, activeStep, location.pathname, location.search, hintExpandedStepId, lastValidatorResult]);

  if (mode !== 'practice' || !activeLessonId || !lesson) return null;

  const nextLesson = getNextLesson(lesson.id);
  const isOnAllowedRoute = isRouteAllowedForLesson(location.pathname, lesson);

  const progressPercent = isComplete
    ? 100
    : Math.round((currentStepIndex / totalSteps) * 100);

  const positionClass =
    dockSlot === 'top-right'
      ? 'top-[64px] right-4'
      : dockSlot === 'bottom-inset'
        ? 'bottom-[76px] left-[240px]'
        : 'bottom-[72px] right-4';

  return createPortal(
    <aside
      ref={drawerRef}
      aria-label="Practice Mode guide"
      data-testid="practice.drawer"
      className={`fixed z-[70] flex max-h-[calc(100vh-140px)] w-[340px] flex-col overflow-hidden rounded-[6px] border border-[#cfd7de] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.22)] transition-[top,bottom,left,right] duration-150 ${positionClass}`}
    >
      {/* Header */}
      <div className="bg-[#14364d] px-4 py-2.5 text-white">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold tracking-wider text-[#8fd49c] uppercase">
              Practice Guide
            </div>
            <h2 className="mt-0.5 text-[13.5px] font-semibold leading-snug text-white">
              {lesson.title}
            </h2>
          </div>
          <button
            type="button"
            data-testid="practice.drawer.action.exit-lesson"
            onClick={exitLesson}
            aria-label="Exit lesson"
            title="Exit lesson"
            className="shrink-0 rounded-[4px] p-1 text-[#bfd0de] transition-colors hover:bg-[#1e4661] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="mt-2">
          <div className="mb-1 flex items-center justify-between text-[11px] text-[#bfd0de]">
            <span>
              {isComplete
                ? `Completed ${totalSteps} of ${totalSteps} steps`
                : `Step ${currentStepIndex + 1} of ${totalSteps}`}
            </span>
            <span>{progressPercent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#26516e]">
            <div
              className="h-full rounded-full bg-[#66b376] transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {isComplete ? (
          <div className="space-y-3">
            <div className="rounded-[5px] border border-[#bfe3c7] bg-[#eef9f0] p-3.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[#246b34]">
                <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                <span>Lesson complete ✓</span>
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-[#2f4b36]">
                You completed every step of <strong>{lesson.title}</strong>. Your progress has been
                saved.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              {nextLesson && (
                <button
                  type="button"
                  data-testid="practice.drawer.action.next-lesson"
                  onClick={() => onStartLesson(nextLesson.id)}
                  className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#66b376] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#56a366]"
                >
                  <span>Next lesson</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                data-testid="practice.drawer.action.return-to-catalog"
                onClick={() => {
                  exitLesson();
                  openCatalog();
                }}
                className="w-full rounded-[4px] border border-[#cfd7de] bg-white px-4 py-1.5 text-[12.5px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
              >
                Return to catalog
              </button>
            </div>
          </div>
        ) : !isOnAllowedRoute ? (
          <div className="space-y-3">
            <div className="rounded-[5px] border border-[#eed290] bg-[#fdf8e7] p-3 text-[12.5px] text-[#6d4c0e]">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b7791f]" />
                <p className="leading-relaxed">
                  You&apos;re on a different screen. Return to{' '}
                  <span className="font-mono text-[11.5px] font-semibold">
                    {lesson.startingRoute}
                  </span>{' '}
                  to continue the lesson.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onReturnToRoute(lesson.startingRoute)}
              className="w-full rounded-[4px] bg-[#66b376] px-4 py-2 text-[12.5px] font-medium text-white transition-colors hover:bg-[#56a366]"
            >
              Return to lesson screen
            </button>
          </div>
        ) : activeStep ? (
          <div className="space-y-2.5">
            <div className="rounded-[5px] border border-[#e0e6eb] bg-[#f8fafb] p-3">
              <div className="text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                Current step
              </div>
              <h3
                data-testid="practice.drawer.step-title"
                className="mt-0.5 text-[14px] font-semibold text-[#22292f]"
              >
                {activeStep.title}
              </h3>
              <p
                data-testid="practice.drawer.step-instruction"
                className="mt-1 text-[12.5px] leading-relaxed text-[#394550]"
              >
                {activeStep.instruction}
              </p>

              {activeStep.expectedValue && (
                <div className="mt-2 rounded-[4px] border border-[#dce1e6] bg-white px-2.5 py-1 text-[11.5px] text-[#5c6873]">
                  Expected value:{' '}
                  <span className="font-semibold text-[#22292f]">{activeStep.expectedValue}</span>
                </div>
              )}
            </div>

            {lastValidatorResult === 'unmatched' && (
              <div className="rounded-[4px] border border-[#f1d1b5] bg-[#fff8f1] px-2.5 py-1.5 text-[11.5px] text-[#8a4b16]">
                That wasn&apos;t the target for this step. Interact with the green highlighted
                element or click <strong>Show me</strong>.
              </div>
            )}

            {activeStep.hint && (
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setHintExpandedStepId((prev) =>
                      prev === activeStep.id ? null : activeStep.id
                    )
                  }
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#2974a6] hover:underline"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>{hintExpandedStepId === activeStep.id ? 'Hide hint' : 'Need a hint?'}</span>
                </button>
                {hintExpandedStepId === activeStep.id && (
                  <p className="mt-1 rounded-[4px] border border-[#dce1e6] bg-[#f7f9fa] px-2.5 py-1.5 text-[11.5px] leading-relaxed text-[#4b5763]">
                    {activeStep.hint}
                  </p>
                )}
              </div>
            )}

            {/* Action buttons */}
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                data-testid="practice.drawer.action.show-me"
                onClick={triggerShowMe}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-[4px] px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  showMeActive
                    ? 'bg-[#255779] text-white'
                    : 'bg-[#14364d] text-white hover:bg-[#1e4661]'
                }`}
              >
                <Compass className="h-3.5 w-3.5 text-[#8fd49c]" />
                <span>Show me</span>
              </button>

              <button
                type="button"
                data-testid="practice.drawer.action.skip-step"
                onClick={skipStep}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-[4px] border border-[#cfd7de] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#22292f] transition-colors hover:bg-[#f4f6f8]"
              >
                <SkipForward className="h-3.5 w-3.5 text-[#5c6873]" />
                <span>Skip step</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Step objective footer */}
      {!isComplete && (
        <div className="border-t border-[#e4e8ec] bg-[#f7f9fa] px-3.5 py-2">
          <div className="flex items-center justify-between text-[11px] text-[#5c6873]">
            <span>Objective</span>
            <button
              type="button"
              onClick={exitLesson}
              className="font-medium text-[#2974a6] hover:underline"
            >
              Exit lesson
            </button>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-[#4b5763]">{lesson.objective}</p>
        </div>
      )}
    </aside>,
    document.body
  );
};
