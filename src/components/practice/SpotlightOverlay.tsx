import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { getLessonById } from '../../data/practiceLessons';
import { usePracticeStore } from '../../store/usePracticeStore';
import { isRouteAllowedForLesson } from '../../utils/practiceValidator';

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PADDING = 6;

function computePointerPlacement(rect: HighlightRect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  const distTop = rect.top;
  const distBottom = vh - (rect.top + rect.height);
  const distLeft = rect.left;
  const distRight = vw - (rect.left + rect.width);

  // Place pointer just outside the cutout pointing directly at the highlighted element
  const minHorizontal = Math.min(distLeft, distRight);
  const minVertical = Math.min(distTop, distBottom);

  if (minVertical <= minHorizontal) {
    if (distTop >= 72) {
      return {
        top: Math.max(12, rect.top - 58),
        left: Math.min(Math.max(16, centerX - 20), vw - 56),
        rotation: 180, // arrow points down toward element
      };
    }
    return {
      top: Math.min(vh - 56, rect.top + rect.height + 14),
      left: Math.min(Math.max(16, centerX - 20), vw - 56),
      rotation: 0, // arrow points up toward element
    };
  }

  if (distLeft >= 72) {
    return {
      top: Math.min(Math.max(16, centerY - 20), vh - 56),
      left: Math.max(12, rect.left - 58),
      rotation: 90, // arrow points right toward element
    };
  }

  return {
    top: Math.min(Math.max(16, centerY - 20), vh - 56),
    left: Math.min(vw - 56, rect.left + rect.width + 14),
    rotation: 270, // arrow points left toward element
  };
}

export const SpotlightOverlay: React.FC = () => {
  const location = useLocation();
  const mode = usePracticeStore((s) => s.mode);
  const activeLessonId = usePracticeStore((s) => s.activeLessonId);
  const currentStepIndex = usePracticeStore((s) => s.currentStepIndex);
  const showMeActive = usePracticeStore((s) => s.showMeActive);
  const catalogOpen = usePracticeStore((s) => s.catalogOpen);

  const [rect, setRect] = useState<HighlightRect | null>(null);
  const [missingTarget, setMissingTarget] = useState(false);

  const warnedRef = useRef<string | null>(null);
  const flyoutTriggeredRef = useRef<string | null>(null);

  const lesson = getLessonById(activeLessonId);
  const activeStep =
    lesson && currentStepIndex < lesson.steps.length
      ? lesson.steps[currentStepIndex]
      : undefined;
  const isOnAllowedRoute = lesson
    ? isRouteAllowedForLesson(location.pathname, lesson)
    : false;

  const shouldShow = Boolean(
    mode === 'practice' &&
      lesson &&
      activeStep &&
      !catalogOpen &&
      isOnAllowedRoute
  );

  useEffect(() => {
    if (!shouldShow || !activeStep) {
      setRect(null);
      setMissingTarget(false);
      return;
    }

    const targetTestId = activeStep.targetTestId;
    warnedRef.current = null;
    flyoutTriggeredRef.current = null;
    setMissingTarget(false);

    let rafId: number | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let observedEl: Element | null = null;
    let missingTimer: number | null = null;

    const findTarget = (): HTMLElement | null => {
      const el = document.querySelector(`[data-testid="${CSS.escape(targetTestId)}"]`);
      return el instanceof HTMLElement ? el : null;
    };

    const ensureFlyoutOpenIfNeeded = () => {
      if (targetTestId.startsWith('nav.flyout.rentals.')) {
        const flyoutItem = findTarget();
        if (!flyoutItem && flyoutTriggeredRef.current !== targetTestId) {
          const rentalsNav = document.querySelector('[data-testid="nav.sidebar.rentals"]');
          if (rentalsNav instanceof HTMLElement) {
            flyoutTriggeredRef.current = targetTestId;
            rentalsNav.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          }
        }
      }
    };

    const updateRect = () => {
      const el = findTarget();
      if (!el) {
        setRect(null);
        ensureFlyoutOpenIfNeeded();
        return;
      }

      if (missingTimer !== null) {
        window.clearTimeout(missingTimer);
        missingTimer = null;
      }
      setMissingTarget(false);

      if (observedEl !== el) {
        resizeObserver?.disconnect();
        resizeObserver = new ResizeObserver(() => {
          scheduleMeasure();
        });
        resizeObserver.observe(el);
        observedEl = el;
      }

      const domRect = el.getBoundingClientRect();
      if (domRect.width === 0 && domRect.height === 0) {
        setRect(null);
        return;
      }

      setRect({
        top: Math.max(0, domRect.top - PADDING),
        left: Math.max(0, domRect.left - PADDING),
        width: domRect.width + PADDING * 2,
        height: domRect.height + PADDING * 2,
      });
    };

    const scheduleMeasure = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateRect();
      });
    };

    // Initial check & gentle scroll-into-view if needed
    ensureFlyoutOpenIfNeeded();
    const initialEl = findTarget();
    if (initialEl) {
      const r = initialEl.getBoundingClientRect();
      if (r.top < 40 || r.bottom > window.innerHeight - 40) {
        initialEl.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' });
      }
    }
    updateRect();

    // 500ms missing-element fallback
    missingTimer = window.setTimeout(() => {
      if (!findTarget()) {
        setMissingTarget(true);
        if (warnedRef.current !== targetTestId) {
          warnedRef.current = targetTestId;
          console.warn(
            `[PracticeMode] Spotlight target "${targetTestId}" not found after 500ms.`
          );
        }
      }
    }, 500);

    const mutationObserver = new MutationObserver(() => {
      scheduleMeasure();
    });
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'data-testid'],
    });

    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('scroll', scheduleMeasure, { capture: true, passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (missingTimer !== null) window.clearTimeout(missingTimer);
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [shouldShow, activeStep, location.pathname, location.search]);

  if (!shouldShow) return null;

  const pointerPlacement = rect && showMeActive ? computePointerPlacement(rect) : null;

  return createPortal(
    <div
      data-testid="practice.spotlight"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      {rect ? (
        <div
          data-testid="practice.spotlight.ring"
          className={`pointer-events-none fixed rounded-[6px] transition-all duration-150 ${
            showMeActive ? 'practice-spotlight-ring-intense' : 'practice-spotlight-ring'
          }`}
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }}
        />
      ) : missingTarget ? (
        <div className="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 rounded-full border border-[#2a4f69] bg-[#14364d]/95 px-4 py-2 text-[12.5px] font-medium text-white shadow-lg">
          Looking for the next element…
        </div>
      ) : null}

      {pointerPlacement && (
        <div
          data-testid="practice.spotlight.pointer"
          className="pointer-events-none fixed z-[61] practice-pointer-bounce"
          style={{
            top: `${pointerPlacement.top}px`,
            left: `${pointerPlacement.left}px`,
          }}
        >
          <svg
            width="42"
            height="42"
            viewBox="0 0 42 42"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ transform: `rotate(${pointerPlacement.rotation}deg)` }}
            className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          >
            <circle cx="21" cy="21" r="19" fill="#66b376" stroke="#ffffff" strokeWidth="2.5" />
            <path
              d="M21 11L13 21H18.5V31H23.5V21H29L21 11Z"
              fill="#ffffff"
            />
          </svg>
        </div>
      )}
    </div>,
    document.body
  );
};
