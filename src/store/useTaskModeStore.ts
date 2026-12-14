import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SeedData } from '../types/domain';
import type {
  PaymentProposalEvidence,
  TaskActionEvidenceRecord,
  TaskActionEvidenceType,
  TaskArtifactProvenance,
  TaskArtifactRecord,
  TaskAttemptRecord,
  TaskStructuredResponse,
  TaskSubmissionRecord,
} from '../types/taskMode';
import { getTaskBriefById } from '../data/taskBankIndex';
import { createTaskAttemptEnvironmentId } from '../utils/sandboxEnvironments';
import {
  clearArtifactNamespace,
  deleteArtifactBytes,
  saveVerifiedBinaryFile,
} from '../utils/documentBlobStore';
import { computeCanonicalScenarioHash } from '../taskMode/scenarios/exp01Scenario';
import { computeAccountingStateDigest } from '../taskMode/engine/stateDelta';
import { getExecutableTaskRegistration } from '../taskMode/engine/taskRegistry';
import { analyzeTaskPriorAssistance } from '../taskMode/progressAnalytics';
import { ensureTaskRegistryInitialized } from '../taskMode/registerAllTasks';
import { subscribeTaskActionEvidence } from '../taskMode/engine/actionEvidenceBus';
import { useAppStore } from './useAppStore';
import { usePracticeStore } from './usePracticeStore';

export const TASK_MODE_STORAGE_KEY = 'buildium-tutorial:task-mode:v1';

// Guarantee registry is initialized before any store action executes
ensureTaskRegistryInitialized();

export interface SubmitAttemptInput {
  attemptId: string;
  replyText: string;
  selectedArtifactIds: string[];
  structuredResponse?: TaskStructuredResponse;
  instructorReviewRequested?: boolean;
}

export interface CaptureArtifactInput {
  kind: 'report-pdf' | 'uploaded-pdf';
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  reportName?: string;
  reportFilters?: Array<{ label: string; value: string }>;
  generatedAt?: string;
  /** Optional operation-start guards preventing cross-attempt attribution across env switches */
  expectedAttemptId?: string;
  expectedNamespace?: string;
  expectedEnvironmentSwitchToken?: number;
}

export interface ClearTaskModeResult {
  ok: boolean;
  failedNamespaces: string[];
  error?: string;
}

export interface TaskModeStoreState {
  learnerAlias: string;
  activeAttemptId: string | null;
  drawerOpen: boolean;
  drawerTab: 'brief' | 'submit';
  lastCaptureNotice: string | null;
  lastError: string | null;
  isStartingAttempt: boolean;
  submittingAttemptId: string | null;
  attempts: TaskAttemptRecord[];

  setLearnerAlias: (alias: string) => void;
  setDrawerOpen: (open: boolean, tab?: 'brief' | 'submit') => void;
  setDrawerTab: (tab: 'brief' | 'submit') => void;
  clearCaptureNotice: () => void;
  clearError: () => void;

  /**
   * Starts a brand-new isolated attempt for any registered executable task.
   * Guarded against rapid double-click duplicate creation and stale environment switches.
   */
  startNewAttempt: (
    taskId: string
  ) => Promise<{ ok: boolean; attempt?: TaskAttemptRecord; error?: string }>;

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
   * Records attempt-scoped action evidence (e.g. bill payment, owner sharing, receipt posting).
   * Note: Client-side event logging is an educational assessment aid, not tamper-proof security.
   */
  recordActionEvidence: (input: {
    actionType: TaskActionEvidenceType;
    summary: string;
    entityIds: string[];
  }) => void;

  /**
   * Captures attempt-scoped payment preparation evidence from the Pay Bills by Check UI
   * without releasing any payment or creating a bank transaction (used by AP-04).
   */
  capturePaymentProposalEvidence: (
    proposal: Omit<PaymentProposalEvidence, 'id' | 'capturedAt' | 'namespace' | 'attemptId'>
  ) => { ok: boolean; proposal?: PaymentProposalEvidence; error?: string };

  /**
   * Captures a generated report PDF (or manually uploaded PDF) into the active attempt's isolated
   * IndexedDB namespace with full provenance and environment-switch token verification.
   */
  captureArtifactForActiveAttempt: (
    input: CaptureArtifactInput
  ) => Promise<{ ok: boolean; artifact?: TaskArtifactRecord; error?: string }>;

  /**
   * Grades the attempt using its registered versioned scenario definition, verified initial-state hash,
   * frozen accounting state snapshot, all selected artifacts, structured responses, and action evidence.
   * Persists an immutable TaskSubmissionRecord so subsequent workspace edits never alter past results.
   */
  submitAttempt: (
    input: SubmitAttemptInput
  ) => Promise<{ ok: boolean; submission?: TaskSubmissionRecord; error?: string }>;

  /**
   * Clears Task Mode history & attempt namespaces only (never touches Live, Practice, or Portfolio 2026).
   * Does not silently erase attempt history if namespace cleanup fails.
   */
  clearAllTaskModeData: () => Promise<ClearTaskModeResult>;
}

function nowIso(): string {
  return new Date().toISOString();
}

function extractSeedDataSnapshot(appState: ReturnType<typeof useAppStore.getState>): SeedData {
  return structuredClone({
    properties: appState.properties,
    rentalOwners: appState.rentalOwners,
    units: appState.units,
    tenants: appState.tenants,
    leases: appState.leases,
    undepositedPayments: appState.undepositedPayments,
    bankAccounts: appState.bankAccounts,
    bankTransactions: appState.bankTransactions,
    bankDeposits: appState.bankDeposits,
    reconciliations: appState.reconciliations,
    vendors: appState.vendors,
    vendorBills: appState.vendorBills,
    cashFlowRecords: appState.cashFlowRecords,
    reportCatalog: appState.reportCatalog,
    propertyGroups: appState.propertyGroups,
    batchedReports: appState.batchedReports,
    sharedOwnerFiles: appState.sharedOwnerFiles,
    reportSettings: appState.reportSettings,
    propertyNotes: appState.propertyNotes,
    propertyFiles: appState.propertyFiles,
    prospects: appState.prospects,
    propertyRequests: appState.propertyRequests,
    applicants: appState.applicants,
    renewalOffers: appState.renewalOffers,
    moveOutRecords: appState.moveOutRecords,
    vacancyComments: appState.vacancyComments,
    staffMembers: appState.staffMembers,
    staffRoles: appState.staffRoles,
    tasks: appState.tasks,
    workOrders: appState.workOrders,
    projects: appState.projects,
    taskProjectLinks: appState.taskProjectLinks,
    calendarEvents: appState.calendarEvents,
    emailDrafts: appState.emailDrafts,
    announcements: appState.announcements,
    residentCenterContacts: appState.residentCenterContacts,
    paymentCouponFixtures: appState.paymentCouponFixtures,
    configurationObservations: appState.configurationObservations,
  });
}

// Module-level synchronous locks to block concurrent rapid double-clicks / double-submits
let startAttemptLock = false;
const submittingAttemptLocks = new Set<string>();
let operationSeq = 0;

export const useTaskModeStore = create<TaskModeStoreState>()(
  persist(
    (set, get) => ({
      learnerAlias: 'Fiza (Training)',
      activeAttemptId: null,
      drawerOpen: false,
      drawerTab: 'brief',
      lastCaptureNotice: null,
      lastError: null,
      isStartingAttempt: false,
      submittingAttemptId: null,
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

      clearError: () => set({ lastError: null }),

      startNewAttempt: async (taskId) => {
        ensureTaskRegistryInitialized();

        if (startAttemptLock || get().isStartingAttempt) {
          return {
            ok: false,
            error: 'An attempt is already being initialized. Please wait a moment.',
          };
        }

        const brief = getTaskBriefById(taskId);
        if (!brief) {
          return { ok: false, error: `Unknown task ID "${taskId}".` };
        }

        const registration = getExecutableTaskRegistration(taskId);
        if (brief.readiness !== 'executable' || !registration) {
          return {
            ok: false,
            error: `Assignment ${taskId} is planned for ${brief.plannedMilestone} and is not yet executable.`,
          };
        }

        startAttemptLock = true;
        const startEnvToken = useAppStore.getState().environmentSwitchToken;
        set({ isStartingAttempt: true, lastError: null });

        try {
          const scenario = registration.buildScenario();
          const initialStateHash = await computeCanonicalScenarioHash(
            scenario.seedData,
            scenario.scenarioContext
          );

          // Guard against environment switch occurring while scenario hash was computed
          if (useAppStore.getState().environmentSwitchToken !== startEnvToken) {
            return {
              ok: false,
              error: 'Workspace environment changed while starting the attempt. Please try again.',
            };
          }

          const existingForTask = get().attempts.filter((a) => a.taskId === taskId);
          const priorHistory = analyzeTaskPriorAssistance(taskId, get().attempts);
          const attemptNumber =
            existingForTask.reduce((max, a) => Math.max(max, a.attemptNumber), 0) + 1;
          const stamp = Date.now().toString(36);
          const seq = (++operationSeq).toString(36);
          const rand = Math.random().toString(36).slice(2, 6);
          const attemptId = `${taskId.toLowerCase()}-att-${attemptNumber}-${stamp}-${seq}-${rand}`;
          const namespace = createTaskAttemptEnvironmentId(attemptId);

          // Ensure Practice Mode overlay is closed so guided spotlight doesn't interfere with Task Mode
          if (usePracticeStore.getState().mode === 'practice') {
            usePracticeStore.getState().exitLesson();
            usePracticeStore.setState({ mode: 'live', catalogOpen: false, showMeActive: false });
          }

          // Initialize isolated attempt environment in useAppStore
          useAppStore
            .getState()
            .initializeTaskAttemptEnvironment(
              namespace,
              scenario.seedData,
              scenario.scenarioContext
            );

          const timestamp = nowIso();
          const newAttempt: TaskAttemptRecord = {
            id: attemptId,
            attemptNumber,
            learnerAlias: get().learnerAlias,
            taskId: registration.taskId,
            taskVersion: registration.version,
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
            actionEvidence: [],
            paymentProposal: null,
            priorAssistanceAtStart: priorHistory.hadAnyPriorAssistance,
          };

          set((state) => ({
            activeAttemptId: attemptId,
            drawerOpen: true,
            drawerTab: 'brief',
            lastCaptureNotice: null,
            attempts: [newAttempt, ...state.attempts],
          }));

          return { ok: true, attempt: newAttempt };
        } catch (err) {
          const message =
            err instanceof Error
              ? `Failed to initialize scenario for ${taskId}: ${err.message}`
              : `Failed to initialize scenario for ${taskId}.`;
          set({ lastError: message });
          return { ok: false, error: message };
        } finally {
          startAttemptLock = false;
          set({ isStartingAttempt: false });
        }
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
          lastError: null,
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

      recordActionEvidence: ({ actionType, summary, entityIds }) => {
        const appEnvId = useAppStore.getState().activeEnvironmentId;
        if (!appEnvId.startsWith('task-attempt:')) return;

        const state = get();
        const activeAttempt =
          state.attempts.find(
            (a) => a.id === state.activeAttemptId && a.namespace === appEnvId
          ) ?? state.attempts.find((a) => a.namespace === appEnvId);

        if (!activeAttempt) return;

        const record: TaskActionEvidenceRecord = {
          id: `act-${Date.now().toString(36)}-${(++operationSeq).toString(36)}`,
          timestamp: nowIso(),
          actionType,
          summary,
          entityIds: [...entityIds],
          environmentId: appEnvId,
        };

        set((curr) => ({
          attempts: curr.attempts.map((att) =>
            att.id === activeAttempt.id
              ? {
                  ...att,
                  updatedAt: record.timestamp,
                  actionEvidence: [...(att.actionEvidence ?? []), record],
                }
              : att
          ),
        }));
      },

      capturePaymentProposalEvidence: (proposalInput) => {
        const appState = useAppStore.getState();
        const appEnvId = appState.activeEnvironmentId;
        if (!appEnvId.startsWith('task-attempt:')) {
          return {
            ok: false,
            error: 'Payment proposals can only be captured inside an active Task Mode attempt.',
          };
        }

        const state = get();
        const activeAttempt =
          state.attempts.find(
            (a) => a.id === state.activeAttemptId && a.namespace === appEnvId
          ) ?? state.attempts.find((a) => a.namespace === appEnvId);

        if (!activeAttempt) {
          return {
            ok: false,
            error: 'No active Task Mode attempt matches the current workspace environment.',
          };
        }

        const capturedAt = nowIso();
        const proposal: PaymentProposalEvidence = {
          id: `prop-${Date.now().toString(36)}-${(++operationSeq).toString(36)}`,
          capturedAt,
          namespace: activeAttempt.namespace,
          attemptId: activeAttempt.id,
          bankAccountId: proposalInput.bankAccountId,
          bankAccountName: proposalInput.bankAccountName,
          consolidateByVendor: proposalInput.consolidateByVendor,
          totalAmount: proposalInput.totalAmount,
          items: structuredClone(proposalInput.items),
        };

        const actionRecord: TaskActionEvidenceRecord = {
          id: `act-${Date.now().toString(36)}-${(++operationSeq).toString(36)}`,
          timestamp: capturedAt,
          actionType: 'prepare-payment-proposal',
          summary: `Prepared payment approval proposal for ${proposal.items
            .map((i) => i.referenceNumber)
            .join(', ')} ($${proposal.totalAmount.toFixed(2)}) without issuing payment.`,
          entityIds: proposal.items.map((i) => i.billId),
          environmentId: activeAttempt.namespace,
        };

        set((curr) => ({
          lastCaptureNotice: `Saved payment approval proposal for ${activeAttempt.taskId} ($${proposal.totalAmount.toFixed(2)}) — no payment was issued.`,
          attempts: curr.attempts.map((att) =>
            att.id === activeAttempt.id
              ? {
                  ...att,
                  updatedAt: capturedAt,
                  paymentProposal: proposal,
                  actionEvidence: [...(att.actionEvidence ?? []), actionRecord],
                }
              : att
          ),
        }));

        return { ok: true, proposal };
      },

      captureArtifactForActiveAttempt: async (input) => {
        const appAtStart = useAppStore.getState();
        const startEnvId = input.expectedNamespace ?? appAtStart.activeEnvironmentId;
        const startToken =
          input.expectedEnvironmentSwitchToken ?? appAtStart.environmentSwitchToken;
        const stateAtStart = get();

        const targetAttemptId = input.expectedAttemptId ?? stateAtStart.activeAttemptId;
        const activeAttempt = stateAtStart.attempts.find(
          (a) => a.id === targetAttemptId && a.namespace === startEnvId
        );

        if (!activeAttempt) {
          return {
            ok: false,
            error: 'No active Task Mode attempt matches the current workspace environment.',
          };
        }

        // Reject immediately if environment already switched before capture began
        if (
          appAtStart.activeEnvironmentId !== activeAttempt.namespace ||
          appAtStart.environmentSwitchToken !== startToken
        ) {
          return {
            ok: false,
            error:
              'Stale artifact capture rejected because the workspace environment changed before capture began.',
          };
        }

        const stamp = Date.now();
        const seq = (++operationSeq).toString(36);
        const rand = Math.random().toString(36).slice(2, 6);
        const id = `task-art-${stamp}-${seq}-${rand}`;
        const artifactId = `artifact-task-${activeAttempt.id}-${stamp}-${seq}-${rand}`;
        const frozenFilters = (input.reportFilters ?? []).map((f) => ({ ...f }));
        const frozenSeedSnapshot = extractSeedDataSnapshot(appAtStart);
        const frozenScenarioContext = structuredClone(appAtStart.scenarioContext);

        try {
          const [persisted, accountingStateDigest] = await Promise.all([
            saveVerifiedBinaryFile(artifactId, input.bytes, activeAttempt.namespace),
            computeAccountingStateDigest(frozenSeedSnapshot, frozenScenarioContext),
          ]);

          // Verify environment & attempt identity did NOT change while async storage was running
          const appAfter = useAppStore.getState();
          const stateAfter = get();
          if (
            appAfter.activeEnvironmentId !== activeAttempt.namespace ||
            appAfter.environmentSwitchToken !== startToken ||
            stateAfter.activeAttemptId !== activeAttempt.id
          ) {
            try {
              await deleteArtifactBytes(persisted.artifactId, activeAttempt.namespace);
            } catch {
              // Best-effort orphan cleanup
            }
            return {
              ok: false,
              error:
                'Stale artifact capture cancelled because the workspace environment or active attempt changed mid-flight.',
            };
          }

          const createdAt = nowIso();
          const provenance: TaskArtifactProvenance = {
            originalAttemptId: activeAttempt.id,
            scenarioId: activeAttempt.scenarioId,
            scenarioVersion: activeAttempt.scenarioVersion,
            reportType: input.reportName ?? (input.kind === 'uploaded-pdf' ? 'Uploaded PDF' : 'Report PDF'),
            frozenFilters,
            generatedAt: input.generatedAt ?? createdAt,
            accountingStateDigest,
            sha256: persisted.sha256,
          };

          const record: TaskArtifactRecord = {
            id,
            artifactId: persisted.artifactId,
            namespace: activeAttempt.namespace,
            kind: input.kind,
            fileName: input.fileName,
            mimeType: input.mimeType,
            sizeBytes: persisted.sizeBytes,
            sha256: persisted.sha256,
            createdAt,
            reportName: input.reportName,
            reportFilters: frozenFilters,
            provenance,
          };

          set((curr) => ({
            lastCaptureNotice: `Captured "${record.fileName}" for ${activeAttempt.taskId} (SHA-256 ${record.sha256.slice(0, 12)}…)`,
            attempts: curr.attempts.map((att) =>
              att.id === activeAttempt.id
                ? {
                    ...att,
                    updatedAt: createdAt,
                    generatedArtifacts: [...att.generatedArtifacts, record],
                  }
                : att
            ),
          }));

          return { ok: true, artifact: record };
        } catch (err) {
          const message =
            err instanceof Error
              ? `Artifact storage failed: ${err.message}`
              : 'Artifact storage failed.';
          set({ lastError: message });
          return { ok: false, error: message };
        }
      },

      submitAttempt: async ({
        attemptId,
        replyText,
        selectedArtifactIds,
        structuredResponse = {},
        instructorReviewRequested = false,
      }) => {
        ensureTaskRegistryInitialized();

        if (submittingAttemptLocks.has(attemptId) || get().submittingAttemptId === attemptId) {
          return {
            ok: false,
            error: 'Grading is already in progress for this attempt. Please wait.',
          };
        }

        const attempt = get().attempts.find((a) => a.id === attemptId);
        if (!attempt) {
          return { ok: false, error: `Attempt "${attemptId}" not found.` };
        }

        // Version-locked registration lookup so historical attempts never silently regrade under a newer scenario version
        const registration = getExecutableTaskRegistration(
          attempt.taskId,
          attempt.scenarioVersion || attempt.taskVersion
        );
        if (!registration) {
          return {
            ok: false,
            error: `No executable grader is registered for ${attempt.taskId} (v${attempt.scenarioVersion}).`,
          };
        }

        submittingAttemptLocks.add(attemptId);
        set({ submittingAttemptId: attemptId, lastError: null });

        try {
          // Ensure app store is on this attempt's isolated namespace, then capture env token
          if (useAppStore.getState().activeEnvironmentId !== attempt.namespace) {
            useAppStore.getState().switchEnvironment(attempt.namespace);
          }

          const appAtStart = useAppStore.getState();
          const submitEnvToken = appAtStart.environmentSwitchToken;
          if (appAtStart.activeEnvironmentId !== attempt.namespace) {
            return {
              ok: false,
              error: `Unable to activate isolated namespace "${attempt.namespace}" for grading.`,
            };
          }

          // Freeze the state being graded BEFORE any async work begins
          const frozenCurrentSeed = extractSeedDataSnapshot(appAtStart);
          const frozenCurrentContext = structuredClone(appAtStart.scenarioContext);
          const frozenSelectedIds = [...selectedArtifactIds];
          const frozenStructuredResponse = structuredClone(structuredResponse);
          const frozenActionEvidence = structuredClone(attempt.actionEvidence ?? []);
          const frozenPaymentProposal = attempt.paymentProposal
            ? structuredClone(attempt.paymentProposal)
            : null;
          const frozenHintsUsed = attempt.hintsUsed;

          // Build canonical initial scenario and verify initialStateHash
          const initialScenario = registration.buildScenario();
          const computedInitialHash = await computeCanonicalScenarioHash(
            initialScenario.seedData,
            initialScenario.scenarioContext
          );
          if (attempt.initialStateHash && computedInitialHash !== attempt.initialStateHash) {
            return {
              ok: false,
              error: `Scenario integrity check failed for ${attempt.taskId}: initial-state hash mismatch (expected ${attempt.initialStateHash.slice(0, 12)}, got ${computedInitialHash.slice(0, 12)}).`,
            };
          }

          // Resolve ALL selected artifacts by ID — including if a caller passed an ID from another attempt
          const allKnownArtifacts = get().attempts.flatMap((a) => a.generatedArtifacts);
          const selectedArtifactSnapshots: TaskArtifactRecord[] = [];
          for (const id of frozenSelectedIds) {
            const foundInAttempt = attempt.generatedArtifacts.find((art) => art.id === id);
            if (foundInAttempt) {
              selectedArtifactSnapshots.push(structuredClone(foundInAttempt));
            } else {
              const foundElsewhere = allKnownArtifacts.find((art) => art.id === id);
              if (foundElsewhere) {
                selectedArtifactSnapshots.push(structuredClone(foundElsewhere));
              }
            }
          }

          const [grade, accountingStateDigest] = await Promise.all([
            registration.grade({
              taskId: attempt.taskId,
              attemptId: attempt.id,
              namespace: attempt.namespace,
              scenarioId: attempt.scenarioId,
              scenarioVersion: attempt.scenarioVersion,
              initialStateHash: attempt.initialStateHash,
              initialState: initialScenario.seedData,
              initialScenarioContext: initialScenario.scenarioContext,
              currentState: frozenCurrentSeed,
              currentScenarioContext: frozenCurrentContext,
              submittedArtifacts: selectedArtifactSnapshots,
              structuredResponse: frozenStructuredResponse,
              replyText,
              hintsUsed: frozenHintsUsed,
              instructorReviewRequested,
              actionEvidence: frozenActionEvidence,
              paymentProposal: frozenPaymentProposal,
            }),
            computeAccountingStateDigest(frozenCurrentSeed, frozenCurrentContext),
          ]);

          // Guard against stale submission if the environment switched mid-grading
          const appAfter = useAppStore.getState();
          if (
            appAfter.activeEnvironmentId !== attempt.namespace ||
            appAfter.environmentSwitchToken !== submitEnvToken
          ) {
            return {
              ok: false,
              error:
                'Stale submission cancelled because the workspace environment changed while grading was running.',
            };
          }

          const submittedAt = nowIso();
          const priorHistory = analyzeTaskPriorAssistance(attempt.taskId, get().attempts);
          const submission: TaskSubmissionRecord = {
            id: `sub-${Date.now().toString(36)}-${(++operationSeq).toString(36)}-${Math.random()
              .toString(36)
              .slice(2, 6)}`,
            submittedAt,
            replyText: replyText.trim(),
            structuredResponse: frozenStructuredResponse,
            selectedArtifactIds: frozenSelectedIds,
            selectedArtifactSnapshots,
            paymentProposalSnapshot: frozenPaymentProposal,
            actionEvidenceSnapshot: frozenActionEvidence,
            scenarioId: attempt.scenarioId,
            scenarioVersion: attempt.scenarioVersion,
            initialStateHash: attempt.initialStateHash,
            accountingStateDigest,
            hintsUsedAtSubmission: frozenHintsUsed,
            priorAssistanceExposed:
              Boolean(attempt.priorAssistanceAtStart) || priorHistory.hadAnyPriorAssistance,
            instructorReviewRequested,
            outcome: grade.outcome,
            summaryFeedback: grade.summaryFeedback,
            checks: structuredClone(grade.checks),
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
        } catch (err) {
          const message =
            err instanceof Error ? `Grading failed: ${err.message}` : 'Grading failed.';
          set({ lastError: message });
          return { ok: false, error: message };
        } finally {
          submittingAttemptLocks.delete(attemptId);
          set((curr) => ({
            submittingAttemptId:
              curr.submittingAttemptId === attemptId ? null : curr.submittingAttemptId,
          }));
        }
      },

      clearAllTaskModeData: async () => {
        const attempts = get().attempts;
        const activeEnv = useAppStore.getState().activeEnvironmentId;
        if (activeEnv.startsWith('task-attempt:')) {
          useAppStore.getState().switchEnvironment('live');
        }

        const failedNamespaces: string[] = [];
        const failedIds = new Set<string>();

        for (const att of attempts) {
          try {
            await clearArtifactNamespace(att.namespace);
            if (typeof window !== 'undefined' && window.localStorage) {
              window.localStorage.removeItem(`buildium-tutorial:env:${att.namespace}:v1`);
            }
          } catch {
            failedNamespaces.push(att.namespace);
            failedIds.add(att.id);
          }
        }

        if (failedNamespaces.length > 0) {
          const error = `Failed to clear ${failedNamespaces.length} isolated attempt namespace(s): ${failedNamespaces.join(', ')}. Retained failed attempt records instead of silently erasing history.`;
          set((curr) => ({
            activeAttemptId: null,
            drawerOpen: false,
            lastCaptureNotice: null,
            lastError: error,
            attempts: curr.attempts.filter((a) => failedIds.has(a.id)),
          }));
          return { ok: false, failedNamespaces, error };
        }

        set({
          activeAttemptId: null,
          drawerOpen: false,
          lastCaptureNotice: null,
          lastError: null,
          attempts: [],
        });
        return { ok: true, failedNamespaces: [] };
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

subscribeTaskActionEvidence((event) => {
  useTaskModeStore.getState().recordActionEvidence({
    actionType: event.actionType,
    summary: event.summary,
    entityIds: event.entityIds,
  });
});

