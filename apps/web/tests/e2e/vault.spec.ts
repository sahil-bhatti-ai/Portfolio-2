import { expect, test, type Page } from '@playwright/test';

const files = [
  ['Fiction.md', '# Fiction reading list\n\n## First\n\n- [ ] **Sample Novel** — Some Author\n'],
  ['Watch.md', '# The big watchlist\n\n## TV shows\n\n### Comedy\n\n- [ ] Sample Show\n'],
  [
    'Games.md',
    '# Steam campaigns\n\n## Tier 1 — Start\n\n| 1 | [Sample Game](https://store.steampowered.com/app/1/) | 5–8 | Mac | — | **Tested** · 1080p · Sample preset |\n',
  ],
].map(([name, text]) => ({
  name: name!,
  mimeType: 'text/markdown',
  buffer: Buffer.from(text!),
}));

/** A successful import reloads the page; wait for that before moving on. */
async function importAll(page: Page) {
  const reloaded = page.waitForEvent('load');
  await page.locator('input[type=file]').setInputFiles(files);
  await reloaded;
}

test('lists import, tick and survive a reload and re-import', async ({ page }) => {
  await page.goto('/admin/books');
  await page.waitForLoadState('networkidle');
  await importAll(page);
  await page.getByRole('button', { name: 'Sample Novel by Some Author' }).click();
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await expect(page.getByRole('button', { name: 'Mark unread' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect(page.getByRole('button', { name: /Sample Novel.*, read/ })).toBeVisible();
  await page.getByText('Update lists').click();
  await page.waitForLoadState('networkidle');
  await importAll(page);
  await expect(page.getByRole('button', { name: /Sample Novel.*, read/ })).toBeVisible();
  await page.goto('/admin/games');
  await expect(page.getByRole('heading', { name: 'Sample Game' })).toBeVisible();
  await expect(page.getByText('Sample preset')).toBeVisible();
  await expect(page.getByText('M4 tested').last()).toBeVisible();
  await page.goto('/admin/watch');
  await expect(page.getByRole('button', { name: 'Mark watched: Sample Show' })).toBeVisible();
});

test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('the rooms redirect and stay out of search', async ({ request, context, page }) => {
    for (const room of ['books', 'games', 'watch']) {
      const response = await request.get('/admin/' + room, { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      expect(response.headers().location).toMatch(/\/admin\/login$/);
      expect(response.headers()['x-robots-tag']).toContain('noindex');
    }
    expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/admin');
    await context.addCookies([
      { name: 'authjs.session-token', value: 'forged', url: 'http://localhost:3100' },
    ]);
    await page.goto('/admin/books');
    await expect(page).toHaveURL(/\/admin\/login$/);
    for (const gone of ['cinema', 'library', 'collection']) {
      const body = await (await request.get('/admin/' + gone)).text();
      expect(body).not.toContain('Private Collection');
    }
  });
});
