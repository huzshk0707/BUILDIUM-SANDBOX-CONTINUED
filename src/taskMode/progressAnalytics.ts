import type {
  LearnerTaskBrief,
  OverallProgressSummary,
  PamSkillDefinition,
  SkillProgressRow,
  TaskAttemptRecord,
  TaskOutcomeStatus,
} from '../types/taskMode';

/**
 * Resolves the current highest-signal learner outcome for a single task ID from actual attempts only.
 * Never fabricates completion or upgrades assisted completion into independent completion.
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
  const bySkill: SkillProgressRow[] = skills.map((skill) => {
    const skillTasks = tasks.filter((t) => t.skillCode === skill.code);
    let executableCount = 0;
    let plannedCount = 0;
    let passedSoloCount = 0;
    let completedWithHelpCount = 0;
    let retryCount = 0;
    let inProgressCount = 0;

    for (const task of skillTasks) {
      if (task.readiness === 'executable') executableCount += 1;
      else plannedCount += 1;

      const outcome = resolveTaskOutcome(task.id, attempts);
      if (outcome === 'passed_independently') passedSoloCount += 1;
      else if (outcome === 'completed_with_help') completedWithHelpCount += 1;
      else if (outcome === 'retry') retryCount += 1;
      else if (outcome === 'in_progress') inProgressCount += 1;
    }

    const attemptedCount =
      passedSoloCount + completedWithHelpCount + retryCount + inProgressCount;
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
      completedWithHelpCount,
      retryCount,
      inProgressCount,
      soloRate,
    };
  });

  const totalBriefs = bySkill.reduce((sum, row) => sum + row.totalBriefs, 0);
  const executableCount = bySkill.reduce((sum, row) => sum + row.executableCount, 0);
  const plannedCount = bySkill.reduce((sum, row) => sum + row.plannedCount, 0);
  const passedSoloCount = bySkill.reduce((sum, row) => sum + row.passedSoloCount, 0);
  const completedWithHelpCount = bySkill.reduce((sum, row) => sum + row.completedWithHelpCount, 0);
  const retryCount = bySkill.reduce((sum, row) => sum + row.retryCount, 0);
  const inProgressCount = bySkill.reduce((sum, row) => sum + row.inProgressCount, 0);
  const attemptedCount =
    passedSoloCount + completedWithHelpCount + retryCount + inProgressCount;
  const unattemptedCount = Math.max(0, totalBriefs - attemptedCount);
  const soloRate = totalBriefs > 0 ? Math.round((passedSoloCount / totalBriefs) * 1000) / 10 : 0;

  return {
    totalBriefs,
    executableCount,
    plannedCount,
    unattemptedCount,
    inProgressCount,
    retryCount,
    completedWithHelpCount,
    passedSoloCount,
    attemptedCount,
    soloRate,
    bySkill,
  };
}

/**
 * Generates a reviewable plain-text progress update draft for Pam built strictly from actual
 * recorded attempts. Separates completed work from planned work, excludes instructor keys,
 * and never auto-sends any external message.
 */
export function generateDraftUpdateForPam(
  learnerAlias: string,
  skills: PamSkillDefinition[],
  tasks: LearnerTaskBrief[],
  attempts: TaskAttemptRecord[],
  generatedDate: string = new Date().toISOString().slice(0, 10)
): string {
  const summary = computeOverallProgress(skills, tasks, attempts);

  const lines: string[] = [
    `Subject: Accounting Training Progress Update — ${learnerAlias} (${generatedDate})`,
    '',
    'Hi Pam,',
    '',
    'Here is a summary of my recorded accounting training progress in the Buildium Training Sandbox.',
    'This draft reflects actual completed and attempted sandbox work only (planned assignments are listed separately).',
    '',
    '1. Overall Summary (out of 96 syllabus briefs)',
    `- Executable in sandbox (Phase 8A): ${summary.executableCount} of ${summary.totalBriefs}`,
    `- Planned for upcoming phases (8B–8D): ${summary.plannedCount} of ${summary.totalBriefs}`,
    `- Attempted: ${summary.attemptedCount} / ${summary.totalBriefs}`,
    `- Passed independently (no hints): ${summary.passedSoloCount} / ${summary.totalBriefs}`,
    `- Completed with help (hints used): ${summary.completedWithHelpCount} / ${summary.totalBriefs}`,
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
      const statusLabel =
        att.status === 'passed_independently'
          ? 'Passed independently'
          : att.status === 'completed_with_help'
            ? 'Completed with help'
            : att.status === 'retry'
              ? 'Retry needed'
              : 'In progress';
      const failedChecks = lastSubmission
        ? lastSubmission.checks.filter((c) => !c.passed).map((c) => c.label)
        : [];
      lines.push(
        `- ${att.taskId} (${brief?.skillName ?? 'Accounting'}) · Attempt #${att.attemptNumber} · Status: ${statusLabel} · Hints used: ${att.hintsUsed} · Updated: ${att.updatedAt.slice(0, 10)}`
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
    '3. Skill Breakdown (Passed Solo / With Help / Retry / Briefs)',
    ...summary.bySkill.map(
      (s) =>
        `- ${s.code} (${s.name}): ${s.passedSoloCount} solo, ${s.completedWithHelpCount} with help, ${s.retryCount} retry, ${s.attemptedCount}/${s.totalBriefs} attempted (${s.executableCount} executable, ${s.plannedCount} planned)`
    ),
    '',
    'Note: Local training draft only — review before sharing. No external message was sent.',
    `— ${learnerAlias}`
  );

  return lines.join('\n');
}
