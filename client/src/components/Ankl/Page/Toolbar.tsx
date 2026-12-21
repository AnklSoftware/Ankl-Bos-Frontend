import { Button } from '@librechat/client';
import { Download, Printer, X } from 'lucide-react';
import { downloadPage, printPage } from './document';
import { useLocalize } from '~/hooks';

/** Download / Print / optional Close for a rendered page. */
export default function Toolbar({
  title,
  html,
  onClose,
}: {
  title: string;
  html: string;
  onClose?: () => void;
}) {
  const localize = useLocalize();
  return (
    <div className="flex items-center gap-1.5" role="toolbar" aria-label={title}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => downloadPage(title, html)}
        aria-label={localize('com_ankl_page_download_label')}
      >
        <Download className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">{localize('com_ankl_page_download')}</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => printPage(title, html)}
        aria-label={localize('com_ankl_page_print_label')}
      >
        <Printer className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">{localize('com_ankl_page_print')}</span>
      </Button>
      {onClose && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          onClick={onClose}
          aria-label={localize('com_ankl_page_close')}
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
