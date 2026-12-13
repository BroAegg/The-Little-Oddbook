/**
 * Generates an RFC 4122 v4 UUID using Web Crypto (`crypto.randomUUID()`),
 * with a safe fallback for non-secure contexts or older runtimes.
 */
export function generateId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  // Safe RFC 4122 v4 fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Returns a current UTC ISO-8601 timestamp string suitable for Postgres timestamptz */
export function nowIso(): string {
  return new Date().toISOString();
}
