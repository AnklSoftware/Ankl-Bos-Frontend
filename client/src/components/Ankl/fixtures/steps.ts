import type { Space, SpaceStep, Widget } from './spaces';

const find = (space: Space, primitive: string): SpaceStep | undefined =>
  space.steps?.find((s) => s.primitive === primitive);

/** The `chart_type` of a composed Space's render step, if it has one. */
export function renderChartType(space: Space): string | undefined {
  const type = find(space, 'render')?.params.chart_type;
  return typeof type === 'string' ? type : undefined;
}

/**
 * Widgets to display: the Space's own, or, for composed Spaces whose `widgets` is empty, one
 * chart widget derived from its render step. Empty when neither yields anything.
 */
export function displayWidgets(space: Space): Widget[] {
  if (space.widgets.length > 0) {
    return space.widgets;
  }
  const render = find(space, 'render');
  if (!render) {
    return [];
  }
  const query = find(space, 'query')?.params;
  const dims = query?.dimensions;
  return [
    {
      widget_id: render.step_id,
      type: 'query_chart',
      chart_type: renderChartType(space),
      query_spec: {
        metric_id: typeof query?.metric_id === 'string' ? query.metric_id : space.name,
        dimensions: Array.isArray(dims)
          ? dims.filter((d): d is string => typeof d === 'string')
          : [],
        filters: {},
        period: typeof query?.period === 'string' ? query.period : '',
      },
      refresh: 'on_open',
      authorization: 'viewer',
    },
  ];
}
