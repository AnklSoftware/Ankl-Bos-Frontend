# Demo deploy requirements — ANKL_BOS (gated public demo)

Date: 2026-12-01 · Companion to `2026-12-01-frontend-go-live-plan.md` (WS1/WS3).
Audience: whoever stands up the host (research agent + founder). Placeholder for the
actual host/domain, which are external decisions.

## Shape

`https://app.<domain>` → Caddy (auto-TLS) → the `shell` container (:3080). Landing
(`ankl-landing`, Cloudflare Pages) serves root/www. `app.` A-record → the app host IP.

## The app stack (Docker Compose, one internal network, synthetic data only)

| Service | Image / source | Host port | Notes |
|---|---|---|---|
| `shell` | `ghcr.io/anklsoftware/ankl-bos-shell:latest` (**private GHCR**) | behind Caddy | branded LibreChat; serves :3080 |
| `ankl-mcp` | built from `ankl_bos` (`shell/Dockerfile.ankl-mcp`) | **none** (internal) | product core; :8000; `/mcp` + `/api/ankl` |
| `mongo` | `mongo:7` | none | app DB |

The canonical compose is `ankl_bos/shell/docker-compose.yml` — adapt for the host:
point `shell` at the GHCR image (already done), add Caddy, set the env below.

## Required env (shell service)

- `HOST=0.0.0.0`, `MONGO_URI=mongodb://mongo:27017/LibreChat`, `CONFIG_PATH=/app/librechat.yaml`
- Secrets (generate, keep out of git): `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CREDS_KEY` (64 hex),
  `CREDS_IV` (32 hex), `ANTHROPIC_API_KEY`
- Gating: `ALLOW_REGISTRATION=false` (create accounts manually)
- URLs: `DOMAIN_CLIENT` / `DOMAIN_SERVER = https://app.<domain>`
- **ANKL live surfaces:** `ANKL_BFF_PROXY=1`, `ANKL_API_URL=http://ankl-mcp:8000/api/ankl`
- Mount `librechat.yaml` with `interface.theme: ankl`

## Two build-time items (shell image)

1. The published `:latest` is **fixture-mode**. The live demo needs the image built with
   **`VITE_ANKL_LIVE=1`** (Vite build-time). Add a `ARG VITE_ANKL_LIVE` to the fork Dockerfile
   and pass it into the `npm run frontend` env, then build a live-tagged image for the demo.
   (Deferred with the deploy step so it doesn't fire redundant CI builds.)
2. GHCR package is private → host needs a read PAT for `docker login ghcr.io`.

## Guardrails

- No real data (pre-Phase-2). Access-gated. Read-only BFF. `ankl-mcp` never gets a host port.
- The BFF proxy is default-off; the demo env turns it on (`ANKL_BFF_PROXY=1`).

## DNS

- `app.<domain>` A → app host IP (Caddy terminates TLS).
- root + `www` → Cloudflare Pages (landing). Set `data-app-url` on the landing to `https://app.<domain>`.
