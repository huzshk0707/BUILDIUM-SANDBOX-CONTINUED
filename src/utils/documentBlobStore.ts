/**
 * Local binary document persistence using IndexedDB (with in-memory store strictly for
 * Node.js automated test runtimes where indexedDB is unavailable).
 *
 * Phase 3.2, 4.1 & 4.2 integrity and async isolation rules:
 * - In browser runtimes (where indexedDB exists), IndexedDB write/clear failures MUST throw
 *   ArtifactPersistenceError and NEVER silently retain an unpersisted in-memory copy or mask errors.
 * - Stored artifacts are verified against their expected SHA-256 digest before use.
 * - Environment namespaces isolate Live Mode ('live'), Guided Practice ('practice'),
 *   Expanded Portfolio Snapshot ('portfolio-2026-12'), and future Task Mode attempts
 *   so resetting or switching one environment NEVER deletes another environment's artifacts.
 * - Per-namespace monotonic epochs + serialized mutation queues ensure:
 *   1) An earlier pending reset NEVER deletes artifacts written after the reset began.
 *   2) A stale pre-reset upload cannot resurrect bytes after a reset was initiated.
 *   3) Reset failures are thrown explicitly so callers can display & retry them.
 */

export const ARTIFACT_DB_NAME = 'buildium-training-sandbox-blobs-v1';
export const ARTIFACT_STORE_NAME = 'artifacts';
const NAMESPACE_PREFIX = 'ns::';

const memoryStore = new Map<string, Uint8Array>();
let activeNamespace = 'live';

/** Monotonic per-namespace reset epoch incremented synchronously when a clear/reset begins. */
const namespaceResetEpochs = new Map<string, number>();

/** Per-namespace serialized promise chain for mutating operations (save/delete/clear). */
const namespaceQueues = new Map<string, Promise<unknown>>();

function normalizeNamespace(namespace?: string): string {
  return (namespace ?? activeNamespace).trim() || 'live';
}

export function getNamespaceResetEpoch(namespace?: string): number {
  const ns = normalizeNamespace(namespace);
  return namespaceResetEpochs.get(ns) ?? 0;
}

function enqueueNamespaceOp<T>(namespace: string, task: () => Promise<T>): Promise<T> {
  const ns = normalizeNamespace(namespace);
  const previous = namespaceQueues.get(ns) ?? Promise.resolve();
  const next = previous.then(task, task);
  const cleanup = next.then(
    () => {
      if (namespaceQueues.get(ns) === cleanup) {
        namespaceQueues.delete(ns);
      }
    },
    () => {
      if (namespaceQueues.get(ns) === cleanup) {
        namespaceQueues.delete(ns);
      }
    }
  );
  namespaceQueues.set(ns, cleanup);
  return next;
}

export function getActiveArtifactNamespace(): string {
  return activeNamespace;
}

export function setActiveArtifactNamespace(namespace: string): void {
  activeNamespace = namespace.trim() || 'live';
}

/**
 * Formats the IndexedDB storage key for an artifact within a namespace.
 * - 'live' stays unprefixed for strict backward compatibility with existing Phase 3.2 tests
 *   and stored live-mode artifacts.
 * - All other environments use `ns::<namespace>::<artifactId>` so they never collide with
 *   Live Mode or each other.
 */
export function resolveNamespacedArtifactKey(
  artifactId: string,
  namespace: string = activeNamespace
): string {
  const ns = normalizeNamespace(namespace);
  if (ns === 'live') {
    return artifactId;
  }
  const prefix = `${NAMESPACE_PREFIX}${ns}::`;
  return artifactId.startsWith(prefix) ? artifactId : `${prefix}${artifactId}`;
}

export class ArtifactPersistenceError extends Error {
  readonly artifactId: string;

  constructor(artifactId: string, message: string) {
    super(message);
    this.name = 'ArtifactPersistenceError';
    this.artifactId = artifactId;
  }
}

export interface ArtifactStorageTestHooks {
  /** When non-null, saveArtifactBytes fails with ArtifactPersistenceError using this message. */
  failWriteMessage: string | null;
  /** Optional substring filter so only matching artifact IDs fail on write (for partial-failure rollback tests). */
  failWriteIdMatch: string | null;
  /** When non-null, clearArtifactNamespace fails with ArtifactPersistenceError using this message. */
  failClearMessage: string | null;
  /** Optional artificial delay (ms) during saveArtifactBytes to test mid-flight environment switches. */
  writeDelayMs: number;
  /** Optional artificial delay (ms) during loadArtifactBytes to test mid-flight role/environment switches. */
  readDelayMs: number;
  /** Optional artificial delay (ms) during clearArtifactNamespace to test concurrent reset races. */
  clearDelayMs: number;
}

const testHooks: ArtifactStorageTestHooks = {
  failWriteMessage: null,
  failWriteIdMatch: null,
  failClearMessage: null,
  writeDelayMs: 0,
  readDelayMs: 0,
  clearDelayMs: 0,
};

export function setArtifactStorageTestHooks(
  patch: Partial<ArtifactStorageTestHooks> | null
): void {
  if (!patch) {
    testHooks.failWriteMessage = null;
    testHooks.failWriteIdMatch = null;
    testHooks.failClearMessage = null;
    testHooks.writeDelayMs = 0;
    testHooks.readDelayMs = 0;
    testHooks.clearDelayMs = 0;
    return;
  }
  if ('failWriteMessage' in patch) {
    testHooks.failWriteMessage = patch.failWriteMessage ?? null;
  }
  if ('failWriteIdMatch' in patch) {
    testHooks.failWriteIdMatch = patch.failWriteIdMatch ?? null;
  }
  if ('failClearMessage' in patch) {
    testHooks.failClearMessage = patch.failClearMessage ?? null;
  }
  if ('writeDelayMs' in patch) {
    testHooks.writeDelayMs = Math.max(0, patch.writeDelayMs ?? 0);
  }
  if ('readDelayMs' in patch) {
    testHooks.readDelayMs = Math.max(0, patch.readDelayMs ?? 0);
  }
  if ('clearDelayMs' in patch) {
    testHooks.clearDelayMs = Math.max(0, patch.clearDelayMs ?? 0);
  }
}

if (typeof window !== 'undefined') {
  (
    window as unknown as {
      __setArtifactStorageTestHooks?: typeof setArtifactStorageTestHooks;
    }
  ).__setArtifactStorageTestHooks = setArtifactStorageTestHooks;
}

export function clearMemoryArtifactCache(): void {
  memoryStore.clear();
}

function hasIndexedDb(): boolean {
  return typeof globalThis !== 'undefined' && typeof globalThis.indexedDB !== 'undefined';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = globalThis.indexedDB.open(ARTIFACT_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ARTIFACT_STORE_NAME)) {
        db.createObjectStore(ARTIFACT_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB artifact store.'));
  });
}

/**
 * Durably saves immutable binary artifact bytes in the specified (or active) namespace.
 * - Captures namespace & reset epoch at call time so async delays cannot write to a different
 *   environment or resurrect pre-reset data after a reset begins.
 * - Serialized per namespace so a pending reset completes before subsequent post-reset writes.
 * - In browser runtimes: requires IndexedDB commit to succeed; throws ArtifactPersistenceError on failure.
 */
export async function saveArtifactBytes(
  artifactId: string,
  bytes: Uint8Array,
  namespace: string = activeNamespace
): Promise<void> {
  const targetNamespace = normalizeNamespace(namespace);
  const capturedEpoch = getNamespaceResetEpoch(targetNamespace);
  const copy = new Uint8Array(bytes);

  return enqueueNamespaceOp(targetNamespace, async () => {
    if (testHooks.writeDelayMs > 0) {
      await sleep(testHooks.writeDelayMs);
    }

    if (getNamespaceResetEpoch(targetNamespace) !== capturedEpoch) {
      throw new ArtifactPersistenceError(
        artifactId,
        `Artifact write aborted: environment "${targetNamespace}" was reset while saving "${artifactId}".`
      );
    }

    if (
      testHooks.failWriteMessage &&
      (!testHooks.failWriteIdMatch || artifactId.includes(testHooks.failWriteIdMatch))
    ) {
      throw new ArtifactPersistenceError(artifactId, testHooks.failWriteMessage);
    }

    const storageKey = resolveNamespacedArtifactKey(artifactId, targetNamespace);

    if (!hasIndexedDb()) {
      memoryStore.set(storageKey, copy);
      return;
    }

    let db: IDBDatabase | null = null;
    try {
      db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db!.transaction(ARTIFACT_STORE_NAME, 'readwrite');
        tx.objectStore(ARTIFACT_STORE_NAME).put(copy, storageKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(tx.error ?? new Error(`IndexedDB write error for artifact "${artifactId}".`));
        tx.onabort = () =>
          reject(tx.error ?? new Error(`IndexedDB write aborted for artifact "${artifactId}".`));
      });
      // Only cache in memory AFTER durable IndexedDB commit completes
      memoryStore.set(storageKey, copy);
    } catch (err) {
      memoryStore.delete(storageKey);
      if (err instanceof ArtifactPersistenceError) {
        throw err;
      }
      const detail = err instanceof Error ? err.message : String(err);
      throw new ArtifactPersistenceError(
        artifactId,
        `Failed to durably persist document artifact "${artifactId}" to IndexedDB: ${detail}`
      );
    } finally {
      db?.close();
    }
  });
}

export async function loadArtifactBytes(
  artifactId: string,
  namespace: string = activeNamespace
): Promise<Uint8Array | null> {
  const targetNamespace = normalizeNamespace(namespace);
  if (testHooks.readDelayMs > 0) {
    await sleep(testHooks.readDelayMs);
  }
  const storageKey = resolveNamespacedArtifactKey(artifactId, targetNamespace);
  if (!hasIndexedDb()) {
    const cached = memoryStore.get(storageKey);
    return cached ? new Uint8Array(cached) : null;
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    const result = await new Promise<Uint8Array | null>((resolve, reject) => {
      const tx = db!.transaction(ARTIFACT_STORE_NAME, 'readonly');
      const req = tx.objectStore(ARTIFACT_STORE_NAME).get(storageKey);
      req.onsuccess = () => {
        const val = req.result;
        if (val instanceof Uint8Array) {
          resolve(new Uint8Array(val));
        } else if (val instanceof ArrayBuffer) {
          resolve(new Uint8Array(val));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
    if (result) {
      memoryStore.set(storageKey, result);
      return new Uint8Array(result);
    }
    memoryStore.delete(storageKey);
    return null;
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export function getCachedArtifactBytes(
  artifactId: string,
  namespace: string = activeNamespace
): Uint8Array | null {
  const storageKey = resolveNamespacedArtifactKey(artifactId, normalizeNamespace(namespace));
  const cached = memoryStore.get(storageKey);
  return cached ? new Uint8Array(cached) : null;
}

export async function deleteArtifactBytes(
  artifactId: string,
  namespace: string = activeNamespace
): Promise<void> {
  const targetNamespace = normalizeNamespace(namespace);
  return enqueueNamespaceOp(targetNamespace, async () => {
    const storageKey = resolveNamespacedArtifactKey(artifactId, targetNamespace);
    memoryStore.delete(storageKey);
    if (!hasIndexedDb()) return;
    let db: IDBDatabase | null = null;
    try {
      db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db!.transaction(ARTIFACT_STORE_NAME, 'readwrite');
        tx.objectStore(ARTIFACT_STORE_NAME).delete(storageKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Ignore single-key cleanup errors during rollback
    } finally {
      db?.close();
    }
  });
}

/**
 * Clears ONLY the artifacts belonging to the specified environment namespace,
 * preserving all artifacts stored in other environments.
 *
 * Race & durability guarantees:
 * - Synchronously bumps the namespace reset epoch BEFORE awaiting storage cleanup so any
 *   stale in-flight writes from before the reset abort cleanly instead of resurrecting data.
 * - Serialized on the per-namespace queue so writes initiated AFTER clearArtifactNamespace
 *   execute strictly AFTER cleanup completes and can never be wiped by an earlier pending reset.
 * - Throws ArtifactPersistenceError on cleanup failure so callers can surface & retry the reset.
 */
export async function clearArtifactNamespace(namespace: string): Promise<void> {
  const targetNamespace = normalizeNamespace(namespace);
  const nextEpoch = getNamespaceResetEpoch(targetNamespace) + 1;
  namespaceResetEpochs.set(targetNamespace, nextEpoch);

  return enqueueNamespaceOp(targetNamespace, async () => {
    if (testHooks.clearDelayMs > 0) {
      await sleep(testHooks.clearDelayMs);
    }

    if (testHooks.failClearMessage) {
      throw new ArtifactPersistenceError(
        `namespace:${targetNamespace}`,
        testHooks.failClearMessage
      );
    }

    const isLive = targetNamespace === 'live';
    const targetPrefix = `${NAMESPACE_PREFIX}${targetNamespace}::`;

    const matchesNamespace = (key: string): boolean => {
      if (isLive) {
        return !key.startsWith(NAMESPACE_PREFIX);
      }
      return key.startsWith(targetPrefix);
    };

    if (!hasIndexedDb()) {
      for (const key of Array.from(memoryStore.keys())) {
        if (matchesNamespace(key)) {
          memoryStore.delete(key);
        }
      }
      return;
    }

    let db: IDBDatabase | null = null;
    try {
      db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db!.transaction(ARTIFACT_STORE_NAME, 'readwrite');
        const store = tx.objectStore(ARTIFACT_STORE_NAME);
        const req = store.getAllKeys();
        req.onsuccess = () => {
          const keys = req.result;
          for (const rawKey of keys) {
            if (typeof rawKey === 'string' && matchesNamespace(rawKey)) {
              store.delete(rawKey);
            }
          }
        };
        req.onerror = () =>
          reject(req.error ?? new Error(`Failed reading keys for namespace "${targetNamespace}".`));
        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(tx.error ?? new Error(`Failed clearing artifacts for namespace "${targetNamespace}".`));
        tx.onabort = () =>
          reject(tx.error ?? new Error(`Aborted clearing artifacts for namespace "${targetNamespace}".`));
      });

      for (const key of Array.from(memoryStore.keys())) {
        if (matchesNamespace(key)) {
          memoryStore.delete(key);
        }
      }
    } catch (err) {
      if (err instanceof ArtifactPersistenceError) {
        throw err;
      }
      const detail = err instanceof Error ? err.message : String(err);
      throw new ArtifactPersistenceError(
        `namespace:${targetNamespace}`,
        `Failed to clear artifacts for environment "${targetNamespace}": ${detail}`
      );
    } finally {
      db?.close();
    }
  });
}

export async function clearAllArtifactBytes(): Promise<void> {
  memoryStore.clear();
  if (!hasIndexedDb()) return;
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(ARTIFACT_STORE_NAME, 'readwrite');
      tx.objectStore(ARTIFACT_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new ArtifactPersistenceError(
      'all',
      `Failed to clear IndexedDB artifact store: ${detail}`
    );
  } finally {
    db?.close();
  }
}

/**
 * Computes a deterministic SHA-256 hex digest of binary bytes using Web Crypto API
 * (works identically in Chromium and Node.js 22+).
 */
export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface PersistedBinaryFileResult {
  artifactId: string;
  sizeBytes: number;
  sha256: string;
  namespace: string;
}

/**
 * Computes SHA-256 and durably persists binary file bytes BEFORE any metadata is saved.
 * Captures the target namespace immediately so mid-flight switches never misroute bytes.
 */
export async function saveVerifiedBinaryFile(
  artifactId: string,
  bytes: Uint8Array,
  namespace: string = activeNamespace
): Promise<PersistedBinaryFileResult> {
  const targetNamespace = normalizeNamespace(namespace);
  const sha256 = await computeSha256Hex(bytes);
  await saveArtifactBytes(artifactId, bytes, targetNamespace);
  return {
    artifactId,
    sizeBytes: bytes.byteLength,
    sha256,
    namespace: targetNamespace,
  };
}

export type VerifiedArtifactResult =
  | { ok: true; bytes: Uint8Array; sha256: string }
  | { ok: false; reason: 'missing' | 'hash-mismatch' | 'corrupted'; error: string };

/**
 * Loads an artifact and strictly verifies its SHA-256 hash against the expected digest.
 * Never returns unverified, missing, or tampered bytes.
 */
export async function loadAndVerifyArtifactBytes(
  artifactId: string | undefined,
  expectedSha256: string | undefined,
  label: string,
  namespace: string = activeNamespace
): Promise<VerifiedArtifactResult> {
  const targetNamespace = normalizeNamespace(namespace);
  if (!artifactId) {
    return {
      ok: false,
      reason: 'missing',
      error: `Document unavailable: "${label}" does not reference a persisted immutable artifact.`,
    };
  }
  const bytes = await loadArtifactBytes(artifactId, targetNamespace);
  if (!bytes || bytes.length === 0) {
    return {
      ok: false,
      reason: 'missing',
      error: `Document unavailable: the stored immutable artifact for "${label}" is missing from browser storage.`,
    };
  }
  const actualSha256 = await computeSha256Hex(bytes);
  if (!expectedSha256) {
    return {
      ok: false,
      reason: 'corrupted',
      error: `Document unavailable: "${label}" is missing its integrity SHA-256 checksum.`,
    };
  }
  if (actualSha256 !== expectedSha256) {
    return {
      ok: false,
      reason: 'hash-mismatch',
      error: `Document integrity error: "${label}" failed SHA-256 verification (expected ${expectedSha256.slice(0, 12)}, got ${actualSha256.slice(0, 12)}).`,
    };
  }
  return { ok: true, bytes, sha256: actualSha256 };
}

export function formatExactFileSize(sizeBytes: number): string {
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`;
  }
  if (sizeBytes < 1024 * 1024) {
    return `${(sizeBytes / 1024).toFixed(1)} KB`;
  }
  return `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`;
}
