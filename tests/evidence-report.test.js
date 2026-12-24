import { describe, expect, it } from "vitest";
import { generateEvidenceReport } from "../src/ui/evidence-report.js";

const ledger = {
  format: "rastro-log-v1",
  agents: [{ did: "did:key:zabc", entries: [
    { seq: 0, timestamp: "2026-12-20T10:00:00.000Z", what: "trace start", permission: "kind=agent" },
    { seq: 1, timestamp: "2026-12-20T10:01:00.000Z", what: "action allowed archive", permission: "rule=allow-archive" },
    { seq: 2, timestamp: "2026-12-20T10:02:00.000Z", what: "action blocked purge", permission: "rule=deny-purge" },
  ] }],
};
const verification = { ok: true, coverage: [{ did: "did:key:zabc", protectedTo: 1 }] };
const policy = { network: "rastro", default: "deny", rules: [{ id: "allow-archive" }] };

describe("technical evidence report", () => {
  it("counts actual events and policy decisions and carries hash and witness coverage", () => {
    const { json } = generateEvidenceReport({ ledger, verification, policy, policyHash: "a".repeat(64), origin: "https://rastro.example", language: "en" });
    expect(json.eventCounts).toEqual({ trace: 1, action: 2 });
    expect(json.decisions).toEqual({ allowed: { "allow-archive": 1 }, blocked: { "deny-purge": 1 } });
    expect(json.policy.sha256).toBe("a".repeat(64));
    expect(json.witnessCoverage[0].protectedTo).toBe(1);
    expect(json.verification.level).toContain("Verified with cross-origin witness");
  });
  it("states unavailable fields, localizes both formats, and redacts BYOK canaries", () => {
    const canary = "sk-RASTRO-CANARY-123456789";
    const input = { ...ledger, agents: [{ ...ledger.agents[0], entries: [{ what: `tool ${canary}`, permission: canary, timestamp: "2026-12-20T10:00:00Z" }] }] };
    const es = generateEvidenceReport({ ledger: input, verification: { ok: true, coverage: [] }, policy: null, language: "es", agentInfo: [{ did: "did:key:zabc", agent: canary }] });
    const en = generateEvidenceReport({ ledger: input, verification: { ok: true, coverage: [] }, policy: null, language: "en" });
    expect(JSON.stringify(es)).not.toContain(canary);
    expect(JSON.stringify(en)).not.toContain(canary);
    expect(es.json.period.last).toBe("2026-12-20T10:00:00Z");
    expect(es.json.policy).toContain("no disponible");
    expect(es.markdown).toContain("no es asesoría legal ni certificación");
    expect(en.markdown).toContain("not legal advice or certification");
    expect(JSON.stringify(es)).not.toMatch(/blockchain|web3|inmutable|immutable/i);
  });
});
