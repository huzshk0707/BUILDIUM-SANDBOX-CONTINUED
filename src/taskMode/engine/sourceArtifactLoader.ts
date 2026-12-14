import type { TaskSourceArtifactSpec } from '../../types/taskMode';
import { computeSha256Hex } from '../../utils/documentBlobStore';

export interface VerifiedSourceArtifactBytes {
  bytes: Uint8Array;
  sha256: string;
  sizeBytes: number;
  fileName: string;
}

/**
 * Loads any registered Task Mode source document (either in-browser via fetch or in Node unit
 * tests via fs/promises) and strictly verifies its exact byte size and SHA-256 digest against
 * the immutable manifest entry before returning it.
 */
export async function loadVerifiedSourceArtifactBytes(
  spec: TaskSourceArtifactSpec
): Promise<VerifiedSourceArtifactBytes> {
  let bytes: Uint8Array;

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    const res = await fetch(spec.assetPath);
    if (!res.ok) {
      throw new Error(
        `Unable to load source document "${spec.fileName}" from ${spec.assetPath} (HTTP ${res.status}).`
      );
    }
    bytes = new Uint8Array(await res.arrayBuffer());
  } else {
    const { readFile } = await import('node:fs/promises');
    const { resolve } = await import('node:path');
    const relativeAsset = spec.assetPath.replace(/^\/+/, '');
    const filePath = resolve(process.cwd(), 'public', relativeAsset);
    bytes = new Uint8Array(await readFile(filePath));
  }

  const sha256 = await computeSha256Hex(bytes);
  if (bytes.byteLength !== spec.sizeBytes || sha256 !== spec.sha256) {
    throw new Error(
      `Integrity error for "${spec.fileName}": expected ${spec.sizeBytes} bytes / ${spec.sha256.slice(0, 12)}, got ${bytes.byteLength} bytes / ${sha256.slice(0, 12)}.`
    );
  }

  return {
    bytes,
    sha256,
    sizeBytes: bytes.byteLength,
    fileName: spec.fileName,
  };
}
