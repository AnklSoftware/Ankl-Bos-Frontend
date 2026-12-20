import { useToastContext } from '@librechat/client';
import type { IngestResult } from '~/components/Ankl/api/anklClient';
import ImportDialog from '~/components/Ankl/ImportDialog';
import { useChatFormContext } from '~/Providers';
import { useLocalize } from '~/hooks';

/** [ANKL] The Datasets page's import dialog, opened from the composer palette. */
export default function ImportUrl({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const localize = useLocalize();
  const { showToast } = useToastContext();
  const { getValues, setValue } = useChatFormContext();

  const imported = (result: IngestResult) => {
    showToast({
      message: localize('com_ankl_import_done', { 0: result.name, 1: String(result.row_count) }),
      status: 'success',
    });
    const note = localize('com_ankl_import_note', { 0: result.name });
    const text = getValues('text') ?? '';
    setValue('text', text === '' ? note : `${text}\n${note}`, { shouldValidate: true });
  };

  return <ImportDialog open={open} onOpenChange={onOpenChange} onImported={imported} />;
}
