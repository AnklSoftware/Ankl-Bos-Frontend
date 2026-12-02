# Nav pages/menu split + login stability — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make the shell nav distinguish *pages* (prominent, recognizable icons) from *menu-items* (collapsed into a minimizable group with muted icons), and stop the login screen flashing transient error UI.

**Architecture:** Two independent overlay changes in the LibreChat fork. (1) The nav rail (`ExpandedPanel`) renders a precomputed `kind: 'page' | 'menu'` on each nav link: pages stay as the bold icon buttons; menu-items collapse under one toggle with smaller/muted icons. (2) The global react-query `onError` in `App.jsx` currently calls `setError` on *every* 401 — including the expected pre-auth 401s on the login screen; gate it so auth/public routes don't trip the error boundary.

**Tech Stack:** React + TypeScript, LibreChat fork, Tailwind theme tokens, `@tanstack/react-query`.

**Spec:** the confirmed brainstorm approach in-conversation (2026-12-01): pages vs menu-items nav reorg; login error-toast gating.

## Global Constraints

- `[ANKL overlay]` tag on every core-file edit; minimal, reversible, upstream-merge-friendly.
- Presentational/behavioral only — no business logic, no data, no new deps.
- Nav styling uses existing theme tokens (`text-text-tertiary`, `bg-surface-*`, etc.), no hardcoded hex.
- Build/compile with Node 24 (`C:\Users\danie\AppData\Local\nvm\v24.22.3`); commit `--no-verify` on the loaded machine.
- Don't change *which* panels/pages exist or their behavior — only grouping/prominence (nav) and error-gating (login).

## Review Focus

- **Collapsed-by-default menu group must still be reachable** — the toggle expands the menu-items; if a user relied on a panel (e.g. MCP Servers), it must still open. Covered in Task 1.
- **Active-state for a page** — navigating to `/spaces` should still highlight its icon; the page/menu split must not drop the existing active handling. Task 1.
- **401 gating must not hide real in-app auth failures** — only *pre-auth / public-route* 401s are suppressed; a 401 while authenticated must still trip the boundary. Task 2.
- **Mobile/narrow rail** — the collapsed group must not overflow the rail on small screens. Task 1.
- **No key present** — with a placeholder `ANTHROPIC_API_KEY`, the login screen must be calm (the original symptom). Task 2.

---

## Task 1: Nav — pages vs. menu-items (collapsible tools group)

**Files:**
- Modify: `client/src/hooks/Nav/useUnifiedSidebarLinks.ts` — tag each link `kind`.
- Modify: `client/src/components/UnifiedSidebar/ExpandedPanel.tsx` — render pages prominently, menu-items in a collapsible group.
- Test (compile): Vite on-the-fly transform of the two modules.

**Interfaces:**
- Produces: each `NavLink` carries an optional `kind?: 'page' | 'menu'`. `PAGE_IDS` (page allowlist) = `['conversations','insights']` + every `ankl-<path>` id. Any link with a `Component` panel and id not in `PAGE_IDS` → `kind='menu'`; else `kind='page'`. `hide-panel` keeps its current standalone treatment (not in the group).

- [ ] **Step 1: Tag links in `useUnifiedSidebarLinks.ts`.** After the links array is built, map each to add `kind`: `PAGE_IDS.has(link.id) || (!link.Component) ? 'page' : 'menu'`. Define `PAGE_IDS` from `['conversations','insights', ...ANKL_FEATURES.map(f => 'ankl-'+f.path)]`. Keep order stable.

- [ ] **Step 2: In `ExpandedPanel.tsx`, split the `links.map`** into `pageLinks = links.filter(l => l.kind !== 'menu')` and `menuLinks = links.filter(l => l.kind === 'menu')`. Render `pageLinks` exactly as today (unchanged `NavIconButton`). 

- [ ] **Step 3: Add a collapsible menu group** below the pages: a local `const [toolsOpen, setToolsOpen] = useState(false)` and a single toggle `NavIconButton`-style button (label "Tools"/`com_ui_tools` with a muted icon, e.g. `lucide-react` `Wrench` or `MoreHorizontal`). When `toolsOpen`, render `menuLinks` as `NavIconButton`s with a **muted/smaller** variant (pass a prop/className: icon `h-4 w-4`, `text-text-tertiary`, tighter spacing). Collapsed by default.

- [ ] **Step 4: Compile-check** — start Vite (Node 24, `PORT=310x`), then `curl -s -o /dev/null -w "%{http_code}" http://localhost:PORT/src/components/UnifiedSidebar/ExpandedPanel.tsx` and the hook. Expected: `200` for both (no transform error).

- [ ] **Step 5: Manual visual** (on the running stack after rebuild, or dev server): pages show as bold icons; a "Tools" toggle sits below; clicking it reveals MCP Servers/Parameters/etc. with muted icons; a page still highlights when active.

- [ ] **Step 6: Commit** `[ANKL overlay] Nav: pages (bold) vs menu-items (collapsible tools group)`.

## Task 2: Login stability — gate pre-auth 401s

**Files:**
- Modify: `client/src/App.jsx:38-44` — the `queryCache.onError`.
- Test (compile): Vite transform of `App.jsx`.

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces: `onError` only calls `setError(error)` for a 401 when **not** on a public/auth route.

- [ ] **Step 1: Add a public-route guard.** In `App.jsx`, define `const AUTH_PATHS = ['/login','/register','/forgot-password','/reset-password','/verify','/oauth']` and a helper `isPublicRoute()` reading `window.location.pathname` (also treat `/` as public pre-auth). 

- [ ] **Step 2: Gate the `onError`:** change `if (error?.response?.status === 401) { setError(error); }` to also require `!isPublicRoute()` — expected pre-auth 401s on the login screen no longer trip the error boundary. `[ANKL overlay]` comment explaining why.

- [ ] **Step 3: Compile-check** — `curl` the `App.jsx` module via Vite → `200`.

- [ ] **Step 4: Manual visual** — with a placeholder API key, the login screen loads calm (no flashing error UI); after login, an authenticated 401 still surfaces normally.

- [ ] **Step 5: Commit** `[ANKL overlay] Login: don't trip the error boundary on expected pre-auth 401s`.

---

## Notes on verification

No jest harness exists for these nav/auth components without heavy setup, and this is UX polish — so each task's "test" is a **compile check** (Vite transforms the changed module with status 200) plus a **described manual visual** on the running app. Full visual confirmation happens after a CI image rebuild → `pull && up -d` (Playwright is currently disconnected, so no automated screenshot).
