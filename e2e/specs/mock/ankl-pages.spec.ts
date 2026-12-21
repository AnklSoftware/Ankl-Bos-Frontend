import { expect, test } from '@playwright/test';
import type { Download, Page } from '@playwright/test';
import {
  NEW_CHAT_PATH,
  getAccessToken,
  messagesView,
  sendMessageAndWaitForCompletion,
} from './helpers';

/**
 * ANKL Spaces as HTML pages, end to end: the agent writes a dashboard, it opens
 * in a half-width panel, downloads as a standalone document, saves as a Space,
 * deep-links, renames, and deletes. The page runs sandboxed with no network.
 */

const TITLE = 'Payroll Dashboard Q4';
/** Set to a directory to keep review screenshots of the chat panel and the Spaces page. */
const SHOTS = process.env.E2E_PAGE_SHOTS;

test.use({ viewport: { width: 1440, height: 900 } });

async function text(download: Download): Promise<string> {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream as AsyncIterable<Uint8Array>) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Asserts the dashboard rendered, ran its script, and could not reach the network. */
async function expectDashboard(page: Page, frameTitle: string) {
  const frame = page.frameLocator(`iframe[title="${frameTitle}"]`);
  await expect(frame.getByRole('heading', { name: TITLE })).toBeVisible({ timeout: 20000 });
  await expect(frame.locator('#kpi-total')).toHaveText('$2,808,607');
  await expect(frame.locator('body')).toHaveAttribute('data-ready', '1');
  await expect(frame.locator('body')).toHaveAttribute('data-net', 'blocked', { timeout: 10000 });
}

async function halfWidth(page: Page, locator: ReturnType<Page['locator']>) {
  const box = await locator.boundingBox();
  const width = page.viewportSize()?.width ?? 1440;
  expect(box).not.toBeNull();
  const ratio = (box?.width ?? 0) / width;
  expect(ratio).toBeGreaterThan(0.35);
  expect(ratio).toBeLessThan(0.65);
}

test('agent dashboard opens half-page, downloads, saves as a Space and round-trips', async ({
  page,
}) => {
  test.setTimeout(150000);

  await page.goto(NEW_CHAT_PATH, { timeout: 10000 });
  await sendMessageAndWaitForCompletion(page, 'E2E_DASHBOARD_PAGE_REPLY', { timeout: 60000 });

  /* 1. In chat: the page opens in the side panel at about half the screen. */
  await messagesView(page)
    .getByRole('button', { name: new RegExp(TITLE) })
    .first()
    .click();
  const panel = page.getByRole('region', { name: TITLE });
  await expect(panel).toBeVisible();
  await halfWidth(page, panel);

  const chatFrame = panel.locator('iframe').first();
  await expect(chatFrame).toHaveAttribute('sandbox', /allow-scripts/);
  expect(await chatFrame.getAttribute('sandbox')).not.toContain('allow-same-origin');
  const chatFrameTitle = (await chatFrame.getAttribute('title')) ?? TITLE;
  await expectDashboard(page, chatFrameTitle);
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/chat-panel.png` });
  }

  /* 2. Download: a standalone, network-locked document. */
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    panel.getByRole('button', { name: /standalone html/i }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^Payroll-Dashboard-Q4\.html$/);
  const html = await text(download);
  expect(html.toLowerCase()).toContain('<!doctype html>');
  expect(html).toContain('Content-Security-Policy');
  expect(html).toContain('kpi-total');

  /* 3. Save as Space, then open it from the Spaces page. */
  const [saved] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/pages',
    ),
    panel.getByRole('button', { name: /as a space/i }).click(),
  ]);
  expect(saved.ok()).toBe(true);
  const { pageId } = (await saved.json()) as { pageId: string };
  expect(pageId).toBeTruthy();

  await page.goto(`/spaces?page=${encodeURIComponent(pageId)}`);
  const row = page.getByRole('button', { name: new RegExp(TITLE) }).first();
  await expect(row).toBeVisible({ timeout: 20000 });
  const spaceFrame = page.locator(`iframe[title*="${TITLE}"]`).first();
  await expect(spaceFrame).toBeVisible();
  await halfWidth(page, spaceFrame);
  await expectDashboard(page, (await spaceFrame.getAttribute('title')) ?? TITLE);
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/spaces-page.png` });
  }

  /* 4. Deep link survives a reload. */
  await page.reload();
  await expect(page.locator(`iframe[title*="${TITLE}"]`).first()).toBeVisible({ timeout: 20000 });

  /* 5. Owner-only API: unknown ids 404, list carries no html bodies. */
  const token = await getAccessToken(page);
  const api = await page.evaluate(
    async ({ token, pageId }) => {
      const headers = { Authorization: `Bearer ${token}` };
      const list = await fetch('/api/pages', { headers });
      const missing = await fetch('/api/pages/does-not-exist', { headers });
      const anon = await fetch(`/api/pages/${pageId}`, { credentials: 'omit' });
      return { list: await list.json(), missing: missing.status, anon: anon.status };
    },
    { token, pageId },
  );
  const listed = (api.list as { pages: Array<Record<string, unknown>> }).pages;
  expect(listed.some((p) => p.pageId === pageId)).toBe(true);
  expect(listed.every((p) => !('html' in p))).toBe(true);
  expect(api.missing).toBe(404);
  expect(api.anon).toBe(401);

  /* 6. Delete removes it. */
  page.once('dialog', (dialog) => dialog.accept());
  const [deleted] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.request().method() === 'DELETE' && new URL(r.url()).pathname === `/api/pages/${pageId}`,
    ),
    page
      .getByRole('button', { name: /delete/i })
      .first()
      .click(),
    page
      .getByRole('dialog')
      .getByRole('button', { name: /delete/i })
      .click()
      .catch(() => undefined),
  ]);
  expect(deleted.ok()).toBe(true);
  await expect(page.locator(`iframe[title*="${TITLE}"]`)).toHaveCount(0);
});
