import type { FinancialReportFilterEntry } from '../utils/reportExport';

export type PamSkillCode =
  | 'INC'
  | 'EXP'
  | 'AR'
  | 'AP'
  | 'PL'
  | 'BS'
  | 'CF'
  | 'RR'
  | 'ARA'
  | 'APR'
  | 'PEX'
  | 'OWN';

export interface PamSkillDefinition {
  code: PamSkillCode;
  area: string;
  name: string;
  plannedMilestone: 'Phase 8B' | 'Phase 8C' | 'Phase 8D';
  sandboxWorkflow: string;
}

export type TaskReadinessStatus = 'executable' | 'planned';

export interface TaskSourceArtifactSpec {
  id: string;
  fileName: string;
  mimeType: string;
  /** Served under public/task-assets/... for browser download/preview */
  assetPath: string;
  sizeBytes: number;
  sha256: string;
  label: string;
  description: string;
}

export interface TaskHintItem {
  id: string;
  title: string;
  body: string;
}

/**
 * Learner-facing assignment definition indexed in the Task Mode inbox.
 * Intentionally excludes private grading rubrics, expected balances, and instructor keys.
 */
export interface LearnerTaskBrief {
  id: string;
  version: string;
  skillCode: PamSkillCode;
  area: string;
  skillName: string;
  request: string;
  deliverableLabel: string;
  sandboxWorkflow: string;
  dueDate: string;
  propertyContext: string;
  readiness: TaskReadinessStatus;
  plannedMilestone: 'Phase 8A' | 'Phase 8B' | 'Phase 8C' | 'Phase 8D';
  sourceArtifacts: TaskSourceArtifactSpec[];
  hints: TaskHintItem[];
}

export type TaskAttemptStatus =
  | 'in_progress'
  | 'retry'
  | 'completed_with_help'
  | 'passed_independently';

export type TaskOutcomeStatus =
  | 'unattempted'
  | 'in_progress'
  | 'retry'
  | 'completed_with_help'
  | 'passed_independently';

export interface TaskArtifactRecord {
  id: string;
  artifactId: string;
  namespace: string;
  kind: 'report-pdf' | 'uploaded-pdf' | 'source-document';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
  reportName?: string;
  reportFilters?: FinancialReportFilterEntry[];
}

export interface GradingCheckResult {
  id: string;
  label: string;
  passed: boolean;
  severity: 'critical' | 'required';
  detail: string;
}

export interface TaskSubmissionRecord {
  id: string;
  submittedAt: string;
  replyText: string;
  selectedArtifactIds: string[];
  hintsUsedAtSubmission: number;
  instructorReviewRequested: boolean;
  outcome: 'passed_independently' | 'completed_with_help' | 'retry';
  summaryFeedback: string;
  checks: GradingCheckResult[];
}

export interface TaskAttemptRecord {
  id: string;
  attemptNumber: number;
  learnerAlias: string;
  taskId: string;
  taskVersion: string;
  scenarioId: string;
  scenarioVersion: string;
  namespace: `task-attempt:${string}`;
  initialStateHash: string;
  status: TaskAttemptStatus;
  startedAt: string;
  updatedAt: string;
  submittedAt: string | null;
  hintsUsed: number;
  revealedHintIds: string[];
  generatedArtifacts: TaskArtifactRecord[];
  submissions: TaskSubmissionRecord[];
}

export interface SkillProgressRow {
  code: PamSkillCode;
  area: string;
  name: string;
  totalBriefs: number;
  executableCount: number;
  plannedCount: number;
  attemptedCount: number;
  passedSoloCount: number;
  completedWithHelpCount: number;
  retryCount: number;
  inProgressCount: number;
  soloRate: number;
}

export interface OverallProgressSummary {
  totalBriefs: number;
  executableCount: number;
  plannedCount: number;
  unattemptedCount: number;
  inProgressCount: number;
  retryCount: number;
  completedWithHelpCount: number;
  passedSoloCount: number;
  attemptedCount: number;
  soloRate: number;
  bySkill: SkillProgressRow[];
}
