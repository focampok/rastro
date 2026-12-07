// Hash chain helpers.
//
// An entry's hash is SHA-256 over the canonical JSON of the entry without
// "hash" and "signature". The signature is Ed25519 over those same bytes. Each
// entry's "prev" is the previous entry's hash for that agent; the genesis prev
// is 64 zeros.

import { canonicalize } from "./canonical.js";
import { toHex } from "./id.js";

export const GENESIS_PREV = "0".repeat(64);

/**
 * SHA-256 as lowercase hexadecimal.
 *
 * @param {string|Uint8Array} input Text or bytes.
 * @returns {Promise<string>} Hexadecimal digest.
 */
export async function sha256Hex(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));
  return toHex(digest);
}

/**
 * Copy of an entry without the fields that are computed from it.
 *
 * @param {object} entry Ledger entry.
 * @returns {object} The signed payload.
 */
export function payloadOf(entry) {
  const { hash, signature, ...payload } = entry;
  void hash;
  void signature;
  return payload;
}

/**
 * Canonical JSON of the signed payload.
 *
 * @param {object} entry Ledger entry.
 * @returns {string} Canonical text.
 */
export function canonicalPayload(entry) {
  return canonicalize(payloadOf(entry));
}

/**
 * Recompute an entry's hash.
 *
 * @param {object} entry Ledger entry.
 * @returns {Promise<string>} Hexadecimal SHA-256.
 */
export async function hashPayload(entry) {
  return sha256Hex(canonicalPayload(entry));
}

/**
 * Build the unsigned payload of a new entry.
 *
 * @param {{did: string, seq: number, timestamp: string, what: string, permission: string, dataRef: string, why: string, prev: string}} fields
 * @returns {object} Payload ready to canonicalize.
 */
export function createPayload(fields) {
  return {
    did: fields.did,
    seq: fields.seq,
    timestamp: fields.timestamp,
    what: fields.what,
    permission: fields.permission,
    dataRef: fields.dataRef,
    why: fields.why,
    prev: fields.prev,
  };
}
