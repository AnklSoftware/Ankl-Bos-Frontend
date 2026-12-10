import { useId, useMemo, useState } from 'react';
import * as Ariakit from '@ariakit/react';
import { FolderPlus } from 'lucide-react';
import { Button, DropdownPopup, useToastContext } from '@librechat/client';
import { useAddProjectSpaceMutation, useProjectsInfiniteQuery } from '~/data-provider';
import { useLocalize } from '~/hooks';

/**
 * [ANKL] "Add to project" for one BOS Space. The project stores only a reference (id plus a
 * name snapshot); BOS keeps the Space itself.
 */
export default function AddToProject({ spaceId, name }: { spaceId: string; name: string }) {
  const localize = useLocalize();
  const menuId = useId();
  const { showToast } = useToastContext();
  const [isOpen, setIsOpen] = useState(false);
  const { data, isLoading, isError } = useProjectsInfiniteQuery({ limit: 50 });
  const add = useAddProjectSpaceMutation();

  const items = useMemo(() => {
    if (isLoading) {
      return [
        { id: 'loading', label: localize('com_ankl_add_to_project_loading'), disabled: true },
      ];
    }
    if (isError) {
      return [
        { id: 'error', label: localize('com_ankl_add_to_project_load_error'), disabled: true },
      ];
    }
    const projects = data?.pages.flatMap((page) => page.projects) ?? [];
    if (projects.length === 0) {
      return [{ id: 'empty', label: localize('com_ankl_add_to_project_none'), disabled: true }];
    }
    return projects.map((project) => {
      const added = project.spaces?.some((space) => space.space_id === spaceId) === true;
      return {
        id: project._id,
        label: added
          ? localize('com_ankl_add_to_project_added', { name: project.name })
          : project.name,
        disabled: added || add.isLoading,
        onClick: () =>
          add.mutate(
            { projectId: project._id, space_id: spaceId, name },
            {
              onSuccess: () =>
                showToast({
                  status: 'success',
                  message: localize('com_ankl_add_to_project_success', { project: project.name }),
                }),
              onError: () =>
                showToast({ status: 'error', message: localize('com_ankl_add_to_project_error') }),
            },
          ),
      };
    });
  }, [add, data, isError, isLoading, localize, name, showToast, spaceId]);

  const label = localize('com_ankl_add_to_project');
  return (
    <DropdownPopup
      portal={true}
      menuId={menuId}
      focusLoop={true}
      unmountOnHide={true}
      isOpen={isOpen}
      setIsOpen={setIsOpen}
      items={items}
      trigger={
        <Ariakit.MenuButton
          aria-label={label}
          aria-expanded={isOpen}
          render={<Button type="button" variant="outline" size="sm" />}
        >
          <FolderPlus className="size-4" aria-hidden="true" />
          {label}
        </Ariakit.MenuButton>
      }
    />
  );
}
