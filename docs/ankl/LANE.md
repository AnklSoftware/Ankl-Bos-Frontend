# Lane status — front-end (Ankl-Bos-Frontend)

The core lane reads this file (and `git -C ../Ankl-Bos-Frontend status -sb; git -C ../Ankl-Bos-Frontend log --oneline -5`)
at the start of every session. FE updates it at the end of every session. Keep it short; overwrite, don't append.

**Peek at the other lane:** `C:\Users\danie\orca\ankl_bos\docs\integration\LANE.md` + `git -C ../ankl_bos status -sb; git -C ../ankl_bos log --oneline -5`.
Read only. Never edit, commit or switch branches in the other lane's worktree.

_Updated: 2026-12-08 (seeded by the core lane from an audit; FE lane, overwrite on your next session)_

| | |
|---|---|
| **Branch / in flight** | `main` `df9ffde` deployed — nothing in build |
| **Just shipped** | Attach any file + Excel→CSV; dashboard download / save-as-Space; pruned nav; Home, Spaces, Activity, Ideas, Library live |
| **Next (from the core wire queue)** | #1 per-user identity in `api/server/routes/ankl.js`, #2 ANKL card action handler |
| **Needs from core** | — |
