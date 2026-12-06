import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const origin = process.env.BASELINE_URL ?? 'http://127.0.0.1:10000';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const output = resolve('test-artifacts/baseline-ui');
const dashboardSource = await readFile('src/components/tools/ToolDashboard.tsx', 'utf8');
const tools = [...dashboardSource.matchAll(/\{ id: '([^']+)', title: '([^']+)'/g)]
  .map(([, id, title]) => ({ id, title }));
const consoleReport = [];
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
  args: ['--no-sandbox'],
});

await mkdir(output, { recursive: true });
try {
  for (const viewport of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'mobile', width: 360, height: 800 }]) {
    for (const colorMode of ['light', 'dark']) {
      const page = await browser.newPage({ viewport });
      const consoleErrors = [];
      const failedResponses = [];
      await page.addInitScript(() => { Math.random = () => 0.5; });
      page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
      page.on('pageerror', (error) => consoleErrors.push(error.message));
      page.on('response', (response) => { if (response.status() >= 400) failedResponses.push({ status: response.status(), url: response.url() }); });
      await page.goto(origin, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      if (colorMode === 'dark') await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
      await page.screenshot({ path: resolve(output, `dashboard-${viewport.name}-${colorMode}.png`), fullPage: true });

      const search = page.locator('input[type="search"]');
      for (const tool of tools) {
        await search.fill(tool.title);
        const card = page.getByRole('button').filter({ hasText: tool.title }).first();
        await card.click();
        await page.waitForTimeout(700);
        await page.screenshot({ path: resolve(output, `${tool.id}-${viewport.name}-${colorMode}.png`), fullPage: true });
        const back = page.getByRole('button', { name: '← Kembali ke Semua Alat', exact: true });
        await back.click();
        await page.waitForTimeout(150);
      }
      await page.getByRole('button', { name: 'Buka kejutan kecil' }).click();
      await page.waitForTimeout(700);
      await page.screenshot({ path: resolve(output, `friendship-tracker-${viewport.name}-${colorMode}.png`), fullPage: true });
      await page.getByRole('button', { name: '← Kembali ke Semua Alat', exact: true }).click();
      await page.close();
      consoleReport.push({ viewport: viewport.name, colorMode, errors: consoleErrors, failedResponses });
    }
  }
} finally {
  await browser.close();
}

await writeFile(resolve(output, 'console-errors.json'), `${JSON.stringify(consoleReport, null, 2)}\n`);
console.log(`Captured dashboard, ${tools.length} catalog tools, and Friendship Tracker in four viewport/color combinations: ${output}`);
