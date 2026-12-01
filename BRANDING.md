# ANKL_BOS branding overlay

This fork of [LibreChat](https://github.com/LibreChat-AI/LibreChat) is the ANKL-branded
product surface for **ANKL_BOS** (the agent is **BOS**). This document records exactly what the
branding overlay changes, how to run it locally, and the strategy for staying mergeable with
upstream LibreChat.

> **This fork is a client.** It contains no business logic and computes no numbers. All product
> intelligence lives in the ANKL_BOS core (the MCP server) in the separate `ankl_bos` repo. The
> shell stays thin and replaceable.

---

## Overlay strategy (why it stays mergeable)

LibreChat ships a **data-only, runtime theming engine**: every color/shape role is a CSS custom
property that `ThemeProvider` / `applyTheme` rewrite at runtime from a `ThemeDefinition` object. A
theme repaints the whole app without touching a single component. LibreChat already proves this
with a bundled non-default theme, `clickhouse`
(`packages/client/src/theme/themes/clickhouse.ts`).

The ANKL branding is applied the **same way clickhouse is wired** — as an additive theme
definition plus three tiny registration edits — rather than as scattered edits to core
components. This keeps the overlay contained to:

- **one new file** (the theme definition), and
- **a handful of one-line, clearly-commented edits** marked `[ANKL overlay]`.

Because the overlay is almost entirely additive and the theme definition is a plain data object,
`git merge upstream/main` should rarely conflict. When it does, conflicts are confined to the
small, labeled edits below.

The theme definition is also **partial**: `resolveTheme`
(`packages/data-provider/src/themes/registry.ts`) spreads the ANKL colors over LibreChat's stock
`darkTheme` / `defaultTheme`, so we only paint the roles that carry the ANKL identity (canvas,
surfaces, text, borders, the accent/submit/focus family, the brand hue) and inherit the rest
(status colors, syntax, file-type icons, chart series). Fewer tokens overridden = less surface
area to re-check on each upstream bump.

---

## What changed, and where

### 1. New ANKL theme definition (the only new source file)

`packages/client/src/theme/themes/ankl.ts`

A data-only `ThemeDefinition` named `ankl`, with partial light and dark color maps.

**Palette — Dark Navy / Light Grey / White:**

| Role                         | Hex       | R G B          |
| ---------------------------- | --------- | -------------- |
| Dark Navy (dark canvas)      | `#0B1221` | `11 18 33`     |
| Navy panel (raised surface)  | `#111A2E` | `17 26 46`     |
| Navy elevated (hover)        | `#18233B` | `24 35 59`     |
| Accent — navy-cyan (light)   | `#3B82F6` | `59 130 246`   |
| Accent — navy-cyan (dark)    | `#60A5FA` | `96 165 250`   |
| White                        | `#FFFFFF` | `255 255 255`  |
| Light Grey (light canvas)    | `#F4F6F9` | `244 246 249`  |

The accent drives primary actions, the submit button, focus rings, and links. The brand hue
(`rgb-brand-purple`) is remapped from LibreChat's purple to the ANKL navy-cyan.

### 2. Theme registration (three one-line additions — same spots clickhouse uses)

- `packages/client/src/theme/themes/index.ts` — re-export `anklTheme` (and its two color maps).
- `packages/data-provider/src/theme.ts` — add `'ankl'` to `bundledThemeNames` so the server
  accepts `interface.theme: ankl` when `librechat.yaml` loads.
- `client/src/Providers/bootVersion.ts` — add `ankl: anklTheme` to the `bundledThemes` map so the
  first-paint boot script can replay it.

`packages/client/src/theme/index.ts` already does `export * from './themes'`, so `anklTheme` is
automatically exposed through the `@librechat/client` package entry — no edit needed there.

### 3. Dark mode as the first-visit default (two mirrored one-line edits)

LibreChat defaults an unset color mode to `system`. ANKL defaults it to **dark**. A user's
explicit later choice still persists and wins; this only changes the first-visit fallback.

- `packages/client/src/theme/context/ThemeProvider.tsx` — `getInitialTheme()` returns `'dark'`
  instead of `'system'` when nothing is stored.
- `client/index.html` — the first-paint boot script splits the old `else` into an explicit
  `system` branch (follow the OS) and a new default branch that paints dark. This prevents a
  light flash before the bundle loads.

### 4. Wordmark / app name

- `client/index.html` — `<title>` → `ANKL_BOS`, description meta updated, and the mobile
  `theme-color` chrome set to the Dark Navy `#0B1221`.
- `.env.example` — `APP_TITLE=ANKL_BOS`. `APP_TITLE` is the wordmark LibreChat renders across the
  app shell (the agent is referred to as **BOS**). A text wordmark is used; no logo asset yet.

### 5. Deployment config defaults

- `librechat.example.yaml` — `interface.theme: ankl` so the ANKL theme applies to every user, and
  an ANKL `customWelcome` ("Welcome to ANKL_BOS. Ask BOS anything about your company.").

---

## How to run it locally

Dependencies are **not** installed in this checkout (there is no `node_modules`). Node `v22` is
available. To run the branded shell:

```bash
# 1. Install dependencies (monorepo; LibreChat uses npm workspaces + turbo)
npm ci            # or: npm install

# 2. Create local config from the branded examples
cp .env.example .env
cp librechat.example.yaml librechat.yaml
#   .env already sets APP_TITLE=ANKL_BOS
#   librechat.yaml already sets interface.theme: ankl
#   (fill in provider keys / Mongo URI etc. as the LibreChat docs describe)

# 3. Build the shared packages, then run the client dev server
npm run frontend  # builds packages + serves the client (Vite)
#   or run the API and client separately per the LibreChat README
```

Then open the app: it should load **dark navy by default**, show **ANKL_BOS** as the title, and
paint every surface in the ANKL palette.

> This round did not build or run the app (dependencies are not installed). The committed theme
> files and this document are the deliverable. To verify the theme object in isolation once
> dependencies are installed, the existing theme specs under
> `packages/client/src/theme/themes/` and `client/src/Providers/__tests__/` are the pattern to
> follow (e.g. a spec mirroring `clickhouse.spec.tsx` that resolves `anklTheme` and asserts the
> navy canvas).

---

## Keeping in sync with upstream

```bash
git fetch upstream
git merge upstream/main        # (upstream remote → LibreChat)
```

Expected conflict points (all small and labeled):

- `packages/data-provider/src/theme.ts` — the `bundledThemeNames` array.
- `client/src/Providers/bootVersion.ts` — the `bundledThemes` map and its import.
- `packages/client/src/theme/themes/index.ts` — the re-export line.
- `packages/client/src/theme/context/ThemeProvider.tsx` — the one-line `getInitialTheme` default.
- `client/index.html` — the boot-script default branch, `<title>`, metas.
- `.env.example`, `librechat.example.yaml` — brand values.

`packages/client/src/theme/themes/ankl.ts` is a new file and will not conflict. Search for
`[ANKL overlay]` to find every intentional core edit.

> **Note on the upstream remote:** this clone was created with `upstream` pointing at
> `https://github.com/LibreChat-AI/LibreChat.git` (the canonical LibreChat org repo, authored by
> `danny-avila`). Both are the same project; adjust the remote if your workflow prefers the
> `danny-avila/LibreChat.git` URL.
