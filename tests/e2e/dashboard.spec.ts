import { expect, test, type Browser, type Page } from '@playwright/test';
import { clientIp, e2eUser, signIn, watchCspViolations } from './support';

const BASE = 'http://127.0.0.1:3100';

async function personaPage(browser: Browser, persona: string, ip: number, viewport?: { width: number; height: number }): Promise<Page> {
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': clientIp(ip) }, ...(viewport ? { viewport } : {}) });
  const page = await context.newPage();
  const user = e2eUser(persona);
  await signIn(page, user.email, user.password);
  await expect(page).toHaveURL(`${BASE}/`);
  return page;
}

/* Other specs add documents while this runs: shapes and roles here, exact figures in the integration tests. */
test.describe('dashboard', () => {
  test('Sari sees the figures, and each stage opens its list', async ({ browser }) => {
    const sari = await personaPage(browser, 'sari.finance', 70);
    const csp = watchCspViolations(sari);
    await sari.reload();
    await expect(sari.getByRole('heading', { name: 'Welcome, Sari Finance', level: 1 })).toBeVisible();
    await expect(sari.getByRole('img', { name: /^Issued spend per month: / })).toBeVisible();
    await expect(sari.getByTestId('month-to-date')).toHaveText(/\d+\.\d{2}$/);
    await expect(sari.getByRole('list', { name: 'Spend by supplier' }).getByRole('listitem').filter({ hasText: 'Example Office Supplies Ltd' })).toHaveCount(1);
    await expect(sari.getByRole('heading', { name: 'Suppliers to review' })).toBeVisible();
    await sari.getByText('Exact figures').click();
    await expect(sari.getByRole('columnheader', { name: 'Issued spend' })).toBeVisible();
    await sari.getByRole('link', { name: /^On order/ }).click();
    await expect(sari.getByRole('heading', { name: 'Open purchase orders', level: 1 })).toBeVisible();
    expect(csp).toEqual([]);
    await sari.context().close();
  });

  test('Rina sees her requisitions and no figures; Ada sees activity and no purchasing', async ({ browser }) => {
    const rina = await personaPage(browser, 'rina.requester', 71);
    await expect(rina.getByRole('heading', { name: 'Your latest requisitions' })).toBeVisible();
    await expect(rina.getByRole('heading', { name: 'Where purchases stand' })).toHaveCount(0);
    await expect(rina.getByTestId('month-to-date')).toHaveCount(0);
    await rina.context().close();

    const ada = await personaPage(browser, 'ada.admin', 72);
    await expect(ada.getByRole('heading', { name: 'Latest activity' })).toBeVisible();
    await expect(ada.getByRole('heading', { name: 'Where purchases stand' })).toHaveCount(0);
    await ada.context().close();
  });

  test('the dark theme is remembered after a reload', async ({ browser }) => {
    const agus = await personaPage(browser, 'agus.receiver', 73);
    await expect(agus.locator('html')).not.toHaveClass(/dark/);
    await agus.getByRole('button', { name: 'Dark theme' }).click();
    await expect(agus.locator('html')).toHaveClass(/dark/);
    await agus.reload();
    await expect(agus.locator('html')).toHaveClass(/dark/);
    await expect(agus.getByRole('button', { name: 'Light theme' })).toBeVisible();
    await agus.context().close();
  });

  test('on a phone the menu opens and closes, and no page is wider than the screen', async ({ browser }) => {
    const dewi = await personaPage(browser, 'dewi.procurement', 74, { width: 390, height: 844 });
    const nav = dewi.getByRole('navigation', { name: 'Main' });
    await expect(nav).toHaveCount(0);
    await dewi.getByRole('button', { name: 'Menu', exact: true }).click();
    await nav.getByRole('link', { name: 'Purchase orders' }).click();
    await expect(dewi.getByRole('heading', { name: 'Purchase orders', level: 1 })).toBeVisible();
    await expect(nav).toHaveCount(0);
    for (const path of ['/', '/requisitions', '/purchase-orders', '/rfqs', '/goods-receipts', '/suppliers', '/reports/open-purchase-orders', '/reports/spend-by-supplier']) {
      await dewi.goto(path);
      const [content, screen] = await dewi.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(content, path).toBeLessThanOrEqual(screen as number);
    }
    await dewi.context().close();
  });
});
