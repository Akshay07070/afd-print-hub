// Web Crypto SHA-256 helper for client-side password & PIN hashing
// Note: Full production security requires server-side auth (e.g. Firebase Authentication).

const HASH_PREFIX = "sha256:";

export function isHashedSecret(value) {
  return typeof value === "string" && value.startsWith(HASH_PREFIX);
}

export async function hashSecret(plain, salt = "") {
  const raw = `${salt}:${String(plain || "")}`;
  if (typeof globalThis.crypto?.subtle?.digest === "function") {
    const data = new TextEncoder().encode(raw);
    const buf = await globalThis.crypto.subtle.digest("SHA-256", data);
    const hex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `${HASH_PREFIX}${hex}`;
  }
  // Fallback deterministic hash only if Web Crypto is unavailable in an older context
  let h = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${HASH_PREFIX}${(h >>> 0).toString(16).padStart(8, "0")}`;
}

export async function verifySecret(plain, stored, salt = "") {
  if (!stored) return false;
  if (isHashedSecret(stored)) {
    const candidate = await hashSecret(plain, salt);
    return candidate === stored;
  }
  // Backward compatibility for legacy plaintext records (migrated on login)
  return String(plain) === String(stored);
}
