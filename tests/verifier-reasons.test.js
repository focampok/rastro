import { describe, expect, it } from "vitest";
import { VERIFIER_REASON_CODES, translateVerifierReason } from "../src/ui/i18n.js";

describe("verifier reason translations", () => {
  it("provides distinct Spanish and English text for every stable code", () => {
    for (const code of VERIFIER_REASON_CODES) {
      const es = translateVerifierReason(code, "es");
      const en = translateVerifierReason(code, "en");
      expect(es).not.toContain(`verifier.reason.${code}`);
      expect(en).not.toContain(`verifier.reason.${code}`);
      expect(es).not.toBe(en);
    }
  });
});
