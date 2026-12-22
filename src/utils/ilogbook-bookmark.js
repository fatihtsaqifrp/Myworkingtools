// Self-contained bookmark. Only fixed selectors from the shipped form definitions
// are used. The user pastes data into a native prompt, never executable code.
void (async () => {
  'use strict';
  const forms = __ILOGBOOK_FORMS__;
  const original = location.href;
  const url = new URL(original);
  const sheet = Object.keys(forms).find((name) => {
    const target = new URL(forms[name].formUrl);
    return (
      target.origin === url.origin &&
      target.pathname === url.pathname.replace(/\/$/, '') &&
      target.searchParams.get('typeStase') === url.searchParams.get('typeStase')
    );
  });
  if (!sheet || window !== top || document.querySelector('input[type=password]')) {
    return alert('Login lalu buka formulir tambah data di iLogbook Kemenkes sebelum memakai bookmark.');
  }
  const lock = 'data-fwt-filling';
  if (document.documentElement.hasAttribute(lock)) return alert('Pengisian masih berjalan.');
  const raw = prompt(
    'Formulir ' +
      sheet +
      ' · Tempel satu baris dari tombol Salin untuk isi otomatis, lalu tekan OK. Periksa hasil sebelum menyimpan.',
  );
  if (!raw) return;
  let packet;
  try {
    packet = JSON.parse(raw);
  } catch {
    /* invalid clipboard */
  }
  if (
    packet?.format !== 'fwt-ilogbook-1' ||
    !packet.row ||
    typeof packet.row !== 'object' ||
    !Number.isInteger(packet.number) ||
    packet.number < 2 ||
    !Number.isFinite(packet.time) ||
    Math.abs(Date.now() - packet.time) > 600000
  ) {
    return alert('Data tidak valid atau sudah kedaluwarsa. Salin ulang satu baris dari Fatih Working Tools.');
  }
  if (packet.sheet !== sheet)
    return alert('Sheet dan formulir berbeda. Buka formulir yang sesuai. Tidak ada isian yang diubah.');
  const fields = forms[sheet].fields;
  const row = packet.row;
  const norm = (s) =>
    String(s ?? '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  const visible = (el) => el && el.getClientRects().length && !el.disabled && getComputedStyle(el).visibility !== 'hidden';
  const all = (selector, scope = document) => [...scope.querySelectorAll(selector)].filter(visible);
  const one = (items) => (items.length === 1 ? items[0] : null);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const active = () => location.href === original && !document.querySelector('input[type=password]');
  const safeClick = (el) => {
    if (
      !active() ||
      !visible(el) ||
      el.closest('a,button[type=submit],input[type=submit]') ||
      (el.closest('button')?.type === 'submit' && el.closest('button').form)
    )
      return false;
    el.click();
    return true;
  };
  async function find(fn) {
    for (let i = 0; i < 16 && active(); i++) {
      const match = fn();
      if (match) return match;
      await wait(100);
    }
  }
  function input(key, f) {
    const named = all('input,textarea,select').filter((e) => e.name === key || e.id === key);
    if (named.length) return one(named);
    if (f.type === 'nuxt_date')
      return one(all('input[type=date],input[placeholder*="tanggal" i],input[aria-label*="tanggal" i]'));
    if (f.type === 'checkbox_text') {
      const [selector, index] = f.selector.split(' >> nth=');
      return document.querySelectorAll(selector)[Number(index)];
    }
    if (['text', 'number', 'textarea'].includes(f.type)) {
      for (const selector of f.selector.split(',')) {
        const matches = all(selector);
        if (matches.length) return one(matches);
      }
    }
    return one(all('label').filter((label) => norm(label.textContent).replace(/\s*\*$/, '') === key.replaceAll('_', ' ')))
      ?.control;
  }
  function write(el, value) {
    if (
      !active() ||
      !visible(el) ||
      el.readOnly ||
      !el.matches('textarea,input') ||
      !['text', 'textarea', 'number', 'date', 'url', 'search', 'tel'].includes(el.type)
    )
      return false;
    if (el.value) return el.value === value;
    if ((el.maxLength >= 0 && value.length > el.maxLength) || (el.type !== 'textarea' && /[\r\n]/.test(value))) return false;
    el.value = value;
    if (!el.value) return false;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.value === value;
  }
  async function chooseDate(f, value) {
    const trigger =
      one(
        all('button').filter(
          (button) =>
            /^(pilih tanggal( pelayanan)?|tanggal pelayanan)$/i.test(button.textContent.trim()) ||
            /^(tanggal pelayanan|pilih tanggal)$/i.test(button.getAttribute('aria-label') || ''),
        ),
      ) ||
      (f.selector && one(all(f.selector)));
    if (!trigger || /\d/.test(trigger.textContent) || !safeClick(trigger)) return false;
    const title = () => norm(one(all('.vc-title'))?.textContent);
    if (!(await find(title))) return false;
    const [year, month] = value.split('-').map(Number);
    const months = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
    const english = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    for (let step = 0; step <= 24 && active(); step++) {
      const header = title();
      const prefix = header.slice(0, 3);
      const shown = Math.max(months.indexOf(prefix), english.indexOf(prefix));
      const current = Number(header.match(/\d{4}/)?.[0]);
      if (!current || shown < 0) break;
      const offset = year * 12 + month - (current * 12 + shown + 1);
      if (!offset) {
        const day = await find(() => one(all('.vc-day.id-' + value + ' .vc-day-content')));
        if (day && !day.closest('.is-disabled,[aria-disabled=true]') && safeClick(day)) return true;
        break;
      }
      if (Math.abs(offset) > 24 || !safeClick(one(all(offset > 0 ? '.vc-arrow.vc-next' : '.vc-arrow.vc-prev')))) break;
      if (!(await find(() => title() && title() !== header))) break;
      await wait(200);
    }
    if (title()) safeClick(trigger);
    return false;
  }
  async function choose(f, value) {
    const labels = [...f.selector.matchAll(/:has-text\('([^']+)'\)/g)].map((m) => norm(m[1]));
    const trigger = one(all('button').filter((el) => labels.includes(norm(el.textContent))));
    if (!trigger || !safeClick(trigger)) return false;
    const option = await find(() => {
      const list = document.getElementById(trigger.getAttribute('aria-controls'));
      const options = list ? all('[role=option],li', list) : all('[role=option], [role=listbox] > *, li');
      return one(options.filter((el) => norm(el.textContent) === norm(value)));
    });
    if (option && safeClick(option)) return true;
    if (trigger.getAttribute('aria-expanded') === 'true') safeClick(trigger);
    return false;
  }
  async function diagnosis(key, value) {
    const box = one(all('.options-multi-' + key));
    const placeholder = key === 'diagnosis' ? 'diagnosis' : 'diagnosis banding';
    const direct = one(
      all('input[placeholder]').filter(
        (el) =>
          norm(el.placeholder).includes(placeholder) && (key !== 'diagnosis' || !norm(el.placeholder).includes('banding')),
      ),
    );
    if (!box && !direct) return false;
    if (box?.querySelector('[aria-selected=true],.chip,.tag') || direct?.value) return false;
    for (const part of value
      .split(';')
      .map((x) => x.trim())
      .filter(Boolean)) {
      if (box && !all('input', box).length && !safeClick(box)) return false;
      const search = await find(() => (box ? one(all('input[placeholder="search" i]', box)) : direct));
      if (!search || search.value || !write(search, part)) return false;
      const option = await find(() =>
        one(
          (box ? all('.cursor-pointer,[role=option]', box) : all('[role=option],li')).filter(
            (el) => norm(el.textContent) === norm(part),
          ),
        ),
      );
      if (!option || !safeClick(option)) {
        if (search.value === part) {
          search.value = '';
          search.dispatchEvent(new Event('input', { bubbles: true }));
        }
        return false;
      }
      await wait(200);
    }
    return true;
  }
  async function fill(key, f, value) {
    const el = input(key, f);
    if (el?.matches('select')) {
      const match = one([...el.options].filter((o) => !o.disabled && norm(o.text) === norm(value)));
      if (!match || (el.value && el.value !== match.value)) return false;
      el.value = match.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return el.value === match.value;
    }
    if (f.type === 'radio_id') {
      const group = all(f.selector).filter((e) => e.type === 'radio');
      const mapped = Object.entries(f.valueMap).find(([label]) => norm(label) === norm(value))?.[1];
      if (!mapped) return false;
      const radio = one(group.filter((e) => e.id === mapped || e.value === mapped));
      if (!radio || group.some((e) => e.checked && e !== radio)) return false;
      if (!radio.checked) safeClick(radio);
      return radio.checked;
    }
    if (f.type === 'nuxt_dropdown') return choose(f, value);
    if (key === 'diagnosis' || key === 'diagnosis_banding') {
      if (el?.matches('textarea')) return write(el, value);
      return diagnosis(key, value);
    }
    if (f.type === 'checkbox_text' && !visible(el)) {
      const label = key === 'farmakoterapi' ? 'farmakoterapi' : 'non-farmakoterapi';
      const control = one(all('label').filter((e) => norm(e.textContent) === label))?.control;
      if (control?.type !== 'checkbox' || control.checked || !safeClick(control)) return false;
      await wait(200);
      return write(input(key, f), value);
    }
    if (f.type === 'nuxt_date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      if (!Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) return false;
      if (!el || el.readOnly) return chooseDate(f, value);
      if (el?.type === 'text') value = value.split('-').reverse().join('/');
    }
    return write(el, value);
  }

  if (fields.no_rekam_medis) {
    const rm = input('no_rekam_medis', fields.no_rekam_medis);
    if (
      !rm ||
      typeof row.no_rekam_medis !== 'string' ||
      !row.no_rekam_medis.trim() ||
      row.no_rekam_medis.trim() === '-' ||
      (rm.value && rm.value.trim() !== row.no_rekam_medis.trim())
    ) {
      return alert('Periksa nomor rekam medis dan gunakan formulir baru. Tidak ada isian yang diubah.');
    }
  }
  if (fields.judul) {
    const title = input('judul', fields.judul);
    if (!title || !row.judul || (title.value && title.value !== row.judul)) {
      return alert('Periksa judul kegiatan dan gunakan formulir baru. Tidak ada isian yang diubah.');
    }
  }
  const skipped = [];
  let count = 0;
  document.documentElement.setAttribute(lock, '');
  try {
    for (const [key, f] of Object.entries(fields)) {
      if (!active()) return;
      const value = row[key];
      if (typeof value !== 'string' || !value.trim() || value === '-') continue;
      try {
        if (await fill(key, f, value.trim())) count++;
        else skipped.push(key);
      } catch {
        skipped.push(key);
      }
      await wait(70);
    }
    if (active())
      alert(
        sheet +
          ' · Baris ' +
          packet.number +
          ' · ' +
          count +
          ' isian diproses. Belum disimpan.' +
          (skipped.length ? '\nPeriksa manual: ' + skipped.join(', ') : '') +
          '\nPeriksa semua kolom sebelum menyimpan.',
      );
  } finally {
    document.documentElement.removeAttribute(lock);
  }
})();
