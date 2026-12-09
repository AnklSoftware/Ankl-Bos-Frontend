/**
 * [ANKL] Toolbar for a BOS-rendered dashboard/artifact.
 *
 * BOS renders dashboards via the `render_dashboard` MCP tool, which returns an
 * mcp-ui HTML resource (`ui://ankl/chart`, inline `text/html`) shown in a
 * sandboxed iframe by `UIResourceRenderer`. This toolbar sits directly above the
 * rendered frame and gives the user three product affordances on that artifact:
 *
 *   - Download   — saves the resource's own HTML as a `.html` file. The HTML is
 *                  read from the resource via `getInlineResourceHtml` (its `text`
 *                  or base64 `blob`); nothing is scraped from the sandboxed iframe
 *                  and no numbers are recomputed — we save exactly the server's
 *                  rendered document.
 *   - Print/PDF  — opens the same HTML in a print window so the browser's own
 *                  "Save as PDF" can capture it. Falls back silently if popups
 *                  are blocked (the Download still works).
 *   - Save as    — asks BOS to persist this dashboard as a Space via its
 *     Space       `save_space` tool. Saving is a server-owned, authorized action,
 *                  so the FE does NOT POST a Space directly (the `/api/ankl` BFF
 *                  is read-only); it submits a natural instruction and BOS does
 *                  the save, after which it appears in the Spaces tab.
 *
 * Presentational only: it never parses, edits, or invents any number. If the
 * resource carries no inline HTML (e.g. a purely executable MCP App frame with no
 * persisted document), the Download/Print controls are hidden rather than faked.
 */
import { useCallback } from 'react';
import { Button } from '@librechat/client';
import { Download, Printer, LayoutGrid } from 'lucide-react';
import type { UIResource } from 'librechat-data-provider';
import type { TAskFunction } from '~/common';
import { getInlineResourceHtml } from '~/utils/mcpApps';
import { useLocalize } from '~/hooks';

/**
 * True for a BOS-rendered dashboard artifact — the `render_dashboard` tool emits
 * `ui://ankl/chart`. Kept permissive on the `ankl` namespace so sibling ANKL
 * artifact kinds (e.g. a future `ui://ankl/report`) also get the toolbar, while
 * unrelated third-party MCP App frames do not.
 */
export function isAnklDashboard(resource: UIResource): boolean {
  // Interactive cards (`ui://ankl/card/…`) are actions, not artifacts: no download or save.
  return (
    typeof resource.uri === 'string' &&
    resource.uri.startsWith('ui://ankl/') &&
    !resource.uri.startsWith('ui://ankl/card/')
  );
}

/** A filesystem-safe base name derived from the resource, defaulting generically. */
function downloadBaseName(resource: UIResource): string {
  const raw = resource.name?.trim() || 'ankl-dashboard';
  // Keep letters/digits/dash/underscore; collapse the rest to single dashes.
  const safe = raw
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return safe || 'ankl-dashboard';
}

interface AnklDashboardToolbarProps {
  resource: UIResource;
  /** The messages view's submit function, used to ask BOS to save the Space. */
  ask: TAskFunction;
}

export default function AnklDashboardToolbar({ resource, ask }: AnklDashboardToolbarProps) {
  const localize = useLocalize();
  /* Read the resource's own persisted HTML. This is the server-rendered chart
     document itself, not anything scraped from the live iframe. */
  const html = getInlineResourceHtml(resource);

  const handleDownload = useCallback(() => {
    if (!html) {
      return;
    }
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${downloadBaseName(resource)}.html`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    // Revoke on the next tick so the click's navigation has consumed the URL.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }, [html, resource]);

  const handlePrint = useCallback(() => {
    if (!html) {
      return;
    }
    /* Open the server HTML as its own document via a blob URL, so the browser's
       print dialog (and its "Save as PDF") captures the document on its own
       rather than the host chat chrome. A blob URL is used instead of
       `document.write` so we never inject markup into a live document. Popups
       may be blocked; the Download covers that case. */
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      // TODO(ankl): surface a toast when the print window is blocked. For now the
      // Download control remains available as the reliable save path.
      setTimeout(() => URL.revokeObjectURL(url), 0);
      return;
    }
    // Give the document a tick to load, then invoke print; revoke afterward.
    setTimeout(() => {
      try {
        win.print();
      } catch {
        /* no-op: the user can still print from the opened window manually */
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }, 500);
  }, [html]);

  const handleSaveAsSpace = useCallback(() => {
    /* Composable path: saving is a server-owned, authorized action done by BOS
       via its `save_space` tool. We submit a natural instruction and let BOS do
       the save; the result then appears under the Spaces tab. The dashboard's
       own name/uri is referenced so BOS saves THIS dashboard. */
    const label = resource.name?.trim();
    const text = label
      ? `Save this dashboard ("${label}") as a Space so I can find it under Spaces.`
      : 'Save this dashboard as a Space so I can find it under Spaces.';
    ask({ text });
  }, [ask, resource]);

  return (
    <div
      className="mb-1.5 flex items-center justify-end gap-1.5"
      data-testid="ankl-dashboard-toolbar"
    >
      {html != null && (
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownload}
            aria-label={localize('com_ankl_dashboard_download_label')}
          >
            <Download className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">{localize('com_ankl_dashboard_download')}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            aria-label={localize('com_ankl_dashboard_print_label')}
          >
            <Printer className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">{localize('com_ankl_dashboard_print')}</span>
          </Button>
        </>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleSaveAsSpace}
        aria-label={localize('com_ankl_dashboard_save_label')}
      >
        <LayoutGrid className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">{localize('com_ankl_dashboard_save')}</span>
      </Button>
    </div>
  );
}
