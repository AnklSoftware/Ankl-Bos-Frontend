# Front-end go-live plan — ANKL_BOS (landing + app on the internet)

Date: 2026-12-01 · Scope: front-end road from now to a hosted, on-a-domain demo.

## Intent

Get the product chain **`ankl-landing` (marketing) → the branded shell/app → `ankl_bos`
core (MCP + read-only BFF)** live on the internet, on a (sample) domain, so it's
clickable end-to-end. Named domain comes later; "a sample .com to start" is explicitly fine.

## The two go-lives (do not conflate — it breaks the phase rules)

- **Demo go-live (this plan):** sample domain, **synthetic data only, access-gated** (login
  required, no open registration). Achievable now.
- **Real go-live:** real users/data — **gated by the Phase-2 security checklist** (hosted SSO,
  secrets vault, tenant-isolation tests, backups, delete-on-disconnect, privacy statement).
  Not now, by rule (`CLAUDE.md`: no real data before the Phase-2 checklist).

## Current state (topology + seams)

Chain: landing (`ankl-landing`, Cloudflare Pages, ~85% shippable) → shell (`Ankl-Bos-Frontend`,
branded + scaffold + MVP surfaces merged/queued) → core (`ankl_bos` MCP + the new BFF).
Three seams:
1. **Landing → app:** `data-app-url="#"` stub — needs a decided app URL + both deployed. OPEN.
2. **Shell → core:** near-closed — branded-image CI authored, `shell/docker-compose.yml` points
   at it; the CI redo (held) publishes it, then the stack runs branded (not the stock image).
3. **Identity:** de-scoped for demo — sandbox default identity now; per-user tokens arrive with
   Phase-2 SSO.

## Goals / non-goals

- Goals: a public, gated demo of landing + app on one domain; the three MVP surfaces live
  against the served BFF (synthetic data); the landing→app link real.
- Non-goals (now): real users/data; hosted SSO; the full security checklist; a named domain.
- Anti-goal: shipping anything that exposes real data or an open sign-up before Phase-2.

## Workstreams (sequenced)

- **WS0 — Surface wiring (in progress):** shell-server `/api/ankl/*` proxy (done), client data
  layer + 3 fetch swaps with fixture fallback (`VITE_ANKL_LIVE`), then verify live against the
  stack. PR housekeeping (PR#5→main, PR#4 merged) done.
- **WS1 — Ship the app:** redo CI on `main` → branded image to GHCR → deploy the compose stack
  (shell + ankl-mcp + mongo + BFF) to a host, HTTPS on `app.<domain>`, **access-gated, synthetic
  data**. Hosting pick: **a small cloud VM running the existing `docker-compose` behind Caddy**
  (auto-TLS, maps the subdomain) — least new tooling, faithful lift-and-shift of the local stack.
  (Alt: a managed container platform; more managed, re-express the compose.)
- **WS2 — Ship the landing page:** deploy `ankl-landing` (Cloudflare Pages) to the domain; set
  `data-app-url` → the real app URL (closes seam 1); request-access capture.
- **WS3 — Domain + DNS + TLS:** a sample `.com`; DNS root/www → Pages (landing), `app.` → the app
  host; TLS. **Founder-only:** buy the domain, pick the name, create host/Cloudflare accounts,
  any spend. I plan/wire around whatever is provided.
- **WS4 — Security gate (tracked, not built now):** the Phase-2 checklist — the line between the
  demo and real go-live.

## Access-gating for the demo (so a public URL is safe)

- App behind login; **registration off or invite-only**; synthetic/sandbox data only; the BFF
  stays read-only. Landing page is public; "Enter app" leads to the gated login.

## What's left to the builder / founder

- Builder: finish WS0 verify; WS1 deploy config (Caddy + compose on the VM, env, gating); WS2
  `data-app-url` + deploy; keep everything read-only + synthetic.
- Founder: domain + name; host/Cloudflare accounts + spend; the Phase-2 decision to cross from
  demo to real.

## Verification (demo go-live is "done" when)

Landing is public on the domain; "Enter app" reaches the gated app on `app.<domain>` over HTTPS;
logging in shows the branded shell; Spaces/Ideas render live synthetic data via the BFF; nothing
exposes real data or open sign-up. (Per-user scoping proof + Activity-live wait for SSO / a trace
source — tracked, not blocking the demo.)
