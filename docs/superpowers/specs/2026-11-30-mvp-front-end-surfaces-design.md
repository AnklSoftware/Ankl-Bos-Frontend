# Design — ANKL_BOS MVP front-end surfaces (Spaces, Activity, Ideas)

Date: 2026-11-30 · Repo: AnklSoftware/Ankl-Bos-Frontend (fork) · Branch: `ankl/mvp-surfaces`

## Intent & why

Three Master-Plan MVP front-end surfaces are the shell's gating items for Phase-1
done-when criteria **5 (Spaces), 7 (Activity / "How BOS got this"), 8 (Ideas /
suggested questions)** (`docs/phase-status.md`). The core already defines all three
as **founder-approved contracts** and is building their server side in the core repo
(`feat/activity-surface`, `feat/suggested-questions`). Our job is the **render** side.

Build them now, but **not wired to the live core/stack** — develop against mock
fixtures shaped exactly like the contracts, so the work is ready to swap onto the
real MCP output later, and the core team and we never touch the same code (their
side is Python in `ankl_bos`; ours is React in this fork).

## Goals

- Three real React views replacing the coming-soon stubs for **Spaces, Activity, Ideas**.
- Each renders a **mock fixture** whose shape is a faithful copy of the core contract,
  so swapping to the live MCP call later is a one-line data-source change.
- A dev-only, unauthenticated **gallery route** (`/ankl-dev/surfaces`) that renders all
  three with fixtures, so we can verify/screenshot without a backend or login.
- Styled with the existing `ankl` theme tokens; consistent with the shell.

## Non-goals / anti-goals

- **No live wiring** to MCP, `list_spaces`/`get_activity`, or the compose stack.
- **No edits to `ankl_bos`** (the core repo). We only *read* its contracts/branches.
- No real data, no numbers from any model, no business logic in the shell (Build Rule 4/20).
- Not touching Feed / Decisions / Goals (they stay coming-soon stubs).

## Constraints

- Thin shell: presentational only; fixtures stand in for core output.
- Fixtures must match the contracts verbatim:
  - **Spaces** — `ankl_bos/contracts/space-object.md`: Space {id, version, owner_id,
    firm_id, company_id, widgets:[one], sharing:"owner_only", refresh:"on_open",
    created_at, updated_at}; Widget {widget_id, type:"query_chart"|"reference_panel",
    query_spec|reference_spec, chart_type, refresh:"on_open", authorization:"viewer"}.
  - **Activity** — `ankl_bos/contracts/audit-event.md` "## Activity record" (D1):
    ActivityRecord {trace_id, user_id, requested_at, completed_at, duration_ms,
    result, steps:[ActivityStep]}; ActivityStep {sequence, step_type, summary,
    data_states:[], metric_version?, reference_version?, sync_time?, outcome,
    timestamp, parent_sequence?}. Data-state values: present/zero/missing/stale/
    partial/restricted — **missing is never shown as zero**.
  - **Ideas** — `ankl_bos/src/ankl_bos/core/data/suggested_questions.json`: {version,
    roles:{<role>:[{question, golden_questions, tools, scope}]}}.

## Approach (chosen)

**Fixtures-against-contract, isolated fork branch, dev gallery for verification.**
Rejected alternatives: (a) wire to a live local core — violates "don't wire in yet" and
needs the stack; (b) build inside `ankl_bos` — violates "don't touch the core repo";
(c) Storybook — heavier new tooling than a one-file dev route needs.

Each surface is a pure component: `({data}) => JSX`. The fixture supplies `data` now;
a later change swaps the fixture for the live MCP/`list_spaces`/`get_activity` call.

## What's left to the builder (execution — 3 sequential subagents)

Shared, deps-ready checkout: `C:\Users\danie\ankl-frontend-preview` on `ankl/mvp-surfaces`.
Build tooling: Node 24 at `C:\Users\danie\AppData\Local\nvm\v24.22.3` (prepend to PATH).
**Do NOT** npm install/clone/start a dev server; **commit + push immediately** after
building each surface (push-early). Files per surface are disjoint.

1. **Spaces** — `src/components/Ankl/SpacesView.tsx` + `fixtures/spaces.ts`. A list of
   Spaces (name/owner/updated) → open one → render its single widget: a `query_chart`
   as a branded chart placeholder (fixture carries a server-shaped series) with a
   "re-runs as you, the viewer" note, and a `reference_panel` variant. Point the
   `spaces` route at SpacesView.
2. **Activity** — `src/components/Ankl/ActivityView.tsx` + `fixtures/activity.ts`. The
   "How BOS got this" ordered step list: per step show step_type, summary, duration,
   data-state badges (missing ≠ zero, restricted shows as a state not a value),
   metric/reference versions, sync_time, nesting via parent_sequence. Point `activity`.
3. **Ideas** — `src/components/Ankl/IdeasView.tsx` + `fixtures/ideas.ts` (copy the real
   `suggested_questions.json` shape). Role-grouped starter questions; a question is a
   button (in dev, logs/stubs the send — real chat wiring is later). Point `ideas`.

Plus: a dev-only `src/components/Ankl/DevSurfacesGallery.tsx` + unauthenticated route
`/ankl-dev/surfaces` rendering all three with fixtures, for screenshot verification.

Verification: orchestrator runs one Vite dev server, screenshots `/ankl-dev/surfaces`,
confirms each surface renders in the ankl theme. Then PR `ankl/mvp-surfaces` → `main`.
