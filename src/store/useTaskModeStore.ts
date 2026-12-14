import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  TaskArtifactRecord,
  TaskAttemptRecord,
  TaskSubmissionRecord,
} from '../types/taskMode';
import { getTaskBriefById } from '../data/taskBankIndex';
import { createTaskAttemptEnvironmentId } from '../utils/sandboxEnvironments';
import {
  clearArtifactNamespace,
  saveVerifiedBinaryFile,
} from '../utils/documentBlobStore';
import {
  EXP01_TASK_ID,
  EXP01_TASK_VERSION,
  buildExp01Scenario,
  computeCanonicalScenarioHash,
} from '../taskMode/scenarios/exp01Scenario';
import { gradeExp01Attempt } from '../taskMode/graders/exp01Grader';
import { useAppStore } from './useAppStore';
import { usePracticeStore } from './usePracticeStore';

export const TASK_MODE_STORAGE_KEY = 'buildium-tutorial:task-mode:v1';

export interface SubmitAttemptInput {
  attemptId: string;
  replyText: string;
  selectedArtifactIds: string[];
  instructorReviewRequested?: boolean;
}

export interface TaskModeStoreState {
  learnerAlias: string;
  activeAttemptId: string | null;
  drawerOpen: boolean;
  drawerTab: 'brief' | 'submit';
  lastCaptureNotice: string | null;
  attempts: TaskAttemptRecord[];

  setLearnerAlias: (alias: string) => void;
  setDrawerOpen: (open: boolean, tab?: 'brief' | 'submit') => void;
  setDrawerTab: (tab: 'brief' | 'submit') => void;
  clearCaptureNotice: () => void;

  /**
   * Starts a brand-new isolated attempt for an executable task (EXP-01 in Phase 8A).
   * Preserves all previous attempt records in history and never mutates Live, Practice, or Portfolio 2026.
   */
  startNewAttempt: (taskId: string) => Promise<{ ok: boolean; attempt?: TaskAttemptRecord; error?: string }>;

  /**
   * Resumes an existing attempt by switching useAppStore into that attempt's isolated namespace.
   */
  resumeAttempt: (attemptId: string) => { ok: boolean; error?: string };

  /**
   * Exits active Task Mode context back to Live Mode while keeping the attempt resumable in history.
   */
  exitToLiveMode: () => void;

  /**
   * Reveals an optional hint on an active attempt and records assisted usage.
   */
  revealHint: (attemptId: string, hintId: string) => void;

  /**
   * Captures a generated report PDF (or manually uploaded PDF) into the active attempt's isolated IndexedDB namespace.
   */
  captureArtifactForActiveAttempt: (input: {
    kind: 'report-pdf' | 'uploaded-pdf';
    fileName: string;
    mimeType: string;
    bytes: Uint8Array;
    reportName?: string;
    reportFilters?: Array<{ label: string; value: string }>;
  }) => Promise<{ ok: boolean; artifact?: TaskArtifactRecord; error?: string }>;

  /**
   * Grades the active attempt using actual accounting state delta, verified attachment bytes,
   * and independent PDF content parsing. Preserves submission history on every submission.
   */
  submitAttempt: (
    input: SubmitAttemptInput
  ) => Promise<{ ok: boolean; submission?: TaskSubmissionRecord; error?: string }>;

  /**
   * Clears Task Mode history & attempt namespaces only (never touches Live, Practice, or Portfolio 2026).
   */
  clearAllTaskModeData: () => Promise<void>;
}

function nowIso(): string {
  return new Date().toISOString();
}

export const useTaskModeStore = create<TaskModeStoreState>()(
  persist(
    (set, get) => ({
      learnerAlias: 'Fiza (Training)',
      activeAttemptId: null,
      drawerOpen: false,
      drawerTab: 'brief',
      lastCaptureNotice: null,
      attempts: [],

      setLearnerAlias: (alias) =>
        set({ learnerAlias: alias.trim() || 'Fiza (Training)' }),

      setDrawerOpen: (open, tab) =>
        set((state) => ({
          drawerOpen: open,
          drawerTab: tab ?? state.drawerTab,
        })),

      setDrawerTab: (tab) => set({ drawerTab: tab }),

      clearCaptureNotice: () => set({ lastCaptureNotice: null }),

      startNewAttempt: async (taskId) => {
        const brief = getTaskBriefById(taskId);
        if (!brief) {
          return { ok: false, error: `Unknown task ID "${taskId}".` };
        }
        if (brief.readiness !== 'executable' || taskId !== EXP01_TASK_ID) {
          return {
            ok: false,
            error: `Assignment ${taskId} is planned for ${brief.plannedMilestone} and is not yet executable in Phase 8A.`,
          };
        }

        const existingForTask = get().attempts.filter((a) => a.taskId === taskId);
        const attemptNumber =
          existingForTask.reduce((max, a) => Math.max(max, a.attemptNumber), 0) + 1;
        const stamp = Date.now().toString(36);
        const rand = Math.random().toString(36).slice(2, 6);
        const attemptId = `${taskId.toLowerCase()}-att-${attemptNumber}-${stamp}-${rand}`;
        const namespace = createTaskAttemptEnvironmentId(attemptId);

        const scenario = buildExp01Scenario();
        const initialStateHash = await computeCanonicalScenarioHash(
          scenario.seedData,
          scenario.scenarioContext
        );

        // Ensure Practice Mode overlay is closed so guided spotlight doesn't interfere with Task Mode
        if (usePracticeStore.getState().mode === 'practice') {
          usePracticeStore.getState().exitLesson();
          usePracticeStore.setState({ mode: 'live', catalogOpen: false, showMeActive: false });
        }

        // Initialize isolated attempt environment in useAppStore (persisting outgoing Live/Practice/Portfolio safely)
        useAppStore
          .getState()
          .initializeTaskAttemptEnvironment(namespace, scenario.seedData, scenario.scenarioContext);

        const timestamp = nowIso();
        const newAttempt: TaskAttemptRecord = {
          id: attemptId,
          attemptNumber,
          learnerAlias: get().learnerAlias,
          taskId,
          taskVersion: EXP01_TASK_VERSION,
          scenarioId: scenario.scenarioId,
          scenarioVersion: scenario.scenarioVersion,
          namespace,
          initialStateHash,
          status: 'in_progress',
          startedAt: timestamp,
          updatedAt: timestamp,
          submittedAt: null,
          hintsUsed: 0,
          revealedHintIds: [],
          generatedArtifacts: [],
          submissions: [],
        };

        set((state) => ({
          activeAttemptId: attemptId,
          drawerOpen: true,
          drawerTab: 'brief',
          lastCaptureNotice: null,
          attempts: [newAttempt, ...state.attempts],
        }));

        return { ok: true, attempt: newAttempt };
      },

      resumeAttempt: (attemptId) => {
        const attempt = get().attempts.find((a) => a.id === attemptId);
        if (!attempt) {
          return { ok: false, error: `Attempt "${attemptId}" not found.` };
        }
        if (usePracticeStore.getState().mode === 'practice') {
          usePracticeStore.getState().exitLesson();
          usePracticeStore.setState({ mode: 'live', catalogOpen: false, showMeActive: false });
        }
        useAppStore.getState().switchEnvironment(attempt.namespace);
        set({
          activeAttemptId: attempt.id,
          lastCaptureNotice: null,
        });
        return { ok: true };
      },

      exitToLiveMode: () => {
        useAppStore.getState().switchEnvironment('live');
        set({
          drawerOpen: false,
          lastCaptureNotice: null,
        });
      },

      revealHint: (attemptId, hintId) => {
        set((state) => ({
          attempts: state.attempts.map((att) => {
            if (att.id !== attemptId) return att;
            if (att.revealedHintIds.includes(hintId)) return att;
            const nextRevealed = [...att.revealedHintIds, hintId];
            return {
              ...att,
              revealedHintIds: nextRevealed,
              hintsUsed: nextRevealed.length,
              updatedAt: nowIso(),
            };
          }),
        }));
      },

      captureArtifactForActiveAttempt: async (input) => {
        const state = get();
        const appEnvId = useAppStore.getState().activeEnvironmentId;
        const activeAttempt = state.attempts.find(
          (a) => a.id === state.activeAttemptId && a.namespace === appEnvId
        );
        if (!activeAttempt) {
          return {
            ok: false,
            error: 'No active Task Mode attempt matches the current workspace environment.',
          };
        }

        const stamp = Date.now();
        const rand = Math.random().toString(36).slice(2, 6);
        const id = `task-art-${stamp}-${rand}`;
        const artifactId = `artifact-task-${activeAttempt.id}-${stamp}-${rand}`;

        const persisted = await saveVerifiedBinaryFile(
          artifactId,
          input.bytes,
          activeAttempt.namespace
        );

        const record: TaskArtifactRecord = {
          id,
          artifactId: persisted.artifactId,
          namespace: activeAttempt.namespace,
          kind: input.kind,
          fileName: input.fileName,
          mimeType: input.mimeType,
          sizeBytes: persisted.sizeBytes,
          sha256: persisted.sha256,
          createdAt: nowIso(),
          reportName: input.reportName,
          reportFilters: input.reportFilters,
        };

        set((curr) => ({
          lastCaptureNotice: `Captured "${record.fileName}" for ${activeAttempt.taskId} (SHA-256 ${record.sha256.slice(0, 12)}…)`,
          attempts: curr.attempts.map((att) =>
            att.id === activeAttempt.id
              ? {
                  ...att,
                  updatedAt: nowIso(),
                  generatedArtifacts: [...att.generatedArtifacts, record],
                }
              : att
          ),
        }));

        return { ok: true, artifact: record };
      },

      submitAttempt: async ({
        attemptId,
        replyText,
        selectedArtifactIds,
        instructorReviewRequested = false,
      }) => {
        const state = get();
        const attempt = state.attempts.find((a) => a.id === attemptId);
        if (!attempt) {
          return { ok: false, error: `Attempt "${attemptId}" not found.` };
        }
        if (attempt.taskId !== EXP01_TASK_ID) {
          return {
            ok: false,
            error: `Grader for ${attempt.taskId} is not yet implemented in Phase 8A.`,
          };
        }

        // Ensure the app store is pointed at this attempt's isolated namespace before inspecting state
        if (useAppStore.getState().activeEnvironmentId !== attempt.namespace) {
          useAppStore.getState().switchEnvironment(attempt.namespace);
        }

        const currentApp = useAppStore.getState();
        const initialScenario = buildExp01Scenario();

        const selectedArtifacts = attempt.generatedArtifacts.filter((art) =>
          selectedArtifactIds.includes(art.id)
        );

        const grade = await gradeExp01Attempt({
          namespace: attempt.namespace,
          initialState: initialScenario.seedData,
          currentState: currentApp,
          submittedArtifacts: selectedArtifacts,
          replyText,
          hintsUsed: attempt.hintsUsed,
        });

        const submittedAt = nowIso();
        const submission: TaskSubmissionRecord = {
          id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          submittedAt,
          replyText: replyText.trim(),
          selectedArtifactIds: [...selectedArtifactIds],
          hintsUsedAtSubmission: attempt.hintsUsed,
          instructorReviewRequested,
          outcome: grade.outcome,
          summaryFeedback: grade.summaryFeedback,
          checks: grade.checks,
        };

        set((curr) => ({
          attempts: curr.attempts.map((att) =>
            att.id === attempt.id
              ? {
                  ...att,
                  status: grade.outcome,
                  submittedAt,
                  updatedAt: submittedAt,
                  submissions: [...att.submissions, submission],
                }
              : att
          ),
        }));

        return { ok: true, submission };
      },

      clearAllTaskModeData: async () => {
        const attempts = get().attempts;
        const activeEnv = useAppStore.getState().activeEnvironmentId;
        if (activeEnv.startsWith('task-attempt:')) {
          useAppStore.getState().switchEnvironment('live');
        }
        for (const att of attempts) {
          try {
            await clearArtifactNamespace(att.namespace);
            if (typeof window !== 'undefined' && window.localStorage) {
              window.localStorage.removeItem(`buildium-tutorial:env:${att.namespace}:v1`);
            }
          } catch {
            // Continue clearing remaining attempt namespaces
          }
        }
        set({
          activeAttemptId: null,
          drawerOpen: false,
          lastCaptureNotice: null,
          attempts: [],
        });
      },
    }),
    {
      name: TASK_MODE_STORAGE_KEY,
      partialize: (state) => ({
        learnerAlias: state.learnerAlias,
        activeAttemptId: state.activeAttemptId,
        attempts: state.attempts,
      }),
    }
  )
);
