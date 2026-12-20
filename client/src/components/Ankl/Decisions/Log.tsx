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
import type { DecisionInput } from '../api/anklClient';
import { logDecision } from '../api/anklClient';
import { useLocalize } from '~/hooks';
import { errorKey } from './errors';

const lines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** Owner-only "Log decision" dialog. The server owns the role check; a 403 is shown, not prevented. */
export default function Log({ onLogged }: { onLogged: () => void }) {
  const localize = useLocalize();
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [what, setWhat] = useState('');
  const [why, setWhy] = useState('');
  const [alternatives, setAlternatives] = useState('');
  const [assumptions, setAssumptions] = useState('');
  const [review, setReview] = useState('');
  const [audience, setAudience] = useState('all');

  const valid =
    title.trim() !== '' &&
    what.trim() !== '' &&
    why.trim() !== '' &&
    review !== '' &&
    lines(alternatives).length > 0;

  const reset = () => {
    setTitle('');
    setWhat('');
    setWhy('');
    setAlternatives('');
    setAssumptions('');
    setReview('');
    setAudience('all');
    setError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || busy) {
      return;
    }
    const input: DecisionInput = {
      title: title.trim(),
      what: what.trim(),
      why: why.trim(),
      alternatives: lines(alternatives),
      evidence_snapshot: { frozen_at: new Date().toISOString() },
      assumptions: lines(assumptions).map((statement, i) => ({ id: `A${i + 1}`, statement })),
      review_date: review,
      audience: audience === 'all' ? ['all'] : ['owner', 'admin'],
    };
    setBusy(true);
    setError(null);
    try {
      await logDecision(input);
      setOpen(false);
      reset();
      onLogged();
    } catch (err) {
      setError(localize(errorKey(err, 'com_ankl_decisions_log_failed')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OGDialog open={open} onOpenChange={setOpen}>
      <OGDialogTrigger asChild>
        <Button type="button" variant="submit">
          <Plus className="size-4" aria-hidden="true" />
          {localize('com_ankl_decisions_log')}
        </Button>
      </OGDialogTrigger>
      <OGDialogTemplate
        title={localize('com_ankl_decisions_log')}
        showCloseButton={false}
        className="w-11/12 md:max-w-2xl"
        main={
          <form id={formId} onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-title`}>{localize('com_ankl_decisions_title')}</Label>
              <Input
                id={`${formId}-title`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-what`}>{localize('com_ankl_decisions_what')}</Label>
              <Textarea
                id={`${formId}-what`}
                variant="transparent"
                rows={2}
                value={what}
                onChange={(e) => setWhat(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-why`}>{localize('com_ankl_decisions_why')}</Label>
              <Textarea
                id={`${formId}-why`}
                variant="transparent"
                rows={2}
                value={why}
                onChange={(e) => setWhy(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-alt`}>{localize('com_ankl_decisions_alternatives')}</Label>
              <Textarea
                id={`${formId}-alt`}
                variant="transparent"
                rows={3}
                value={alternatives}
                onChange={(e) => setAlternatives(e.target.value)}
                aria-describedby={`${formId}-alt-hint`}
              />
              <p id={`${formId}-alt-hint`} className="text-text-tertiary text-xs">
                {localize('com_ankl_decisions_lines_hint')}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-assume`}>
                {localize('com_ankl_decisions_assumptions')}
              </Label>
              <Textarea
                id={`${formId}-assume`}
                variant="transparent"
                rows={3}
                value={assumptions}
                onChange={(e) => setAssumptions(e.target.value)}
                aria-describedby={`${formId}-assume-hint`}
              />
              <p id={`${formId}-assume-hint`} className="text-text-tertiary text-xs">
                {localize('com_ankl_decisions_lines_hint')}
              </p>
            </div>
            <div className="flex flex-wrap gap-4">
              <div className="space-y-2">
                <Label htmlFor={`${formId}-review`}>{localize('com_ankl_decisions_review')}</Label>
                <Input
                  id={`${formId}-review`}
                  type="date"
                  value={review}
                  onChange={(e) => setReview(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${formId}-audience`}>
                  {localize('com_ankl_decisions_audience')}
                </Label>
                <select
                  id={`${formId}-audience`}
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  className="border-border-medium bg-surface-primary text-text-primary h-10 rounded-lg border px-3 text-sm"
                >
                  <option value="all">{localize('com_ankl_decisions_audience_all')}</option>
                  <option value="owner">{localize('com_ankl_decisions_audience_owner')}</option>
                </select>
              </div>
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
            {busy ? <Spinner className="size-4" /> : localize('com_ankl_decisions_log_confirm')}
          </Button>
        }
      />
    </OGDialog>
  );
}
