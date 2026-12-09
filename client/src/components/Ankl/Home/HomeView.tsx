/**
 * [ANKL] Home — the home page for your business life, for every persona.
 *
 * The headline ANKL surface: it replaces the generic LibreChat marketplace/landing
 * with a persona-aware home that gathers chat, the specialist roster, saved-Space
 * widgets, shortcuts/wizards, recent activity + ideas, and user-authored routines.
 *
 * COMPOSITION, NOT COMPUTATION: every data source is the existing read-only ANKL BFF
 * (`/api/ankl/agents|spaces|activity|ideas` + the server-built chart render). The Home
 * NEVER computes or fabricates a number — widget charts are server-built HTML rendered
 * as-is in a sandboxed iframe, and every launch hands a starter composition to the
 * orchestrator (which runs under the viewer's auth). Business logic stays in the core
 * behind the MCP (Build Rules 4, 8, 12).
 *
 * Fixture vs live: like the other Ankl surfaces, ANKL_LIVE gates live data; when false
 * (dev gallery / unauthenticated) the roster/spaces fall back to fixtures so the layout
 * renders without a backend.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { disabledFillClasses } from '@librechat/client';
import {
  MessagesSquare,
  Sparkles,
  Bot,
  LayoutGrid,
  Lightbulb,
  Activity as ActivityIcon,
  CalendarClock,
  Plus,
  ArrowUpRight,
  Play,
  Loader2,
  AlertTriangle,
  Info,
  Trash2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { RoutineCadence, RoutineDraft } from './routines';
import type { SuggestedQuestion } from '../fixtures/ideas';
import type { AnklAgent } from '../api/anklClient';
import type { Space } from '../fixtures/spaces';
import {
  cadenceLabel,
  composeRunNowPrompt,
  composeSaveInstruction,
  loadRoutines,
  saveRoutines,
} from './routines';
import {
  ANKL_LIVE,
  getAgents,
  getSpaces,
  getIdeas,
  renderSpace,
  useAsync,
} from '../api/anklClient';
import { useConversationsInfiniteQuery } from '~/data-provider';
import { useAuthContext, useLocalize } from '~/hooks';
import { MOCK_AGENTS } from '../fixtures/agents';
import { MOCK_SPACES } from '../fixtures/spaces';
import { useHomeLaunch } from './useHomeLaunch';
import { MOCK_IDEAS } from '../fixtures/ideas';
import KpiSection, { isKpi } from './KpiTiles';
import { HOME_SHORTCUTS } from './shortcuts';

/* ── shared chrome ─────────────────────────────────────────────────────────── */

/** A labelled section with an icon header. */
function Section({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon className="text-brand-purple h-4 w-4" aria-hidden="true" />
          <h2 className="text-text-primary text-sm font-semibold tracking-wide uppercase">
            {title}
          </h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Muted, non-interactive "coming soon" add-tile. */
function ComingSoonTile({ label }: { label: string }) {
  const localize = useLocalize();
  return (
    <div
      className="border-border-medium text-text-tertiary flex min-h-[7rem] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed p-4 text-center text-xs"
      aria-disabled="true"
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      <span>{label}</span>
      <span className="opacity-70">{localize('com_ankl_home_soon')}</span>
    </div>
  );
}

/* ── 1. Header ─────────────────────────────────────────────────────────────── */

function greetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function HomeHeader({ name, role }: { name: string; role: string }) {
  const now = new Date();
  const greeting = greetingForHour(now.getHours());
  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-text-primary text-2xl font-semibold">
        {greeting}
        {name ? `, ${name}` : ''}
      </h1>
      <p className="text-text-secondary text-sm">
        {role ? <span className="capitalize">{role}</span> : 'Welcome'} · {dateLabel}
      </p>
    </header>
  );
}

/* ── 2. Jump in ────────────────────────────────────────────────────────────── */

interface RecentConvo {
  conversationId: string;
  title: string;
}

function JumpIn({ recent }: { recent: RecentConvo[] }) {
  const localize = useLocalize();
  const navigate = useNavigate();
  return (
    <Section icon={Sparkles} title="Jump in">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <button
          type="button"
          onClick={() => navigate('/c/new')}
          className="bg-brand-purple/10 border-brand-purple/40 text-brand-purple hover:bg-brand-purple/15 flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-colors"
        >
          <MessagesSquare className="h-5 w-5" aria-hidden="true" />
          <span className="text-sm font-semibold">{localize('com_ankl_home_ask')}</span>
          <span className="text-text-secondary text-xs">{localize('com_ankl_home_ask_sub')}</span>
        </button>
        <div className="flex flex-col gap-2">
          <span className="text-text-tertiary text-xs font-medium tracking-wide uppercase">
            {localize('com_ankl_home_recent')}
          </span>
          {recent.length === 0 ? (
            <div className="border-border-medium text-text-tertiary rounded-xl border border-dashed p-4 text-xs">
              {localize('com_ankl_home_recent_empty')}
            </div>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {recent.map((c) => (
                <li key={c.conversationId}>
                  <button
                    type="button"
                    onClick={() => navigate(`/c/${c.conversationId}`)}
                    className="group border-border-light bg-surface-secondary hover:border-brand-purple/50 flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors"
                  >
                    <span className="text-text-primary truncate text-sm">
                      {c.title || 'Untitled chat'}
                    </span>
                    <ArrowUpRight
                      className="text-text-tertiary group-hover:text-brand-purple h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Section>
  );
}

/* ── 3. Agents ─────────────────────────────────────────────────────────────── */

function AgentsSection({ agents }: { agents: AnklAgent[] }) {
  const launch = useHomeLaunch();
  return (
    <Section icon={Bot} title="Your team">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {agents.map((agent) => (
          <button
            key={agent.id}
            type="button"
            onClick={() =>
              launch({
                prompt: `Act as the ${agent.name}. How can you help me today?`,
                agentId: agent.id,
              })
            }
            className="group border-border-medium bg-surface-secondary hover:border-brand-purple/50 flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="bg-brand-purple/15 text-brand-purple flex h-9 w-9 items-center justify-center rounded-lg">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </div>
              <ArrowUpRight
                className="text-text-tertiary group-hover:text-brand-purple h-4 w-4"
                aria-hidden="true"
              />
            </div>
            <span className="text-text-primary text-sm font-semibold">{agent.name}</span>
            <span className="text-text-tertiary line-clamp-2 text-xs">
              {agent.body || agent.role}
            </span>
          </button>
        ))}
      </div>
    </Section>
  );
}

/* ── 4. Widgets ────────────────────────────────────────────────────────────── */

/** One widget tile: a saved Space rendered server-side (live) or a labelled card. */
function WidgetTile({ space }: { space: Space }) {
  const localize = useLocalize();
  const navigate = useNavigate();
  const widget = space.widgets[0];
  const chartType = widget?.chart_type ?? 'bar';
  // Only hit the render endpoint in live mode; in fixture mode we show a static card.
  const { data, loading, error } = useAsync(
    () => (ANKL_LIVE ? renderSpace(space.id, chartType) : Promise.resolve(null)),
    [space.id, chartType],
  );

  return (
    <button
      type="button"
      onClick={() => navigate('/spaces')}
      className="group border-border-medium bg-surface-secondary hover:border-brand-purple/50 flex flex-col gap-3 rounded-xl border p-4 text-left transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-text-primary truncate text-sm font-semibold">{space.name}</span>
        <LayoutGrid
          className="text-text-tertiary group-hover:text-brand-purple h-4 w-4 shrink-0"
          aria-hidden="true"
        />
      </div>
      {ANKL_LIVE && loading && (
        <div className="text-text-tertiary flex h-32 items-center justify-center gap-2 text-xs">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{' '}
          {localize('com_ankl_home_rerun')}
        </div>
      )}
      {ANKL_LIVE && !loading && error && (
        <div className="text-text-tertiary flex h-32 items-center justify-center gap-2 text-xs">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />{' '}
          {localize('com_ankl_home_render_error')}
        </div>
      )}
      {ANKL_LIVE && !loading && !error && data && (
        <iframe
          sandbox=""
          srcDoc={data.html}
          title={`${space.name} chart`}
          className="border-border-light bg-surface-primary pointer-events-none h-32 w-full rounded-lg border"
        />
      )}
      {!ANKL_LIVE && (
        <div className="border-border-light text-text-tertiary flex h-32 items-center justify-center rounded-lg border border-dashed text-xs">
          {localize('com_ankl_home_sample')}
        </div>
      )}
      <span className="text-text-tertiary text-2xs">{localize('com_ankl_home_rerun_note')}</span>
    </button>
  );
}

function WidgetsSection({ spaces }: { spaces: Space[] }) {
  // Chart-type Spaces make the best dashboard tiles; cap to a tidy grid.
  const tiles = spaces.filter((s) => s.widgets[0]?.type === 'query_chart' && !isKpi(s)).slice(0, 5);
  return (
    <Section icon={LayoutGrid} title="Widgets">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((space) => (
          <WidgetTile key={space.id} space={space} />
        ))}
        <ComingSoonTile label="Add widget" />
      </div>
    </Section>
  );
}

/* ── 5. Shortcuts / wizards ────────────────────────────────────────────────── */

function ShortcutsSection() {
  const launch = useHomeLaunch();
  return (
    <Section icon={Sparkles} title="Shortcuts">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {HOME_SHORTCUTS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => launch({ prompt: s.prompt, agentId: s.agentId, submit: true })}
            className="group border-border-medium bg-surface-secondary hover:border-brand-purple/50 flex min-h-[7rem] flex-col gap-2 rounded-xl border p-4 text-left transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-primary text-sm font-semibold">{s.title}</span>
              <ArrowUpRight
                className="text-text-tertiary group-hover:text-brand-purple h-4 w-4"
                aria-hidden="true"
              />
            </div>
            <span className="text-text-tertiary text-xs">{s.description}</span>
          </button>
        ))}
        <ComingSoonTile label="Add shortcut" />
      </div>
    </Section>
  );
}

/* ── 6. Recent & Ideas ─────────────────────────────────────────────────────── */

function IdeasSection({ ideas }: { ideas: SuggestedQuestion[] }) {
  const localize = useLocalize();
  const launch = useHomeLaunch();
  const navigate = useNavigate();
  const items = ideas.slice(0, 4);
  return (
    <Section
      icon={Lightbulb}
      title="Ideas for you"
      action={
        <button
          type="button"
          onClick={() => navigate('/ideas')}
          className="text-text-tertiary hover:text-brand-purple text-xs"
        >
          {localize('com_ankl_home_see_all')}
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <button
            key={item.question}
            type="button"
            onClick={() => launch({ prompt: item.question })}
            className="group border-border-medium bg-surface-secondary hover:border-brand-purple/50 flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors"
          >
            <span className="text-text-primary text-sm leading-snug">{item.question}</span>
            <ArrowUpRight
              className="text-text-tertiary group-hover:text-brand-purple mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </Section>
  );
}

function RecentSection() {
  const localize = useLocalize();
  const navigate = useNavigate();
  // The read-only BFF exposes a single-trace activity record, not a recent-answers
  // list, so the Home links into the Activity surface rather than fabricate a feed.
  // TODO(ankl): add a `GET /api/ankl/activity` list endpoint in the core to show the
  // caller's recent answers inline here.
  return (
    <Section icon={ActivityIcon} title="Recent answers">
      <button
        type="button"
        onClick={() => navigate('/activity')}
        className="group border-border-medium bg-surface-secondary hover:border-brand-purple/50 flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors"
      >
        <span className="text-text-secondary text-sm">{localize('com_ankl_home_activity')}</span>
        <ArrowUpRight
          className="text-text-tertiary group-hover:text-brand-purple h-4 w-4 shrink-0"
          aria-hidden="true"
        />
      </button>
    </Section>
  );
}

/* ── 7. My routines (scheduled) ────────────────────────────────────────────── */

const CADENCES: { key: RoutineCadence; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'once', label: 'On demand' },
];

function RoutinesSection({ agents }: { agents: AnklAgent[] }) {
  const localize = useLocalize();
  const launch = useHomeLaunch();
  const [routines, setRoutines] = useState<RoutineDraft[]>(() => loadRoutines());
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [agentId, setAgentId] = useState('');
  const [cadence, setCadence] = useState<RoutineCadence>('daily');

  const persist = (next: RoutineDraft[]) => {
    setRoutines(next);
    saveRoutines(next);
  };

  const addRoutine = () => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const routine: RoutineDraft = {
      id: `routine-${Date.now()}`,
      title: title.trim() || trimmed.slice(0, 48),
      prompt: trimmed,
      agentId: agentId || undefined,
      cadence,
      createdAt: new Date().toISOString(),
    };
    persist([routine, ...routines]);
    setTitle('');
    setPrompt('');
    setAgentId('');
    setCadence('daily');
    // Persist to the core via save_space (through chat/MCP — the BFF is read-only).
    launch({ prompt: composeSaveInstruction(routine), submit: true });
  };

  const removeRoutine = (id: string) => persist(routines.filter((r) => r.id !== id));

  return (
    <Section icon={CalendarClock} title="My routines">
      <div className="border-border-medium bg-surface-secondary flex flex-col gap-4 rounded-2xl border p-4">
        {/* Authoring form */}
        <div className="flex flex-col gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Routine name (e.g. Weekly payroll check)"
            className="border-border-medium bg-surface-primary text-text-primary placeholder:text-text-tertiary rounded-lg border px-3 py-2 text-sm"
          />
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="What should BOS do? (e.g. Summarize payroll changes since last week)"
            rows={2}
            className="border-border-medium bg-surface-primary text-text-primary placeholder:text-text-tertiary rounded-lg border px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="border-border-medium bg-surface-primary text-text-primary rounded-lg border px-3 py-2 text-sm"
              aria-label="Acting specialist"
            >
              <option value="">{localize('com_ankl_home_any_agent')}</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <div
              className="border-border-medium bg-surface-primary inline-flex flex-wrap gap-1 rounded-lg border p-1"
              role="group"
              aria-label="Cadence"
            >
              {CADENCES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCadence(c.key)}
                  aria-pressed={cadence === c.key}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    cadence === c.key
                      ? 'bg-brand-purple/15 text-brand-purple'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={addRoutine}
              disabled={!prompt.trim()}
              className={`bg-brand-purple ml-auto flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-white transition-opacity ${disabledFillClasses}`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />{' '}
              {localize('com_ankl_home_save_routine')}
            </button>
          </div>
          <div className="text-text-tertiary flex items-start gap-2 text-xs">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{localize('com_ankl_home_routine_note')}</span>
          </div>
        </div>

        {/* Saved routines */}
        {routines.length > 0 && (
          <ul className="flex flex-col gap-2">
            {routines.map((r) => (
              <li
                key={r.id}
                className="border-border-light bg-surface-primary flex items-center justify-between gap-3 rounded-lg border p-3"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="text-text-primary truncate text-sm font-medium">{r.title}</span>
                  <span className="text-text-tertiary truncate text-xs">
                    {cadenceLabel(r.cadence)}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      launch({ prompt: composeRunNowPrompt(r), agentId: r.agentId, submit: true })
                    }
                    className="border-brand-purple/40 text-brand-purple hover:bg-brand-purple/10 flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />{' '}
                    {localize('com_ankl_home_run_now')}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRoutine(r.id)}
                    aria-label={`Remove ${r.title}`}
                    className="text-text-tertiary hover:text-text-primary rounded-md p-1.5 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}

/* ── page ──────────────────────────────────────────────────────────────────── */

export default function HomeView() {
  const localize = useLocalize();
  const { user } = useAuthContext();
  const name = (user?.name ?? user?.username ?? '').split(' ')[0] ?? '';
  const role = user?.role ?? '';

  // Live data from the read-only BFF; fixtures when ANKL_LIVE is off.
  const agentsState = useAsync(() => (ANKL_LIVE ? getAgents() : Promise.resolve(MOCK_AGENTS)), []);
  const spacesState = useAsync(() => (ANKL_LIVE ? getSpaces() : Promise.resolve(MOCK_SPACES)), []);
  const ideasState = useAsync(
    () =>
      ANKL_LIVE ? getIdeas() : Promise.resolve(MOCK_IDEAS.roles[role] ?? MOCK_IDEAS.roles.admin),
    [role],
  );

  const agents = agentsState.data ?? [];
  const spaces = spacesState.data ?? [];
  const ideas = ideasState.data ?? [];

  // Recent conversations from the existing chat data (most-recent first, top 4).
  const convoQuery = useConversationsInfiniteQuery({ isArchived: false }, { enabled: !!user });
  const recent: RecentConvo[] = useMemo(() => {
    const first = convoQuery.data?.pages?.[0]?.conversations ?? [];
    return first
      .slice(0, 4)
      .map((c) => ({ conversationId: c.conversationId as string, title: c.title ?? '' }))
      .filter((c) => !!c.conversationId);
  }, [convoQuery.data]);

  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <HomeHeader name={name} role={role} />
        <JumpIn recent={recent} />
        {agents.length > 0 && <AgentsSection agents={agents} />}
        <KpiSection spaces={spaces} />
        {spaces.length > 0 && <WidgetsSection spaces={spaces} />}
        <ShortcutsSection />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          {ideas.length > 0 && <IdeasSection ideas={ideas} />}
          <RecentSection />
        </div>
        <RoutinesSection agents={agents} />
        <p className="text-text-tertiary pt-2 text-xs">
          {localize(ANKL_LIVE ? 'com_ankl_home_footer_live' : 'com_ankl_home_footer_preview')}
        </p>
      </div>
    </div>
  );
}
