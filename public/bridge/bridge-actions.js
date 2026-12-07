// Actions that Rastro shares with other agent sites through its action bridge.
//
// Rastro's own read action (get_ledger_state) is local-only: it reads the ledger
// of the visitor's browser and must not be exposed to a partner origin. This
// bridge therefore shares no actions. The file exists so a partner that loads
// Rastro's network finds a valid bridge instead of a broken reference.
//
// Prompt 2 (item 7) may add a signed-receipt exchange here.

export function registerActions(actions) {
  void actions;
}
