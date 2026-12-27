import { test, expect } from '@playwright/test';
test('private collection keeps anonymous clients out of the catalog', async ({ request }) => {
  const response = await request.get('/admin/collection', { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toContain('/admin/login');
  expect(response.headers()['x-robots-tag']).toContain('noindex');
});
test('owner opens the private collection without shared caching', async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: 'tests/e2e/.auth/owner.json' });
  try {
    const page = await ctx.newPage();
    const response = await page.goto('/admin/collection');
    expect(response?.headers()['cache-control']).toContain('no-store');
    await expect(page.getByText(/No editions yet|The Private Collection/).first()).toBeVisible();
  } finally {
    await ctx.close();
  }
});
