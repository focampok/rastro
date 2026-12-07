import { describe, expect, it } from "vitest";
import { canonicalize } from "../src/rastro/canonical.js";
import {
  canonicalPayload,
  createPayload,
  GENESIS_PREV,
  hashPayload,
  payloadOf,
  sha256Hex,
} from "../src/rastro/chain.js";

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
