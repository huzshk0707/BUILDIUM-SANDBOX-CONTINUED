import type {
  LearnerTaskBrief,
  OverallProgressSummary,
  PamSkillDefinition,
  PriorAssistanceExposure,
  SkillProgressRow,
  TaskAttemptRecord,
  TaskOutcomeStatus,
} from '../types/taskMode';

/**
 * Analyzes prior assistance exposure across all historical attempts for a single task.
 * Retains prior exposure to hints and detailed corrective feedback across clean retries
 * so progress reports never conceal earlier assisted work.
 */
export function analyzeTaskPriorAssistance(
  taskId: string,
  attempts: TaskAttemptRecord[]
): PriorAssistanceExposure {
  const matching = attempts
    .filter((a) => a.taskId === taskId)
    .sort((a, b) => a.attemptNumber - b.attemptNumber);

  let hadEarlierHints = false;
  let hadEarlierCorrectiveFeedback = false;
  let firstAttemptIndependentPass = false;
  let laterIndependentPass = false;

  for (const att of matching) {
    const usedHints = att.hintsUsed > 0 || (att.revealedHintIds?.length ?? 0) > 0;
    const hadRetryFeedback = att.submissions.some((s) => s.outcome === 'retry');

    if (att.status === 'passed_independently') {
      const passedOnFirstTry =
        att.attemptNumber === 1 &&
        !usedHints &&
        !hadEarlierHints &&
        !hadEarlierCorrectiveFeedback &&
        att.submissions.length === 1;
      if (passedOnFirstTry) {
        firstAttemptIndependentPass = true;
      } else {
        laterIndependentPass = true;
      }
    }

    if (usedHints) hadEarlierHints = true;
    if (hadRetryFeedback) hadEarlierCorrectiveFeedback = true;
  }

  return {
    hadEarlierHints,
    hadEarlierCorrectiveFeedback,
    hadAnyPriorAssistance: hadEarlierHints || hadEarlierCorrectiveFeedback,
    firstAttemptIndependentPass,
    laterIndependentPass,
    totalAttemptsForTask: matching.length,
  };
}

/**
 * Resolves the current highest-signal learner outcome for a single task ID from actual attempts only.
 * Never fabricates completion, never upgrades assisted completion into independent completion,
 * and never upgrades `instructor_review_required` into `passed_independently`.
 */
export function resolveTaskOutcome(
  taskId: string,
  attempts: TaskAttemptRecord[]
): TaskOutcomeStatus {
  const matching = attempts.filter((a) => a.taskId === taskId);
  if (matching.length === 0) return 'unattempted';

  if (matching.some((a) => a.status === 'passed_independently')) {
    return 'passed_independently';
  }
  if (matching.some((a) => a.status === 'completed_with_help')) {
    return 'completed_with_help';
  }
  if (matching.some((a) => a.status === 'instructor_review_required')) {
    return 'instructor_review_required';
  }
  if (matching.some((a) => a.status === 'in_progress')) {
    return 'in_progress';
  }
  return 'retry';
}

/**
 * Computes Pam's 12-skill accounting progress breakdown (8 cases per skill / 96 overall)
 * matching Fiza-task-tracker.xlsx strictly from actual recorded attempts.
 */
export function computeOverallProgress(
  skills: PamSkillDefinition[],
  tasks: LearnerTaskBrief[],
  attempts: TaskAttemptRecord[]
): OverallProgressSummary {
  let priorAssistedIndependentPassCount = 0;

  const bySkill: SkillProgressRow[] = skills.map((skill) => {
    const skillTasks = tasks.filter((t) => t.skillCode === skill.code);
    let executableCount = 0;
    let plannedCount = 0;
    let passedSoloCount = 0;
    let firstAttemptIndependentPassCount = 0;
    let laterIndependentPassCount = 0;
    let completedWithHelpCount = 0;
    let instructorReviewCount = 0;
    let retryCount = 0;
    let inProgressCount = 0;

    for (const task of skillTasks) {
      if (task.readiness === 'executable') executableCount += 1;
      else plannedCount += 1;

      const outcome = resolveTaskOutcome(task.id, attempts);
      if (outcome === 'passed_independently') {
        passedSoloCount += 1;
        const history = analyzeTaskPriorAssistance(task.id, attempts);
        if (history.firstAttemptIndependentPass) {
          firstAttemptIndependentPassCount += 1;
        } else {
          laterIndependentPassCount += 1;
          if (history.hadAnyPriorAssistance) {
            priorAssistedIndependentPassCount += 1;
          }
        }
      } else if (outcome === 'completed_with_help') {
        completedWithHelpCount += 1;
      } else if (outcome === 'instructor_review_required') {
        instructorReviewCount += 1;
      } else if (outcome === 'retry') {
        retryCount += 1;
      } else if (outcome === 'in_progress') {
        inProgressCount += 1;
      }
    }

    const attemptedCount =
      passedSoloCount +
      completedWithHelpCount +
      instructorReviewCount +
      retryCount +
      inProgressCount;
    const totalBriefs = skillTasks.length;
    const soloRate = totalBriefs > 0 ? Math.round((passedSoloCount / totalBriefs) * 1000) / 10 : 0;

    return {
      code: skill.code,
      area: skill.area,
      name: skill.name,
      totalBriefs,
      executableCount,
      plannedCount,
      attemptedCount,
      passedSoloCount,
      firstAttemptIndependentPassCount,
      laterIndependentPassCount,
      completedWithHelpCount,
      instructorReviewCount,
      retryCount,
      inProgressCount,
      soloRate,
    };
  });

  const totalBriefs = bySkill.reduce((sum, row) => sum + row.totalBriefs, 0);
  const executableCount = bySkill.reduce((sum, row) => sum + row.executableCount, 0);
  const plannedCount = bySkill.reduce((sum, row) => sum + row.plannedCount, 0);
  const passedSoloCount = bySkill.reduce((sum, row) => sum + row.passedSoloCount, 0);
  const firstAttemptIndependentPassCount = bySkill.reduce(
    (sum, row) => sum + row.firstAttemptIndependentPassCount,
    0
  );
  const laterIndependentPassCount = bySkill.reduce(
    (sum, row) => sum + row.laterIndependentPassCount,
    0
  );
  const completedWithHelpCount = bySkill.reduce((sum, row) => sum + row.completedWithHelpCount, 0);
  const instructorReviewCount = bySkill.reduce((sum, row) => sum + row.instructorReviewCount, 0);
  const retryCount = bySkill.reduce((sum, row) => sum + row.retryCount, 0);
  const inProgressCount = bySkill.reduce((sum, row) => sum + row.inProgressCount, 0);
  const attemptedCount =
    passedSoloCount +
    completedWithHelpCount +
    instructorReviewCount +
    retryCount +
    inProgressCount;
  const unattemptedCount = Math.max(0, totalBriefs - attemptedCount);
  const soloRate = totalBriefs > 0 ? Math.round((passedSoloCount / totalBriefs) * 1000) / 10 : 0;

  return {
    totalBriefs,
    executableCount,
    plannedCount,
    unattemptedCount,
    inProgressCount,
    retryCount,
    instructorReviewCount,
    completedWithHelpCount,
    passedSoloCount,
    firstAttemptIndependentPassCount,
    laterIndependentPassCount,
    priorAssistedIndependentPassCount,
    attemptedCount,
    soloRate,
    bySkill,
  };
}

/**
 * Generates a reviewable plain-text progress update draft for Pam built strictly from actual
 * recorded attempts. Separates completed work from planned work, distinguishes first-attempt
 * independent passes from later independent passes (retaining prior assistance history),
 * flags instructor review items without fabricating approval, and never auto-sends.
 */
export function generateDraftUpdateForPam(
  learnerAlias: string,
  skills: PamSkillDefinition[],
  tasks: LearnerTaskBrief[],
  attempts: TaskAttemptRecord[],
  generatedDate: string = new Date().toISOString().slice(0, 10)
): string {
  const summary = computeOverallProgress(skills, tasks, attempts);
  const milestoneLabel =
    summary.executableCount >= 32
      ? 'Phase 8B'
      : 'Phase 8A';
  const upcomingLabel =
    summary.executableCount >= 32
      ? '8C–8D'
      : '8B–8D';

  const lines: string[] = [
    `Subject: Accounting Training Progress Update — ${learnerAlias} (${generatedDate})`,
    '',
    'Hi Pam,',
    '',
    'Here is a summary of my recorded accounting training progress in the Buildium Training Sandbox.',
    'This draft reflects actual completed and attempted sandbox work only (planned assignments are listed separately, and instructor-review items are never auto-approved).',
    '',
    '1. Overall Summary (out of 96 syllabus briefs)',
    `- Executable in sandbox (${milestoneLabel}): ${summary.executableCount} of ${summary.totalBriefs}`,
    `- Planned for upcoming phases (${upcomingLabel}): ${summary.plannedCount} of ${summary.totalBriefs}`,
    `- Attempted: ${summary.attemptedCount} / ${summary.totalBriefs}`,
    `- Passed independently (total): ${summary.passedSoloCount} / ${summary.totalBriefs}`,
    `  · First-attempt independent pass: ${summary.firstAttemptIndependentPassCount}`,
    `  · Independent pass on a later attempt: ${summary.laterIndependentPassCount} (${summary.priorAssistedIndependentPassCount} followed prior hints or corrective feedback)`,
    `- Completed with help (hints used): ${summary.completedWithHelpCount} / ${summary.totalBriefs}`,
    `- Instructor review required (pending review): ${summary.instructorReviewCount} / ${summary.totalBriefs}`,
    `- Needs retry: ${summary.retryCount} / ${summary.totalBriefs}`,
    `- In progress: ${summary.inProgressCount} / ${summary.totalBriefs}`,
    `- Unattempted: ${summary.unattemptedCount} / ${summary.totalBriefs}`,
    '',
    '2. Recorded Assignment Activity',
  ];

  if (attempts.length === 0) {
    lines.push('- No assignments have been attempted yet.');
  } else {
    const sortedAttempts = [...attempts].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    for (const att of sortedAttempts) {
      const brief = tasks.find((t) => t.id === att.taskId);
      const lastSubmission = att.submissions[att.submissions.length - 1];
      const priorInfo = analyzeTaskPriorAssistance(att.taskId, attempts);
      const statusLabel =
        att.status === 'passed_independently'
          ? 'Passed independently'
          : att.status === 'completed_with_help'
            ? 'Completed with help'
            : att.status === 'instructor_review_required'
              ? 'Instructor review required'
              : att.status === 'retry'
                ? 'Retry needed'
                : 'In progress';
      const failedChecks = lastSubmission
        ? lastSubmission.checks.filter((c) => !c.passed).map((c) => c.label)
        : [];
      const priorFlag =
        att.priorAssistanceAtStart ||
        (att.attemptNumber > 1 && priorInfo.hadAnyPriorAssistance)
          ? ' · Prior hints/feedback exposure on earlier attempt'
          : '';
      lines.push(
        `- ${att.taskId} (${brief?.skillName ?? 'Accounting'}) · Attempt #${att.attemptNumber} · Status: ${statusLabel} · Hints used: ${att.hintsUsed}${priorFlag} · Updated: ${att.updatedAt.slice(0, 10)}`
      );
      if (lastSubmission) {
        lines.push(
          `  Evidence artifacts submitted: ${lastSubmission.selectedArtifactIds.length} | Checks passed: ${lastSubmission.checks.filter((c) => c.passed).length}/${lastSubmission.checks.length}`
        );
        if (failedChecks.length > 0) {
          lines.push(`  Remaining items to correct: ${failedChecks.join('; ')}`);
        }
      }
    }
  }

  lines.push(
    '',
    '3. Skill Breakdown (Passed Solo / With Help / Review / Retry / Briefs)',
    ...summary.bySkill.map(
      (s) =>
        `- ${s.code} (${s.name}): ${s.passedSoloCount} solo (${s.firstAttemptIndependentPassCount} 1st-try, ${s.laterIndependentPassCount} retry-pass), ${s.completedWithHelpCount} with help, ${s.instructorReviewCount} instructor review, ${s.retryCount} retry, ${s.attemptedCount}/${s.totalBriefs} attempted (${s.executableCount} executable, ${s.plannedCount} planned)`
    ),
    '',
    'Note: Local training draft only — review before sharing. No external message was sent and no instructor approval was fabricated.',
    `— ${learnerAlias}`
  );

  return lines.join('\n');
}
