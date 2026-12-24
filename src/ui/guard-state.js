const PROTECTED_CONTROLS = ["guard-read", "guard-write", "guard-partner", "guard-purge", "witness-btn"];

export function guardUiState(mode) {
  if (mode === "inactive") return { messageKey: "guard.inactive", disabledControls: [...PROTECTED_CONTROLS] };
  if (mode === "deny-all") return { messageKey: "guard.policyOff", disabledControls: [] };
  return { messageKey: "guard.policy", disabledControls: [] };
}
