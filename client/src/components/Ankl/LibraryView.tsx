/**
 * [ANKL overlay] Library surface — the Connections / business-logic library.
 *
 * Lists and searches `GET /api/ankl/library?q=`, and lets an owner save a business-
 * logic decision via `POST /api/ankl/library`. The library spans connection
 * quick-starts (how to adapt to a source system) and a tenant's own saved decisions.
 *
 * NON-AUTHORITATIVE by construction: every entry is REFERENCE material — a
 * quick-start or a saved note — never an official number. The UI marks it so and
 * invents no numbers. The server enforces the owner check from the signed token;
 * the save control here is only a presentational gate (it never grants authority).
 *
 * Self-contained thin overlay — imports only from within this fork, reuses the
 * `anklClient` transport, the `ankl` theme tokens, and the `useAsync` loader, and
 * follows the same live/fixture gating as the other surfaces.
 */
import { useCallback, useMemo, useState } from 'react';
import { Button } from '@librechat/client';
import { BookOpen, Search, Plug, FileText, Loader2, AlertTriangle, Plus, Info } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { ANKL_LIVE, getLibrary, saveLibrary, useAsync, type LibraryEntry } from './api/anklClient';
import DatasetsSection from './DatasetsSection';
import { useLocalize } from '~/hooks';

/** A readable title for an entry, tolerant of the library's permissive shape. */
function entryTitle(entry: LibraryEntry): string {
  return entry.title || entry.name || entry.system || 'Untitled entry';
}

/** A readable body/description for an entry. */
function entryBody(entry: LibraryEntry): string {
  return entry.body || entry.description || '';
}

/** Quick-starts get a plug; saved tenant decisions get a document. */
function entryIcon(entry: LibraryEntry): LucideIcon {
  return entry.saved ? FileText : Plug;
}

/** Short kind label shown as a chip. */
function entryKind(entry: LibraryEntry): string {
  if (entry.saved) {
    return 'saved decision';
  }
  return entry.kind || entry.category || 'connection';
}

function EntryCard({ entry }: { entry: LibraryEntry }) {
  const localize = useLocalize();
  const Icon = entryIcon(entry);
  const body = entryBody(entry);
  const tags = entry.tags ?? [];
  return (
    <div className="border-border-medium bg-surface-secondary flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="text-brand-purple bg-surface-tertiary flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <span className="text-text-primary text-sm font-semibold">{entryTitle(entry)}</span>
        </div>
        <span className="text-text-tertiary border-border-medium text-2xs shrink-0 rounded-full border px-2 py-0.5 font-medium tracking-wide uppercase">
          {entryKind(entry)}
        </span>
      </div>
      {body && <p className="text-text-secondary text-sm leading-relaxed">{body}</p>}
      {tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="text-text-tertiary bg-surface-tertiary text-2xs rounded-full px-2 py-0.5"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
      {entry.source && (
        <span className="text-text-tertiary text-2xs">
          {localize('com_ankl_library_source', { 0: entry.source })}
        </span>
      )}
    </div>
  );
}

/** Shared page chrome for the Library surface. */
function LibraryShell({
  toolbar,
  body,
  footer,
  datasets,
}: {
  toolbar: ReactNode;
  body: ReactNode;
  footer: string;
  datasets?: ReactNode;
}) {
  const localize = useLocalize();
  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <header className="flex items-start gap-4">
          <div className="text-brand-purple bg-surface-secondary border-border-medium flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border">
            <BookOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">{localize('com_ankl_nav_library')}</h1>
            <p className="text-text-secondary text-sm leading-relaxed">
              {localize('com_ankl_library_subtitle')}
            </p>
          </div>
        </header>

        {/* Non-authoritative notice: nothing here is an official number. */}
        <div className="border-border-medium text-text-tertiary flex items-start gap-2 rounded-lg border border-dashed p-3 text-xs">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{localize('com_ankl_library_notice')}</span>
        </div>

        {datasets}
        {toolbar}
        {body}

        <p className="text-text-tertiary text-xs">{footer}</p>
      </div>
    </div>
  );
}

/** The search box + "save a decision" toggle toolbar. */
function LibraryToolbar({
  query,
  onQuery,
  onToggleSave,
  saveOpen,
}: {
  query: string;
  onQuery: (q: string) => void;
  onToggleSave: () => void;
  saveOpen: boolean;
}) {
  const localize = useLocalize();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="border-border-medium bg-surface-secondary focus-within:border-brand-purple/50 flex flex-1 items-center gap-2 rounded-lg border px-3 py-2">
        <Search className="text-text-tertiary h-4 w-4 shrink-0" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search the library…"
          aria-label="Search the library"
          className="text-text-primary placeholder:text-text-tertiary w-full bg-transparent text-sm outline-none"
        />
      </div>
      <button
        type="button"
        onClick={onToggleSave}
        aria-pressed={saveOpen}
        className="border-brand-purple/40 text-brand-purple hover:bg-brand-purple/10 inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {localize('com_ankl_library_save_open')}
      </button>
    </div>
  );
}

/**
 * The owner-only "save a business-logic decision" form. The server enforces the
 * owner check from the token; this is a presentational control only. On success it
 * refreshes the list so the new saved decision appears.
 */
function SaveDecisionForm({ onSaved }: { onSaved: () => void }) {
  const localize = useLocalize();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const submit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!title.trim() || busy) {
        return;
      }
      setBusy(true);
      setNote(null);
      try {
        await saveLibrary({ title: title.trim(), body: body.trim(), saved: true });
        setTitle('');
        setBody('');
        onSaved();
      } catch (err) {
        // The server owns authorization (owner-only) and the real error; surface a
        // friendly line. A 401/403 here means the caller is not the owner.
        setNote('Could not save. Saving a decision is owner-only.');
        console.error('[ANKL overlay] saveLibrary failed', err);
      } finally {
        setBusy(false);
      }
    },
    [title, body, busy, onSaved],
  );

  return (
    <form
      onSubmit={submit}
      className="border-border-medium bg-surface-secondary flex flex-col gap-3 rounded-xl border p-4"
    >
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Decision title (e.g. 'How we classify contractor pay')"
        aria-label="Decision title"
        className="border-border-medium bg-surface-primary text-text-primary placeholder:text-text-tertiary focus:border-brand-purple/50 rounded-lg border px-3 py-2 text-sm outline-none"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="The decision and its reasoning. Reference only — do not paste official numbers here."
        aria-label="Decision detail"
        rows={3}
        className="border-border-medium bg-surface-primary text-text-primary placeholder:text-text-tertiary focus:border-brand-purple/50 rounded-lg border px-3 py-2 text-sm outline-none"
      />
      <div className="flex items-center gap-3">
        <Button variant="submit" type="submit" disabled={busy || !title.trim()}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {localize('com_ankl_library_save')}
        </Button>
        {note && (
          <span role="status" className="text-text-tertiary text-xs">
            {note}
          </span>
        )}
      </div>
    </form>
  );
}

/** Live Library view — list + search + owner save, all against the BFF. */
function LibraryViewLive() {
  const localize = useLocalize();
  const [query, setQuery] = useState('');
  const [saveOpen, setSaveOpen] = useState(false);
  // A reload nonce lets a successful save re-fetch the list.
  const [nonce, setNonce] = useState(0);
  const { data, loading, error } = useAsync(() => getLibrary(query), [query, nonce]);
  const entries = useMemo(() => data ?? [], [data]);

  const onSaved = useCallback(() => {
    setSaveOpen(false);
    setNonce((n) => n + 1);
  }, []);

  let body: ReactNode;
  if (loading) {
    body = (
      <div className="text-text-tertiary flex min-h-[12rem] flex-col items-center justify-center gap-2 text-sm">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        <span>{localize('com_ankl_library_searching')}</span>
      </div>
    );
  } else if (error) {
    body = (
      <div className="border-border-medium bg-surface-secondary text-text-tertiary flex min-h-[12rem] flex-col items-center justify-center gap-2 rounded-2xl border p-6 text-sm">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        <span>{localize('com_ankl_library_error')}</span>
      </div>
    );
  } else if (entries.length === 0) {
    body = (
      <div className="text-text-tertiary flex min-h-[12rem] flex-col items-center justify-center gap-2 text-sm">
        <BookOpen className="h-5 w-5" aria-hidden="true" />
        <span>{query ? 'No library entries match your search.' : 'The library is empty.'}</span>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col gap-3">
        {entries.map((entry, i) => (
          <EntryCard key={entry.id ?? `${entryTitle(entry)}-${i}`} entry={entry} />
        ))}
      </div>
    );
  }

  return (
    <LibraryShell
      datasets={<DatasetsSection />}
      footer="ANKL_BOS · live · reference material (non-authoritative)"
      toolbar={
        <div className="flex flex-col gap-3">
          <LibraryToolbar
            query={query}
            onQuery={setQuery}
            saveOpen={saveOpen}
            onToggleSave={() => setSaveOpen((v) => !v)}
          />
          {saveOpen && <SaveDecisionForm onSaved={onSaved} />}
        </div>
      }
      body={body}
    />
  );
}

/**
 * Fixture/placeholder Library view for non-live (dev gallery) builds. It shows the
 * same chrome with an explanatory empty state rather than a coming-soon stub, so the
 * surface is recognisable without a BFF.
 */
function LibraryViewFixture() {
  const localize = useLocalize();
  const [query, setQuery] = useState('');
  return (
    <LibraryShell
      footer="ANKL_BOS · preview · reference material (non-authoritative)"
      toolbar={
        <LibraryToolbar query={query} onQuery={setQuery} saveOpen={false} onToggleSave={() => {}} />
      }
      body={
        <div className="text-text-tertiary flex min-h-[12rem] flex-col items-center justify-center gap-2 text-sm">
          <BookOpen className="h-5 w-5" aria-hidden="true" />
          <span>{localize('com_ankl_library_fixture')}</span>
        </div>
      }
    />
  );
}

export default function LibraryView() {
  return ANKL_LIVE ? <LibraryViewLive /> : <LibraryViewFixture />;
}
