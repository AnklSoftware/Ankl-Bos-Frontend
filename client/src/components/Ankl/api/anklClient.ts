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
import { request } from 'librechat-data-provider';
import type { ActivityRecord } from '../fixtures/activity';
import type { SuggestedQuestion } from '../fixtures/ideas';
import type { Space } from '../fixtures/spaces';

/**
 * Live mode flag. When '1', surfaces load from the BFF; otherwise they use
 * fixtures. Read once at module load from the Vite env.
 */
export const ANKL_LIVE = import.meta.env.VITE_ANKL_LIVE === '1';

/** A non-2xx BFF reply. `code` is the server's stable error code (`{error}` or `{code}`), if any. */
export class AnklError extends Error {
  constructor(
    readonly path: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(`ANKL BFF ${path} failed: ${status}${code ? ` ${code}` : ''}`);
    this.name = 'AnklError';
  }
}

type Failure = { response?: { status?: number; data?: { error?: string; code?: string } } };

function toAnklError(path: string, err: unknown): unknown {
  const response = (err as Failure | null)?.response;
  if (response?.status == null) {
    return err;
  }
  return new AnklError(path, response.status, response.data?.error ?? response.data?.code ?? '');
}

/**
 * The shell's authenticated request client: it carries the LibreChat session token
 * (the proxy's `requireJwtAuth` refuses a bare `fetch`) and refreshes it on expiry.
 */
async function getJson<T>(path: string): Promise<T> {
  try {
    return await request.get<T>(path);
  } catch (err) {
    throw toAnklError(path, err);
  }
}

/** POST through the authenticated client; throws `AnklError` with the server's code on a non-2xx. */
export async function postJson<TBody, TResp>(path: string, body: TBody): Promise<TResp> {
  try {
    return (await request.post(path, body)) as TResp;
  } catch (err) {
    throw toAnklError(path, err);
  }
}

/** PUT through the authenticated client; throws `AnklError` with the server's code on a non-2xx. */
export async function putJson<TBody, TResp>(path: string, body: TBody): Promise<TResp> {
  try {
    return (await request.put(path, body)) as TResp;
  } catch (err) {
    throw toAnklError(path, err);
  }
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
  body?: string | null;
  /** Builder fields (`?include=drafts`, tenant agents only). */
  body_withheld?: boolean;
  source?: 'brief' | 'tenant';
  status?: string;
  purpose?: string;
  owner_id?: string;
  approved_version?: number | null;
  latest_version?: number | null;
  latest_status?: string | null;
}

/** `GET /api/ankl/agents` → the approved specialist roster for the caller. */
export async function getAgents(): Promise<AnklAgent[]> {
  const body = await getJson<{ agents: AnklAgent[] }>('/api/ankl/agents');
  return body.agents;
}

/* ── [ANKL] Agent Builder (contracts/agent-definition.md) ─────────────────── */

/** Body of `POST /api/ankl/agents` / `PUT /api/ankl/agents/{id}`; only `name` is required on create. */
export interface AgentInput {
  name: string;
  purpose?: string;
  instructions?: string;
  tools?: string[];
}

/** `GET /api/ankl/agents?include=drafts` → every agent the caller may see (others' bodies withheld). */
export async function getBuilderAgents(): Promise<AnklAgent[]> {
  const body = await getJson<{ agents: AnklAgent[] }>('/api/ankl/agents?include=drafts');
  return body.agents.filter((a) => a.source === 'tenant');
}

/** `POST /api/ankl/agents` → save a new draft (v1). */
export async function createAgent(input: AgentInput): Promise<unknown> {
  return postJson<AgentInput, unknown>('/api/ankl/agents', input);
}

/** `PUT /api/ankl/agents/{id}` → write a new draft version (owner only). */
export async function editAgent(id: string, input: AgentInput): Promise<unknown> {
  return putJson<AgentInput, unknown>(`/api/ankl/agents/${encodeURIComponent(id)}`, input);
}

/**
 * `POST /api/ankl/agents/{id}/approve` → approve the draft the human reviewed. Call ONLY
 * from a user click; `version` is the version shown (a newer draft → `not_latest_version`).
 */
export async function approveAgent(id: string, version: number): Promise<unknown> {
  return postJson<{ version: number }, unknown>(
    `/api/ankl/agents/${encodeURIComponent(id)}/approve`,
    { version },
  );
}

/** Per-agent outcome of a fan-out (contracts/agent-run.md). */
export type RunState = 'ran' | 'refused' | 'failed' | 'timed_out';

export interface RunAgent {
  agent_id: string;
  agent_version: number | null;
  state: RunState;
  trace_id: string | null;
  data_state: string;
  error_code: string | null;
  error?: string | null;
}

/** A write an agent asked for; the fan-out never executes it. */
export interface RunProposal {
  agent_id: string;
  agent_version: number | null;
  step_id?: string | null;
  primitive?: string | null;
  status: string;
  executed: boolean;
}

export interface RunResult {
  status: 'ran' | 'partial' | 'failed';
  trace_id: string;
  agents: RunAgent[];
  proposals: RunProposal[];
}

/** `POST /api/ankl/agents/run` → run several approved agents under the caller's token. */
export async function runAgents(agentIds: string[]): Promise<RunResult> {
  return postJson<{ agent_ids: string[] }, RunResult>('/api/ankl/agents/run', {
    agent_ids: agentIds,
  });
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
export async function renderSpace(id: string, chartType: string): Promise<RenderedSpace> {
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
  return getJson<ActivityRecord>(`/api/ankl/activity/${encodeURIComponent(traceId)}`);
}

/** `GET /api/ankl/ideas` → the caller's role-scoped suggested questions. */
export async function getIdeas(): Promise<SuggestedQuestion[]> {
  const body = await getJson<{ questions: SuggestedQuestion[] }>('/api/ankl/ideas');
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

/**
 * `POST /api/ankl/browser-ingest` → fetch a public/synthetic URL server-side and
 * ingest it like `/ingest` (admin/analyst only; others get 403 `forbidden`). Same
 * assessment shape as `ingest`; counts are the server's and rendered as-is.
 */
export async function browserIngest(input: {
  url: string;
  name: string;
  format: 'csv' | 'json';
}): Promise<IngestResult> {
  return postJson<typeof input, IngestResult>('/api/ankl/browser-ingest', input);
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

/* ── [ANKL] Decision log + memory ───────────────────────────────────────────── */

/** One logged decision (`GET /api/ankl/decisions`). Fields mirror contracts/decision-object.md. */
export interface AnklDecision {
  id: string;
  version: number;
  title: string;
  what: string;
  why: string;
  alternatives: string[];
  status: string;
  decided_by: string;
  decided_on: string;
  review_date: string;
  audience: string[];
  created_at: string;
  /** Evidence and related-decision links (contracts/decision-object.md DecisionLink). */
  links?: DecisionLink[];
}

/** External evidence has an http(s) URL in `target_id`, a null `target_version`, and the label in `notes`. */
export interface DecisionLink {
  target_id: string;
  target_version: number | null;
  relationship: string;
  notes?: string;
}

/** An assumption the decision relies on; the server only requires `id` + `statement` here. */
export interface DecisionAssumption {
  id: string;
  statement: string;
}

/** Body of `POST /api/ankl/decisions`; every field is required by the server. */
export interface DecisionInput {
  title: string;
  what: string;
  why: string;
  alternatives: string[];
  evidence_snapshot: { frozen_at: string };
  assumptions: DecisionAssumption[];
  review_date: string;
  audience: string[];
  links?: DecisionLink[];
}

/** `GET /api/ankl/decisions` → decisions the caller's role may read, newest first. */
export async function getDecisions(): Promise<AnklDecision[]> {
  const body = await getJson<{ decisions: AnklDecision[] }>('/api/ankl/decisions');
  return body.decisions;
}

/** `POST /api/ankl/decisions` → log a decision (owner only; 403 `forbidden` otherwise). */
export async function logDecision(input: DecisionInput): Promise<AnklDecision> {
  return postJson<DecisionInput, AnklDecision>('/api/ankl/decisions', input);
}

/** The memory kinds the server accepts (`ALLOWED_KINDS`). */
export const MEMORY_KINDS = ['work_identity', 'note', 'fact', 'file'] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];

/** One of the caller's own memory items. */
export interface AnklMemory {
  id: string;
  kind: string;
  content: string;
  source: string;
  title?: string | null;
  created_at: string;
}

export interface MemoryInput {
  kind: MemoryKind;
  content: string;
  source: string;
}

/** `GET /api/ankl/memory` → the caller's own memory items (server-scoped). */
export async function getMemory(): Promise<AnklMemory[]> {
  const body = await getJson<{ memory: AnklMemory[] }>('/api/ankl/memory');
  return body.memory;
}

/** `POST /api/ankl/memory` → save a memory item for the caller. */
export async function addMemory(input: MemoryInput): Promise<AnklMemory> {
  return postJson<MemoryInput, AnklMemory>('/api/ankl/memory', input);
}

/** `DELETE /api/ankl/memory/{id}` → 204; 404 `not_found` when absent or not the caller's. */
export async function deleteMemory(id: string): Promise<void> {
  const path = `/api/ankl/memory/${encodeURIComponent(id)}`;
  try {
    await request.delete(path);
  } catch (err) {
    throw toAnklError(path, err);
  }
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
export function useAsync<T>(fn: () => Promise<T>, deps: ReadonlyArray<unknown>): AsyncState<T> {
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
