import {
  clearArtifactNamespace,
  setActiveArtifactNamespace,
} from './documentBlobStore';

/**
 * Isolated sandbox environments for Phase 4.1 & future Phase 8 Task Mode:
 * - 'live': Existing Training Environment (default, preserves legacy STORAGE_KEY & unprefixed IndexedDB keys)
 * - 'practice': Guided Practice Mode isolated state + artifact namespace
 * - 'portfolio-2026-12': Buildium Portfolio Snapshot — December 2026 (52 tables / 3,810 rows)
 * - 'task-attempt:<attemptId>': Future Task Mode isolated attempt architecture (UI deferred to Phase 8)
 */
export type SandboxEnvironmentId =
  | 'live'
  | 'practice'
  | 'portfolio-2026-12'
  | `task-attempt:${string}`;

export const LIVE_STORAGE_KEY = 'buildium-tutorial:state:v1';
export const ACTIVE_ENV_STORAGE_KEY = 'buildium-tutorial:active-env:v1';

export interface SandboxEnvironmentMeta {
  id: SandboxEnvironmentId;
  label: string;
  shortLabel: string;
  description: string;
}

export const BUILTIN_ENVIRONMENTS: Record<
  'live' | 'practice' | 'portfolio-2026-12',
  SandboxEnvironmentMeta
> = {
  live: {
    id: 'live',
    label: 'Existing Training Environment',
    shortLabel: 'Live Mode',
    description:
      'Interactive Buildium training sandbox with November accounting fixtures, Sample property, and Cedar Court.',
  },
  practice: {
    id: 'practice',
    label: 'Guided Practice Mode',
    shortLabel: 'Practice Mode',
    description:
      'Isolated step-by-step Practice Mode workspace; resetting or replaying lessons never overwrites Live Mode.',
  },
  'portfolio-2026-12': {
    id: 'portfolio-2026-12',
    label: 'Buildium Portfolio Snapshot — December 2026',
    shortLabel: 'Dec 2026 Portfolio',
    description:
      'Sanitized multi-property Buildium trial dataset (52 tables, 3,810 rows, 15 properties, 46 units) in an isolated exploration workspace.',
  },
};

export function createTaskAttemptEnvironmentId(attemptId: string): `task-attempt:${string}` {
  const sanitized = attemptId.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  return `task-attempt:${sanitized || Date.now().toString(36)}`;
}

export function getEnvironmentStorageKey(envId: SandboxEnvironmentId): string {
  if (envId === 'live') return LIVE_STORAGE_KEY;
  return `buildium-tutorial:env:${envId}:v1`;
}

export function isValidEnvironmentId(value: unknown): value is SandboxEnvironmentId {
  if (value === 'live' || value === 'practice' || value === 'portfolio-2026-12') {
    return true;
  }
  return typeof value === 'string' && value.startsWith('task-attempt:') && value.length > 13;
}

let inMemoryActiveEnv: SandboxEnvironmentId = 'live';

export function getPersistedActiveEnvironmentId(): SandboxEnvironmentId {
  if (typeof window === 'undefined' || !window.localStorage) {
    return inMemoryActiveEnv;
  }
  try {
    const stored = window.localStorage.getItem(ACTIVE_ENV_STORAGE_KEY);
    if (isValidEnvironmentId(stored)) {
      inMemoryActiveEnv = stored;
      return stored;
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return inMemoryActiveEnv;
}

export function setPersistedActiveEnvironmentId(envId: SandboxEnvironmentId): void {
  inMemoryActiveEnv = envId;
  setActiveArtifactNamespace(envId);
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ACTIVE_ENV_STORAGE_KEY, envId);
  } catch {
    // Ignore storage write errors in restricted contexts
  }
}

const inMemoryEnvStorage = new Map<string, string>();

export function readRawEnvironmentJson(envId: SandboxEnvironmentId): string | null {
  const key = getEnvironmentStorageKey(envId);
  if (typeof window === 'undefined' || !window.localStorage) {
    return inMemoryEnvStorage.get(key) ?? null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return inMemoryEnvStorage.get(key) ?? null;
  }
}

export function writeRawEnvironmentJson(envId: SandboxEnvironmentId, value: string): void {
  const key = getEnvironmentStorageKey(envId);
  if (typeof window === 'undefined' || !window.localStorage) {
    inMemoryEnvStorage.set(key, value);
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota errors
  }
}

export async function clearEnvironmentStorageAndArtifacts(
  envId: SandboxEnvironmentId
): Promise<void> {
  // Wait for durable artifact cleanup first; if IndexedDB clear fails, throw immediately
  // without wiping localStorage so the user can see the failure and retry cleanly.
  await clearArtifactNamespace(envId);
  const key = getEnvironmentStorageKey(envId);
  inMemoryEnvStorage.delete(key);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(key);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to clear local storage for environment "${envId}": ${detail}`);
    }
  }
}

/**
 * Initialize artifact namespace from persisted active environment on module load
 * so IndexedDB reads after a full page reload immediately target the active environment.
 */
setActiveArtifactNamespace(getPersistedActiveEnvironmentId());
