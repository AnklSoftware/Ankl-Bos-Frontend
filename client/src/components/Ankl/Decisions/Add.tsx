import { useId, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  OGDialog,
  OGDialogTemplate,
  OGDialogTrigger,
  Button,
  Input,
  Label,
  Spinner,
  Textarea,
} from '@librechat/client';
import type { FormEvent } from 'react';
import type { MemoryKind } from '../api/anklClient';
import { addMemory, MEMORY_KINDS } from '../api/anklClient';
import { useLocalize } from '~/hooks';
import { errorKey } from './errors';
import { kindKey } from './kinds';

export default function Add({ onAdded }: { onAdded: () => void }) {
  const localize = useLocalize();
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<MemoryKind>('note');
  const [content, setContent] = useState('');
  const [source, setSource] = useState('');

  const valid = content.trim() !== '' && source.trim() !== '';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addMemory({ kind, content: content.trim(), source: source.trim() });
      setOpen(false);
      setContent('');
      setSource('');
      setKind('note');
      onAdded();
    } catch (err) {
      setError(localize(errorKey(err, 'com_ankl_memory_add_failed')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OGDialog open={open} onOpenChange={setOpen}>
      <OGDialogTrigger asChild>
        <Button type="button" variant="submit">
          <Plus className="size-4" aria-hidden="true" />
          {localize('com_ankl_memory_add')}
        </Button>
      </OGDialogTrigger>
      <OGDialogTemplate
        title={localize('com_ankl_memory_add')}
        showCloseButton={false}
        className="w-11/12 md:max-w-2xl"
        main={
          <form id={formId} onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-kind`}>{localize('com_ankl_memory_kind')}</Label>
              <select
                id={`${formId}-kind`}
                value={kind}
                onChange={(e) => {
                  const next = MEMORY_KINDS.find((k) => k === e.target.value);
                  if (next) {
                    setKind(next);
                  }
                }}
                className="border-border-medium bg-surface-primary text-text-primary h-10 rounded-lg border px-3 text-sm"
              >
                {MEMORY_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {localize(kindKey(k))}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-content`}>{localize('com_ankl_memory_content')}</Label>
              <Textarea
                id={`${formId}-content`}
                variant="transparent"
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-source`}>{localize('com_ankl_memory_source')}</Label>
              <Input
                id={`${formId}-source`}
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-text-destructive text-sm">
                {error}
              </p>
            )}
          </form>
        }
        buttons={
          <Button type="submit" form={formId} variant="submit" disabled={!valid || busy}>
            {busy ? <Spinner className="size-4" /> : localize('com_ui_save')}
          </Button>
        }
      />
    </OGDialog>
  );
}
