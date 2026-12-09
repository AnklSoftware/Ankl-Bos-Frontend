/**
 * [ANKL overlay] "Coming soon" scaffold for the ANKL_BOS shell.
 *
 * Realizes the navigation vision from the ANKL_BOS Master Plan §2.2 (the owner's
 * home / Muse layout) and §2.3 (capabilities) as *presentational placeholders*:
 * the branded shell shows the full product spine, and each not-yet-built surface
 * opens a branded "Coming soon — Phase N" page. Strictly static — no business
 * logic, no data, no numbers, no tools — so it honours the plan's "never present
 * the unbuilt as real / never treat missing as zero" rules.
 *
 * Single source of truth: ANKL_FEATURES drives both the sidebar nav entries
 * (hooks/Nav/useUnifiedSidebarLinks.ts) and the routes (routes/index.tsx), so a
 * feature's path, label, phase and copy are declared once here.
 */
import { useLocation } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  LayoutGrid,
  Lightbulb,
  Rss,
  ClipboardList,
  Target,
  Workflow,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { TranslationKeys } from '~/hooks';
import { useLocalize } from '~/hooks';

export interface AnklFeature {
  /** Route path under the authenticated Root, e.g. 'spaces' -> /spaces */
  path: string;
  /** Short nav + page label (tooltip/aria text on the icon rail). */
  label: string;
  /** Localized nav rail title; its English value matches `label`. */
  title: TranslationKeys;
  /** Target roadmap phase, shown as a badge. */
  phase: string;
  /** One-line description of what the surface will do. */
  description: string;
  icon: LucideIcon;
  /**
   * [ANKL] Whether this surface appears in the left nav rail. The route always
   * exists (direct links / coming-soon pages still resolve); this only governs
   * the rail. Founder pruned the rail to Home, Spaces, Activity, Ideas, Library,
   * Feed, Clipboard + Settings + Account, so Goals and Build-an-agent are kept
   * as routes but hidden from the rail rather than deleted.
   */
  showInNav?: boolean;
}

/**
 * [ANKL] Rail order follows the founder's pruned list: Spaces, Activity, Ideas,
 * Library, Feed, Clipboard. Goals and Build-an-agent stay as routes but are kept
 * out of the rail (showInNav: false) rather than deleted.
 */
export const ANKL_FEATURES: AnklFeature[] = [
  {
    path: 'spaces',
    label: 'Spaces',
    title: 'com_ankl_nav_spaces',
    phase: 'Phase 1',
    description: 'Saved dashboards that re-run for you, as the viewer.',
    icon: LayoutGrid,
    showInNav: true,
  },
  {
    path: 'activity',
    label: 'Activity',
    title: 'com_ankl_nav_activity',
    phase: 'Phase 1',
    description: 'What BOS did: done, scheduled, and waiting on you.',
    icon: Activity,
    showInNav: true,
  },
  {
    path: 'ideas',
    label: 'Ideas',
    title: 'com_ankl_nav_ideas',
    phase: 'Phase 1',
    description: 'Suggested questions, tailored to your role.',
    icon: Lightbulb,
    showInNav: true,
  },
  {
    path: 'library',
    label: 'Library',
    title: 'com_ankl_nav_library',
    phase: 'Phase 1',
    // [ANKL] Now a live surface (LibraryView): connection quick-starts + the
    // tenant's saved business-logic decisions. Reference only, non-authoritative.
    description: 'Connection quick-starts and your saved business-logic decisions.',
    icon: BookOpen,
    showInNav: true,
  },
  {
    path: 'feed',
    label: 'Feed',
    title: 'com_ankl_nav_feed',
    phase: 'Phase 2',
    description: 'Alerts, digests, and broken assumptions to review.',
    icon: Rss,
    showInNav: true,
  },
  {
    path: 'decisions',
    // [ANKL] Founder names this rail surface "Clipboard" (clipboard icon); the
    // route stays /decisions so existing links and the decision-log plan hold.
    label: 'Clipboard',
    title: 'com_ankl_nav_decisions',
    phase: 'Phase 2',
    description: 'A decision log with evidence snapshots and assumptions.',
    icon: ClipboardList,
    showInNav: true,
  },
  {
    path: 'goals',
    label: 'Goals',
    title: 'com_ankl_nav_goals',
    phase: 'Phase 3',
    description: 'KPI targets and goals BOS works on under delegated authority.',
    icon: Target,
    // [ANKL] Hidden from the rail (the "bullseye/target" the founder pruned);
    // route kept.
    showInNav: false,
  },
  {
    path: 'build-agent',
    label: 'Build an agent',
    title: 'com_ankl_nav_build_agent',
    phase: 'Phase 2+',
    description: 'Compose an agent on a visual whiteboard canvas.',
    icon: Workflow,
    // [ANKL] Hidden from the rail (the "node-graph/agents" surface the founder
    // pruned); route kept.
    showInNav: false,
  },
];

/** [ANKL] The subset of ANKL surfaces that appear in the left nav rail. */
export const ANKL_NAV_FEATURES: AnklFeature[] = ANKL_FEATURES.filter(
  (feature) => feature.showInNav === true,
);

const FEATURE_BY_PATH = new Map(ANKL_FEATURES.map((f) => [`/${f.path}`, f]));

export default function ComingSoonView() {
  const localize = useLocalize();
  const { pathname } = useLocation();
  const feature = FEATURE_BY_PATH.get(pathname);

  const label = feature?.label ?? 'Coming soon';
  const phase = feature?.phase ?? '';
  const description =
    feature?.description ?? 'This part of ANKL_BOS is on the roadmap and not built yet.';
  const Icon = feature?.icon;

  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col items-center justify-center p-6">
      <div className="border-border-medium bg-surface-secondary flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border p-8 text-center">
        {Icon && (
          <div className="text-brand-purple bg-surface-tertiary flex h-14 w-14 items-center justify-center rounded-xl">
            <Icon className="h-7 w-7" aria-hidden="true" />
          </div>
        )}
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-2xl font-semibold">{label}</h1>
          {phase && (
            <span className="border-brand-purple/40 text-brand-purple rounded-full border px-3 py-0.5 text-xs font-medium tracking-wide uppercase">
              {localize('com_ankl_coming_soon_phase', { phase })}
            </span>
          )}
        </div>
        <p className="text-text-secondary max-w-sm text-sm leading-relaxed">{description}</p>
        <p className="text-text-tertiary mt-2 text-xs">ANKL_BOS</p>
      </div>
    </div>
  );
}
