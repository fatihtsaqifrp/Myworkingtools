// Bantu memetakan selector: buka browser, login & buka halaman form manual, tekan Enter di terminal untuk dump semua field.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), readline = require('readline');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config', 'selectors.json'), 'utf8'));
const ask = q => new Promise(r => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, a => { rl.close(); r(a); }); });
(async () => {
  const b = await chromium.launch({ headless: false }), page = await (await b.newContext()).newPage();
  await page.goto(cfg.login.url);
  const dumps = [];
  for (;;) {
    const a = await ask('\nBuka halaman yang mau dipetakan (login/form) di browser, lalu Enter untuk dump. Ketik q untuk selesai: ');
    if (a.trim() === 'q') break;
    const d = await page.evaluate(() => [...document.querySelectorAll('*')].filter(e => {
      const style = getComputedStyle(e);
      const visible = e.getClientRects().length > 0 && style.visibility !== 'hidden' && style.display !== 'none';
      return visible && (e.matches('input,select,textarea,button,a,[role],[tabindex],img,canvas') || style.cursor === 'pointer');
    }).map(e => ({
      tag: e.tagName.toLowerCase(), type: e.type || '', name: e.name || '', id: e.id || '', className: typeof e.className === 'string' ? e.className.slice(0, 100) : '',
      placeholder: e.placeholder || '', role: e.getAttribute('role') || '',
      label: (e.labels && e.labels[0]?.innerText) || e.closest('label')?.innerText || '', text: (e.innerText || '').slice(0, 80),
      href: e.tagName === 'A' ? e.href : '', ariaLabel: e.getAttribute('aria-label') || '',
      src: e.tagName === 'IMG' ? e.src.slice(0, 80) : '',
      options: e.tagName === 'SELECT' ? [...e.options].slice(0, 15).map(o => o.text) : undefined,
    })));
    dumps.push({ url: page.url(), fields: d });
    console.log(`${d.length} elemen dari ${page.url()}`);
  }
  const f = path.join(__dirname, '..', 'output', `inspect-${Date.now()}.json`);
  fs.writeFileSync(f, JSON.stringify(dumps, null, 2)); console.log('Tersimpan:', f); await b.close();
})();
