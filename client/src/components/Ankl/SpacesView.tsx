/**
 * [ANKL overlay] Spaces surface for the ANKL_BOS shell.
 *
 * A *presentational* view of saved Spaces (ANKL_BOS Master Plan §2.3). A Space is
 * a declarative, server-owned composition that re-runs for whoever opens it — as
 * the viewer, under their own authorization. This component renders MOCK fixture
 * data only: no fetch, no business logic, no real numbers. Numbers shown in the
 * chart placeholder come from `mockSeries` (clearly synthetic) and stand in for a
 * server-shaped result; the model never supplies numbers to a chart.
 *
 * Strictly static and self-contained — it imports only from within this fork and
 * honours the plan's "never present the unbuilt as real / never treat missing as
 * zero" rules.
 */
import { useState } from 'react';
import type { ReactNode } from 'react';
import { LayoutGrid, BarChart3, BookOpen, Info, Loader2, AlertTriangle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MOCK_SPACES, mockSeries } from './fixtures/spaces';
import type { Space, Widget } from './fixtures/spaces';
import { ANKL_LIVE, getSpaces, renderSpace, useAsync } from './api/anklClient';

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

function widgetKindLabel(widget: Widget): string {
  return widget.type === 'query_chart' ? 'Chart' : 'Reference';
}

/** Branded, library-free placeholder chart drawn from fixture-only series. */
function QueryChartWidget({ widget }: { widget: Widget }) {
  const series = mockSeries[widget.widget_id] ?? [];
  const max = series.reduce((m, p) => Math.max(m, p.value), 0) || 1;
  const metricId = widget.query_spec?.metric_id ?? 'metric';
  const period = widget.query_spec?.period ?? '';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-text-primary text-sm font-semibold">{metricId}</span>
          <span className="text-text-tertiary text-xs">
            by {widget.query_spec?.dimensions?.join(', ') || 'dimension'}
            {period ? ` · ${period}` : ''}
          </span>
        </div>
        <span className="text-brand-purple border-brand-purple/40 rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase">
          {widget.chart_type ?? 'chart'}
        </span>
      </div>

      <div className="flex flex-col gap-2.5" role="img" aria-label={`${metricId} by dimension (sample data)`}>
        {series.map((point) => (
          <div key={point.label} className="flex items-center gap-3">
            <span className="text-text-secondary w-40 shrink-0 truncate text-xs" title={point.label}>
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
          Re-runs as you, the viewer — numbers come from the server, never the model.
          <span className="opacity-70"> (Sample data shown.)</span>
        </span>
      </div>
    </div>
  );
}

/** Reference-panel placeholder: topic + as_of from the widget spec. */
function ReferencePanelWidget({ widget }: { widget: Widget }) {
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
            Company Knowledge{asOf ? ` · as of ${formatDate(asOf)}` : ''}
          </span>
        </div>
      </div>

      <div className="border-border-medium text-text-tertiary flex items-start gap-2 rounded-lg border border-dashed p-3 text-xs">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Approved reference content re-runs as you, the viewer, with citations from the Library.</span>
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
  const widget = space.widgets[0];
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
            selected ? 'bg-brand-purple/15 text-brand-purple' : 'bg-surface-tertiary text-text-secondary'
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        {widget && (
          <span className="text-text-tertiary border-border-medium rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase">
            {widgetKindLabel(widget)}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-text-primary text-sm font-semibold">{space.name}</span>
        <span className="text-text-tertiary text-xs">Owner · {space.owner_id}</span>
        <span className="text-text-tertiary text-xs">Updated {formatDate(space.updated_at)}</span>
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
  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="flex items-start gap-4">
          <div className="text-brand-purple bg-surface-secondary border-border-medium flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border">
            <LayoutGrid className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">Spaces</h1>
            <p className="text-text-secondary text-sm leading-relaxed">
              Saved dashboards that re-run for you, as the viewer.
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-3" aria-label="Saved spaces">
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

/** Fixture-backed Spaces view — the CSS-bar placeholder, unchanged behavior. */
function SpacesViewFixture() {
  const [selectedId, setSelectedId] = useState<string | null>(MOCK_SPACES[0]?.id ?? null);
  const selected = MOCK_SPACES.find((s) => s.id === selectedId) ?? null;
  const selectedWidget = selected?.widgets[0] ?? null;

  return (
    <SpacesShell
      footer="ANKL_BOS · preview · sample data"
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
            <div className="border-border-medium flex flex-col gap-1 border-b pb-4">
              <span className="text-text-tertiary text-xs tracking-wide uppercase">
                {widgetKindLabel(selectedWidget)} · re-runs on open
              </span>
              <h2 className="text-lg font-semibold">{selected.name}</h2>
              <span className="text-text-tertiary text-xs">
                v{selected.version} · owner_only · updated {formatDate(selected.updated_at)}
              </span>
            </div>
            <WidgetRenderer widget={selectedWidget} />
          </>
        ) : (
          <div className="text-text-tertiary flex flex-1 items-center justify-center text-sm">
            Select a Space to preview it.
          </div>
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
  const widget = space.widgets[0] ?? null;
  const chartType = widget?.chart_type ?? 'bar';
  const { data, loading, error } = useAsync(
    () => renderSpace(space.id, chartType),
    [space.id, chartType],
  );

  return (
    <>
      <div className="border-border-medium flex flex-col gap-1 border-b pb-4">
        <span className="text-text-tertiary text-xs tracking-wide uppercase">
          {widget ? widgetKindLabel(widget) : 'Space'} · re-runs on open
        </span>
        <h2 className="text-lg font-semibold">{space.name}</h2>
        <span className="text-text-tertiary text-xs">
          v{space.version} · owner_only · updated {formatDate(space.updated_at)}
        </span>
      </div>

      {loading && (
        <StatusBlock icon={Loader2} spinning>
          Re-running this Space as you…
        </StatusBlock>
      )}
      {!loading && error && (
        <StatusBlock icon={AlertTriangle}>Could not render this Space. {error.message}</StatusBlock>
      )}
      {!loading && !error && data && (
        <div className="flex flex-col gap-4">
          <iframe
            sandbox=""
            srcDoc={data.html}
            title={`${space.name} chart`}
            className="border-border-medium bg-surface-primary h-80 w-full rounded-lg border"
          />
          <div className="border-border-medium text-text-tertiary flex items-start gap-2 rounded-lg border border-dashed p-3 text-xs">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Re-runs as you, the viewer — numbers come from the server, never the model.</span>
          </div>
        </div>
      )}
    </>
  );
}

/** Live Spaces view — list + detail loaded from the BFF. */
function SpacesViewLive() {
  const { data, loading, error } = useAsync(getSpaces, []);
  const spaces = data ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = spaces.find((s) => s.id === selectedId) ?? spaces[0] ?? null;

  if (loading) {
    return (
      <SpacesShell
        footer="ANKL_BOS · live"
        list={
          <StatusBlock icon={Loader2} spinning>
            Loading Spaces…
          </StatusBlock>
        }
        detail={
          <StatusBlock icon={Loader2} spinning>
            Loading Spaces…
          </StatusBlock>
        }
      />
    );
  }

  if (error) {
    return (
      <SpacesShell
        footer="ANKL_BOS · live"
        list={<StatusBlock icon={AlertTriangle}>Could not load Spaces.</StatusBlock>}
        detail={<StatusBlock icon={AlertTriangle}>{error.message}</StatusBlock>}
      />
    );
  }

  if (spaces.length === 0) {
    return (
      <SpacesShell
        footer="ANKL_BOS · live"
        list={<StatusBlock icon={LayoutGrid}>No saved Spaces yet.</StatusBlock>}
        detail={
          <div className="text-text-tertiary flex flex-1 items-center justify-center text-sm">
            Save a Space to see it here.
          </div>
        }
      />
    );
  }

  return (
    <SpacesShell
      footer="ANKL_BOS · live"
      list={spaces.map((space) => (
        <SpaceCard
          key={space.id}
          space={space}
          selected={space.id === (selected?.id ?? null)}
          onSelect={() => setSelectedId(space.id)}
        />
      ))}
      detail={
        selected ? (
          <LiveSpaceDetail space={selected} />
        ) : (
          <div className="text-text-tertiary flex flex-1 items-center justify-center text-sm">
            Select a Space to preview it.
          </div>
        )
      }
    />
  );
}

export default function SpacesView() {
  return ANKL_LIVE ? <SpacesViewLive /> : <SpacesViewFixture />;
}
