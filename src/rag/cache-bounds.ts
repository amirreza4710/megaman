import { readSync } from "node:fs";
import type { FileHandle } from "node:fs/promises";
import { SecurityError } from "../security/errors.js";

const MIB = 1024 * 1024;
export const RAG_CACHE_LIMITS = Object.freeze({
  vectorIndex: 64 * MIB,
  webuiChunks: 64 * MIB,
  webuiManifest: 8 * MIB,
  webuiGraph: 8 * MIB,
});

export function assertCacheByteLimit(size: number, limit: number): void {
  if (!Number.isSafeInteger(size) || size < 0 || size > limit) {
    throw new SecurityError("E_RESOURCE_LIMIT", `RAG cache exceeds ${limit} bytes`);
  }
}

function boundedBuffer(size: number, limit: number): Buffer {
  assertCacheByteLimit(size, limit);
  // One extra byte detects growth after the descriptor stat without reading an
  // unbounded stream. A changing cache must be retried/rebuilt, not accepted.
  return Buffer.allocUnsafe(size + 1);
}

function decodeSnapshot(buffer: Buffer, bytesRead: number, size: number): string {
  if (bytesRead > size) throw new SecurityError("E_RESOURCE_LIMIT", "RAG cache grew during read");
  return buffer.subarray(0, bytesRead).toString("utf8");
}

export async function readBoundedCache(handle: FileHandle, size: number, limit: number): Promise<string> {
  const buffer = boundedBuffer(size, limit);
  let total = 0;
  while (total < buffer.length) {
    const { bytesRead } = await handle.read(buffer, total, buffer.length - total, null);
    if (!bytesRead) break;
    total += bytesRead;
  }
  return decodeSnapshot(buffer, total, size);
}

export function readBoundedCacheSync(fd: number, size: number, limit: number): string {
  const buffer = boundedBuffer(size, limit);
  let total = 0;
  while (total < buffer.length) {
    const bytesRead = readSync(fd, buffer, total, buffer.length - total, null);
    if (!bytesRead) break;
    total += bytesRead;
  }
  return decodeSnapshot(buffer, total, size);
}
