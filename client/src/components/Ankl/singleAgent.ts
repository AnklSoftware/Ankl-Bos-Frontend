/**
 * [ANKL] Single-agent shell flags.
 *
 * In ANKL, "ANKL BOS" is the single default agent: the model-spec routes every
 * conversation to one enforced LibreChat Agent (`enforce: true`), and that agent
 * already carries its own tool set. As a result the generic LibreChat chrome for
 * *picking a model / endpoint / agent / preset* is redundant and confusing: there is
 * nothing else for the user to pick.
 *
 * These flags gate that generic chrome off at its render sites rather than
 * deleting the upstream components, so the fork stays close to upstream and the
 * gates are easy to find and flip. They are build-time constants (not user
 * config): flipping one back to `true` restores the upstream control verbatim.
 *
 * What is deliberately NOT gated here (kept): Send/Stop, LibreChat's `+` palette
 * (file attach, recent files, skills and MCP connections), the chat itself, speech, token usage, trace,
 * export/share, bookmarks, temporary chat, and the ANKL nav/surfaces.
 */

/**
 * The header model/endpoint picker and the preset menu beside it. With one
 * enforced model-spec there is nothing to switch to. Set `true` to restore
 * LibreChat's model selector + presets.
 */
export const ANKL_SHOW_MODEL_PICKER = false;
