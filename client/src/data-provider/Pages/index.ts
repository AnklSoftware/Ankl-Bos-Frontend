import { dataService, QueryKeys } from 'librechat-data-provider';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  TPage,
  TPageListResponse,
  TCreatePageRequest,
  TUpdatePageRequest,
  TDeletePageResponse,
} from 'librechat-data-provider';

/** Saved HTML pages (Spaces) owned by the signed-in user. */
export const usePagesQuery = () =>
  useQuery<TPageListResponse>([QueryKeys.pages], () => dataService.listPages(), {
    refetchOnWindowFocus: false,
  });

export const usePageQuery = (pageId: string | null | undefined) =>
  useQuery<TPage>([QueryKeys.page, pageId], () => dataService.getPage(pageId ?? ''), {
    enabled: !!pageId,
    refetchOnWindowFocus: false,
  });

export const useCreatePageMutation = () => {
  const queryClient = useQueryClient();
  return useMutation<TPage, unknown, TCreatePageRequest>(
    (payload) => dataService.createPage(payload),
    {
      onSuccess: (page) => {
        queryClient.setQueryData([QueryKeys.page, page.pageId], page);
        queryClient.invalidateQueries([QueryKeys.pages]);
      },
    },
  );
};

export const useUpdatePageMutation = () => {
  const queryClient = useQueryClient();
  return useMutation<TPage, unknown, TUpdatePageRequest>(
    (payload) => dataService.updatePage(payload),
    {
      onSuccess: (page) => {
        queryClient.setQueryData([QueryKeys.page, page.pageId], page);
        queryClient.invalidateQueries([QueryKeys.pages]);
      },
    },
  );
};

export const useDeletePageMutation = () => {
  const queryClient = useQueryClient();
  return useMutation<TDeletePageResponse, unknown, string>(
    (pageId) => dataService.deletePage(pageId),
    {
      onSuccess: ({ pageId }) => {
        queryClient.removeQueries([QueryKeys.page, pageId]);
        queryClient.invalidateQueries([QueryKeys.pages]);
      },
    },
  );
};
