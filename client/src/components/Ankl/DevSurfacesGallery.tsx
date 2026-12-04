/**
 * [ANKL overlay] DEV-ONLY surface gallery.
 *
 * Renders the three MVP front-end surfaces (Spaces, Activity, Ideas) with their
 * mock fixtures, on an unauthenticated route (`/ankl-dev/surfaces`), so they can
 * be previewed/screenshotted without a backend or login. Not part of the product
 * nav; purely a verification harness for development. Safe to exclude from prod.
 */
import SpacesView from './SpacesView';
import ActivityView from './ActivityView';
import IdeasView from './IdeasView';
import LibraryView from './LibraryView'; // [ANKL] Connections/business-logic library

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-border-medium flex flex-col overflow-hidden rounded-xl border">
      <div className="bg-surface-tertiary text-text-secondary border-border-medium border-b px-4 py-2 text-xs font-semibold tracking-wide uppercase">
        {title}
      </div>
      <div className="bg-surface-primary h-[640px] overflow-auto">{children}</div>
    </section>
  );
}

export default function DevSurfacesGallery() {
  return (
    <div className="bg-page-canvas text-text-primary min-h-screen w-full overflow-auto p-6">
      <header className="mx-auto mb-6 max-w-6xl">
        <h1 className="text-xl font-semibold">ANKL_BOS — MVP surfaces (dev preview)</h1>
        <p className="text-text-tertiary text-sm">
          Spaces · Activity · Ideas · Library, rendered from mock fixtures. Dev-only route.
        </p>
      </header>
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <Section title="Spaces">
          <SpacesView />
        </Section>
        <Section title="Activity — How BOS got this">
          <ActivityView />
        </Section>
        <Section title="Ideas — suggested questions">
          <IdeasView />
        </Section>
        <Section title="Library — connections & saved decisions">
          <LibraryView />
        </Section>
      </div>
    </div>
  );
}
