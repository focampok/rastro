// Hooks for the next milestone (prompt 2, items 7 and 8).
//
// The runtime loads public/site-actions.js by URL, so that module imports the
// mirrored copy in public/rastro-hooks.js. Keep this file and that one in sync.
// This copy is what the bundled application code imports.

/**
 * Wrap a site action before it is registered.
 *
 * Prompt 1: return the function unchanged.
 * Prompt 2 (item 8): consult peer-policy and the network's local policy, block
 * actions that are not allowed, and record the denied attempt.
 *
 * @param {Function} execute The action's execute function.
 * @param {object} context Information about the action (name, effect).
 * @returns {Function} The function to register.
 */
export function wrapExecute(execute, context) {
  void context;
  return execute;
}

/**
 * Called when the logger observes contact with a peer network.
 *
 * Prompt 1: no-op.
 * Prompt 2 (item 7): exchange signed receipts between the two origins.
 *
 * @param {object} event The peer interaction observed in the trace.
 * @returns {void}
 */
export function onPeerInteraction(event) {
  void event;
}
