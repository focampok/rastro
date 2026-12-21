import { describe, expect, it } from "vitest";
import { canonicalize } from "../public/rastro-core/canonical.js";
import {
  canonicalPayload,
  createPayload,
  GENESIS_PREV,
  hashPayload,
  payloadOf,
  sha256Hex,
} from "../public/rastro-core/chain.js";
import { privateKeyFromSeed, signBytes, toHex } from "../public/rastro-core/id.js";

const RFC8032_SEED = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60";

describe("hash chain", () => {
  it("computes the known SHA-256 of 'abc'", async () => {
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("builds the documented payload and strips hash/signature", () => {
    const payload = createPayload({
      did: "did:key:zExample",
      seq: 0,
      timestamp: "2026-12-07T00:00:00.000Z",
      what: "agent rastro_desk start",
      permission: "origin=http://localhost:5173; kind=agent",
      dataRef: "sha256:00",
      why: "not provided by trace",
      prev: GENESIS_PREV,
    });
    const entry = { ...payload, hash: "aa", signature: "bb" };
    expect(payloadOf(entry)).toEqual(payload);
    expect(canonicalPayload(entry)).toBe(canonicalize(payload));
  });

  it("matches the pinned known-answer entry", async () => {
    const payload = createPayload({
      did: "did:key:z6MktwupdmLXVVqTzCw4i46r4uGyosGXRnR3XjN4Zq7oMMsw",
      seq: 0,
      timestamp: "2026-12-07T00:00:00.000Z",
      what: "agent rastro_desk start",
      permission: "origin=localhost:5173; kind=agent",
      dataRef: "sha256:00",
      why: "not provided by trace",
      prev: GENESIS_PREV,
    });
    const canonical =
      '{"dataRef":"sha256:00","did":"did:key:z6MktwupdmLXVVqTzCw4i46r4uGyosGXRnR3XjN4Zq7oMMsw","permission":"origin=localhost:5173; kind=agent","prev":"0000000000000000000000000000000000000000000000000000000000000000","seq":0,"timestamp":"2026-12-07T00:00:00.000Z","what":"agent rastro_desk start","why":"not provided by trace"}';
    const hash = "a37f01f57ae6490b3e039f5de90a24b281fef67477bff1ee97fa8825f2f00dbf";
    const signature =
      "86a46297b51dc0d52fb33e0005a309f2cd57c7f450eefb4d75249c967773224c8eb9b5f9a580539b576a6f96cb4d288efe8c4bdf1c1db947e5aaff5c9e94950e";

    expect(canonicalize(payload)).toBe(canonical);
    expect(await hashPayload(payload)).toBe(hash);
    const privateKey = await privateKeyFromSeed(RFC8032_SEED);
    expect(toHex(await signBytes(privateKey, new TextEncoder().encode(canonical)))).toBe(signature);
  });

  it("changes the hash when any signed field changes", async () => {
    const payload = createPayload({
      did: "did:key:zExample",
      seq: 1,
      timestamp: "2026-12-07T00:00:00.000Z",
      what: "tool website_get_ledger_state start",
      permission: "kind=tool",
      dataRef: "sha256:00",
      why: "not provided by trace",
      prev: GENESIS_PREV,
    });
    const hash = await hashPayload(payload);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashPayload({ ...payload, what: "changed" })).not.toBe(hash);
  });

  it("uses 64 zeros as the genesis prev", () => {
    expect(GENESIS_PREV).toBe("0".repeat(64));
  });
});
