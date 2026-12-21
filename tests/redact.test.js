import { describe, expect, it } from "vitest";
import {
  containsSecret,
  redact,
  sanitizeText,
  SECRET_PATTERNS,
} from "../public/rastro-core/redact.js";

const CANARY = "sk-RASTRO-CANARY-1234567890";

describe("secret redaction", () => {
  it("drops sensitive field names by substring", () => {
    const value = redact({
      safe: "visible",
      byokKey: CANARY,
      openrouterKey: CANARY,
      access_token: CANARY,
      refreshToken: CANARY,
      "x-api-key": CANARY,
      authorization: `Bearer ${CANARY}`,
      password: "hunter2",
      credential: "abc",
      keySource: "local BYOK (not shown)",
    });
    expect(value).toEqual({ safe: "visible" });
  });

  it("redacts known credential shapes in string values", () => {
    const samples = [
      CANARY,
      "otk_v1_abcdefghijklmnop",
      "AIzaSyA1234567890abcdefghijklmnop",
      "AQ.Ab8RN6LioS7k0IpyRmB7Jx9h0F3x4y5z",
      `Bearer ${CANARY}`,
      "ghp_1234567890abcdefghijklmnopqrstuvwx",
      "xoxb-1234567890-abcdefghijkl",
    ];
    for (const sample of samples) {
      expect(sanitizeText(`prefix ${sample} suffix`)).toContain("[redacted]");
      expect(containsSecret(sanitizeText(`prefix ${sample} suffix`))).toBe(false);
    }
  });

  it("does not redact ordinary words that merely contain 'sk-' later", () => {
    expect(sanitizeText("risk-based and risk-assessment")).toBe(
      "risk-based and risk-assessment",
    );
  });

  it("sanitizes what, permission and why before they are stored", () => {
    expect(sanitizeText(`failed with ${CANARY}`, 300)).toBe("failed with [redacted]");
    expect(SECRET_PATTERNS.length).toBeGreaterThanOrEqual(5);
  });

  it("handles cycles and deep values without leaking", () => {
    const value = { name: "safe", nested: { token: CANARY } };
    value.self = value;
    const redacted = redact(value);
    expect(redacted.name).toBe("safe");
    expect(redacted.nested).toEqual({});
    expect(JSON.stringify(redacted)).not.toContain(CANARY);
  });
});
