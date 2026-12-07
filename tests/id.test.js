import { describe, expect, it } from "vitest";
import {
  base58Decode,
  base58Encode,
  didFromPublicKey,
  fromHex,
  generateIdentity,
  parsePublicKey,
  publicKeyFromDid,
  signBytes,
  supportsEd25519,
  toHex,
  verifyBytes,
} from "../src/rastro/id.js";

describe("base58btc", () => {
  it("matches a known vector", () => {
    expect(base58Encode(new TextEncoder().encode("hello world"))).toBe("StV1DL6CwTryKyV");
  });

  it("round-trips random bytes, including leading zeros", () => {
    const bytes = new Uint8Array(40);
    globalThis.crypto.getRandomValues(bytes);
    bytes[0] = 0;
    bytes[1] = 0;
    expect(base58Decode(base58Encode(bytes))).toEqual(bytes);
  });
});

describe("did:key and Ed25519", () => {
  it("supports Ed25519 in this runtime", async () => {
    expect(await supportsEd25519()).toBe(true);
  });

  it("encodes and decodes an Ed25519 did:key", async () => {
    const identity = await generateIdentity();
    expect(identity.did.startsWith("did:key:z")).toBe(true);
    expect(didFromPublicKey(identity.publicKeyRaw)).toBe(identity.did);
    expect(toHex(publicKeyFromDid(identity.did))).toBe(identity.publicKeyHex);
    expect(publicKeyFromDid(identity.did)).toEqual(identity.publicKeyRaw);
    expect(parsePublicKey(identity.publicKeyHex)).toEqual(identity.publicKeyRaw);
    expect(parsePublicKey(`z${identity.did.slice("did:key:z".length)}`)).toEqual(identity.publicKeyRaw);
  });

  it("signs and verifies, and rejects a tampered message", async () => {
    const identity = await generateIdentity();
    const message = new TextEncoder().encode("rastro");
    const signature = await signBytes(identity.privateKey, message);
    expect(await verifyBytes(identity.publicKeyRaw, signature, message)).toBe(true);
    const tampered = new TextEncoder().encode("Rastro");
    expect(await verifyBytes(identity.publicKeyRaw, signature, tampered)).toBe(false);
    const badSignature = fromHex("00".repeat(64));
    expect(await verifyBytes(identity.publicKeyRaw, badSignature, message)).toBe(false);
  });
});
