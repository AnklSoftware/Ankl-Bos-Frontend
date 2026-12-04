import { memo, useCallback, Suspense, useState } from 'react';
import { SquarePen, Wrench, ChevronDown, ChevronRight } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Skeleton, Sidebar, Button, TooltipAnchor } from '@librechat/client';
import type { NavLink } from '~/common';
import { useShortcutAriaKey, useShortcutHint } from '~/hooks/useKeyboardShortcuts';
import { useActivePanel, resolveActivePanel, DEFAULT_PANEL } from '~/Providers';
import AgentMarketplaceButton from '~/components/Nav/AgentMarketplaceButton';
import { CLOSE_SIDEBAR_ID } from '~/components/Chat/Menus/OpenSidebar';
import useDirection, { inlineSide } from '~/hooks/Nav/useDirection';
import useNewChat from '~/hooks/Conversations/useNewChat';
import { lazyWithRecovery } from '~/lib/assets/lazy';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

const AccountSettings = lazyWithRecovery(() => import('~/components/Nav/AccountSettings'));

// [ANKL overlay] A PAGE navigates to its own page (no in-sidebar Component panel) and
// keeps a prominent, recognizable icon — Spaces, Library, Ideas, Activity, Feed,
// Decisions, Goals, Insights. A MENU-ITEM opens a side panel (has a `Component`:
// Chat-history, MCP Servers, Prompts, Memories, Bookmarks, Agents/Assistants,
// Schedules, Parameters, Skills) and collapses into the muted Tools group.
const isPageLink = (link: NavLink) => link.Component == null;

const NewChatButton = memo(function NewChatButton({
  setActive,
  switchToHistory,
  expanded = true,
}: {
  setActive: (id: string) => void;
  switchToHistory: boolean;
  expanded?: boolean;
}) {
  const localize = useLocalize();
  const tooltipSide = inlineSide(useDirection(), 'end');
  const tooltipDescription = useShortcutHint('newChat', localize('com_ui_new_chat'));
  const ariaKey = useShortcutAriaKey('newChat');

  const handlePanelSwitch = useCallback(() => {
    if (switchToHistory) {
      setActive(DEFAULT_PANEL);
    }
  }, [switchToHistory, setActive]);

  const { handleNewChatClick } = useNewChat({ onNewChat: handlePanelSwitch });

  // [ANKL] Show the text label beside the icon when the rail is expanded (the
  // shell's default), icon-only when collapsed. Keeps the tooltip for the
  // collapsed/icon-only state.
  const label = localize('com_ui_new_chat');
  const button = (
    <a
      href="/c/new"
      data-testid="new-chat-button"
      aria-label={label}
      aria-keyshortcuts={ariaKey}
      className={
        expanded
          ? 'hover:bg-surface-nav-hover flex h-9 w-full items-center gap-3 rounded-lg px-2 transition-colors'
          : 'hover:bg-surface-nav-hover flex h-9 w-9 items-center justify-center rounded-lg transition-colors'
      }
      onClick={handleNewChatClick}
    >
      <SquarePen className="text-text-primary h-5 w-5 shrink-0" />
      {expanded && (
        <span className="text-text-primary truncate text-sm font-medium">{label}</span>
      )}
    </a>
  );

  return expanded ? (
    button
  ) : (
    <TooltipAnchor side={tooltipSide} description={tooltipDescription} render={button} />
  );
});

const NavIconButton = memo(function NavIconButton({
  link,
  isActive,
  expanded,
  setActive,
  onExpand,
  onCollapse,
  onNavigate,
  onLeaveInsights,
  muted = false,
}: {
  link: NavLink;
  isActive: boolean;
  expanded: boolean;
  setActive: (id: string) => void;
  onExpand?: () => void;
  onCollapse?: () => void;
  onNavigate?: () => void;
  onLeaveInsights?: () => void;
  muted?: boolean;
}) {
  const localize = useLocalize();
  const tooltipSide = inlineSide(useDirection(), 'end');

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (link.onClick) {
        link.onClick(e);
        onNavigate?.();
        return;
      }
      if (isActive && expanded) {
        onCollapse?.();
        return;
      }
      if (!isActive) {
        setActive(link.id);
      }
      if (!expanded) {
        onExpand?.();
      } else {
        onLeaveInsights?.();
      }
    },
    [link, isActive, setActive, expanded, onExpand, onCollapse, onNavigate, onLeaveInsights],
  );

  // [ANKL] When the rail is expanded (the shell default), render the icon with a
  // visible text label so each nav surface reads as a word, not just a glyph.
  // Collapsed state keeps the icon-only square with a tooltip.
  const label = localize(link.title);
  const button = (
    <Button
      size={expanded ? 'row' : 'icon'}
      variant="nav"
      aria-label={label}
      aria-pressed={isActive}
      disabled={link.disabled}
      data-testid={`nav-panel-${link.id}`}
      className={
        expanded
          ? cn('w-full justify-start py-2', muted ? 'rounded-md' : 'rounded-lg')
          : muted
            ? 'h-8 w-8 rounded-md'
            : 'h-9 w-9 rounded-lg'
      }
      onClick={handleClick}
    >
      <link.icon
        className={cn('shrink-0', muted ? 'text-text-tertiary h-4 w-4' : 'h-5 w-5')}
        aria-hidden="true"
      />
      {expanded && (
        <span
          className={cn(
            'truncate text-sm',
            muted ? 'text-text-tertiary' : 'text-text-primary font-medium',
          )}
        >
          {label}
        </span>
      )}
    </Button>
  );

  return expanded ? (
    button
  ) : (
    <TooltipAnchor description={label} side={tooltipSide} render={button} />
  );
});

function ExpandedPanel({
  links,
  expanded = true,
  onCollapse,
  onExpand,
  onNavigate,
  onLeaveInsights,
  switchToHistory,
}: {
  links: NavLink[];
  expanded?: boolean;
  onCollapse?: () => void;
  onExpand?: () => void;
  onNavigate?: () => void;
  onLeaveInsights?: () => void;
  switchToHistory: boolean;
}) {
  const localize = useLocalize();
  const tooltipSide = inlineSide(useDirection(), 'end');
  const location = useLocation();
  const { active, setActive } = useActivePanel();
  const effectiveActive = resolveActivePanel(active, links);
  const isInsightsRoute = location.pathname.startsWith('/insights');

  const toggleLabel = expanded ? 'com_nav_close_sidebar' : 'com_nav_open_sidebar';
  const toggleClick = expanded ? onCollapse : onExpand;
  const toggleSidebarHint = useShortcutHint('toggleSidebar', localize(toggleLabel));
  const toggleSidebarAriaKey = useShortcutAriaKey('toggleSidebar');

  // [ANKL overlay] Pages render as prominent icons; menu-items (in-sidebar panels)
  // collapse into a minimizable Tools group with muted icons.
  const [toolsOpen, setToolsOpen] = useState(false);
  const pageLinks = links.filter(isPageLink);
  const menuLinks = links.filter((l) => !isPageLink(l));

  return (
    <div
      className={cn(
        'border-border-light bg-surface-sidebar flex h-full shrink-0 flex-col gap-2 border-e px-2 py-2',
        // [ANKL] Expanded rail is a fixed-width labeled column; collapsed keeps
        // the narrow icon strip (w set by the icon squares' own sizing).
        expanded && 'w-52',
      )}
    >
      {/* [ANKL] Collapse/expand toggle — labeled when expanded, icon-only + tooltip
          when collapsed. Collapse behavior is unchanged. */}
      {(() => {
        const toggleButton = (
          <Button
            id={expanded ? CLOSE_SIDEBAR_ID : undefined}
            data-testid={expanded ? 'close-sidebar-button' : 'open-sidebar-button'}
            size={expanded ? 'row' : 'icon'}
            variant="nav"
            aria-label={localize(toggleLabel)}
            aria-expanded={expanded}
            aria-keyshortcuts={toggleSidebarAriaKey}
            className={expanded ? 'w-full justify-start py-2' : 'h-9 w-9'}
            onClick={() => toggleClick?.()}
          >
            <Sidebar
              aria-hidden="true"
              className="text-text-primary h-5 w-5 shrink-0 rtl:-scale-x-100"
            />
            {expanded && (
              <span className="text-text-primary truncate text-sm font-medium">
                {localize(toggleLabel)}
              </span>
            )}
          </Button>
        );
        return expanded ? (
          toggleButton
        ) : (
          <TooltipAnchor side={tooltipSide} description={toggleSidebarHint} render={toggleButton} />
        );
      })()}
      <NewChatButton setActive={setActive} switchToHistory={switchToHistory} expanded={expanded} />
      {/* [ANKL] Home entry — row layout (icon + "Home" label) when expanded. */}
      <AgentMarketplaceButton layout={expanded ? 'row' : 'icon'} />
      <div className="border-border-inset mx-2 border-b" />
      <div className="flex flex-col gap-1 overflow-y-auto">
        {pageLinks.map((link) => (
          <NavIconButton
            key={link.id}
            link={link}
            isActive={
              link.id === 'insights'
                ? isInsightsRoute
                : !isInsightsRoute && link.id === effectiveActive
            }
            expanded={expanded ?? true}
            setActive={setActive}
            onExpand={onExpand}
            onCollapse={onCollapse}
            onNavigate={onNavigate}
            onLeaveInsights={isInsightsRoute ? onLeaveInsights : undefined}
          />
        ))}

        {/* [ANKL overlay] Collapsible Tools group — in-sidebar menu-items, muted icons. */}
        {menuLinks.length > 0 && (
          <div className="flex flex-col gap-1">
            <div className="border-border-inset mx-2 mt-1 border-b" />
            {/* [ANKL] The Settings (wrench) group toggle — labeled "Settings" when
                expanded, icon-only + tooltip when collapsed. */}
            {(() => {
              const settingsButton = (
                <Button
                  size={expanded ? 'row' : 'icon'}
                  variant="nav"
                  aria-label="Settings"
                  aria-expanded={toolsOpen}
                  className={
                    expanded
                      ? 'text-text-tertiary w-full justify-start rounded-md py-2'
                      : 'text-text-tertiary h-8 w-8 rounded-md'
                  }
                  onClick={() => setToolsOpen((v) => !v)}
                >
                  {toolsOpen ? (
                    <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {expanded && (
                    <span className="text-text-tertiary truncate text-sm">Settings</span>
                  )}
                </Button>
              );
              return expanded ? (
                settingsButton
              ) : (
                <TooltipAnchor side={tooltipSide} description="Settings" render={settingsButton} />
              );
            })()}
            {toolsOpen &&
              menuLinks.map((link) => (
                <NavIconButton
                  key={link.id}
                  link={link}
                  isActive={!isInsightsRoute && link.id === effectiveActive}
                  expanded={expanded ?? true}
                  setActive={setActive}
                  onExpand={onExpand}
                  onCollapse={onCollapse}
                  onNavigate={onNavigate}
                  onLeaveInsights={isInsightsRoute ? onLeaveInsights : undefined}
                  muted
                />
              ))}
          </div>
        )}
      </div>

      {/* [ANKL] Account — expanded shows the avatar + the user's name as its
          label (AccountSettings' non-collapsed mode); collapsed is the avatar
          square. */}
      <div className="mt-auto">
        <Suspense
          fallback={<Skeleton className={expanded ? 'h-12 w-full rounded-xl' : 'h-9 w-9 rounded-lg'} />}
        >
          <AccountSettings collapsed={!expanded} />
        </Suspense>
      </div>
    </div>
  );
}

export default memo(ExpandedPanel);
