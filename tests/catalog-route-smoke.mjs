import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const baseUrl = process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/';
const dashboardSource = await readFile('src/components/tools/ToolDashboard.tsx', 'utf8');
const tools = [...dashboardSource.matchAll(/\{ id: '([^']+)', title: '([^']+)'/g)].map(([, id, title]) => ({ id, title }));
assert.ok(tools.length >= 40, `expected broad catalog, found ${tools.length} routes`);

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});

const report = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  let activeTool = 'dashboard';
  const runtimeErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (error) => runtimeErrors.push({ tool: activeTool, error: error.message }));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push({ tool: activeTool, error: message.text() }); });
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  const search = page.locator('input[type="search"]');

  for (const tool of tools) {
    activeTool = tool.id;
    const errorsBefore = runtimeErrors.length;
    await search.fill(tool.title);
    const card = page.getByRole('button').filter({ hasText: tool.title }).first();
    await card.click();
    await page.getByRole('button', { name: '← Kembali ke Semua Alat', exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForTimeout(500);
    const pageText = await page.locator('body').innerText();
    assert.ok(!/Memuat alat\.\.\./.test(pageText), `${tool.id} remained on loading screen`);
    const toolErrors = runtimeErrors.slice(errorsBefore);
    report.push({ id: tool.id, title: tool.title, opened: true, runtimeErrors: toolErrors });
    await page.getByRole('button', { name: '← Kembali ke Semua Alat', exact: true }).click();
    await page.waitForTimeout(120);
  }

  await mkdir('test-artifacts/audit', { recursive: true });
  await writeFile(resolve('test-artifacts/audit/catalog-route-smoke.json'), `${JSON.stringify({ baseUrl, routeCount: tools.length, report, runtimeErrors, consoleErrors }, null, 2)}\n`);
  assert.deepEqual(runtimeErrors, [], `route runtime errors: ${JSON.stringify(runtimeErrors)}`);
  console.log(`Production route smoke opened ${tools.length} catalog tools with no uncaught page errors; ${consoleErrors.length} console errors recorded for review.`);
} finally {
  await browser.close();
}
