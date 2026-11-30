const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawnSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const LOGIN_URL = 'https://internsip-logbook.kemkes.go.id/peserta/';
const RESULT_LIMIT = 100;
const MAX_QUERIES = 10000;
const MAX_DEPTH = 8;
const CHECKPOINT_EVERY = 25;
const CHECKPOINT_PATH = path.join(ROOT, 'config', 'icd10-master-progress.json');
const START_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const SEARCH_CHARS = [...'abcdefghijklmnopqrstuvwxyz0123456789 ,./-()[]&:;'.concat("'`")];

function waitForEnter(message) {
  return new Promise(resolve => {
    const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
    terminal.question(message, () => {
      terminal.close();
      resolve();
    });
  });
}

async function closeDropdown(page) {
  await page.keyboard.press('Escape').catch(() => {});
  await page.locator('body').click({ position: { x: 5, y: 5 }, force: true }).catch(() => {});
}

async function openSearch(page, selector) {
  const trigger = page.locator(selector).first();
  await trigger.waitFor({ state: 'visible', timeout: 10000 });
  let search = trigger.locator('input[placeholder="search"]');
  if (!await search.isVisible().catch(() => false)) {
    await trigger.click();
    search = trigger.locator('input[placeholder="search"]');
    await search.waitFor({ state: 'visible', timeout: 5000 });
  }
  return { trigger, search, options: trigger.locator('.cursor-pointer') };
}

async function readQuery(page, controls, query) {
  await controls.search.fill(query);
  await controls.search.press('Enter');
  await page.waitForTimeout(300);
  const values = await controls.options.allTextContents();
  const normalizedQuery = query.toLowerCase();
  return [...new Set(values.map(value => value.trim()).filter(value =>
    value && value.toLowerCase().includes(normalizedQuery)
  ))];
}

function writeJsonAtomically(filePath, value) {
  const temporaryPath = `${filePath}.tmp`;
  fs.writeFileSync(temporaryPath, `${JSON.stringify(value, null, 2)}\n`);
  fs.renameSync(temporaryPath, filePath);
}

async function openUkpForm(page) {
  const pathname = new URL(page.url()).pathname.replace(/\/+$/, '');
  if (pathname === '/peserta/home') {
    const menuItem = page.getByText('UKP', { exact: true }).first();
    if (!await menuItem.isVisible().catch(() => false)) {
      await page.getByText('Logbook Rumah Sakit', { exact: true }).first().click();
      await menuItem.waitFor({ state: 'visible', timeout: 15000 });
    }
    await menuItem.click();
    await page.waitForFunction(() => location.pathname.replace(/\/+$/, '') === '/peserta/ukp', null, { timeout: 15000 });
  }

  if (new URL(page.url()).pathname.replace(/\/+$/, '') === '/peserta/ukp') {
    await page.locator('button:has-text("Tambah Data UKP")').first().click();
    await page.waitForFunction(() => location.pathname.replace(/\/+$/, '') === '/peserta/ukpAdd', null, { timeout: 15000 });
  }
}

async function extractCatalog(page, selector, name) {
  const controls = await openSearch(page, selector);
  let labels = new Set();
  let queue = [...START_CHARS].map(query => ({ query, depth: 1 }));
  let queued = new Set(queue.map(item => item.query));
  let truncated = [];
  let searches = 0;
  let startIndex = 0;

  if (fs.existsSync(CHECKPOINT_PATH)) {
    try {
      const checkpoint = JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8'));
      if (checkpoint.version === 1 && checkpoint.catalog === 'diagnosis') {
        labels = new Set(checkpoint.labels || []);
        queue = checkpoint.queue || queue;
        queued = new Set(checkpoint.queued || queue.map(item => item.query));
        truncated = checkpoint.truncated || [];
        searches = checkpoint.searches || 0;
        startIndex = checkpoint.nextIndex || 0;
        const pendingQuery = queue[startIndex]?.query;
        if (pendingQuery) truncated = truncated.filter(query => query !== pendingQuery);
        console.log(`Melanjutkan checkpoint: ${searches} queries, ${labels.size} labels`);
      }
    } catch (error) {
      console.warn(`Checkpoint tidak dapat dibaca; mulai ulang: ${error.message}`);
    }
  }
  if (labels.size === 0) {
    const existingMasterPath = path.join(ROOT, 'config', 'icd10-master.json');
    if (fs.existsSync(existingMasterPath)) {
      try {
        const existingMaster = JSON.parse(fs.readFileSync(existingMasterPath, 'utf8'));
        (existingMaster.diagnoses || []).forEach(label => labels.add(label));
      } catch {}
    }
  }

  const saveCheckpoint = nextIndex => writeJsonAtomically(CHECKPOINT_PATH, {
    version: 1,
    catalog: 'diagnosis',
    labels: [...labels],
    queue,
    queued: [...queued],
    nextIndex,
    searches,
    truncated,
    savedAt: new Date().toISOString(),
  });

  let nextIndex = startIndex;
  for (let index = startIndex; index < queue.length; index++) {
    const { query, depth } = queue[index];
    if (searches >= MAX_QUERIES) {
      truncated.push(query);
      saveCheckpoint(index);
      nextIndex = index;
      break;
    }
    searches++;
    const matches = await readQuery(page, controls, query);
    matches.forEach(label => labels.add(label));

    if (matches.length >= RESULT_LIMIT) {
      if (depth >= MAX_DEPTH) {
        truncated.push(query);
      } else {
        for (const character of SEARCH_CHARS) {
          for (const expanded of [query + character, character + query]) {
            if (!expanded.trim() || queued.has(expanded)) continue;
            queued.add(expanded);
            queue.push({ query: expanded, depth: depth + 1 });
          }
        }
      }
    }

    nextIndex = index + 1;
    if (searches % 50 === 0) {
      console.log(`${name}: ${searches} queries, ${labels.size} labels`);
    }
    if (searches % CHECKPOINT_EVERY === 0) saveCheckpoint(index + 1);
  }

  await closeDropdown(page);
  saveCheckpoint(nextIndex);
  return {
    labels: [...labels].sort((left, right) => left.localeCompare(right)),
    searches,
    truncated,
    complete: nextIndex >= queue.length && truncated.length === 0,
  };
}

async function main() {
  const browser = await chromium.launch({ headless: false });
  try {
    const page = await (await browser.newContext()).newPage();
    await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded' });
    await waitForEnter('Login di jendela Chromium. Setelah dashboard home tampil, tekan Enter di terminal ini: ');
    await openUkpForm(page);
    if (!page.url().includes('/peserta/ukpAdd')) {
      throw new Error(`Buka form Tambah Data UKP RS terlebih dahulu. URL saat ini: ${page.url()}`);
    }

    const diagnosis = await extractCatalog(page, '.options-multi-diagnosis', 'Diagnosis');
    const banding = {
      labels: [...diagnosis.labels],
      searches: 0,
      truncated: [...diagnosis.truncated],
      reusedFrom: 'Diagnosis dropdown; both lists were confirmed identical for the cold query',
    };
    const capturedAt = new Date().toISOString();
    const complete = diagnosis.complete;
    const master = {
      source: 'iLogbook RS UKP diagnosis dropdowns',
      capturedAt,
      complete,
      resultLimit: RESULT_LIMIT,
      note: complete
        ? 'Collected by recursively splitting Enter-triggered dropdown searches. Labels only; ICD-10 codes are not included.'
        : 'Partial extraction: some searches still reached the dropdown result limit. Labels only; ICD-10 codes are not included.',
      diagnoses: diagnosis.labels,
      diagnosisBanding: banding.labels,
      extraction: {
        diagnosisQueries: diagnosis.searches,
        diagnosisBandingQueries: banding.searches,
        diagnosisBandingReusedDiagnosisList: true,
        truncatedDiagnosisQueries: diagnosis.truncated,
        truncatedDiagnosisBandingQueries: banding.truncated,
      },
    };
    const masterPath = path.join(ROOT, 'config', 'icd10-master.json');
    writeJsonAtomically(masterPath, master);

    const update = spawnSync('python3', [path.join(__dirname, 'update_icd10_template.py')], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    if (update.status !== 0) throw new Error('Gagal memperbarui workbook template dari master diagnosis.');
    if (complete) fs.rmSync(CHECKPOINT_PATH, { force: true });

    console.log(`Selesai: ${diagnosis.labels.length} diagnosis, ${banding.labels.length} diagnosis banding; complete=${complete}`);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
