// RFC 8785 — JSON Canonicalization Scheme (JCS).
//
// Rastro hashes and signs the canonical form of an entry, never the
// pretty-printed JSON. The rules this module enforces:
//   - no whitespace;
//   - object keys sorted by UTF-16 code units, recursively;
//   - strings escaped as ECMAScript JSON.stringify does (control characters,
//     quote and backslash), with lone surrogates rejected;
//   - numbers serialized as ECMAScript does (finite only; -0 becomes 0).

const ESCAPES = {
  0x08: "\\b",
  0x09: "\\t",
  0x0a: "\\n",
  0x0c: "\\f",
  0x0d: "\\r",
};

function quote(value) {
  let out = '"';
  for (const character of value) {
    const code = character.codePointAt(0);
    if (code >= 0xd800 && code <= 0xdfff) {
      // A surrogate outside a pair would make the encoding ambiguous.
      throw new Error("JCS: lone surrogate in string");
    }
    if (code < 0x20) {
      out += ESCAPES[code] || `\\u${code.toString(16).padStart(4, "0")}`;
    } else if (code === 0x22) {
      out += '\\"';
    } else if (code === 0x5c) {
      out += "\\\\";
    } else {
      out += character;
    }
  }
  return out + '"';
}

function emit(value) {
  if (value === null) return "null";
  const type = typeof value;
  if (type === "boolean") return value ? "true" : "false";
  if (type === "number") {
    if (!Number.isFinite(value)) throw new Error("JCS: non-finite number");
    return Object.is(value, -0) ? "0" : JSON.stringify(value);
  }
  if (type === "string") return quote(value);
  if (Array.isArray(value)) return `[${value.map(emit).join(",")}]`;
  if (type === "object") {
    if (typeof value.toJSON === "function") return emit(value.toJSON());
    const keys = Object.keys(value).sort();
    const pairs = keys.map((key) => `${quote(key)}:${emit(value[key])}`);
    return `{${pairs.join(",")}}`;
  }
  throw new Error(`JCS: unsupported ${type}`);
}

/**
 * Return the canonical JSON text for a value.
 *
 * @param {unknown} value JSON-compatible value.
 * @returns {string} Canonical JSON text.
 * @throws {Error} On values JSON cannot represent canonically.
 */
export function canonicalize(value) {
  return emit(value);
}
