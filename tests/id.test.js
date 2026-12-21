import { describe, expect, it } from "vitest";
import {
  base58Decode,
  base58Encode,
  didFromPublicKey,
  fromHex,
  generateIdentity,
  parsePublicKey,
  privateKeyFromSeed,
  publicKeyFromDid,
  signBytes,
  supportsEd25519,
  toHex,
  verifyBytes,
} from "../public/rastro-core/id.js";

const RFC8032_SEED = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60";
const RFC8032_PUBLIC = "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a";
const RFC8032_SIGNATURE =
  "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b";
// did:key derived from the RFC 8032 test-1 public key with Rastro's encoder.
// The encoding is checked against the multicodec layout; the identifier itself
// has not been verified against a published external did:key vector.
const RFC8032_DID = "did:key:z6MktwupdmLXVVqTzCw4i46r4uGyosGXRnR3XjN4Zq7oMMsw";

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

  it("matches RFC 8032 test vector 1 (empty message)", async () => {
    const privateKey = await privateKeyFromSeed(RFC8032_SEED);
    const signature = await signBytes(privateKey, new Uint8Array());
    expect(toHex(signature)).toBe(RFC8032_SIGNATURE);
    expect(await verifyBytes(fromHex(RFC8032_PUBLIC), signature, new Uint8Array())).toBe(true);
  });

  it("encodes and decodes an Ed25519 did:key", async () => {
    expect(didFromPublicKey(fromHex(RFC8032_PUBLIC))).toBe(RFC8032_DID);
    expect(toHex(publicKeyFromDid(RFC8032_DID))).toBe(RFC8032_PUBLIC);
    expect(parsePublicKey(RFC8032_PUBLIC)).toEqual(fromHex(RFC8032_PUBLIC));
    expect(parsePublicKey(RFC8032_DID)).toEqual(fromHex(RFC8032_PUBLIC));
    expect(parsePublicKey(`z${RFC8032_DID.slice("did:key:z".length)}`)).toEqual(
      fromHex(RFC8032_PUBLIC),
    );
  });

  it("generates a non-extractable private key", async () => {
    const identity = await generateIdentity();
    expect(identity.privateKey.extractable).toBe(false);
    await expect(globalThis.crypto.subtle.exportKey("pkcs8", identity.privateKey)).rejects.toThrow();
    expect(identity.publicKeyRaw).toHaveLength(32);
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
