import { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import {
  Button,
  Input,
  Spinner,
  OGDialog,
  OGDialogTemplate,
  useToastContext,
} from '@librechat/client';
import type { TPageSummary } from 'librechat-data-provider';
import type { FormEvent, KeyboardEvent } from 'react';
import { usePagesQuery, useUpdatePageMutation, useDeletePageMutation } from '~/data-provider';
import { useLocalize } from '~/hooks';
import { formatDate } from '../date';
import { cn } from '~/utils';

function Row({
  page,
  selected,
  onSelect,
  onDeleted,
}: {
  page: TPageSummary;
  selected: boolean;
  onSelect: () => void;
  onDeleted: () => void;
}) {
  const localize = useLocalize();
  const { showToast } = useToastContext();
  const update = useUpdatePageMutation();
  const remove = useDeletePageMutation();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(page.title);
  const [confirm, setConfirm] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  /* Rename was asked for explicitly, so the field takes focus as it opens. */
  useEffect(() => {
    if (editing) {
      input.current?.focus();
    }
  }, [editing]);

  const cancel = () => {
    setTitle(page.title);
    setEditing(false);
  };

  const save = (event?: FormEvent) => {
    event?.preventDefault();
    const next = title.trim();
    setEditing(false);
    if (!next || next === page.title) {
      setTitle(page.title);
      return;
    }
    update.mutate(
      { pageId: page.pageId, title: next },
      {
        onError: () => {
          setTitle(page.title);
          showToast({ status: 'error', message: localize('com_ankl_page_rename_error') });
        },
      },
    );
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancel();
    }
  };

  const destroy = () =>
    remove.mutate(page.pageId, {
      onSuccess: () => {
        setConfirm(false);
        onDeleted();
        showToast({ status: 'success', message: localize('com_ankl_page_deleted') });
      },
      onError: () => {
        showToast({ status: 'error', message: localize('com_ankl_page_delete_error') });
      },
    });

  return (
    <li
      className={cn(
        'group flex items-center gap-2 rounded-xl border p-2 transition-colors',
        selected
          ? 'border-brand-purple bg-surface-tertiary'
          : 'border-border-medium bg-surface-secondary hover:border-brand-purple/50',
      )}
    >
      {editing ? (
        <form onSubmit={save} className="flex min-w-0 flex-1">
          <Input
            ref={input}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={onKey}
            onBlur={() => save()}
            aria-label={localize('com_ankl_page_rename_label')}
            className="h-9"
          />
        </form>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          aria-current={selected ? 'page' : undefined}
          className="focus-visible:ring-ring-primary flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left focus-visible:ring-2 focus-visible:outline-hidden"
        >
          <FileText
            className={cn(
              'size-5 shrink-0',
              selected ? 'text-brand-purple' : 'text-text-secondary',
            )}
            aria-hidden="true"
          />
          <span className="flex min-w-0 flex-col">
            <span className="text-text-primary truncate text-sm font-semibold">{page.title}</span>
            <span className="text-text-tertiary text-xs">
              {localize('com_ankl_spaces_updated', { date: formatDate(page.updatedAt) })}
            </span>
          </span>
        </button>
      )}
      {update.isLoading && <Spinner className="size-4" aria-hidden="true" />}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0"
        onClick={() => {
          setTitle(page.title);
          setEditing(true);
        }}
        disabled={editing}
        aria-label={localize('com_ankl_page_rename', { title: page.title })}
      >
        <Pencil className="size-4" aria-hidden="true" />
      </Button>
      <OGDialog open={confirm} onOpenChange={setConfirm}>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={() => setConfirm(true)}
          aria-label={localize('com_ankl_page_delete', { title: page.title })}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
        <OGDialogTemplate
          showCloseButton={false}
          title={localize('com_ankl_page_delete_heading')}
          className="max-w-[28.125rem]"
          main={
            <p className="text-text-secondary text-sm">
              {localize('com_ankl_page_delete_confirm', { title: page.title })}
            </p>
          }
          selection={{
            selectHandler: destroy,
            selectClasses: cn(
              'bg-surface-destructive hover:bg-surface-destructive-hover text-text-on-status',
              remove.isLoading && 'cursor-not-allowed opacity-80',
            ),
            selectText: remove.isLoading ? <Spinner /> : localize('com_ui_delete'),
          }}
        />
      </OGDialog>
    </li>
  );
}

/** The signed-in user's saved pages, with loading / error / empty states. */
export default function List({
  selected,
  onSelect,
  onDeleted,
}: {
  selected: string | null;
  onSelect: (pageId: string) => void;
  onDeleted: (pageId: string) => void;
}) {
  const localize = useLocalize();
  const { data, isLoading, isError, refetch } = usePagesQuery();
  const pages = data?.pages ?? [];

  if (isLoading) {
    return (
      <div role="status" className="text-text-tertiary flex items-center gap-2 py-6 text-sm">
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        {localize('com_ankl_page_loading')}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="text-text-secondary flex flex-col items-start gap-2 py-4 text-sm"
      >
        <span className="flex items-center gap-2">
          <AlertTriangle className="size-4" aria-hidden="true" />
          {localize('com_ankl_page_load_error')}
        </span>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          {localize('com_ui_retry')}
        </Button>
      </div>
    );
  }

  if (pages.length === 0) {
    return (
      <div className="border-border-medium text-text-secondary flex flex-col gap-1 rounded-xl border border-dashed p-4 text-sm">
        <span className="text-text-primary font-medium">{localize('com_ankl_page_empty')}</span>
        <span>{localize('com_ankl_page_empty_hint')}</span>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {pages.map((page) => (
        <Row
          key={page.pageId}
          page={page}
          selected={page.pageId === selected}
          onSelect={() => onSelect(page.pageId)}
          onDeleted={() => onDeleted(page.pageId)}
        />
      ))}
    </ul>
  );
}
