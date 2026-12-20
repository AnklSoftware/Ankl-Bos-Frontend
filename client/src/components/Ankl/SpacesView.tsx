/**
 * [ANKL overlay] Spaces surface for the ANKL_BOS shell.
 *
 * A Space is a declarative, server-owned composition that re-runs for whoever opens it,
 * as the viewer, under their own authorization. Live mode renders the server's chart HTML
 * as-is in a sandboxed iframe; fixture mode draws clearly synthetic sample series. The
 * model never supplies numbers to a chart.
 *
 * `/spaces?space=<id>` opens that Space (Projects link here).
 */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, BarChart3, BookOpen, Info, Loader2, AlertTriangle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Space, Widget } from './fixtures/spaces';
import { ANKL_LIVE, getSpaces, renderSpace, useAsync } from './api/anklClient';
import { MOCK_SPACES, mockSeries } from './fixtures/spaces';
import { displayWidgets } from './fixtures/steps';
import AddToProject from './AddToProject';
import { useLocalize } from '~/hooks';

type Localize = ReturnType<typeof useLocalize>;

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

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

/** Shared page chrome around the Spaces master/detail layout. */
function SpacesShell({
  list,
  detail,
  footer,
}: {
  list: ReactNode;
  detail: ReactNode;
  footer: string;
}) {
  const localize = useLocalize();
  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="flex items-start gap-4">
          <div className="text-brand-purple bg-surface-secondary border-border-medium flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border">
            <LayoutGrid className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">{localize('com_ankl_nav_spaces')}</h1>
            <p className="text-text-secondary text-sm leading-relaxed">
              {localize('com_ankl_spaces_subtitle')}
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-3" aria-label={localize('com_ankl_spaces_saved')}>
            {list}
          </div>

          <div className="border-border-medium bg-surface-secondary flex min-h-[20rem] flex-col gap-5 rounded-2xl border p-6">
            {detail}
          </div>
        </div>

        <p className="text-text-tertiary text-xs">{footer}</p>
      </div>
    </div>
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

/** Fixture-backed Spaces view — the CSS-bar placeholder, unchanged behavior. */
function SpacesViewFixture() {
  const localize = useLocalize();
  const [selectedId, setSelectedId] = useState<string | null>(MOCK_SPACES[0]?.id ?? null);
  const selected = MOCK_SPACES.find((s) => s.id === selectedId) ?? null;
  const selectedWidget = selected ? (displayWidgets(selected)[0] ?? null) : null;

  return (
    <SpacesShell
      footer={localize('com_ankl_spaces_footer_preview')}
      list={MOCK_SPACES.map((space) => (
        <SpaceCard
          key={space.id}
          space={space}
          selected={space.id === selectedId}
          onSelect={() => setSelectedId(space.id)}
        />
      ))}
      detail={
        selected && selectedWidget ? (
          <>
            <DetailHeader space={selected} widget={selectedWidget} />
            <WidgetRenderer widget={selectedWidget} />
          </>
        ) : (
          <Placeholder>
            {localize(selected ? 'com_ankl_spaces_no_content' : 'com_ankl_spaces_select')}
          </Placeholder>
        )
      }
    />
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

/** Live Spaces view — list + detail loaded from the BFF. */
function SpacesViewLive() {
  const localize = useLocalize();
  const [params, setParams] = useSearchParams();
  const { data, loading, error } = useAsync(getSpaces, []);
  const spaces = data ?? [];
  const selectedId = params.get('space');
  const selected = spaces.find((s) => s.id === selectedId) ?? spaces[0] ?? null;
  const footer = localize('com_ankl_spaces_footer_live');

  const select = (id: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('space', id);
        return next;
      },
      { replace: true },
    );

  if (loading) {
    const status = (
      <StatusBlock icon={Loader2} spinning>
        {localize('com_ankl_spaces_loading')}
      </StatusBlock>
    );
    return <SpacesShell footer={footer} list={status} detail={status} />;
  }

  if (error) {
    return (
      <SpacesShell
        footer={footer}
        list={
          <StatusBlock icon={AlertTriangle}>{localize('com_ankl_spaces_load_error')}</StatusBlock>
        }
        detail={
          <StatusBlock icon={AlertTriangle}>{localize('com_ankl_spaces_load_error')}</StatusBlock>
        }
      />
    );
  }

  if (spaces.length === 0) {
    return (
      <SpacesShell
        footer={footer}
        list={<StatusBlock icon={LayoutGrid}>{localize('com_ankl_spaces_empty')}</StatusBlock>}
        detail={<Placeholder>{localize('com_ankl_spaces_empty_hint')}</Placeholder>}
      />
    );
  }

  return (
    <SpacesShell
      footer={footer}
      list={spaces.map((space) => (
        <SpaceCard
          key={space.id}
          space={space}
          selected={space.id === (selected?.id ?? null)}
          onSelect={() => select(space.id)}
        />
      ))}
      detail={
        selected ? (
          <LiveSpaceDetail space={selected} />
        ) : (
          <Placeholder>{localize('com_ankl_spaces_select')}</Placeholder>
        )
      }
    />
  );
}

export default function SpacesView() {
  return ANKL_LIVE ? <SpacesViewLive /> : <SpacesViewFixture />;
}
