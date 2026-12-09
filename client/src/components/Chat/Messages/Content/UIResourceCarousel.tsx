import React, { useState } from 'react';
import { Button } from '@librechat/client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { UIResource } from 'librechat-data-provider';
import type { UIActionResult } from '@mcp-ui/client';
import UIResourceRenderer, { isSupportedUIResource } from '~/components/MCPUIResource/Renderer';
import AnklDashboardToolbar, { isAnklDashboard } from '~/components/Ankl/AnklDashboardToolbar';
import { useMessagePartsHost } from '~/Providers/MessagePartsHostContext';
import { isAnklResource, runCardAction } from '~/components/Ankl/actions';
import { cn, handleUIAction } from '~/utils';
import { useLocalize } from '~/hooks';

interface UIResourceCarouselProps {
  uiResources: UIResource[];
}

const UIResourceCarousel: React.FC<UIResourceCarouselProps> = React.memo(({ uiResources }) => {
  const localize = useLocalize();
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);
  const [isContainerHovered, setIsContainerHovered] = useState(false);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const host = useMessagePartsHost();
  const ask = host.useMessagesAsk();
  const showToast = host.useToast();
  const supportedUIResources = React.useMemo(
    () => uiResources.filter(isSupportedUIResource),
    [uiResources],
  );

  /** [ANKL] BOS cards route their clicks through the BOS contract; other frames stay stock. */
  const onAction = React.useCallback(
    async (resource: UIResource, result: UIActionResult) => {
      if (!isAnklResource(resource.uri)) {
        return handleUIAction(result, ask);
      }
      const outcome = await runCardAction(result);
      if (outcome.kind === 'ask') {
        ask({ text: outcome.text });
      } else if (outcome.kind === 'done') {
        showToast({
          status: 'success',
          message: localize(
            outcome.intent === 'ankl:lock' ? 'com_ankl_card_locked' : 'com_ankl_card_done',
          ),
        });
      } else if (outcome.kind === 'failed') {
        let key: 'com_ankl_card_unknown' | 'com_ankl_card_forbidden' | 'com_ankl_card_failed' =
          'com_ankl_card_failed';
        if (outcome.code === 'unknown_intent') {
          key = 'com_ankl_card_unknown';
        } else if (outcome.status === 403) {
          key = 'com_ankl_card_forbidden';
        }
        showToast({ status: 'error', message: localize(key) });
      }
    },
    [ask, localize, showToast],
  );

  const handleScroll = React.useCallback(() => {
    if (!scrollContainerRef.current) return;

    const container = scrollContainerRef.current;
    const { scrollLeft, scrollWidth, clientWidth } = container;
    /** In RTL `scrollLeft` is 0 at the right edge and negative toward the left; normalize to the offset from the left edge. */
    const maxScroll = scrollWidth - clientWidth;
    const fromLeft =
      getComputedStyle(container).direction === 'rtl' ? maxScroll + scrollLeft : scrollLeft;
    setShowLeftArrow(fromLeft > 0);
    setShowRightArrow(fromLeft < maxScroll - 10);
  }, []);

  const scroll = React.useCallback((direction: 'left' | 'right') => {
    if (!scrollContainerRef.current) return;

    const viewportWidth = scrollContainerRef.current.clientWidth;
    const scrollAmount = Math.floor(viewportWidth * 0.9);
    const currentScroll = scrollContainerRef.current.scrollLeft;
    const newScroll =
      direction === 'left' ? currentScroll - scrollAmount : currentScroll + scrollAmount;

    scrollContainerRef.current.scrollTo({
      left: newScroll,
      behavior: 'smooth',
    });
  }, []);

  React.useEffect(() => {
    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('scroll', handleScroll);
      handleScroll();
      return () => container.removeEventListener('scroll', handleScroll);
    }
  }, [handleScroll, supportedUIResources.length]);

  if (supportedUIResources.length === 0) {
    return null;
  }

  if (supportedUIResources.length === 1) {
    const only = supportedUIResources[0];
    return (
      <div className="flex flex-col">
        {/* [ANKL] Download / Print / Save-as-Space controls for a BOS dashboard
            (`render_dashboard` → `ui://ankl/chart`). Only shown for ANKL
            artifacts, so other MCP App frames render exactly as upstream. */}
        {isAnklDashboard(only) && <AnklDashboardToolbar resource={only} ask={ask} />}
        <UIResourceRenderer
          resource={only}
          onUIAction={(result) => onAction(only, result)}
          htmlProps={{
            autoResizeIframe: { width: true, height: true },
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="relative mb-4 pt-3"
      onMouseEnter={() => setIsContainerHovered(true)}
      onMouseLeave={() => setIsContainerHovered(false)}
    >
      <div
        className={`from-surface-primary pointer-events-none absolute top-0 left-0 z-10 h-full w-24 bg-gradient-to-r to-transparent transition-opacity duration-500 ease-in-out ${
          showLeftArrow ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div
        className={`from-surface-primary pointer-events-none absolute top-0 right-0 z-10 h-full w-24 bg-gradient-to-l to-transparent transition-opacity duration-500 ease-in-out ${
          showRightArrow ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {showLeftArrow && (
        <Button
          variant="carousel-nav"
          onClick={() => scroll('left')}
          className={cn(
            'absolute top-1/2 left-2 z-20 -translate-y-1/2 transition-all duration-200 hover:scale-110 active:scale-95',
            isContainerHovered ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
          aria-label={localize('com_ui_scroll_left')}
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>
      )}

      <div
        ref={scrollContainerRef}
        className="hide-scrollbar flex gap-4 overflow-x-auto scroll-smooth"
      >
        {supportedUIResources.map((uiResource, index) => {
          const height = 360;
          const width = 230;

          return (
            <div
              key={index}
              className="animate-in fade-in-0 slide-in-from-bottom-5 shrink-0 transform-gpu transition-all duration-300 ease-out"
              style={{
                width: `${width}px`,
                minHeight: `${height}px`,
                animationDelay: `${index * 100}ms`,
              }}
            >
              <div className="flex h-full flex-col">
                <UIResourceRenderer
                  resource={uiResource}
                  onUIAction={(result) => onAction(uiResource, result)}
                  htmlProps={{
                    autoResizeIframe: { width: true, height: true },
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {showRightArrow && (
        <Button
          variant="carousel-nav"
          onClick={() => scroll('right')}
          className={cn(
            'absolute top-1/2 right-2 z-20 -translate-y-1/2 transition-all duration-200 hover:scale-110 active:scale-95',
            isContainerHovered ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
          aria-label={localize('com_ui_scroll_right')}
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
});

export default UIResourceCarousel;
