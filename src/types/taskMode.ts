import type { SeedData } from './domain';
import type { FinancialReportFilterEntry } from '../utils/reportExport';
import type { ScenarioAccountingContext } from '../utils/scenarioAccounting';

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

export type DeliverableKind =
  | 'charge'
  | 'receipt'
  | 'deposit'
  | 'ledger'
  | 'bill'
  | 'bill-and-pdf'
  | 'attachment'
  | 'payment'
  | 'review-only'
  | 'explain'
  | 'clarify';

export type SourceArtifactProvenance =
  | 'original-planning-kit'
  | 'authored-training-document';

export interface TaskSourceArtifactSpec {
  id: string;
  taskId?: string;
  fileName: string;
  mimeType: string;
  /** Served under public/task-assets/... for browser download/preview */
  assetPath: string;
  sizeBytes: number;
  sha256: string;
  label: string;
  description: string;
  purpose?: string;
  provenance?: SourceArtifactProvenance;
  scenarioVersion?: string;
}

export interface TaskHintItem {
  id: string;
  title: string;
  body: string;
}

export interface StructuredResponseOption {
  value: string;
  label: string;
}

export interface StructuredResponseFieldSpec {
  key: string;
  label: string;
  inputType: 'text' | 'number' | 'date' | 'select' | 'multi-select' | 'boolean';
  required?: boolean;
  placeholder?: string;
  helpText?: string;
  options?: StructuredResponseOption[];
}

export type TaskStructuredResponseValue = string | number | boolean | string[];
export type TaskStructuredResponse = Record<string, TaskStructuredResponseValue>;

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
  deliverableKind?: DeliverableKind;
  sandboxWorkflow: string;
  entryRoute?: string;
  dueDate: string;
  propertyContext: string;
  readiness: TaskReadinessStatus;
  plannedMilestone: 'Phase 8A' | 'Phase 8B' | 'Phase 8C' | 'Phase 8D';
  sourceArtifacts: TaskSourceArtifactSpec[];
  structuredFields?: StructuredResponseFieldSpec[];
  requiresPdfDeliverable?: boolean;
  supportsPaymentProposal?: boolean;
  supportsInstructorReview?: boolean;
  hints: TaskHintItem[];
}

export type TaskAttemptStatus =
  | 'in_progress'
  | 'retry'
  | 'instructor_review_required'
  | 'completed_with_help'
  | 'passed_independently';

export type TaskOutcomeStatus =
  | 'unattempted'
  | 'in_progress'
  | 'retry'
  | 'instructor_review_required'
  | 'completed_with_help'
  | 'passed_independently';

export interface TaskArtifactProvenance {
  originalAttemptId: string;
  scenarioId: string;
  scenarioVersion: string;
  reportType: string;
  frozenFilters: FinancialReportFilterEntry[];
  generatedAt: string;
  accountingStateDigest: string;
  sha256: string;
}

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
  provenance?: TaskArtifactProvenance;
}

export type TaskActionEvidenceType =
  | 'enter-charge'
  | 'receive-payment'
  | 'record-deposit'
  | 'delete-deposit'
  | 'record-bill'
  | 'attach-bill-file'
  | 'pay-bill'
  | 'prepare-payment-proposal'
  | 'share-owner-report'
  | 'create-batched-report'
  | 'save-email-draft';

export interface TaskActionEvidenceRecord {
  id: string;
  timestamp: string;
  actionType: TaskActionEvidenceType;
  summary: string;
  entityIds: string[];
  environmentId: string;
}

export interface PaymentProposalItem {
  billId: string;
  referenceNumber: string;
  vendorId: string;
  vendorName: string;
  bankAccountId: string;
  payDate: string;
  amount: number;
  memo: string;
}

export interface PaymentProposalEvidence {
  id: string;
  capturedAt: string;
  namespace: string;
  attemptId: string;
  bankAccountId: string;
  bankAccountName: string;
  consolidateByVendor: boolean;
  totalAmount: number;
  items: PaymentProposalItem[];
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
  structuredResponse?: TaskStructuredResponse;
  selectedArtifactIds: string[];
  /** Immutable frozen snapshots of selected artifacts at submission time */
  selectedArtifactSnapshots?: TaskArtifactRecord[];
  /** Immutable frozen payment proposal snapshot (e.g. AP-04) */
  paymentProposalSnapshot?: PaymentProposalEvidence | null;
  actionEvidenceSnapshot?: TaskActionEvidenceRecord[];
  scenarioId?: string;
  scenarioVersion?: string;
  initialStateHash?: string;
  accountingStateDigest?: string;
  hintsUsedAtSubmission: number;
  priorAssistanceExposed?: boolean;
  instructorReviewRequested: boolean;
  outcome:
    | 'passed_independently'
    | 'completed_with_help'
    | 'instructor_review_required'
    | 'retry';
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
  /** Optional Phase 8A.1+ fields (absent in legacy Phase 8A persisted attempts) */
  actionEvidence?: TaskActionEvidenceRecord[];
  paymentProposal?: PaymentProposalEvidence | null;
  priorAssistanceAtStart?: boolean;
}

export interface PriorAssistanceExposure {
  hadEarlierHints: boolean;
  hadEarlierCorrectiveFeedback: boolean;
  hadAnyPriorAssistance: boolean;
  firstAttemptIndependentPass: boolean;
  laterIndependentPass: boolean;
  totalAttemptsForTask: number;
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
  firstAttemptIndependentPassCount: number;
  laterIndependentPassCount: number;
  completedWithHelpCount: number;
  instructorReviewCount: number;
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
  instructorReviewCount: number;
  completedWithHelpCount: number;
  passedSoloCount: number;
  firstAttemptIndependentPassCount: number;
  laterIndependentPassCount: number;
  priorAssistedIndependentPassCount: number;
  attemptedCount: number;
  soloRate: number;
  bySkill: SkillProgressRow[];
}

export interface BuiltTaskScenario {
  scenarioId: string;
  scenarioVersion: string;
  seedData: SeedData;
  scenarioContext: ScenarioAccountingContext;
}

export interface TaskGradingInput {
  taskId: string;
  attemptId: string;
  namespace: string;
  scenarioId: string;
  scenarioVersion: string;
  initialStateHash: string;
  initialState: SeedData;
  initialScenarioContext: ScenarioAccountingContext;
  currentState: SeedData;
  currentScenarioContext: ScenarioAccountingContext;
  submittedArtifacts: TaskArtifactRecord[];
  structuredResponse: TaskStructuredResponse;
  replyText: string;
  hintsUsed: number;
  instructorReviewRequested: boolean;
  actionEvidence: TaskActionEvidenceRecord[];
  paymentProposal: PaymentProposalEvidence | null;
}

export interface TaskGradingResult {
  passed: boolean;
  outcome:
    | 'passed_independently'
    | 'completed_with_help'
    | 'instructor_review_required'
    | 'retry';
  summaryFeedback: string;
  checks: GradingCheckResult[];
}

export interface ExecutableTaskRegistration {
  taskId: string;
  version: string;
  scenarioId: string;
  scenarioVersion: string;
  controlledClock: string;
  deliverableKind: DeliverableKind;
  requiresPdfDeliverable: boolean;
  supportsPaymentProposal?: boolean;
  supportsInstructorReview?: boolean;
  entryRoute: string;
  sourceArtifacts: TaskSourceArtifactSpec[];
  structuredFields: StructuredResponseFieldSpec[];
  allowedActions: string[];
  forbiddenEffects: string[];
  privateAcceptanceSummary: string[];
  buildScenario: () => BuiltTaskScenario;
  grade: (input: TaskGradingInput) => Promise<TaskGradingResult>;
}
