// Signed receipts (rastro-receipt-v1) exchanged between two origins.
//
// A receipt proves that its issuer declared a particular head at a particular
// moment. It does not prove that the interaction's content is true. The
// signature is Ed25519 over the RFC 8785 canonical payload without "signature".
// The id is the SHA-256 of that same payload.

import { canonicalize } from "./canonical.js";
import { sha256Hex } from "./chain.js";
import { fromHex, parsePublicKey, publicKeyFromDid, signBytes, verifyBytes } from "./id.js";
import { redact } from "./redact.js";

export const RECEIPT_FORMAT = "rastro-receipt-v1";
export const MAX_RECEIPT_BYTES = 8192;
const HEX64 = /^[0-9a-f]{64}$/;
const HEX128 = /^[0-9a-f]{128}$/;

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isOrigin(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && url.origin === value.replace(/\/$/, "");
  } catch {
    return false;
  }
}

function isIsoDate(value) {
  if (typeof value !== "string") return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

/**
 * The signed part of a receipt: everything except signature.
 *
 * @param {object} receipt Receipt.
 * @returns {object} Payload.
 */
export function receiptPayload(receipt) {
  const { signature, ...payload } = receipt;
  void signature;
  return payload;
}

/**
 * SHA-256 id of a receipt.
 *
 * @param {object} receipt Receipt.
 * @returns {Promise<string>} Hex id.
 */
export function receiptId(receipt) {
  return sha256Hex(canonicalize(receiptPayload(receipt)));
}

/**
 * Build and sign a receipt.
 *
 * @param {{issuer: object, counterparty: object, interaction: object, head: object, seenHead?: object, nonce: string, issuedAt: string, privateKey: CryptoKey}} fields
 * @returns {Promise<object>} Signed receipt.
 */
export async function createReceipt({
  issuer,
  counterparty,
  interaction,
  head,
  seenHead,
  nonce,
  issuedAt,
  privateKey,
}) {
  const payload = {
    format: RECEIPT_FORMAT,
    issuer,
    counterparty,
    interaction,
    head,
    nonce,
    issuedAt,
  };
  if (seenHead) payload.seenHead = seenHead;
  const canonical = canonicalize(payload);
  const signature = [...(await signBytes(privateKey, new TextEncoder().encode(canonical)))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return { ...payload, signature };
}

/**
 * Verify a receipt's shape, signature and optionally its clock.
 *
 * @param {object} receipt Receipt.
 * @param {{enforceTime?: boolean, now?: number, maxSkewMs?: number}} [options]
 * @returns {Promise<{ok: boolean, id?: string, error?: string, payload?: object}>}
 */
export async function verifyReceipt(receipt, options = {}) {
  const { enforceTime = false, now = Date.now(), maxSkewMs = 10 * 60 * 1000 } = options;
  if (!isObject(receipt)) return { ok: false, error: "The receipt is not a JSON object." };
  if (receipt.format !== RECEIPT_FORMAT) {
    return { ok: false, error: `Unknown receipt format: ${String(receipt.format)}.` };
  }
  if (typeof receipt.signature !== "string" || !HEX128.test(receipt.signature)) {
    return { ok: false, error: "The receipt signature is missing or malformed." };
  }
  const issuer = receipt.issuer;
  if (
    !isObject(issuer) ||
    typeof issuer.did !== "string" ||
    typeof issuer.agent !== "string" ||
    !isOrigin(issuer.origin)
  ) {
    return { ok: false, error: "The receipt issuer is malformed." };
  }
  const counterparty = receipt.counterparty;
  if (
    !isObject(counterparty) ||
    !isOrigin(counterparty.origin) ||
    (counterparty.did !== undefined && typeof counterparty.did !== "string")
  ) {
    return { ok: false, error: "The receipt counterparty is malformed." };
  }
  const interaction = receipt.interaction;
  if (
    !isObject(interaction) ||
    typeof interaction.hash !== "string" ||
    !HEX64.test(interaction.hash) ||
    !isIsoDate(interaction.at) ||
    typeof interaction.network !== "string" ||
    !["inbound", "outbound"].includes(interaction.direction)
  ) {
    return { ok: false, error: "The receipt interaction is malformed." };
  }
  const head = receipt.head;
  if (
    !isObject(head) ||
    !Number.isInteger(head.seq) ||
    head.seq < 0 ||
    typeof head.hash !== "string" ||
    !HEX64.test(head.hash)
  ) {
    return { ok: false, error: "The receipt head is malformed." };
  }
  if (receipt.seenHead !== undefined) {
    const seen = receipt.seenHead;
    if (
      !isObject(seen) ||
      typeof seen.did !== "string" ||
      !Number.isInteger(seen.seq) ||
      seen.seq < 0 ||
      typeof seen.hash !== "string" ||
      !HEX64.test(seen.hash)
    ) {
      return { ok: false, error: "The receipt seenHead is malformed." };
    }
  }
  if (typeof receipt.nonce !== "string" || receipt.nonce.length < 8 || receipt.nonce.length > 200) {
    return { ok: false, error: "The receipt nonce is missing or malformed." };
  }
  if (!isIsoDate(receipt.issuedAt)) {
    return { ok: false, error: "The receipt issuedAt is not an ISO-8601 timestamp." };
  }
  if (JSON.stringify(receipt).length > MAX_RECEIPT_BYTES) {
    return { ok: false, error: `The receipt exceeds ${MAX_RECEIPT_BYTES} bytes.` };
  }
  if (enforceTime) {
    const issued = Date.parse(receipt.issuedAt);
    if (Math.abs(now - issued) > maxSkewMs) {
      return { ok: false, error: "The receipt clock is outside the allowed window." };
    }
  }

  let publicKey;
  try {
    publicKey = parsePublicKey(issuer.did);
    const derived = publicKeyFromDid(issuer.did);
    if (derived.length !== publicKey.length) throw new Error("did/public key mismatch");
  } catch (error) {
    return { ok: false, error: `The receipt issuer did cannot be read: ${error.message}` };
  }

  try {
    const valid = await verifyBytes(
      publicKey,
      fromHex(receipt.signature),
      new TextEncoder().encode(canonicalize(receiptPayload(receipt))),
    );
    if (!valid) return { ok: false, error: "The receipt signature is not valid for its issuer." };
  } catch (error) {
    return { ok: false, error: `The receipt signature cannot be verified: ${error.message}` };
  }

  return { ok: true, id: await receiptId(receipt), payload: receiptPayload(receipt) };
}

/**
 * Hash of a redacted remote interaction. Never hashes raw request/response text
 * into the receipt's public fields; only the hashes are included.
 *
 * @param {{peerOrigin: string, network: string, requestPayload: unknown, responsePreview: unknown}} interaction
 * @returns {Promise<{hash: string, requestHash: string, responseHash: string}>}
 */
export async function interactionHash({ peerOrigin, network, requestPayload, responsePreview }) {
  const requestHash = await sha256Hex(canonicalize(redact(requestPayload ?? {})));
  const responseHash = await sha256Hex(canonicalize(redact(responsePreview ?? "")));
  const hash = await sha256Hex(
    canonicalize({ peerOrigin: String(peerOrigin || ""), network: String(network || ""), requestHash, responseHash }),
  );
  return { hash, requestHash, responseHash };
}

/**
 * True when a value claims to be a receipt.
 *
 * @param {unknown} value Value.
 * @returns {boolean} Whether it has the receipt format marker.
 */
export function isReceipt(value) {
  return isObject(value) && value.format === RECEIPT_FORMAT;
}
