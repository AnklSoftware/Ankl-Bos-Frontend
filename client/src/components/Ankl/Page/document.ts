/**
 * [ANKL] A saved page (Space) is a self-contained HTML document the agent wrote.
 * Every place that shows or exports one goes through `toDocument`, so the page
 * always carries a CSP that forbids network access: its data never leaves it,
 * whether it is rendered in-app, printed, or opened from a downloaded file.
 */

export const PAGE_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "script-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

const csp = `<meta http-equiv="Content-Security-Policy" content="${PAGE_CSP}">`;
const headTag = /<head(?:\s[^>]*)?>/i;
const htmlTag = /<html(?:\s[^>]*)?>/i;
const doctype = /^\s*<!doctype[^>]*>/i;

function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** True when `html` is already a document (has a doctype or an `<html>` element). */
export function isDocument(html: string): boolean {
  return doctype.test(html) || htmlTag.test(html);
}

/**
 * Wraps a fragment in a full document and injects the CSP as the first head
 * element. A document the page already defines keeps its own head and body;
 * any CSP it declares still applies, since every policy present is enforced.
 */
/** A light page by default, ahead of the page's own CSS so it can still restyle itself;
 *  without it a page that sets no background shows the app's dark panel through it. */
const base = '<style>html{color-scheme:light;background:Canvas;color:CanvasText}</style>';

export function toDocument(html: string, title: string): string {
  if (!isDocument(html)) {
    return [
      '<!doctype html>',
      '<html lang="en">',
      '<head>',
      csp,
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      `<title>${escape(title)}</title>`,
      base,
      '</head>',
      `<body>${html}</body>`,
      '</html>',
    ].join('\n');
  }

  const head = headTag.exec(html);
  if (head) {
    const end = head.index + head[0].length;
    return `${html.slice(0, end)}${csp}${base}${html.slice(end)}`;
  }

  const root = htmlTag.exec(html);
  if (root) {
    const end = root.index + root[0].length;
    return `${html.slice(0, end)}<head>${csp}${base}</head>${html.slice(end)}`;
  }

  const type = doctype.exec(html);
  const end = type ? type.index + type[0].length : 0;
  return `${html.slice(0, end)}<head>${csp}${base}</head>${html.slice(end)}`;
}

/** A filesystem-safe base name: letters, digits, dot, dash and underscore. */
export function safeName(raw: string | undefined, fallback: string): string {
  const safe = (raw ?? '')
    .trim()
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return safe || fallback;
}

/** Saves the page as a standalone `<safe-title>.html` file. */
export function downloadPage(title: string, html: string): void {
  const blob = new Blob([toDocument(html, title)], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName(title, 'ankl-space')}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoke on the next tick so the click's navigation has consumed the URL.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const printScript = '<script>window.addEventListener("load",function(){window.print();});</script>';

/**
 * Opens the page in a new window and prints it. The page runs inside a
 * sandboxed frame there too (opaque origin), so its scripts never get the
 * app's origin, cookies or storage. Returns false when the popup is blocked;
 * callers treat that silently, since Download still works.
 */
export function printPage(title: string, html: string): boolean {
  const win = window.open('', '_blank');
  if (!win) {
    return false;
  }
  win.opener = null;
  const doc = win.document;
  doc.title = title;
  doc.body.style.margin = '0';
  const frame = doc.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts allow-modals');
  frame.setAttribute('title', title);
  frame.style.cssText = 'border:0;width:100vw;height:100vh;display:block';
  const page = toDocument(html, title);
  frame.srcdoc = /<\/body>/i.test(page)
    ? page.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${printScript}</body>`)
    : `${page}${printScript}`;
  doc.body.appendChild(frame);
  return true;
}
