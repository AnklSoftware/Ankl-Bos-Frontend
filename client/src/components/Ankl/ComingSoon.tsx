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

export interface AnklFeature {
  /** Route path under the authenticated Root, e.g. 'spaces' -> /spaces */
  path: string;
  /** Short nav + page label (tooltip/aria text on the icon rail). */
  label: string;
  /** Target roadmap phase, shown as a badge. */
  phase: string;
  /** One-line description of what the surface will do. */
  description: string;
  icon: LucideIcon;
}

export const ANKL_FEATURES: AnklFeature[] = [
  {
    path: 'spaces',
    label: 'Spaces',
    phase: 'Phase 1',
    description: 'Saved dashboards that re-run for you, as the viewer.',
    icon: LayoutGrid,
  },
  {
    path: 'library',
    label: 'Library',
    phase: 'Phase 1',
    // [ANKL] Now a live surface (LibraryView): connection quick-starts + the
    // tenant's saved business-logic decisions. Reference only, non-authoritative.
    description: 'Connection quick-starts and your saved business-logic decisions.',
    icon: BookOpen,
  },
  {
    path: 'ideas',
    label: 'Ideas',
    phase: 'Phase 1',
    description: 'Suggested questions, tailored to your role.',
    icon: Lightbulb,
  },
  {
    path: 'activity',
    label: 'Activity',
    phase: 'Phase 1',
    description: 'What BOS did: done, scheduled, and waiting on you.',
    icon: Activity,
  },
  {
    path: 'feed',
    label: 'Feed',
    phase: 'Phase 2',
    description: 'Alerts, digests, and broken assumptions to review.',
    icon: Rss,
  },
  {
    path: 'decisions',
    label: 'Decisions',
    phase: 'Phase 2',
    description: 'A decision log with evidence snapshots and assumptions.',
    icon: ClipboardList,
  },
  {
    path: 'goals',
    label: 'Goals',
    phase: 'Phase 3',
    description: 'KPI targets and goals BOS works on under delegated authority.',
    icon: Target,
  },
  {
    path: 'build-agent',
    label: 'Build an agent',
    phase: 'Phase 2+',
    description: 'Compose an agent on a visual whiteboard canvas.',
    icon: Workflow,
  },
];

const FEATURE_BY_PATH = new Map(ANKL_FEATURES.map((f) => [`/${f.path}`, f]));

export default function ComingSoonView() {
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
              Coming soon · {phase}
            </span>
          )}
        </div>
        <p className="text-text-secondary max-w-sm text-sm leading-relaxed">{description}</p>
        <p className="text-text-tertiary mt-2 text-xs">ANKL_BOS</p>
      </div>
    </div>
  );
}
