/**
 * [ANKL] Clipboard surface: the owner's decision log and the caller's own memory.
 * Logging a decision is always an explicit owner action; BOS never auto-logs.
 */
import { useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { useLocalize } from '~/hooks';
import Decisions from './Decisions';
import Memory from './Memory';
import { cn } from '~/utils';

type Tab = 'decisions' | 'memory';

export default function View() {
  const localize = useLocalize();
  const [tab, setTab] = useState<Tab>('decisions');
  const tabs: { id: Tab; label: string }[] = [
    { id: 'decisions', label: localize('com_ankl_decisions_heading') },
    { id: 'memory', label: localize('com_ankl_memory_heading') },
  ];

  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <header className="flex items-center gap-4">
          <div className="text-brand-purple bg-surface-secondary border-border-medium flex size-12 shrink-0 items-center justify-center rounded-xl border">
            <ClipboardList className="size-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold">{localize('com_ankl_nav_decisions')}</h1>
        </header>
        <div role="tablist" className="border-border-medium flex gap-2 border-b">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`ankl-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`ankl-panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={cn(
                'px-3 py-2 text-sm font-medium',
                tab === t.id
                  ? 'border-brand-purple text-text-primary border-b-2'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`ankl-panel-${tab}`} aria-labelledby={`ankl-tab-${tab}`}>
          {tab === 'decisions' ? <Decisions /> : <Memory />}
        </div>
      </div>
    </div>
  );
}
