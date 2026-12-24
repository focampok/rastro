import { describe, expect, it } from "vitest";
import { guardUiState } from "../src/ui/guard-state.js";

describe("guard status presentation", () => {
  it("keeps control availability aligned with active, deny-all, and inactive text", () => {
    expect(guardUiState("active")).toEqual({ messageKey: "guard.policy", disabledControls: [] });
    expect(guardUiState("deny-all")).toEqual({ messageKey: "guard.policyOff", disabledControls: [] });
    expect(guardUiState("inactive")).toEqual({ messageKey: "guard.inactive", disabledControls: ["guard-read", "guard-write", "guard-partner", "guard-purge", "witness-btn"] });
  });
});
