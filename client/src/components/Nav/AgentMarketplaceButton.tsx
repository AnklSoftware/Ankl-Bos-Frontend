import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { Button, TooltipAnchor } from '@librechat/client';
import { cn } from '~/utils';

interface AgentMarketplaceButtonProps {
  /** Which way the tooltip opens: the desktop rail is a left edge, the mobile
   *  drawer header is a top edge. Ignored by the `row` layout, which has no
   *  tooltip to place. */
  side?: 'right' | 'bottom';
  /** Mobile dismisses the drawer on navigation; the desktop rail stays put. */
  onNavigate?: () => void;
  /**
   * `icon` is the rail's square, labelled by a tooltip. `row` is a full-width
   * entry carrying its own label, for the mobile drawer: an icon in a header
   * strip is the easiest thing there to miss, and the list it now heads is
   * where someone already looks for somewhere to go.
   */
  layout?: 'icon' | 'row';
}

/** [ANKL] The ANKL Home entry in the sidebar (the "home icon").
 *  Repurposed from the LibreChat agent-marketplace button: this is the prominent
 *  top-rail icon, and in the ANKL product it leads to the Home — the business-life
 *  home base — not the generic agent marketplace. The marketplace route still exists
 *  at /agents for direct links, but no nav surfaces it. Kept this component name so
 *  the rail/mobile/drawer call sites don't all need touching. */
export default function AgentMarketplaceButton({
  side = 'right',
  onNavigate,
  layout = 'icon',
}: AgentMarketplaceButtonProps) {
  // [ANKL] Home is always available (no marketplace permission gate).
  const label = 'Home';

  const isRow = layout === 'row';

  /** Composed through the shared button so the focus ring, hover fill and theme
   *  timing come from the primitive rather than being restated: a hand-rolled
   *  version of this had no focus ring at all. `asChild` keeps it a router Link,
   *  so modifier- and middle-clicks still open the marketplace in a new tab, and
   *  those stay on the current page and so must not dismiss. */
  const button = (
    <Button
      asChild
      variant="nav"
      size={isRow ? 'row' : 'icon'}
      className={cn('shrink-0', isRow ? 'w-full justify-start' : 'h-9 w-9')}
    >
      <Link
        to="/home"
        data-testid="nav-ankl-home-button"
        aria-label={isRow ? undefined : label}
        onClick={(event) => {
          if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
          }
          onNavigate?.();
        }}
      >
        <Home className="text-text-primary h-5 w-5 shrink-0" aria-hidden="true" />
        {isRow && (
          <span className="text-text-primary min-w-0 truncate text-sm font-medium">{label}</span>
        )}
      </Link>
    </Button>
  );

  if (isRow) {
    return button;
  }

  return <TooltipAnchor side={side} description={label} render={button} />;
}
