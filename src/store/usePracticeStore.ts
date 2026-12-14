import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getLessonById } from '../data/practiceLessons';
import { applyPracticePreset } from '../data/practicePresets';
import { useAppStore } from './useAppStore';

export const PRACTICE_STORAGE_KEY = 'buildium-tutorial:practice-progress:v1';

export type PracticeMode = 'live' | 'practice';
export type ValidatorResult = 'idle' | 'matched' | 'unmatched';

export interface ValidatorLogEntry {
  timestamp: string;
  lessonId: string;
  stepIndex: number;
  stepId: string;
  expectedTargetTestId: string;
  expectedActionType: 'click' | 'input' | 'select';
  expectedValue?: string;
  eventType: string;
  actualTargetTestId: string | null;
  actualValue?: string;
  matched: boolean;
}

export interface PracticeStoreState {
  mode: PracticeMode;
  activeLessonId: string | null;
  currentStepIndex: number;
  completedLessonIds: string[];
  completedStepIds: string[];
  showMeActive: boolean;
  lastValidatorResult: ValidatorResult;
  catalogOpen: boolean;
  validatorLog: ValidatorLogEntry[];

  setMode: (mode: PracticeMode) => void;
  openCatalog: () => void;
  closeCatalog: () => void;
  startLesson: (lessonId: string) => void;
  resumeLesson: (lessonId: string) => void;
  advanceStep: () => void;
  skipStep: () => void;
  completeLesson: () => void;
  exitLesson: () => void;
  triggerShowMe: () => void;
  clearShowMe: () => void;
  setLastValidatorResult: (result: ValidatorResult) => void;
  appendValidatorLog: (entry: ValidatorLogEntry) => void;
  clearValidatorLog: () => void;
  resetPracticeProgress: () => void;
}

let showMeTimer: number | null = null;

function clearShowMeTimer() {
  if (showMeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(showMeTimer);
    showMeTimer = null;
  }
}

export const usePracticeStore = create<PracticeStoreState>()(
  persist(
    (set, get) => ({
      mode: 'live',
      activeLessonId: null,
      currentStepIndex: 0,
      completedLessonIds: [],
      completedStepIds: [],
      showMeActive: false,
      lastValidatorResult: 'idle',
      catalogOpen: false,
      validatorLog: [],

      setMode: (mode) => {
        clearShowMeTimer();
        if (mode === 'live') {
          if (useAppStore.getState().activeEnvironmentId === 'practice') {
            useAppStore.getState().switchEnvironment('live');
          }
          set({
            mode: 'live',
            catalogOpen: false,
            showMeActive: false,
          });
        } else {
          useAppStore.getState().switchEnvironment('practice');
          set({
            mode: 'practice',
            showMeActive: false,
          });
        }
      },

      openCatalog: () => set({ catalogOpen: true }),
      closeCatalog: () => set({ catalogOpen: false }),

      startLesson: (lessonId) => {
        const lesson = getLessonById(lessonId);
        if (!lesson) return;
        clearShowMeTimer();
        useAppStore.getState().switchEnvironment('practice');
        applyPracticePreset(lesson.preset);
        set({
          mode: 'practice',
          activeLessonId: lessonId,
          currentStepIndex: 0,
          showMeActive: false,
          lastValidatorResult: 'idle',
          catalogOpen: false,
        });
      },

      resumeLesson: (lessonId) => {
        const lesson = getLessonById(lessonId);
        if (!lesson) return;
        clearShowMeTimer();
        useAppStore.getState().switchEnvironment('practice');
        const state = get();
        let nextIndex = 0;
        if (
          state.activeLessonId === lessonId &&
          state.currentStepIndex < lesson.steps.length
        ) {
          nextIndex = state.currentStepIndex;
        } else {
          const firstIncomplete = lesson.steps.findIndex(
            (step) => !state.completedStepIds.includes(step.id)
          );
          nextIndex = firstIncomplete === -1 ? 0 : firstIncomplete;
        }
        set({
          mode: 'practice',
          activeLessonId: lessonId,
          currentStepIndex: nextIndex,
          showMeActive: false,
          lastValidatorResult: 'idle',
          catalogOpen: false,
        });
      },

      advanceStep: () => {
        const state = get();
        const lesson = getLessonById(state.activeLessonId);
        if (!lesson) return;
        const step = lesson.steps[state.currentStepIndex];
        if (!step) return;

        clearShowMeTimer();
        const nextCompletedStepIds = state.completedStepIds.includes(step.id)
          ? state.completedStepIds
          : [...state.completedStepIds, step.id];

        const nextStepIndex = state.currentStepIndex + 1;
        const isFinished = nextStepIndex >= lesson.steps.length;
        const nextCompletedLessonIds =
          isFinished && !state.completedLessonIds.includes(lesson.id)
            ? [...state.completedLessonIds, lesson.id]
            : state.completedLessonIds;

        set({
          currentStepIndex: nextStepIndex,
          completedStepIds: nextCompletedStepIds,
          completedLessonIds: nextCompletedLessonIds,
          showMeActive: false,
          lastValidatorResult: 'matched',
        });
      },

      skipStep: () => {
        const state = get();
        const lesson = getLessonById(state.activeLessonId);
        if (!lesson) return;
        const step = lesson.steps[state.currentStepIndex];
        if (!step) return;

        clearShowMeTimer();
        const nextCompletedStepIds = state.completedStepIds.includes(step.id)
          ? state.completedStepIds
          : [...state.completedStepIds, step.id];

        const nextStepIndex = state.currentStepIndex + 1;
        const isFinished = nextStepIndex >= lesson.steps.length;
        const nextCompletedLessonIds =
          isFinished && !state.completedLessonIds.includes(lesson.id)
            ? [...state.completedLessonIds, lesson.id]
            : state.completedLessonIds;

        set({
          currentStepIndex: nextStepIndex,
          completedStepIds: nextCompletedStepIds,
          completedLessonIds: nextCompletedLessonIds,
          showMeActive: false,
          lastValidatorResult: 'idle',
        });
      },

      completeLesson: () => {
        const state = get();
        const lesson = getLessonById(state.activeLessonId);
        if (!lesson) return;

        clearShowMeTimer();
        const nextCompletedLessonIds = state.completedLessonIds.includes(lesson.id)
          ? state.completedLessonIds
          : [...state.completedLessonIds, lesson.id];

        set({
          currentStepIndex: lesson.steps.length,
          completedLessonIds: nextCompletedLessonIds,
          showMeActive: false,
        });
      },

      exitLesson: () => {
        clearShowMeTimer();
        set({
          activeLessonId: null,
          currentStepIndex: 0,
          showMeActive: false,
          lastValidatorResult: 'idle',
        });
      },

      triggerShowMe: () => {
        clearShowMeTimer();
        set({ showMeActive: true });
        if (typeof window !== 'undefined') {
          showMeTimer = window.setTimeout(() => {
            showMeTimer = null;
            set({ showMeActive: false });
          }, 3000);
        }
      },

      clearShowMe: () => {
        clearShowMeTimer();
        set({ showMeActive: false });
      },

      setLastValidatorResult: (result) => set({ lastValidatorResult: result }),

      appendValidatorLog: (entry) =>
        set((state) => {
          const nextLog = [...state.validatorLog.slice(-199), entry];
          if (typeof window !== 'undefined') {
            (window as unknown as { __practiceValidatorLog?: ValidatorLogEntry[] }).__practiceValidatorLog =
              nextLog;
          }
          return { validatorLog: nextLog };
        }),

      clearValidatorLog: () => {
        if (typeof window !== 'undefined') {
          (window as unknown as { __practiceValidatorLog?: ValidatorLogEntry[] }).__practiceValidatorLog =
            [];
        }
        set({ validatorLog: [] });
      },

      resetPracticeProgress: () => {
        clearShowMeTimer();
        set({
          activeLessonId: null,
          currentStepIndex: 0,
          completedLessonIds: [],
          completedStepIds: [],
          showMeActive: false,
          lastValidatorResult: 'idle',
        });
      },
    }),
    {
      name: PRACTICE_STORAGE_KEY,
      partialize: (state) => ({
        mode: state.mode,
        activeLessonId: state.activeLessonId,
        currentStepIndex: state.currentStepIndex,
        completedLessonIds: state.completedLessonIds,
        completedStepIds: state.completedStepIds,
      }),
    }
  )
);
