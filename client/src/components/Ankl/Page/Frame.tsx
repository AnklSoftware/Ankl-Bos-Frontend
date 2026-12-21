import { useMemo } from 'react';
import { toDocument } from './document';
import { cn } from '~/utils';

/**
 * Renders a saved page in a sandboxed iframe. `allow-scripts` without
 * `allow-same-origin` gives the page an opaque origin, and the CSP injected by
 * `toDocument` blocks every network request it could make.
 */
export default function Frame({
  html,
  title,
  className,
}: {
  html: string;
  title: string;
  className?: string;
}) {
  const doc = useMemo(() => toDocument(html, title), [html, title]);
  return (
    <iframe
      sandbox="allow-scripts"
      srcDoc={doc}
      title={title}
      className={cn('block h-full w-full border-0', className)}
    />
  );
}
