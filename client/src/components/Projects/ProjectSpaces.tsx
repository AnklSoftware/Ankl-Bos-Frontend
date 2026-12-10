import { Link } from 'react-router-dom';
import { LayoutGrid, X } from 'lucide-react';
import { Button, EmptyState, useToastContext } from '@librechat/client';
import type { TChatProject } from 'librechat-data-provider';
import { useRemoveProjectSpaceMutation } from '~/data-provider';
import { useLocalize } from '~/hooks';

/** [ANKL] The BOS Spaces a project references. Space data stays in BOS; this lists the links. */
export default function ProjectSpaces({ project }: { project: TChatProject }) {
  const localize = useLocalize();
  const { showToast } = useToastContext();
  const remove = useRemoveProjectSpaceMutation();
  const spaces = project.spaces ?? [];

  const onRemove = (spaceId: string) =>
    remove.mutate(
      { projectId: project._id, space_id: spaceId },
      {
        onError: () =>
          showToast({ status: 'error', message: localize('com_ankl_project_space_remove_error') }),
      },
    );

  return (
    <section
      className="border-border-light bg-surface-secondary flex h-full min-h-0 min-w-0 flex-col rounded-2xl border p-4"
      aria-labelledby="project-spaces-heading"
    >
      <h2 id="project-spaces-heading" className="text-text-primary mb-3 text-sm font-semibold">
        {localize('com_ankl_project_spaces')}
      </h2>
      {spaces.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          description={localize('com_ankl_project_spaces_empty')}
          className="h-full"
        />
      ) : (
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {spaces.map((space) => (
            <li key={space.space_id} className="flex items-center gap-2">
              <Link
                to={`/spaces?space=${encodeURIComponent(space.space_id)}`}
                className="text-text-primary hover:bg-surface-hover focus-visible:ring-text-primary flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-hidden"
              >
                <LayoutGrid className="text-text-secondary size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{space.name}</span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={remove.isLoading}
                aria-label={localize('com_ankl_project_space_remove', { name: space.name })}
                onClick={() => onRemove(space.space_id)}
              >
                <X className="size-3.5" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
