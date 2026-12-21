import { Button } from '@librechat/client';
import { Loader2, AlertTriangle } from 'lucide-react';
import { usePageQuery } from '~/data-provider';
import { useLocalize } from '~/hooks';
import { formatDate } from '../date';
import Toolbar from './Toolbar';
import Frame from './Frame';

/** The selected page, full height of its pane: header + toolbar over the sandboxed frame. */
export default function Pane({ pageId, onClose }: { pageId: string; onClose: () => void }) {
  const localize = useLocalize();
  const { data: page, isLoading, isError, refetch } = usePageQuery(pageId);

  if (isLoading) {
    return (
      <div
        role="status"
        className="text-text-tertiary flex flex-1 items-center justify-center gap-2 text-sm"
      >
        <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        {localize('com_ankl_page_opening')}
      </div>
    );
  }

  if (isError || !page) {
    return (
      <div
        role="alert"
        className="text-text-secondary flex flex-1 flex-col items-center justify-center gap-3 text-sm"
      >
        <span className="flex items-center gap-2">
          <AlertTriangle className="size-5" aria-hidden="true" />
          {localize('com_ankl_page_open_error')}
        </span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
            {localize('com_ui_retry')}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            {localize('com_ankl_page_close')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="border-border-medium bg-surface-primary-alt flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex min-w-0 flex-col">
          <h2 className="text-text-primary truncate text-base font-semibold">{page.title}</h2>
          <span className="text-text-tertiary text-xs">
            {localize('com_ankl_spaces_updated', { date: formatDate(page.updatedAt) })}
          </span>
        </div>
        <Toolbar title={page.title} html={page.html} onClose={onClose} />
      </div>
      <div className="min-h-0 flex-1">
        <Frame html={page.html} title={page.title} />
      </div>
    </>
  );
}
