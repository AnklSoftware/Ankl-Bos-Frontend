# Full local test

Runs BOS (`ankl-mcp`), Mongo and this fork's shell together, the shell built from this
checkout with `VITE_ANKL_LIVE=1` and each user signed in to BOS as themselves.

## Once

1. Start Docker Desktop.
2. Both repos side by side: `orca/ankl_bos` and `orca/Ankl-Bos-Frontend`.
3. Create `ankl_bos/shell/.env` from `ankl_bos/shell/.env.example`: fill in
   `ANTHROPIC_API_KEY` (and the DeepSeek key if the default spec uses it), `JWT_SECRET`,
   `JWT_REFRESH_SECRET`, `CREDS_KEY`, `CREDS_IV`, keep `ALLOW_REGISTRATION=true`, and add
   `ANKL_SERVICE_KEY=<python -c "import secrets; print(secrets.token_hex(32))">`.

## Run

From this repo's root:

```
docker compose -f ../ankl_bos/shell/docker-compose.yml -f docs/ankl/local/compose.override.yml up --build
```

The first build takes a while. Open http://localhost:3080 and register with a BOS seed
email so the token exchange finds you: `founder@ankl.dev` (admin) or `analyst@ankl.dev`
(analyst). Any other email gets `unknown_user` from BOS.

## What to click

| Area | Check |
|---|---|
| Home | Agent roster, Spaces, KPI tiles load; no fixture data |
| Composer `+` | Attach a PDF, a CSV and an .xlsx; spreadsheets toast "registered"; ask about them by file name |
| Composer `+` | Import from URL registers a dataset and adds a note to the composer |
| Chat | An exploratory `query` answer shows the unvalidated badge; card buttons act (lock, approve/reject write) |
| Spaces | Composed Spaces render; Add to project |
| Projects | A project lists its chats and Spaces; links open each Space |
| Decisions | Log a decision with an evidence link; it shows on the row |
| Build an agent | Create, edit, approve a draft; select approved agents and Run together; View activity |
| Activity | `?trace=` focuses one run, child steps nested with agent and version |

## Known gaps (BOS side)

- Chat tool calls still use BOS's network default identity (`ANKL_ALLOW_NETWORK_DEFAULT_IDENTITY`);
  only the `/api/ankl` surfaces run as the signed-in user.
- Images sent to DeepSeek fail unless BOS's `librechat.yaml` adds
  `fileConfig.endpoints.DeepSeek.defaultLLMDeliveryPath: { fallback: text, overrides: { "image/*": none } }`.
- Ingest is admin/analyst only, so test uploads as one of the seed users above.
