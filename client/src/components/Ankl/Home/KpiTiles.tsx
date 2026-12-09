import { Loader2, AlertTriangle, Gauge } from 'lucide-react';
import type { Space } from '../fixtures/spaces';
import { renderSpace, useAsync } from '../api/anklClient';
import { useLocalize } from '~/hooks';

const KPI = 'kpi_card';

/**
 * A Space is a KPI tile when its single widget is a `kpi_card` chart, or (BOS's own KPI
 * helper) when it is a composition whose render step uses `chart_type: kpi_card`.
 */
export function isKpi(space: Space): boolean {
  if (space.widgets[0]?.chart_type === KPI) {
    return true;
  }
  return (
    space.steps?.some((step) => step.primitive === 'render' && step.params.chart_type === KPI) ??
    false
  );
}

/** One tile: the server-built KPI HTML (value + delta) in a sandboxed iframe, untouched. */
function KpiTile({ space }: { space: Space }) {
  const localize = useLocalize();
  const { data, loading, error } = useAsync(() => renderSpace(space.id, KPI), [space.id]);

  return (
    <div className="border-border-medium bg-surface-secondary flex flex-col gap-2 rounded-xl border p-3">
      <span className="text-text-primary truncate text-xs font-semibold">{space.name}</span>
      {loading && (
        <div
          role="status"
          className="text-text-tertiary flex h-20 items-center justify-center gap-2 text-xs"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {localize('com_ankl_kpi_loading')}
        </div>
      )}
      {!loading && error && (
        <div
          role="alert"
          className="text-text-tertiary flex h-20 items-center justify-center gap-2 text-xs"
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          {localize('com_ankl_kpi_error')}
        </div>
      )}
      {!loading && !error && data && (
        <iframe
          sandbox=""
          srcDoc={data.html}
          title={localize('com_ankl_kpi_title', { name: space.name })}
          className="border-border-light bg-surface-primary pointer-events-none h-20 w-full rounded-lg border"
        />
      )}
    </div>
  );
}

/** "Key numbers" row. Renders nothing when there are no KPI Spaces. */
export default function KpiSection({ spaces }: { spaces: Space[] }) {
  const localize = useLocalize();
  const tiles = spaces.filter(isKpi);
  if (tiles.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Gauge className="text-brand-purple h-4 w-4" aria-hidden="true" />
        <h2 className="text-text-primary text-sm font-semibold tracking-wide uppercase">
          {localize('com_ankl_kpi_heading')}
        </h2>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {tiles.map((space) => (
          <KpiTile key={space.id} space={space} />
        ))}
      </div>
    </section>
  );
}
