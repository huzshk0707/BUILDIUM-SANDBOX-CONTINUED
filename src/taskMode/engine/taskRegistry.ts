import type { ExecutableTaskRegistration } from '../../types/taskMode';

/**
 * Reusable task execution registry keyed by stable taskId and version.
 *
 * Historical attempts store both `taskId` and `taskVersion`/`scenarioVersion` so
 * versioned lookup preserves compatibility and never silently regrades old results
 * against a newer scenario version.
 */

const registrationsByTaskId = new Map<string, ExecutableTaskRegistration>();
const registrationsByVersionKey = new Map<string, ExecutableTaskRegistration>();

function makeVersionKey(taskId: string, version: string): string {
  return `${taskId.toUpperCase()}@${version}`;
}

export function registerExecutableTask(registration: ExecutableTaskRegistration): void {
  const normalizedId = registration.taskId.toUpperCase();
  registrationsByTaskId.set(normalizedId, registration);
  registrationsByVersionKey.set(makeVersionKey(normalizedId, registration.version), registration);
  registrationsByVersionKey.set(
    makeVersionKey(normalizedId, registration.scenarioVersion),
    registration
  );
}

export function registerExecutableTasks(registrations: ExecutableTaskRegistration[]): void {
  for (const reg of registrations) {
    registerExecutableTask(reg);
  }
}

export function getExecutableTaskRegistration(
  taskId: string,
  version?: string
): ExecutableTaskRegistration | undefined {
  const normalizedId = taskId.toUpperCase();
  if (version) {
    const exact = registrationsByVersionKey.get(makeVersionKey(normalizedId, version));
    if (exact) return exact;
  }
  return registrationsByTaskId.get(normalizedId);
}

export function listExecutableTaskRegistrations(): ExecutableTaskRegistration[] {
  return Array.from(registrationsByTaskId.values());
}

export function isTaskExecutableInRegistry(taskId: string): boolean {
  return registrationsByTaskId.has(taskId.toUpperCase());
}
