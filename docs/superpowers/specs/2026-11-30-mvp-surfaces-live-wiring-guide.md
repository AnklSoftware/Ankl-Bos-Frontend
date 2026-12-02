# Shell wiring guide — MVP surfaces → live ANKL data

Date: 2026-11-30 · Repo: AnklSoftware/Ankl-Bos-Frontend (fork)
Companion to: `2026-11-30-mvp-front-end-surfaces-design.md` (the fixture build) and, in the
core repo, `ankl_bos/docs/plans/shell-surface-transport-gap.md` (the transport diagnosis).

This is the **shell-side** plan to swap the three fixture-backed surfaces (Spaces, Activity,
Ideas) onto live core data **once the core provides a read path**. The surfaces are already
built and render-complete (PR #5); this is the follow-on wiring. Nothing here should be
started until the preconditions below are met.

## Preconditions (dependencies on the core — do not start before these)

1. **Core read path exists** (recommended Option A in the diagnosis — a thin, read-only,
   token-at-the-boundary API), returning the exact contract shapes the fixtures already use:
   - `GET /api/ankl/spaces` → list the caller's openable Spaces (`space-object.md` shape)
   - `GET /api/ankl/spaces/{id}/render?chart_type=…` → re-run as viewer; returns the
     **server-built chart HTML** (never raw numbers)
   - `GET /api/ankl/activity/{trace_id}` → the self-scoped ActivityRecord (`audit-event.md`)
   - `GET /api/ankl/ideas` → the caller's-role suggested questions (`suggested_questions.json`)
2. **Identity forwarding decided** — how the shell presents the caller's ANKL token to that
   API (see §4; this is the open sub-question).
3. **Fork wired into the stack** — the branded image runs in `shell/docker-compose.yml` and
   the read-API is reachable from the shell (same compose network / a proxy path).

## 1. Add a thin shell data layer (new, small)

- `src/components/Ankl/api/anklClient.ts` — a fetch wrapper: base URL from config/env
  (`VITE_ANKL_API_URL`), attaches the caller's ANKL token (Authorization header), returns
  typed results. **Reuse the existing fixture types** (`Space`, `ActivityRecord`,
  `SuggestedQuestions`) — they ARE the contract types; keep them as the single type source.
- Per-surface hooks using `@tanstack/react-query` (already a LibreChat dependency) for
  caching + loading/error: `useAnklSpaces()`, `useActivity(traceId)`, `useIdeas()`.
- **Config flag:** when `VITE_ANKL_API_URL` is unset, surfaces fall back to fixtures (keeps
  the dev gallery and offline work functioning). Live only when the API is configured.

## 2. Per-surface swap (minimal, file-by-file)

- **`SpacesView.tsx`** — replace `import { MOCK_SPACES }` with `useAnklSpaces()`. On opening a
  Space, call `GET /spaces/{id}/render` and **embed the returned server-built chart HTML in a
  sandboxed iframe** — do NOT parse or recompute numbers in React (mirrors the
  `render_dashboard`/mcp-ui contract: numbers never leave the server as values). Keep the
  "re-runs as you, the viewer — numbers from the server, never the model" note.
- **`ActivityView.tsx`** — replace `MOCK_ACTIVITY` with `useActivity(traceId)`. **Open question
  to resolve with core:** a trace_id is per-answer. Either (a) Activity opens in the context of
  a specific answer (pass its trace_id), or (b) the standalone tab needs a "my recent requests"
  list from the core to pick a trace. Flag to core; until then, keep the fixture.
- **`IdeasView.tsx`** — replace `MOCK_IDEAS` with `useIdeas()`. In production the role comes from
  the token server-side, so the **"Preview as" role toggle collapses to the caller's single
  role** (keep the toggle only in the dev gallery). Wire a question click to **send-to-chat**
  (LibreChat new-conversation + submit) — this replaces the dev console.log placeholder.

## 3. States & guardrails (fixtures are always-present; live data is not)

- Each surface needs **loading** (branded skeleton), **error**, and **empty** states.
- Keep **missing ≠ zero** — ActivityView already renders data-states as states, not numbers;
  preserve that. `restricted` stays a masked state, never a value.
- Self-scoping is enforced server-side (token identity); the shell must not try to pass a
  user_id/trace it "chooses" — only its own token + the trace it's viewing.

## 4. Identity forwarding (the open sub-question, shell side)

LibreChat's own login (its JWT cookie) is **not** the ANKL token (which carries
user_id/tenant/role for the core's auth boundary). The shell needs the caller's ANKL token to
call the read-API. Options to support once the core decides:
- **(a) Shell-backend token exchange** — a shell endpoint maps the LibreChat session → an ANKL
  token (mint/forward); React calls the read-API with it. Cleanest; keeps the core boundary pure.
- **(b) Read-API trusts the LibreChat session** — shared secret / same-origin cookie. Simpler,
  tighter coupling.
This is the Phase-0/1 signed-test-token story and ties directly into the Phase-2 hosted-SSO
work — keep it aligned, don't invent a parallel identity scheme.

## 5. Keep the fixtures + dev gallery

Don't delete the fixtures — they stay the **type source** and the **dev fallback**, and the
dev-only `/ankl-dev/surfaces` gallery keeps working for offline/visual iteration.

## 6. Both-client parity (done-when #5/#7/#8 require LibreChat AND Claude)

The read-API serves the **LibreChat shell's tabs**. **Claude** (an MCP client) gets the same
capabilities **chat-native** via the existing tools (`list_spaces`/`query`/`render_dashboard`
mcp-ui inline; activity via whatever the core exposes). Because the read-API calls the **same
core functions** the tools do, parity holds by construction. Note the asymmetry to the team:
Claude has no "tab" — Spaces/Activity/Ideas there are chat-native; the shell tabs are a
LibreChat-specific affordance over the same core.

## 7. Verification (once wired)

Bring up the stack (branded image + `ankl-mcp` + read-API), log in, and confirm live synthetic
data: open a Space and **re-run it as two different roles → different authorized results**
(#5); open Activity for an answer and confirm it **matches the audit trail** (#7); confirm
**Ideas differ per role** and a click lands in chat (#8). Screenshot each. Then both-client
parity: the same golden questions in Claude.

## Dependency checklist (what we need from the core)

- [ ] Read-API endpoints live + returning the contract shapes (Option A)
- [ ] Identity forwarding decided + implemented (how the shell gets the caller's ANKL token)
- [ ] Read-API reachable from the shell (compose network / proxy)
- [ ] Activity: a source of trace_ids for the standalone tab, OR scope Activity to per-answer
- [ ] Ideas: confirmed "send to chat" behavior
- [ ] Founder decision logged (second read surface beyond MCP) in `ankl_bos/docs/decisions.md`
