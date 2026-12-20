import { useId, useState } from 'react';
import { Button, Input, Label, Spinner, Textarea } from '@librechat/client';
import type { FormEvent } from 'react';
import type { AnklAgent } from '../api/anklClient';
import { createAgent, editAgent } from '../api/anklClient';
import { useLocalize } from '~/hooks';
import { errorKey } from './errors';

/** Create (no `agent`) or edit (owner only) a draft. Saving always writes a new draft version. */
export default function Form({
  agent,
  onSaved,
  onCancel,
}: {
  agent?: AnklAgent;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const localize = useLocalize();
  const id = useId();
  const [name, setName] = useState(agent?.name ?? '');
  const [purpose, setPurpose] = useState(agent?.purpose ?? '');
  const [instructions, setInstructions] = useState(agent?.body ?? '');
  const [tools, setTools] = useState((agent?.scope?.tools ?? []).join(', '));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === '' || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    const input = {
      name: name.trim(),
      purpose: purpose.trim(),
      instructions,
      tools: tools
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };
    try {
      if (agent) {
        await editAgent(agent.id, input);
      } else {
        await createAgent(input);
      }
      onSaved();
    } catch (err) {
      setError(localize(errorKey(err, 'com_ankl_agents_save_failed')));
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="border-border-medium bg-surface-secondary flex flex-col gap-4 rounded-xl border p-4"
    >
      <div className="space-y-2">
        <Label htmlFor={`${id}-name`}>{localize('com_ankl_agents_name')}</Label>
        <Input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-purpose`}>{localize('com_ankl_agents_purpose')}</Label>
        <Input id={`${id}-purpose`} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-instructions`}>{localize('com_ankl_agents_instructions')}</Label>
        <Textarea
          id={`${id}-instructions`}
          rows={6}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-tools`}>{localize('com_ankl_agents_tools')}</Label>
        <Input id={`${id}-tools`} value={tools} onChange={(e) => setTools(e.target.value)} />
      </div>
      {error && (
        <p role="alert" className="text-text-destructive text-sm">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {localize('com_ui_cancel')}
        </Button>
        <Button type="submit" variant="submit" disabled={name.trim() === '' || busy}>
          {busy && <Spinner className="size-4" />}
          {localize('com_ankl_agents_save')}
        </Button>
      </div>
    </form>
  );
}
