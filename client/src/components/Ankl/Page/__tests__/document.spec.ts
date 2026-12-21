import { PAGE_CSP, downloadPage, printPage, safeName, toDocument } from '../document';

const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${PAGE_CSP}">`;
/** Light base styles injected after the CSP, ahead of the page's own CSS. */
const base = '<style>html{color-scheme:light;background:Canvas;color:CanvasText}</style>';

describe('toDocument', () => {
  it('wraps a fragment in a full document with the CSP first in head', () => {
    const doc = toDocument('<h1>Revenue</h1>', 'Q4 <Report>');
    expect(doc.startsWith('<!doctype html>')).toBe(true);
    expect(doc).toContain(`<head>\n${cspMeta}`);
    expect(doc).toContain('<title>Q4 &lt;Report&gt;</title>');
    expect(doc).toContain('<body><h1>Revenue</h1></body>');
  });

  it('injects the CSP first, then a light base, into an existing head', () => {
    const html =
      '<!DOCTYPE html><html><head lang="x"><title>T</title></head><body><header>h</header></body></html>';
    const doc = toDocument(html, 'T');
    expect(doc).toBe(html.replace('<head lang="x">', `<head lang="x">${cspMeta}${base}`));
  });

  it('adds a head when the document has none', () => {
    expect(toDocument('<html><body>x</body></html>', 'T')).toBe(
      `<html><head>${cspMeta}${base}</head><body>x</body></html>`,
    );
    expect(toDocument('<!doctype html><p>x</p>', 'T')).toBe(
      `<!doctype html><head>${cspMeta}${base}</head><p>x</p>`,
    );
  });

  it('blocks every network source', () => {
    expect(PAGE_CSP).toContain("default-src 'none'");
    expect(PAGE_CSP).not.toMatch(/https?:/);
  });
});

describe('safeName', () => {
  it('keeps safe characters and falls back when nothing is left', () => {
    expect(safeName('  Q4 / Revenue: by region ', 'x')).toBe('Q4-Revenue-by-region');
    expect(safeName('../..', 'fallback')).toBe('fallback');
    expect(safeName(undefined, 'fallback')).toBe('fallback');
  });
});

describe('downloadPage', () => {
  const create = jest.fn(() => 'blob:page');
  const revoke = jest.fn();

  beforeEach(() => {
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
  });

  afterEach(() => jest.restoreAllMocks());

  it('saves a full document with the CSP as <safe-title>.html', async () => {
    let name = '';
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      name = this.download;
    });

    downloadPage('Q4 Revenue', '<h1>Hi</h1>');

    expect(name).toBe('Q4-Revenue.html');
    const blob = (create.mock.calls[0] as unknown as [Blob])[0];
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });
    expect(text.startsWith('<!doctype html>')).toBe(true);
    expect(text).toContain(cspMeta);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(revoke).toHaveBeenCalledWith('blob:page');
  });
});

describe('printPage', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns false silently when the popup is blocked', () => {
    jest.spyOn(window, 'open').mockReturnValue(null);
    expect(printPage('T', '<p>x</p>')).toBe(false);
  });

  it('renders the page in a sandboxed frame that prints itself', () => {
    const popup = document.implementation.createHTMLDocument('');
    jest
      .spyOn(window, 'open')
      .mockReturnValue({ document: popup, opener: window } as unknown as Window);
    expect(printPage('Report', '<p>x</p>')).toBe(true);
    const frame = popup.querySelector('iframe');
    expect(frame?.getAttribute('sandbox')).toBe('allow-scripts allow-modals');
    expect(frame?.srcdoc).toContain(cspMeta);
    expect(frame?.srcdoc).toContain('window.print()');
    expect(popup.title).toBe('Report');
  });
});
