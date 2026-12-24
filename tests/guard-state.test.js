import { describe, expect, it } from "vitest";
import { guardUiState, translateGuardReason, witnessButtonDisabled } from "../src/ui/guard-state.js";

describe("guard status presentation", () => {
  it("keeps control availability aligned with active, deny-all, and inactive text", () => {
    expect(guardUiState("active")).toEqual({ messageKey: "guard.policy", disabledControls: [] });
    expect(guardUiState("deny-all")).toEqual({ messageKey: "guard.policyOff", disabledControls: [] });
    expect(guardUiState("inactive")).toEqual({ messageKey: "guard.inactive", disabledControls: ["guard-read", "guard-write", "guard-partner", "guard-purge", "witness-btn"] });
  });
  it("keeps the witness action disabled while inactive, even during exchange", () => {
    expect(witnessButtonDisabled("inactive", true)).toBe(true);
    expect(witnessButtonDisabled("inactive", false)).toBe(true);
    expect(witnessButtonDisabled("deny-all", true)).toBe(true);
    expect(witnessButtonDisabled("deny-all", false)).toBe(false);
  });
  it("translates known inactive reasons in Spanish and English and preserves unknown reasons", () => {
    expect(translateGuardReason("engine action plan changed shape", "es")).toContain("formato");
    expect(translateGuardReason("engine action plan changed shape", "en")).toContain("action plan");
    expect(translateGuardReason("engine.actions.execute is missing or changed", "es")).toContain("falta o cambió");
    expect(translateGuardReason("engine.actions.execute is missing or changed", "en")).toContain("missing or changed");
    expect(translateGuardReason("new runtime reason", "es")).toBe("new runtime reason");
  });
});
