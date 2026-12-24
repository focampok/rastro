const PROTECTED_CONTROLS = ["guard-read", "guard-write", "guard-partner", "guard-purge", "witness-btn"];

export function guardUiState(mode) {
  if (mode === "inactive") return { messageKey: "guard.inactive", disabledControls: [...PROTECTED_CONTROLS] };
  if (mode === "deny-all") return { messageKey: "guard.policyOff", disabledControls: [] };
  return { messageKey: "guard.policy", disabledControls: [] };
}

export function witnessButtonDisabled(mode, busy) {
  return Boolean(busy || mode === "inactive");
}

export function translateGuardReason(reason, language = "en") {
  const es = language === "es";
  const known = {
    "engine action plan changed shape": es ? "el formato del plan de acciones del motor cambió" : "the engine action plan changed shape",
    "engine.actions.execute is missing or changed": es ? "engine.actions.execute falta o cambió" : "engine.actions.execute is missing or changed",
    "hook missing": es ? "falta la protección del motor" : "the engine protection hook is missing",
  };
  return known[reason] || reason || (es ? "motivo desconocido" : "unknown reason");
}
