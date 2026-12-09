# Core inbox — what the ANKL core has shipped for this front-end to wire

This fork is where every ANKL core/MCP capability reaches a user. The core lane
(`AnklSoftware/ankl_bos`, branch `integration`) does not hand work over in chat. It hands it over here:

- **Status of every capability + its FE marker:** `ankl_bos/docs/integration/mcp-frontend-surface.md`
  (Capabilities table + Wire queue). This is the source of truth.
- **Current brief:** `ankl_bos/docs/handoffs/2026-12-08-to-frontend-wire-queue.md`.
- **What's deployed:** `ankl_bos/docs/deploy/DEPLOYMENT-STATE.md`.

## Every FE session

0. Peek at the core lane: `../ankl_bos/docs/integration/LANE.md` + `git -C ../ankl_bos status -sb; git -C ../ankl_bos log --oneline -5` (read only).
1. Read the Wire queue in the surface map; take the top item not in flight.
2. Wire it to the documented contract. If the contract is wrong or missing, ask the core
   lane (or add a row to `docs/ankl/mcp-capability-roadmap.md`). Don't invent a number or an endpoint.
3. **Close the loop:** flip the row to 🟢 in the core surface map (PR to `ankl_bos`) with the FE file that does it, and update `docs/ankl/LANE.md` before you finish.

## Rules that hold here

- Business logic, metric math, authorization and official numbers live in the core. The FE
  renders server-built HTML/results and never computes an official number.
- Exploratory (`validated:false`) results always carry the unvalidated badge.
- Identity reaches the core only as a token injected server-side by `api/server/routes/ankl.js`;
  never a user/role/tenant from the browser.
