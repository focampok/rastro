// Secret redaction for anything that reaches the ledger, the export or the UI.
//
// Two layers:
//   1. field names: any key containing key/token/secret/authorization/bearer/
//      credential/password is dropped before hashing;
//   2. values: known credential shapes are replaced with [redacted] in every
//      string, including what, permission and why.
//
// Redaction is applied before hashing, so a leaked value never produces a
// stable hash of the secret either.

const SENSITIVE_KEY = /(key|token|secret|authorization|bearer|credential|password)/i;

const SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{8,}/g,
  /\botk_v1_[A-Za-z0-9_-]+/g,
  /\bAIza[0-9A-Za-z_-]{16,}/g,
  /\bAQ\.[A-Za-z0-9_-]{8,}/g,
  /\bghp_[A-Za-z0-9]{20,}/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,
];

const MAX_TEXT = 2000;

/**
 * Replace known credential shapes in a string.
 *
 * @param {unknown} value Value to sanitize.
 * @param {number} maxLength Maximum output length.
 * @returns {string} Sanitized text.
 */
export function sanitizeText(value, maxLength = MAX_TEXT) {
  if (value === null || value === undefined) return "";
  let text = typeof value === "string" ? value : JSON.stringify(value);
  if (typeof text !== "string") text = String(value);
  for (const pattern of SECRET_PATTERNS) text = text.replace(pattern, "[redacted]");
  return text.slice(0, maxLength);
}

/**
 * Deep copy with sensitive keys removed and secret-shaped values redacted.
 *
 * @param {unknown} value Value to redact.
 * @param {number} depth Current depth.
 * @param {WeakSet} seen Cycle guard.
 * @returns {unknown} Safe value.
 */
export function redact(value, depth = 0, seen = new WeakSet()) {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (typeof value === "string") return sanitizeText(value);
  if (typeof value !== "object") return sanitizeText(value);
  if (depth > 8) return "[depth]";
  if (seen.has(value)) return "[cyclic]";
  seen.add(value);
  if (Array.isArray(value)) {
    return value.slice(0, 200).map((item) => redact(item, depth + 1, seen));
  }
  const output = {};
  for (const [key, item] of Object.entries(value)) {
    if (SENSITIVE_KEY.test(key)) continue;
    if (typeof item === "function" || typeof item === "undefined") continue;
    output[key] = redact(item, depth + 1, seen);
  }
  return output;
}

/**
 * True when a string still carries a known credential shape.
 *
 * @param {string} text Text to inspect.
 * @returns {boolean} Whether a secret pattern remains.
 */
export function containsSecret(text) {
  if (typeof text !== "string") return false;
  return SECRET_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  });
}

export { SENSITIVE_KEY, SECRET_PATTERNS };
