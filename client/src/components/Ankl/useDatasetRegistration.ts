import { useCallback } from 'react';
import { useToastContext } from '@librechat/client';
import type { Outcome } from './datasets';
import { isTabular, registerDatasets } from './datasets';
import useLocalize from '~/hooks/useLocalize';
import { ANKL_LIVE } from './api/anklClient';

/**
 * [ANKL] Returns a callback that registers attached spreadsheets with BOS and reports each
 * result in a toast. A no-op outside live mode and for files that aren't tabular.
 */
export default function useDatasetRegistration(): (files: File[]) => void {
  const localize = useLocalize();
  const { showToast } = useToastContext();

  const announce = useCallback(
    (outcome: Outcome) => {
      if (outcome.ok) {
        showToast({
          status: 'success',
          message: localize('com_ankl_dataset_registered', {
            name: outcome.result.name,
            rows: outcome.result.row_count,
          }),
        });
        return;
      }
      showToast({
        status: outcome.status === 403 ? 'info' : 'warning',
        message: localize(
          outcome.status === 403 ? 'com_ankl_dataset_forbidden' : 'com_ankl_dataset_failed',
          { name: outcome.name },
        ),
      });
    },
    [localize, showToast],
  );

  return useCallback(
    (files: File[]) => {
      if (!ANKL_LIVE || !files.some((file) => isTabular(file.name))) {
        return;
      }
      void registerDatasets(files).then((outcomes) => outcomes.forEach(announce));
    },
    [announce],
  );
}
