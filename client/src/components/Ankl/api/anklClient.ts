/**
 * [ANKL overlay] Tiny same-origin fetch wrapper for the ANKL shell-server BFF.
 *
 * The shell-server proxy exposes the core read-API at same-origin `/api/ankl/*`
 * (all GET, read-only). This module is *presentational transport only*: it fetches
 * server-built payloads and hands them to the surfaces as-is. It never parses,
 * recomputes, or invents numbers — Spaces render the server's chart `html` inside a
 * sandboxed iframe, and every value the engine touches stays a server-owned result.
 *
 * `ANKL_LIVE` gates the surfaces: when false (the default, and the unauthenticated
 * dev gallery), each surface uses its fixture; when true, it loads from the BFF with
 * the fixture types as the shared schema. Reuses the fixture types as the source of
 * truth so live and fixture modes stay shape-compatible.
 */
import { useEffect, useState } from 'react';
import type { Space } from '../fixtures/spaces';
import type { ActivityRecord } from '../fixtures/activity';
import type { SuggestedQuestion } from '../fixtures/ideas';

/**
 * Live mode flag. When '1', surfaces load from the BFF; otherwise they use
 * fixtures. Read once at module load from the Vite env.
 */
export const ANKL_LIVE = import.meta.env.VITE_ANKL_LIVE === '1';

/** GET a same-origin JSON endpoint; throw on any non-2xx. */
async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
  });
  if (!res.ok) {
    throw new Error(`ANKL BFF ${path} failed: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

/**
 * [ANKL] POST a same-origin JSON endpoint. On a non-2xx, tries to surface the
 * server's error `code`/`message` (the BFF returns `{code}` bodies on 400/401)
 * so callers can show a friendly, specific message. This is still presentational
 * transport only — it never parses or recomputes any number from the response.
 */
async function postJson<TBody, TResp>(path: string, body: TBody): Promise<TResp> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let code = '';
    try {
      const payload = (await res.json()) as { code?: string; message?: string } | null;
      code = payload?.code || payload?.message || '';
    } catch {
      // body was not JSON — fall through to the status text
    }
    throw new Error(
      `ANKL BFF ${path} failed: ${res.status}${code ? ` ${code}` : ` ${res.statusText}`}`,
    );
  }
  return (await res.json()) as TResp;
}

/** Shape returned by the server-side chart render for a Space. */
export interface RenderedSpace {
  html: string;
  lineage?: string[];
  result_id?: string;
}

/**
 * [ANKL] One approved specialist from the roster. Mirrors `GET /api/ankl/agents`
 * (ankl_bos/src/ankl_bos/mcp/read_api.py → agents). `body` is the brief's operating
 * instructions (operational knowledge, approved-only, no numbers/PII); the Home only
 * uses it for an optional tooltip/description — it never parses numbers from it.
 */
export interface AnklAgent {
  id: string;
  name: string;
  role: string;
  version: string;
  /** Scope object from the brief frontmatter: tool/metric/reference allow-lists. */
  scope?: {
    tools?: string[];
    metrics?: string[];
    references?: string[];
  };
  body?: string;
}

/** `GET /api/ankl/agents` → the approved specialist roster for the caller. */
export async function getAgents(): Promise<AnklAgent[]> {
  const body = await getJson<{ agents: AnklAgent[] }>('/api/ankl/agents');
  return body.agents;
}

/** `GET /api/ankl/spaces` → the caller's saved Spaces. */
export async function getSpaces(): Promise<Space[]> {
  const body = await getJson<{ spaces: Space[] }>('/api/ankl/spaces');
  return body.spaces;
}

/**
 * `GET /api/ankl/spaces/{id}/render?chart_type=<t>` → server-built chart HTML
 * (plus lineage + result_id). The `html` is rendered as-is in a sandboxed iframe;
 * React never parses or recomputes the numbers inside it.
 */
export async function renderSpace(
  id: string,
  chartType: string,
): Promise<RenderedSpace> {
  const query = chartType ? `?chart_type=${encodeURIComponent(chartType)}` : '';
  const body = await getJson<{
    space_id: string;
    result_id?: string;
    chart_type: string;
    html: string;
    lineage?: string[];
    trace_id?: string;
  }>(`/api/ankl/spaces/${encodeURIComponent(id)}/render${query}`);
  return { html: body.html, lineage: body.lineage, result_id: body.result_id };
}

/** `GET /api/ankl/activity/{trace_id}` → a self-scoped ActivityRecord. */
export async function getActivity(traceId: string): Promise<ActivityRecord> {
  return getJson<ActivityRecord>(
    `/api/ankl/activity/${encodeURIComponent(traceId)}`,
  );
}

/** `GET /api/ankl/ideas` → the caller's role-scoped suggested questions. */
export async function getIdeas(): Promise<SuggestedQuestion[]> {
  const body = await getJson<{ questions: SuggestedQuestion[] }>(
    '/api/ankl/ideas',
  );
  return body.questions;
}

/* ── [ANKL] Datasets + adaptive ingest ──────────────────────────────────────── */

/** One ingested dataset the caller can query by friendly name. */
export interface AnklDataset {
  name: string;
  entity: string;
}

/** `GET /api/ankl/datasets` → the caller's ingested datasets. */
export async function getDatasets(): Promise<AnklDataset[]> {
  const body = await getJson<{ datasets: AnklDataset[] }>('/api/ankl/datasets');
  return body.datasets;
}

/**
 * One column in an ingest assessment. `present`/`missing` are counts the SERVER
 * computed over the uploaded rows — we render them as-is and never recompute. A
 * `missing` count is a data state (missing ≠ zero), not a value.
 */
export interface IngestColumn {
  name: string;
  type: string;
  present: number;
  missing: number;
}

/** The server's assessment of a freshly ingested dataset. */
export interface IngestResult {
  name: string;
  entity: string;
  row_count: number;
  columns: IngestColumn[];
}

/**
 * `POST /api/ankl/ingest` → assess an uploaded CSV/JSON. The server parses the
 * content, infers the entity + columns, and returns per-column present/missing
 * counts. The result is working/unvalidated context — the model answers over it
 * via the `query` exploratory path, and those answers are badged non-authoritative.
 */
export async function ingest(input: {
  name: string;
  format: 'csv' | 'json';
  content: string;
}): Promise<IngestResult> {
  return postJson<typeof input, IngestResult>('/api/ankl/ingest', input);
}

/* ── [ANKL] Connections / business-logic library (non-authoritative) ─────────── */

/**
 * One library entry: a connection quick-start or a tenant's saved business-logic
 * decision. This is REFERENCE material, never an official number — the UI badges
 * it non-authoritative. Fields are permissive because the library spans vendor
 * quick-starts and free-form saved notes; we render what the server sends.
 */
export interface LibraryEntry {
  id?: string;
  title?: string;
  name?: string;
  kind?: string;
  category?: string;
  system?: string;
  body?: string;
  description?: string;
  source?: string;
  /** True for the tenant's own saved decisions (vs the shared quick-start catalog). */
  saved?: boolean;
  tags?: string[];
}

/** `GET /api/ankl/library?q=<query>` → non-authoritative connections/logic library. */
export async function getLibrary(q = ''): Promise<LibraryEntry[]> {
  const query = q ? `?q=${encodeURIComponent(q)}` : '';
  const body = await getJson<{ entries?: LibraryEntry[]; library?: LibraryEntry[] }>(
    `/api/ankl/library${query}`,
  );
  // The core may key the array as `entries` or `library`; accept either.
  return body.entries ?? body.library ?? [];
}

/**
 * `POST /api/ankl/library` → save a tenant business-logic decision (owner only).
 * Saved content is still reference, not an official number. The server enforces
 * the owner check from the token; the UI only gates the control presentationally.
 */
export async function saveLibrary(entry: LibraryEntry): Promise<LibraryEntry> {
  return postJson<LibraryEntry, LibraryEntry>('/api/ankl/library', entry);
}

/** Async state for a single load. */
export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
}

/**
 * Minimal data-loading hook — plain `useState` + `useEffect`, no React Query, so it
 * works in the unauthenticated dev gallery too. Re-runs when `deps` change and
 * drops results from a stale load (last-write-wins by a mounted guard).
 */
export function useAsync<T>(
  fn: () => Promise<T>,
  deps: ReadonlyArray<unknown>,
): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    setState({ data: null, loading: true, error: null });
    fn()
      .then((data) => {
        if (active) {
          setState({ data, loading: false, error: null });
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setState({
            data: null,
            loading: false,
            error: err instanceof Error ? err : new Error(String(err)),
          });
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
