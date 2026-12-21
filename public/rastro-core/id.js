// Agent identity: Ed25519 keys generated in the browser and encoded as did:key.
//
// did:key layout for Ed25519:
//   "did:key:z" + base58btc(0xed 0x01 || 32-byte public key)
//
// The private key is generated non-extractable: it can sign, but no script can
// export its bytes. It never leaves IndexedDB.

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_MAP = new Map([...BASE58].map((character, index) => [character, index]));
const ED25519_MULTICODEC = [0xed, 0x01];
const DID_PREFIX = "did:key:z";

let ed25519Support;

/**
 * Encode bytes as base58btc.
 *
 * @param {Uint8Array} bytes Bytes to encode.
 * @returns {string} Base58 text.
 */
export function base58Encode(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new Error("base58: expected bytes");
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;
  let number = 0n;
  for (const byte of bytes) number = number * 256n + BigInt(byte);
  let text = "";
  while (number > 0n) {
    text = BASE58[Number(number % 58n)] + text;
    number /= 58n;
  }
  return "1".repeat(zeros) + text;
}

/**
 * Decode base58btc text to bytes.
 *
 * @param {string} text Base58 text.
 * @returns {Uint8Array} Decoded bytes.
 */
export function base58Decode(text) {
  if (typeof text !== "string") throw new Error("base58: expected text");
  let number = 0n;
  for (const character of text) {
    const value = BASE58_MAP.get(character);
    if (value === undefined) throw new Error(`base58: invalid character '${character}'`);
    number = number * 58n + BigInt(value);
  }
  const bytes = [];
  while (number > 0n) {
    bytes.unshift(Number(number % 256n));
    number /= 256n;
  }
  let zeros = 0;
  while (zeros < text.length && text[zeros] === "1") zeros += 1;
  return Uint8Array.from([...Array(zeros).fill(0), ...bytes]);
}

/**
 * Convert bytes to lowercase hexadecimal.
 *
 * @param {Uint8Array} bytes Bytes.
 * @returns {string} Hexadecimal text.
 */
export function toHex(bytes) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Convert hexadecimal text to bytes.
 *
 * @param {string} text Hexadecimal text.
 * @returns {Uint8Array} Bytes.
 */
export function fromHex(text) {
  if (typeof text !== "string" || text.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(text)) {
    throw new Error("hex: invalid text");
  }
  const bytes = new Uint8Array(text.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(text.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Build the did:key identifier for a raw Ed25519 public key.
 *
 * @param {Uint8Array} rawPublicKey 32-byte public key.
 * @returns {string} did:key identifier.
 */
export function didFromPublicKey(rawPublicKey) {
  if (!(rawPublicKey instanceof Uint8Array) || rawPublicKey.length !== 32) {
    throw new Error("did:key: an Ed25519 public key is 32 bytes");
  }
  const prefixed = new Uint8Array(ED25519_MULTICODEC.length + rawPublicKey.length);
  prefixed.set(ED25519_MULTICODEC, 0);
  prefixed.set(rawPublicKey, ED25519_MULTICODEC.length);
  return DID_PREFIX + base58Encode(prefixed);
}

/**
 * Extract the raw Ed25519 public key from a did:key identifier.
 *
 * @param {string} did did:key identifier.
 * @returns {Uint8Array} 32-byte public key.
 */
export function publicKeyFromDid(did) {
  if (typeof did !== "string" || !did.startsWith(DID_PREFIX)) {
    throw new Error("did:key: unsupported identifier");
  }
  const decoded = base58Decode(did.slice(DID_PREFIX.length));
  if (
    decoded.length !== ED25519_MULTICODEC.length + 32 ||
    decoded[0] !== ED25519_MULTICODEC[0] ||
    decoded[1] !== ED25519_MULTICODEC[1]
  ) {
    throw new Error("did:key: not an Ed25519 key");
  }
  return decoded.slice(ED25519_MULTICODEC.length);
}

/**
 * Parse a public key supplied as hex, multibase (z...) or did:key.
 *
 * @param {string} value Serialized public key.
 * @returns {Uint8Array} 32-byte public key.
 */
export function parsePublicKey(value) {
  if (typeof value !== "string") throw new Error("public key: expected text");
  if (/^[0-9a-fA-F]{64}$/.test(value)) return fromHex(value);
  if (value.startsWith("did:key:")) return publicKeyFromDid(value);
  if (value.startsWith("z")) {
    const decoded = base58Decode(value.slice(1));
    if (decoded.length === 32) return decoded;
    if (
      decoded.length === ED25519_MULTICODEC.length + 32 &&
      decoded[0] === ED25519_MULTICODEC[0] &&
      decoded[1] === ED25519_MULTICODEC[1]
    ) {
      return decoded.slice(ED25519_MULTICODEC.length);
    }
    throw new Error("public key: not an Ed25519 key");
  }
  throw new Error("public key: expected hex, z... or did:key");
}

/**
 * Generate a non-extractable Ed25519 key pair and its did:key identity.
 *
 * @returns {Promise<{did: string, publicKeyHex: string, publicKeyRaw: Uint8Array, privateKey: CryptoKey}>}
 */
export async function generateIdentity() {
  const keyPair = await globalThis.crypto.subtle.generateKey(
    { name: "Ed25519" },
    false,
    ["sign", "verify"],
  );
  const publicKeyRaw = new Uint8Array(
    await globalThis.crypto.subtle.exportKey("raw", keyPair.publicKey),
  );
  return {
    did: didFromPublicKey(publicKeyRaw),
    publicKeyHex: toHex(publicKeyRaw),
    publicKeyRaw,
    privateKey: keyPair.privateKey,
  };
}

/**
 * Sign bytes with an Ed25519 private key.
 *
 * @param {CryptoKey} privateKey Private key.
 * @param {Uint8Array} bytes Bytes to sign.
 * @returns {Promise<Uint8Array>} Signature.
 */
export async function signBytes(privateKey, bytes) {
  return new Uint8Array(await globalThis.crypto.subtle.sign({ name: "Ed25519" }, privateKey, bytes));
}

/**
 * Verify an Ed25519 signature.
 *
 * @param {Uint8Array} rawPublicKey 32-byte public key.
 * @param {Uint8Array} signature Signature bytes.
 * @param {Uint8Array} bytes Signed bytes.
 * @returns {Promise<boolean>} True when the signature is valid.
 */
export async function verifyBytes(rawPublicKey, signature, bytes) {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    rawPublicKey,
    { name: "Ed25519" },
    true,
    ["verify"],
  );
  return globalThis.crypto.subtle.verify({ name: "Ed25519" }, key, signature, bytes);
}

/**
 * Import a raw Ed25519 seed as a non-extractable private key (PKCS#8 wrapper).
 * Used by known-answer tests; the browser never sees a seed.
 *
 * @param {string} seedHex 32-byte seed as hex.
 * @returns {Promise<CryptoKey>} Private key.
 */
export async function privateKeyFromSeed(seedHex) {
  const seed = fromHex(seedHex);
  if (seed.length !== 32) throw new Error("seed: expected 32 bytes");
  const prefix = fromHex("302e020100300506032b657004220420");
  const pkcs8 = new Uint8Array(prefix.length + seed.length);
  pkcs8.set(prefix, 0);
  pkcs8.set(seed, prefix.length);
  return globalThis.crypto.subtle.importKey(
    "pkcs8",
    pkcs8,
    { name: "Ed25519" },
    false,
    ["sign"],
  );
}

/**
 * Detect Ed25519 support once.
 *
 * @returns {Promise<boolean>} True when WebCrypto can generate Ed25519 keys.
 */
export async function supportsEd25519() {
  if (ed25519Support !== undefined) return ed25519Support;
  try {
    await globalThis.crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"]);
    ed25519Support = true;
  } catch {
    ed25519Support = false;
  }
  return ed25519Support;
}
