import { useCallback } from 'react';
import { useDrop } from 'react-dnd';
import { useToastContext } from '@librechat/client';
import { NativeTypes } from 'react-dnd-html5-backend';
import type { DropTargetMonitor } from 'react-dnd';
import useLocalize from '../useLocalize';

/**
 * [ANKL] Native drag-and-drop file upload is neutralized.
 *
 * LibreChat's native drop routed a dropped file into the (now removed) native
 * upload destinations — which go nowhere in our product. A user dropping a .zip
 * (or anything) onto the chat used to silently attach-to-nowhere, the exact
 * dead-end the founder flagged. We no longer route drops into the native
 * pipeline; instead we tell the user where the one real attach control is: the
 * ANKL dataset-ingest paperclip in the composer (CSV/JSON).
 *
 * `canDrop` is forced false so the drag overlay never lights up (no false promise
 * that a drop will land), but we still claim the drop so the browser does not
 * navigate away to the dropped file.
 *
 * TODO [ANKL]: route a dropped CSV/JSON straight into the ANKL ingest path
 * (`AnklIngestButton` / `POST /api/ankl/ingest`) instead of only pointing at it.
 * That needs a shared ingest entry point the drop target can call without the
 * composer's `submitMessage` in scope; deferred to keep this change minimal.
 */
export default function useDragHelpers() {
  const { showToast } = useToastContext();
  const localize = useLocalize();

  const handleDrop = useCallback(
    (item: { files: File[] }) => {
      if (!item?.files?.length) {
        return;
      }
      // Point the user at the one real attach control rather than failing silently.
      showToast({
        message: localize('com_ui_ankl_drop_use_dataset_button'),
        status: 'warning',
      });
    },
    [showToast, localize],
  );

  const [{ canDrop, isOver }, drop] = useDrop(
    () => ({
      accept: [NativeTypes.FILE],
      /* Still claim the drop (so the browser does not open the file), but route
         it to the ANKL notice above instead of the removed native pipeline. */
      drop: (item: { files: File[] }, monitor: DropTargetMonitor) => {
        if (!monitor.didDrop()) {
          handleDrop(item);
        }
      },
      /* [ANKL] Forced false: the overlay must not light up for a drop that will
         not attach anywhere. */
      canDrop: () => false,
      collect: (monitor: DropTargetMonitor) => ({
        isOver: monitor.isOver({ shallow: true }),
        canDrop: monitor.canDrop(),
      }),
    }),
    [handleDrop],
  );

  return { canDrop, isOver, drop };
}
