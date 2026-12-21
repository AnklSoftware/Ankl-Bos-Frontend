/**
 * [ANKL overlay] Spaces surface for the ANKL_BOS shell.
 *
 * A Space is a declarative, server-owned composition that re-runs for whoever opens it,
 * as the viewer, under their own authorization. Live mode renders the server's chart HTML
 * as-is in a sandboxed iframe; fixture mode draws clearly synthetic sample series. The
 * model never supplies numbers to a chart.
 *
 * Saved pages (self-contained HTML the agent wrote, `/api/pages`) are the
 * primary content; BOS Spaces are listed below them.
 *
 * `/spaces?page=<id>` opens a page; `/spaces?space=<id>` opens a BOS Space
 * (Projects link here), even when it isn't in the viewer's own list.
 */
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, BarChart3, BookOpen, Info, Loader2, AlertTriangle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Space, Widget } from './fixtures/spaces';
import { ANKL_LIVE, getSpaces, renderSpace, useAsync } from './api/anklClient';
import { MOCK_SPACES, mockSeries } from './fixtures/spaces';
import { displayWidgets } from './fixtures/steps';
import { usePagesQuery } from '~/data-provider';
import AddToProject from './AddToProject';
import { useLocalize } from '~/hooks';
import { formatDate } from './date';
import List from './Page/List';
import Pane from './Page/Pane';

type Localize = ReturnType<typeof useLocalize>;

function widgetIcon(widget: Widget): LucideIcon {
  return widget.type === 'query_chart' ? BarChart3 : BookOpen;
}

function widgetKindLabel(widget: Widget | null, localize: Localize): string {
  if (!widget) {
    return localize('com_ankl_spaces_kind_space');
  }
  return localize(
    widget.type === 'query_chart' ? 'com_ankl_spaces_kind_chart' : 'com_ankl_spaces_kind_reference',
  );
}

/** Branded, library-free placeholder chart drawn from fixture-only series. */
function QueryChartWidget({ widget }: { widget: Widget }) {
  const localize = useLocalize();
  const series = mockSeries[widget.widget_id] ?? [];
  const max = series.reduce((m, p) => Math.max(m, p.value), 0) || 1;
  const metricId = widget.query_spec?.metric_id ?? 'metric';
  const period = widget.query_spec?.period ?? '';
  const dimensions = widget.query_spec?.dimensions?.join(', ') || '';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-text-primary text-sm font-semibold">{metricId}</span>
          <span className="text-text-tertiary text-xs">
            {localize('com_ankl_spaces_by', { dimensions })}
            {period ? ` · ${period}` : ''}
          </span>
        </div>
        <span className="text-brand-purple border-brand-purple/40 text-2xs rounded-full border px-2 py-0.5 font-medium tracking-wide uppercase">
          {widget.chart_type ?? localize('com_ankl_spaces_kind_chart')}
        </span>
      </div>

      <div
        className="flex flex-col gap-2.5"
        role="img"
        aria-label={localize('com_ankl_spaces_sample_chart', { metric: metricId })}
      >
        {series.map((point) => (
          <div key={point.label} className="flex items-center gap-3">
            <span
              className="text-text-secondary w-40 shrink-0 truncate text-xs"
              title={point.label}
            >
              {point.label}
            </span>
            <div className="bg-surface-tertiary relative h-3 flex-1 overflow-hidden rounded-full">
              <div
                className="bg-brand-purple absolute inset-y-0 left-0 rounded-full"
                style={{ width: `${Math.max((point.value / max) * 100, 3)}%` }}
              />
            </div>
            <span className="text-text-tertiary w-24 shrink-0 text-right text-xs tabular-nums">
              {point.value.toLocaleString()}
            </span>
          </div>
        ))}
      </div>

      <div className="border-border-medium text-text-tertiary flex items-start gap-2 rounded-lg border border-dashed p-3 text-xs">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {localize('com_ankl_spaces_reruns_as_you')}
          <span className="opacity-70"> {localize('com_ankl_spaces_sample_note')}</span>
        </span>
      </div>
    </div>
  );
}

/** Reference-panel placeholder: topic + as_of from the widget spec. */
function ReferencePanelWidget({ widget }: { widget: Widget }) {
  const localize = useLocalize();
  const topic = widget.reference_spec?.topic ?? 'reference';
  const asOf = widget.reference_spec?.as_of ?? '';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="text-brand-purple bg-surface-tertiary flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
          <BookOpen className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col">
          <span className="text-text-primary text-sm font-semibold">{topic}</span>
          <span className="text-text-tertiary text-xs">
            {asOf
              ? localize('com_ankl_spaces_knowledge_as_of', { date: formatDate(asOf) })
              : localize('com_ankl_spaces_knowledge')}
          </span>
        </div>
      </div>

      <div className="border-border-medium text-text-tertiary flex items-start gap-2 rounded-lg border border-dashed p-3 text-xs">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{localize('com_ankl_spaces_reference_note')}</span>
      </div>
    </div>
  );
}

function WidgetRenderer({ widget }: { widget: Widget }) {
  if (widget.type === 'query_chart') {
    return <QueryChartWidget widget={widget} />;
  }
  return <ReferencePanelWidget widget={widget} />;
}

function SpaceCard({
  space,
  selected,
  onSelect,
}: {
  space: Space;
  selected: boolean;
  onSelect: () => void;
}) {
  const localize = useLocalize();
  const widget = displayWidgets(space)[0];
  const Icon = widget ? widgetIcon(widget) : LayoutGrid;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`group flex w-full flex-col gap-3 rounded-xl border p-4 text-left transition-colors ${
        selected
          ? 'border-brand-purple bg-surface-tertiary'
          : 'border-border-medium bg-surface-secondary hover:border-brand-purple/50'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
            selected
              ? 'bg-brand-purple/15 text-brand-purple'
              : 'bg-surface-tertiary text-text-secondary'
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        {widget && (
          <span className="text-text-tertiary border-border-medium text-2xs rounded-full border px-2 py-0.5 font-medium tracking-wide uppercase">
            {widgetKindLabel(widget, localize)}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-text-primary text-sm font-semibold">{space.name}</span>
        <span className="text-text-tertiary text-xs">
          {localize('com_ankl_spaces_owner', { owner: space.owner_id })}
        </span>
        <span className="text-text-tertiary text-xs">
          {localize('com_ankl_spaces_updated', { date: formatDate(space.updated_at) })}
        </span>
      </div>
    </button>
  );
}

/** Centered status block (loading / error / empty) for the detail or list panes. */
function StatusBlock({
  icon: Icon,
  spinning,
  children,
}: {
  icon: LucideIcon;
  spinning?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="text-text-tertiary flex flex-1 flex-col items-center justify-center gap-2 py-10 text-sm">
      <Icon className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

function Placeholder({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-tertiary flex flex-1 items-center justify-center text-sm">
      {children}
    </div>
  );
}

/** Title block above a Space's detail; `actions` sit beside the name. */
function DetailHeader({
  space,
  widget,
  actions,
}: {
  space: Space;
  widget: Widget | null;
  actions?: ReactNode;
}) {
  const localize = useLocalize();
  return (
    <div className="border-border-medium flex flex-col gap-1 border-b pb-4">
      <span className="text-text-tertiary text-xs tracking-wide uppercase">
        {localize('com_ankl_spaces_reruns_on_open', { kind: widgetKindLabel(widget, localize) })}
      </span>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{space.name}</h2>
        {actions}
      </div>
      <span className="text-text-tertiary text-xs">
        {localize('com_ankl_spaces_version', {
          version: space.version,
          date: formatDate(space.updated_at),
        })}
      </span>
    </div>
  );
}

/**
 * Live detail pane: re-runs the selected Space on the server and renders the
 * returned chart `html` as-is in a sandboxed iframe. React never parses or
 * recomputes the numbers inside the HTML (presentational transport only).
 */
function LiveSpaceDetail({ space }: { space: Space }) {
  const localize = useLocalize();
  const widget = displayWidgets(space)[0] ?? null;
  const chartType = widget?.chart_type ?? 'bar';
  const hasWidget = widget !== null;
  const { data, loading, error } = useAsync(
    () => (hasWidget ? renderSpace(space.id, chartType) : Promise.resolve(null)),
    [space.id, chartType, hasWidget],
  );

  return (
    <>
      <DetailHeader
        space={space}
        widget={widget}
        actions={<AddToProject spaceId={space.id} name={space.name} />}
      />

      {!hasWidget && <Placeholder>{localize('com_ankl_spaces_no_content')}</Placeholder>}
      {hasWidget && loading && (
        <StatusBlock icon={Loader2} spinning>
          {localize('com_ankl_spaces_rerunning')}
        </StatusBlock>
      )}
      {hasWidget && !loading && error && (
        <StatusBlock icon={AlertTriangle}>{localize('com_ankl_spaces_render_error')}</StatusBlock>
      )}
      {hasWidget && !loading && !error && data && (
        <div className="flex flex-col gap-4">
          <iframe
            sandbox=""
            srcDoc={data.html}
            title={localize('com_ankl_spaces_chart_title', { name: space.name })}
            className="border-border-medium bg-surface-primary h-80 w-full rounded-lg border"
          />
          <div className="border-border-medium text-text-tertiary flex items-start gap-2 rounded-lg border border-dashed p-3 text-xs">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{localize('com_ankl_spaces_reruns_as_you')}</span>
          </div>
        </div>
      )}
    </>
  );
}

/** Fixture detail pane: the CSS-bar placeholder drawn from sample series. */
function FixtureSpaceDetail({ space }: { space: Space }) {
  const localize = useLocalize();
  const widget = displayWidgets(space)[0] ?? null;
  if (!widget) {
    return <Placeholder>{localize('com_ankl_spaces_no_content')}</Placeholder>;
  }
  return (
    <>
      <DetailHeader space={space} widget={widget} />
      <WidgetRenderer widget={widget} />
    </>
  );
}

/**
 * A `?space=<id>` that isn't in the viewer's own list (e.g. shared through a
 * project): render it by id anyway and let BOS authorize the viewer.
 */
function UnlistedSpaceDetail({ id }: { id: string }) {
  const localize = useLocalize();
  const { data, loading, error } = useAsync(() => renderSpace(id, ''), [id]);

  return (
    <>
      <div className="border-border-medium flex flex-wrap items-center justify-between gap-2 border-b pb-4">
        <h2 className="text-lg font-semibold">{id}</h2>
        <AddToProject spaceId={id} name={id} />
      </div>
      {loading && (
        <StatusBlock icon={Loader2} spinning>
          {localize('com_ankl_spaces_rerunning')}
        </StatusBlock>
      )}
      {!loading && error && (
        <StatusBlock icon={AlertTriangle}>{localize('com_ankl_spaces_render_error')}</StatusBlock>
      )}
      {!loading && !error && data && (
        <iframe
          sandbox=""
          srcDoc={data.html}
          title={localize('com_ankl_spaces_chart_title', { name: id })}
          className="border-border-medium bg-surface-primary h-80 w-full rounded-lg border"
        />
      )}
    </>
  );
}

const loadSpaces = (): Promise<Space[]> => (ANKL_LIVE ? getSpaces() : Promise.resolve(MOCK_SPACES));

type Selection =
  | { kind: 'page'; id: string }
  | { kind: 'space'; space: Space }
  | { kind: 'unlisted'; id: string }
  | { kind: 'loading' }
  | null;

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = `spaces-section-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <section className="flex flex-col gap-3" aria-labelledby={id}>
      <h2 id={id} className="text-text-secondary text-xs font-semibold tracking-wide uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * Spaces: saved pages (self-contained HTML the agent wrote) on the left, the
 * selected one rendered full height on the right. BOS live Spaces sit below
 * the pages as a secondary section. `?page=<id>` or `?space=<id>` selects.
 */
export default function SpacesView() {
  const localize = useLocalize();
  const [params, setParams] = useSearchParams();
  const pageId = params.get('page');
  const spaceId = params.get('space');
  const pages = usePagesQuery();
  const bos = useAsync(loadSpaces, []);
  const spaces = bos.data ?? [];
  const firstPage = pages.data?.pages[0]?.pageId;

  const select = (key: 'page' | 'space' | null, id?: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('page');
        next.delete('space');
        if (key && id) {
          next.set(key, id);
        }
        return next;
      },
      { replace: true },
    );

  let selection: Selection = null;
  if (pageId) {
    selection = { kind: 'page', id: pageId };
  } else if (spaceId) {
    const space = spaces.find((s) => s.id === spaceId);
    if (space) {
      selection = { kind: 'space', space };
    } else if (bos.loading) {
      selection = { kind: 'loading' };
    } else if (ANKL_LIVE) {
      selection = { kind: 'unlisted', id: spaceId };
    }
  } else if (firstPage) {
    selection = { kind: 'page', id: firstPage };
  } else if (pages.isLoading) {
    selection = { kind: 'loading' };
  } else if (spaces[0]) {
    selection = { kind: 'space', space: spaces[0] };
  }

  const selectedPage = selection?.kind === 'page' ? selection.id : null;
  const selectedSpace = selection?.kind === 'space' ? selection.space.id : null;

  let bosList: ReactNode;
  if (bos.loading) {
    bosList = (
      <StatusBlock icon={Loader2} spinning>
        {localize('com_ankl_spaces_loading')}
      </StatusBlock>
    );
  } else if (bos.error) {
    bosList = (
      <StatusBlock icon={AlertTriangle}>{localize('com_ankl_spaces_load_error')}</StatusBlock>
    );
  } else if (spaces.length === 0) {
    bosList = <StatusBlock icon={LayoutGrid}>{localize('com_ankl_spaces_empty')}</StatusBlock>;
  } else {
    bosList = spaces.map((space) => (
      <SpaceCard
        key={space.id}
        space={space}
        selected={space.id === selectedSpace}
        onSelect={() => select('space', space.id)}
      />
    ));
  }

  let pane: ReactNode;
  if (selection?.kind === 'page') {
    pane = <Pane key={selection.id} pageId={selection.id} onClose={() => select(null)} />;
  } else if (selection?.kind === 'loading') {
    pane = (
      <StatusBlock icon={Loader2} spinning>
        {localize('com_ankl_spaces_loading')}
      </StatusBlock>
    );
  } else if (selection) {
    pane = (
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6">
        {selection.kind === 'unlisted' && <UnlistedSpaceDetail id={selection.id} />}
        {selection.kind === 'space' &&
          (ANKL_LIVE ? (
            <LiveSpaceDetail space={selection.space} />
          ) : (
            <FixtureSpaceDetail space={selection.space} />
          ))}
      </div>
    );
  } else {
    pane = <Placeholder>{localize('com_ankl_page_select')}</Placeholder>;
  }

  return (
    <div className="bg-surface-primary text-text-primary grid h-full w-full min-w-0 grid-cols-1 overflow-y-auto lg:grid-cols-2 lg:overflow-hidden">
      <div className="flex min-h-0 flex-col gap-6 p-6 lg:overflow-y-auto">
        <header className="flex items-start gap-4">
          <div className="text-brand-purple bg-surface-secondary border-border-medium flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border">
            <LayoutGrid className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">{localize('com_ankl_nav_spaces')}</h1>
            <p className="text-text-secondary text-sm leading-relaxed">
              {localize('com_ankl_page_subtitle')}
            </p>
          </div>
        </header>

        <Section title={localize('com_ankl_page_heading')}>
          <List
            selected={selectedPage}
            onSelect={(id) => select('page', id)}
            onDeleted={(id) => {
              if (id === selectedPage) {
                select(null);
              }
            }}
          />
        </Section>

        <Section title={localize('com_ankl_spaces_live_heading')}>
          <p className="text-text-tertiary text-xs">{localize('com_ankl_spaces_subtitle')}</p>
          {bosList}
          <p className="text-text-tertiary text-xs">
            {localize(ANKL_LIVE ? 'com_ankl_spaces_footer_live' : 'com_ankl_spaces_footer_preview')}
          </p>
        </Section>
      </div>

      <section
        aria-label={localize('com_ankl_page_pane')}
        className="border-border-medium bg-surface-secondary flex min-h-[80vh] flex-col border-t lg:h-full lg:min-h-0 lg:border-t-0 lg:border-l"
      >
        {pane}
      </section>
    </div>
  );
}
