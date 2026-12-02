# MCP capability roadmap — discovered from the front-end loop

Living ledger. The running front-end experience surfaces what the ANKL MCP must
expose next; each entry is a capability request *for the core (ankl_bos MCP)*,
discovered by using the product — not by speccing in the abstract. The front-end
builds the surface; the core builds the agentic muscle behind it. Entries here get
relayed to the core/orchestrator; nothing here is built during go-live.

---

## #1 — Agent authoring over MCP (build · program · schedule)

**Surfaced by:** the "Agent Builder as a page" idea (2026-12-02). We want the Agent
Builder to graduate from a side-panel to a full **page** with three front-doors into
the *same* agent object:
- **Settings** — reuse LibreChat's native form builder (upstream `SidePanel/Agents/`,
  actively expanded by upstream's Agent Builder Tool Suite). Nearly free on the FE.
- **Whiteboard** — a visual canvas (new; needs a canvas lib, e.g. react-flow — none
  present in the fork yet).
- **Chat and Build** — the LLM builds/programs/schedules the agent *as you converse*,
  instead of the forms.

**The MCP capability this needs (the ask):** a single ANKL-MCP authoring backend for
**build / program / schedule an agent**, callable from BOTH the chat path (LLM-driven)
and the FE modes (forms/canvas) — "one backend, three front-doors."

**Why it's a core build, not FE:** today the ANKL MCP is five fixed **read** tools
(query, lookup_reference, render_dashboard, save_space, list_spaces); none build,
program, or schedule anything. This crosses two of the plan's own lines and needs
founder sign-off:
- **Five-tools rule** (a sixth tool needs founder approval).
- **Read-only / no-write-scopes** posture (authoring + scheduling is a write/act surface).
It also fits the **composable north star**: the model composes a repeatable, versioned,
deterministic agent/workflow; the user approves; the core saves it.

**FE readiness now:** the page shell + Settings mode are buildable on the fork today.
Whiteboard + Chat-and-Build are gated on this MCP authoring contract existing.

**Status:** captured, not scheduled. Revisit after go-live, with the core/orchestrator,
as a founder-approved capability (new tool(s) + the write/approval + scheduling model).
