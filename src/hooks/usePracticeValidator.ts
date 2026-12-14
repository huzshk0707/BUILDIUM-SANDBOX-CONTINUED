import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { getLessonById } from '../data/practiceLessons';
import { usePracticeStore } from '../store/usePracticeStore';
import {
  doesInputValueMatch,
  doesSelectValueMatch,
  isRouteAllowedForLesson,
} from '../utils/practiceValidator';

function findNearestTestIdElement(node: EventTarget | null): HTMLElement | null {
  if (!(node instanceof Element)) return null;
  const el = node.closest('[data-testid]');
  return el instanceof HTMLElement ? el : null;
}

function isInsidePracticeChrome(node: EventTarget | null): boolean {
  if (!(node instanceof Element)) return false;
  return Boolean(node.closest('[data-testid^="practice."]'));
}

function getTargetElementByTestId(testId: string): HTMLElement | null {
  const el = document.querySelector(`[data-testid="${CSS.escape(testId)}"]`);
  return el instanceof HTMLElement ? el : null;
}

/**
 * Passive document-level event listener that validates user actions against
 * the active Practice Mode step without ever calling preventDefault() or stopPropagation().
 */
export function usePracticeValidator(): void {
  const location = useLocation();
  const mode = usePracticeStore((s) => s.mode);
  const activeLessonId = usePracticeStore((s) => s.activeLessonId);
  const currentStepIndex = usePracticeStore((s) => s.currentStepIndex);

  useEffect(() => {
    if (mode !== 'practice' || !activeLessonId) return;

    const lesson = getLessonById(activeLessonId);
    if (!lesson) return;
    const step = lesson.steps[currentStepIndex];
    if (!step) return;

    if (!isRouteAllowedForLesson(location.pathname, lesson)) return;

    const recordAndProcess = (
      eventType: string,
      actualTargetTestId: string | null,
      matched: boolean,
      actualValue?: string
    ) => {
      const store = usePracticeStore.getState();
      store.appendValidatorLog({
        timestamp: new Date().toISOString(),
        lessonId: lesson.id,
        stepIndex: currentStepIndex,
        stepId: step.id,
        expectedTargetTestId: step.targetTestId,
        expectedActionType: step.actionType,
        expectedValue: step.expectedValue,
        eventType,
        actualTargetTestId,
        actualValue,
        matched,
      });

      if (matched) {
        // Defer advancing to the next microtask so the underlying Buildium click/input completes untouched
        queueMicrotask(() => {
          const latest = usePracticeStore.getState();
          if (
            latest.mode === 'practice' &&
            latest.activeLessonId === lesson.id &&
            latest.currentStepIndex === currentStepIndex
          ) {
            latest.advanceStep();
          }
        });
      } else {
        store.setLastValidatorResult('unmatched');
      }
    };

    const handleClick = (e: MouseEvent) => {
      if (isInsidePracticeChrome(e.target)) return;

      const targetEl = e.target instanceof Element ? e.target : null;
      const nearestTestIdEl = findNearestTestIdElement(targetEl);
      const actualTestId = nearestTestIdEl?.getAttribute('data-testid') ?? null;

      if (step.actionType === 'click') {
        const expectedEl = targetEl?.closest(`[data-testid="${CSS.escape(step.targetTestId)}"]`);
        const matched = Boolean(expectedEl);
        recordAndProcess(
          'click',
          matched ? step.targetTestId : actualTestId,
          matched
        );
        return;
      }

      if (step.actionType === 'select' && targetEl) {
        // Custom SelectDropdown option click inside the container holding targetTestId
        const optionEl = targetEl.closest('[role="option"]');
        if (optionEl) {
          const selectTrigger = getTargetElementByTestId(step.targetTestId);
          const dropdownContainer = selectTrigger?.parentElement;
          if (dropdownContainer && dropdownContainer.contains(optionEl)) {
            const optionText = optionEl.textContent?.trim() ?? '';
            const matched = doesSelectValueMatch(optionText, step.expectedValue);
            recordAndProcess('select', step.targetTestId, matched, optionText);
            return;
          }
        }
      }
    };

    const handleInput = (e: Event) => {
      if (isInsidePracticeChrome(e.target)) return;
      if (step.actionType !== 'input') return;

      const targetEl = e.target instanceof Element ? e.target : null;
      const matchedTarget = targetEl?.closest(`[data-testid="${CSS.escape(step.targetTestId)}"]`);
      const nearestTestId = findNearestTestIdElement(targetEl)?.getAttribute('data-testid') ?? null;

      const inputValue =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
          ? e.target.value
          : '';

      if (!matchedTarget) {
        recordAndProcess('input', nearestTestId, false, inputValue);
        return;
      }

      const matched = doesInputValueMatch(inputValue, step.expectedValue);
      recordAndProcess('input', step.targetTestId, matched, inputValue);
    };

    const handleChange = (e: Event) => {
      if (isInsidePracticeChrome(e.target)) return;
      if (step.actionType !== 'select') return;

      const targetEl = e.target instanceof Element ? e.target : null;
      const matchedTarget = targetEl?.closest(`[data-testid="${CSS.escape(step.targetTestId)}"]`);
      const nearestTestId = findNearestTestIdElement(targetEl)?.getAttribute('data-testid') ?? null;

      let selectedText = '';
      if (e.target instanceof HTMLSelectElement) {
        const selectedOpt = e.target.options[e.target.selectedIndex];
        selectedText = selectedOpt?.text ?? e.target.value;
      } else if (e.target instanceof HTMLInputElement) {
        selectedText = e.target.value;
      }

      if (!matchedTarget) {
        recordAndProcess('select', nearestTestId, false, selectedText);
        return;
      }

      const matched = doesSelectValueMatch(selectedText, step.expectedValue);
      recordAndProcess('select', step.targetTestId, matched, selectedText);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (isInsidePracticeChrome(e.target)) return;

      const targetEl = e.target instanceof Element ? e.target : null;
      const matchedTarget = targetEl?.closest(`[data-testid="${CSS.escape(step.targetTestId)}"]`);
      if (!matchedTarget) return;

      if (step.actionType === 'input') {
        const inputValue =
          e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
            ? e.target.value
            : '';
        const matched = doesInputValueMatch(inputValue, step.expectedValue);
        recordAndProcess('input', step.targetTestId, matched, inputValue);
      } else if (step.actionType === 'select') {
        const currentText = matchedTarget.textContent?.trim() ?? '';
        const matched = doesSelectValueMatch(currentText, step.expectedValue);
        recordAndProcess('select', step.targetTestId, matched, currentText);
      }
    };

    document.addEventListener('click', handleClick, { capture: true, passive: true });
    document.addEventListener('input', handleInput, { capture: true, passive: true });
    document.addEventListener('change', handleChange, { capture: true, passive: true });
    document.addEventListener('keydown', handleKeyDown, { capture: true, passive: true });

    return () => {
      document.removeEventListener('click', handleClick, true);
      document.removeEventListener('input', handleInput, true);
      document.removeEventListener('change', handleChange, true);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [mode, activeLessonId, currentStepIndex, location.pathname]);
}
