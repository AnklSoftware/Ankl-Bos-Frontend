import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Constants } from 'librechat-data-provider';
import { Download, ExternalLink, LayoutGrid } from 'lucide-react';
import { Button, Spinner, useToastContext } from '@librechat/client';
import type { Artifact } from '~/common';
import { downloadPage } from '~/components/Ankl/Page/document';
import { useArtifactCode } from '~/Providers/EditorContext';
import { useCreatePageMutation } from '~/data-provider';
import { useLocalize } from '~/hooks';

/**
 * [ANKL] HTML artifact actions: download as a standalone page, and save it as
 * a Space (`/api/pages`). Once saved, the button opens that Space instead.
 */
export default function SaveAsSpace({
  artifact,
  conversationId,
}: {
  artifact: Artifact;
  conversationId?: string | null;
}) {
  const localize = useLocalize();
  const navigate = useNavigate();
  const { showToast } = useToastContext();
  const create = useCreatePageMutation();
  const edited = useArtifactCode(artifact.id);
  const [saved, setSaved] = useState<{ artifactId: string; pageId: string } | null>(null);
  const html = edited || (artifact.content ?? '');
  const title = artifact.title?.trim() || localize('com_ankl_page_untitled');
  const pageId = saved?.artifactId === artifact.id ? saved.pageId : null;

  const save = () =>
    create.mutate(
      {
        title,
        html,
        ...(conversationId && conversationId !== Constants.NEW_CONVO ? { conversationId } : {}),
        ...(artifact.messageId ? { messageId: artifact.messageId } : {}),
      },
      {
        onSuccess: (page) => {
          setSaved({ artifactId: artifact.id, pageId: page.pageId });
          showToast({ status: 'success', message: localize('com_ankl_page_saved', { title }) });
        },
        onError: () => {
          showToast({ status: 'error', message: localize('com_ankl_page_save_error') });
        },
      },
    );

  return (
    <>
      <Button
        size="icon"
        variant="ghost"
        className="h-9 w-9"
        onClick={() => downloadPage(title, html)}
        disabled={!html}
        aria-label={localize('com_ankl_page_download_label')}
      >
        <Download className="size-4" aria-hidden="true" />
      </Button>
      {pageId ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => navigate(`/spaces?page=${encodeURIComponent(pageId)}`)}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          {localize('com_ankl_page_open')}
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          onClick={save}
          disabled={!html || create.isLoading}
          aria-label={localize('com_ankl_dashboard_save_label')}
        >
          {create.isLoading ? (
            <Spinner className="size-4" aria-hidden="true" />
          ) : (
            <LayoutGrid className="size-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{localize('com_ankl_dashboard_save')}</span>
        </Button>
      )}
    </>
  );
}
