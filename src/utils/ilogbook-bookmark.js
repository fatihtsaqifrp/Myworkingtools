// Self-contained bookmark. Only fixed selectors from the shipped form definitions
// are used. Only data travels through the port or prompt.
void (async () => {
  'use strict';
  const forms = __ILOGBOOK_FORMS__;
  const original = location.href;
  const url = new URL(original);
  let sheet = Object.keys(forms).find((name) => {
    const target = new URL(forms[name].formUrl);
    return (
      target.origin === url.origin &&
      target.pathname === url.pathname.replace(/\/$/, '') &&
      target.searchParams.get('typeStase') === url.searchParams.get('typeStase')
    );
  });
  const lock = 'data-fwt-filling';
  let fields, packet;
  if (
    window !== top ||
    url.origin !== 'https://internsip-logbook.kemkes.go.id' ||
    (url.pathname !== '/peserta' && !url.pathname.startsWith('/peserta/')) ||
    document.querySelector('input[type=password]')
  ) {
    return alert('Login lalu klik bookmark di dashboard peserta iLogbook Kemenkes.');
  }
  if (url.pathname.replace(/\/$/, '') === '/peserta/loading' || document.readyState === 'loading')
    return alert('Tunggu sampai Beranda atau Progres kinerja tampil, lalu klik bookmark lagi.');
  if (document.documentElement.hasAttribute(lock))
    return alert('Koneksi atau pengisian sudah aktif. Kembali ke tab Fatih Working Tools.');
  if (!sheet) {
    const tools = __TOOLS_ORIGIN__;
    if (tools !== 'https://tools.luminaspace.id' && !/^http:\/\/localhost:\d+$/.test(tools))
      return alert('Gunakan Fatih Working Tools resmi.');
    const link = window.open(tools + '/ilogbook-link', '_blank');
    if (!link) return alert('Tab koneksi diblokir. Izinkan pop-up untuk situs iLogbook Kemenkes lalu klik bookmark lagi.');
    document.documentElement.setAttribute(lock, '');
    let channel, current, cancel;
    const alive = () => !link.closed && location.href === original && !document.querySelector('input[type=password]');
    function disconnect() {
      cancel?.();
      channel?.postMessage({ type: 'closed' });
      channel?.close();
      window.removeEventListener('message', connect);
      window.removeEventListener('pagehide', disconnect);
      clearInterval(timer);
      document.documentElement.removeAttribute(lock);
    }
    const deadline = Date.now() + 30000;
    const timer = setInterval(() => {
      if (!alive()) disconnect();
      else if (!channel && Date.now() > deadline) {
        disconnect();
        alert(
          'Tab koneksi belum merespons. Tutup tab koneksi, pastikan Fatih Working Tools dapat dibuka, lalu klik bookmark lagi.',
        );
      }
    }, 1500);
    window.addEventListener('pagehide', disconnect);
    window.addEventListener('message', connect);
    function connect(event) {
      if (event.origin !== tools || event.source !== link || event.data !== 'fwt-connect-1' || !event.ports[0] || !alive())
        return;
      window.removeEventListener('message', connect);
      channel = event.ports[0];
      channel.onmessage = async ({ data }) => {
        if (!alive() || data.type === 'disconnect') return disconnect();
        if (data.type === 'ping') return channel.postMessage({ type: 'pong' });
        if (data.type === 'stop') return cancel?.();
        if (data.type !== 'start' || current || !data.job) return;
        current = data.job;
        const send = (type, message) => channel.postMessage({ type, job: current, message });
        try {
          packet = data.packet;
          if (
            packet?.format !== 'fwt-drafts-1' ||
            !Object.hasOwn(forms, packet.sheet) ||
            !Number.isFinite(packet.time) ||
            Math.abs(Date.now() - packet.time) > 600000 ||
            !Array.isArray(packet.items) ||
            !packet.items.length
          )
            throw Error('Antrean tidak valid.');
          sheet = packet.sheet;
          fields = forms[sheet].fields;
          const result = await runQueue(packet.items, {
            progress: (message) => send('progress', message),
            alive,
            onStop: (fn) => {
              cancel = fn;
            },
          });
          send('done', result);
        } catch (error) {
          send('done', error.message || 'Antrean gagal. Periksa draf terakhir.');
        } finally {
          current = cancel = packet = null;
        }
      };
      channel.postMessage({ type: 'ready' });
    }
    return;
  }
  const raw = prompt(
    'Formulir ' + sheet + ' · Tempel salinan satu baris atau antrean draf dari Fatih Working Tools, lalu tekan OK.',
  );
  if (!raw) return;

  try {
    packet = JSON.parse(raw);
  } catch {
    /* invalid clipboard */
  }
  const batch = packet?.format === 'fwt-drafts-1';
  if (
    (batch
      ? !Array.isArray(packet.items) || !packet.items.length
      : packet?.format !== 'fwt-ilogbook-1' ||
        !packet.row ||
        typeof packet.row !== 'object' ||
        !Number.isInteger(packet.number) ||
        packet.number < 2) ||
    !Number.isFinite(packet.time) ||
    Math.abs(Date.now() - packet.time) > 600000
  ) {
    return alert('Data tidak valid atau sudah kedaluwarsa. Salin ulang satu baris dari Fatih Working Tools.');
  }
  if (packet.sheet !== sheet)
    return alert('Sheet dan formulir berbeda. Buka formulir yang sesuai. Tidak ada isian yang diubah.');
  fields = forms[sheet].fields;
  document.documentElement.setAttribute(lock, '');
  try {
    if (batch) return await runQueue(packet.items);
    const result = await processRow(document, packet, () => true, false);
    if (result)
      alert(
        sheet +
          ' · Baris ' +
          packet.number +
          ' · ' +
          result.count +
          ' isian diproses. Belum disimpan.' +
          (result.skipped.length ? '\nPeriksa manual: ' + result.skipped.join(', ') : '') +
          '\nPeriksa semua kolom sebelum menyimpan.',
      );
  } finally {
    document.documentElement.removeAttribute(lock);
  }

  async function processRow(document, item, valid, automatic) {
    const row = item.row;
    const location = document.location;
    const original = location.href;
    const invalid = (message) => {
      if (automatic) throw Error(message);
      alert(message);
    };
    const norm = (s) =>
      String(s ?? '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
    const visible = (el) =>
      el && el.getClientRects().length && !el.disabled && document.defaultView.getComputedStyle(el).visibility !== 'hidden';
    const all = (selector, scope = document) => [...scope.querySelectorAll(selector)].filter(visible);
    const one = (items) => (items.length === 1 ? items[0] : null);
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const active = () => valid() && location.href === original && !document.querySelector('input[type=password]');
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
    let reason = '';
    function fail(detail) {
      reason = detail;
      return false;
    }
    async function outside() {
      if (!active()) return;
      document.activeElement?.blur();
      for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click']) {
        if (!active()) return;
        document.body.dispatchEvent(
          new document.defaultView.MouseEvent(type, { bubbles: true, cancelable: true, clientX: 8, clientY: 8 }),
        );
      }
      await wait(150);
    }
    async function find(fn, timeout = 1800) {
      const end = Date.now() + timeout;
      while (active() && Date.now() < end) {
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
    function write(el, value, replaceDate = false) {
      if (
        !active() ||
        !visible(el) ||
        el.readOnly ||
        !el.matches('textarea,input') ||
        !['text', 'textarea', 'number', 'date', 'url', 'search', 'tel'].includes(el.type)
      )
        return false;
      if (el.value && (!replaceDate || el.value === value)) return el.value === value;
      if ((el.maxLength >= 0 && value.length > el.maxLength) || (el.type !== 'textarea' && /[\r\n]/.test(value)))
        return false;
      el.value = value;
      if (!el.value) return false;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return el.value === value;
    }
    const displayDate = (value) => value.split('-').reverse().join('/');
    const dateText = (el) =>
      norm(el?.value || el?.innerText || el?.textContent).replace(
        /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/,
        (_, d, m, y) => d.padStart(2, '0') + '/' + m.padStart(2, '0') + '/' + y,
      );
    let dateMatches;
    function dateControl(f) {
      const calendars = all('button[type=button]').filter(
        (button) => button.querySelector('span.bg-calendar') && !button.hasAttribute('data-headlessui-focus-guard'),
      );
      if (calendars.length === 1) return calendars[0];
      const named = input('tanggal_pelayanan', f);
      if (named) return named;
      const labels = all('label,span,p,div').filter((el) => /^tanggal pelayanan\s*\*?$/.test(norm(el.textContent)));
      const controls = new Set();
      for (const label of labels) {
        if (visible(label.control)) controls.add(label.control);
        else {
          let scope = label.parentElement;
          for (let i = 0; scope && i < 3 && scope !== document.body; i++, scope = scope.parentElement) {
            const candidates = all('button,[role=button],input', scope).filter((el) =>
              /^\d{2}\/\d{2}\/\d{4}$/.test(dateText(el)),
            );
            if (candidates.length) {
              candidates.forEach((el) => controls.add(el));
              break;
            }
          }
        }
      }
      if (controls.size) return one([...controls]);
      return (
        one(
          all('button,[role=button]').filter(
            (el) =>
              /^(pilih tanggal( pelayanan)?|tanggal pelayanan)$/.test(norm(el.textContent)) ||
              /^(tanggal pelayanan|pilih tanggal)$/.test(norm(el.getAttribute('aria-label'))),
          ),
        ) ||
        (f.selector && one(all(f.selector)))
      );
    }
    async function chooseDate(trigger, value) {
      if (!trigger || !safeClick(trigger)) return false;
      const title = () => norm(one(all('.vc-title'))?.textContent);
      if (!(await find(title, 4000))) return fail('kalender tidak muncul');
      const [year, month] = value.split('-').map(Number);
      const months = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
      const english = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      for (let step = 0; step <= 24 && active(); step++) {
        const header = await find(title);
        if (!header) break;
        const prefix = header.slice(0, 3);
        const shown = Math.max(months.indexOf(prefix), english.indexOf(prefix));
        const current = Number(header.match(/\d{4}/)?.[0]);
        if (!current || shown < 0) break;
        const offset = year * 12 + month - (current * 12 + shown + 1);
        if (!offset) {
          const day = await find(
            () =>
              one(all('.vc-day.id-' + value + ' .vc-day-content')) ||
              one(all('.vc-day.id-' + value + ' button')) ||
              one(all('[data-date="' + value + '"]')),
          );
          if (!day || day.closest('.is-disabled,[aria-disabled=true],[disabled]') || !safeClick(day)) {
            await outside();
            return fail('tanggal tidak tersedia di kalender');
          }
          await wait(250);
          if (title()) await outside();
          if (title() && dateMatches()) safeClick(trigger);
          return !!(await find(dateMatches, 2500)) || fail('tanggal belum berubah setelah kalender ditutup');
        }
        if (Math.abs(offset) > 24 || !safeClick(one(all(offset > 0 ? '.vc-arrow.vc-next' : '.vc-arrow.vc-prev')))) break;
        if (!(await find(() => title() && title() !== header, 3000))) break;
        await wait(200);
      }
      if (title()) await outside();
      return fail('bulan tujuan tidak dapat dibuka');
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
    function diagnosisField(key) {
      const named = '.options-multi-' + key;
      const exact = all(named);
      if (exact.length) return one(exact);
      const title = key === 'diagnosis' ? /^diagnosis(\s*\/\s*masalah)?$/ : /^diagnosis banding$/;
      const label = one(
        all('label,span,p,div,strong').filter(
          (el) =>
            title.test(norm(el.textContent).replace(/\s*\*$/, '')) &&
            ![...el.children].some((child) => title.test(norm(child.textContent))),
        ),
      );
      let scope = label?.parentElement;
      for (let depth = 0; scope && scope !== document.body && depth < 4; depth++, scope = scope.parentElement) {
        if (scope.querySelector(key === 'diagnosis' ? '.options-multi-diagnosis_banding' : '.options-multi-diagnosis'))
          break;
        if (
          scope.querySelector(named) ||
          all('button,[role=combobox],span,div', scope).some((el) => norm(el.textContent) === 'pilih diagnosis')
        )
          return scope;
      }
      return one(all(named));
    }
    const diagnosisChecks = [];
    async function diagnosis(key, value) {
      const box = diagnosisField(key);
      const direct = one(
        all('input[placeholder]').filter(
          (el) =>
            norm(el.placeholder).includes(key === 'diagnosis' ? 'diagnosis' : 'diagnosis banding') &&
            (key !== 'diagnosis' || !norm(el.placeholder).includes('banding')),
        ),
      );
      if (!box && !direct) return fail('menu diagnosis tidak ditemukan');
      const scope = () => (box ? diagnosisField(key) || box : direct.parentElement);
      const parts = value
        .split(';')
        .map((x) => x.trim())
        .filter(Boolean);
      if (!parts.length || new Set(parts.map(norm)).size !== parts.length) return fail('periksa label kosong atau ganda');
      const searchBox = () => (box ? one(all('input[placeholder="search" i],input[type=search]', scope() || box)) : direct);
      async function openSearch() {
        if (searchBox()) return searchBox();
        const root = scope();
        if (!root) return;
        root.scrollIntoView({ block: 'center' });
        const header = root.querySelector(':scope > .flex.flex-wrap') || root.querySelector('.bg-arrow-down')?.parentElement;
        const targets = [
          header,
          root.matches('.options-multi-' + key) ? root : null,
          one(all('button,[role=combobox],[role=button]', root).filter((el) => norm(el.textContent) === 'pilih diagnosis')),
          root.querySelector('.bg-arrow-down'),
        ];
        for (const target of new Set(targets.filter(Boolean))) {
          if (!active() || !visible(target) || !target.isConnected) continue;
          if (searchBox()) return searchBox();
          if (!safeClick(target)) continue;
          const search = await find(searchBox, 1200);
          if (search) return search;
        }
        return find(searchBox, 1500);
      }
      if (all('[aria-selected=true],.chip,.tag', scope()).length || direct?.value) return fail('kolom sudah berisi pilihan');
      const clicked = new Set();
      const selected = (part) => {
        if (!box && norm(direct.value) === norm(part) && !all('[role=option],li', scope()).length) return true;
        const search = searchBox();
        return all('span,div,p,button,li,[aria-selected=true]', scope()).some(
          (el) =>
            norm(el.innerText) === norm(part) &&
            (el.getAttribute('aria-selected') === 'true' ||
              (!el.closest('[role=listbox],[role=option]') &&
                ![...clicked].some((option) => option.contains(el) || el.contains(option)) &&
                (!search || (!el.closest('.cursor-pointer,li') && !search.parentElement.contains(el))))),
        );
      };
      for (const [index, part] of parts.entries()) {
        const search = await openSearch();
        if (!search) return fail('kotak pencarian tidak muncul');
        search.focus();
        if (search.value && !parts.includes(search.value)) return fail('pencarian sudah terisi');
        search.value = '';
        if (!write(search, part)) return fail('kata pencarian gagal diisi');
        // Only notify this search control. Never dispatch Enter on the page or a submit button.
        if (box && !selected(part)) {
          for (const type of ['keydown', 'keyup']) {
            if (!active() || !visible(search) || !search.isConnected) break;
            search.dispatchEvent(
              new document.defaultView.KeyboardEvent(type, {
                key: 'Enter',
                code: 'Enter',
                bubbles: false,
                cancelable: true,
              }),
            );
          }
        }
        await wait(300);
        const option = await find(() => {
          const results = search.nextElementSibling;
          const list =
            document.getElementById(search.getAttribute('aria-controls')) ||
            (results?.classList.contains('overflow-y-auto') ? results : scope());
          const matches = all('[role=option],li,.cursor-pointer,[role=listbox] > *,.overflow-y-auto > div', list).filter(
            (el) =>
              norm(el.textContent) === norm(part) && !el.closest('[aria-disabled=true],[aria-selected=true],.chip,.tag'),
          );
          return one(matches.filter((el) => !matches.some((child) => child !== el && el.contains(child))));
        }, 5000);
        if (!option) {
          if (active()) await outside();
          skipped.push(key + ' (label ' + (index + 1) + ' · hasil persis tidak ditemukan)');
          continue;
        }
        clicked.add(option);
        if (!safeClick(option)) return fail('hasil tidak bisa dipilih');
        await wait(200);
        if (searchBox() && box) await outside();
        if (!(await find(() => selected(part), 2000)))
          skipped.push(key + ' (label ' + (index + 1) + ' · pilihan belum terkonfirmasi)');
        else diagnosisChecks.push(() => selected(part));
      }

      return true;
    }
    let referralMatches;
    async function referral(value) {
      const meaning = (text) => {
        const key = norm(text).replace(/[-_]+/g, ' ');
        if (['rujuk', 'dirujuk', 'ya', 'true', '1'].includes(key)) return true;
        if (['tidak rujuk', 'tidak dirujuk', 'tidak', 'false', '0'].includes(key)) return false;
      };
      const wanted = meaning(value);

      const controls = () => {
        const matches = [];
        for (const radio of document.querySelectorAll('input[type=radio],[role=radio]')) {
          const labels = [...(radio.labels || []), radio.closest('label')].filter(visible);
          const label = labels[0];
          if (!visible(radio) && !label) continue;
          const text = norm(label?.innerText || radio.getAttribute('aria-label') || radio.innerText);
          const named = /rujuk|referral/i.test(radio.name || radio.getAttribute('name') || '');
          if (!named && !/^(tidak )?(di)?rujuk$/.test(text)) continue;
          const choices = [meaning(text), named ? meaning(radio.value) : undefined].filter((v) => v !== undefined);
          if (new Set(choices).size > 1) return [];
          const state = choices[0] ?? (named ? meaning(radio.id) : undefined);
          if (state !== undefined)
            matches.push({ radio, label, state, checked: radio.checked ?? radio.getAttribute('aria-checked') === 'true' });
        }
        return matches;
      };
      if (wanted === undefined) {
        referralMatches = () => !controls().some((c) => c.checked);
        return fail('kosong atau tidak dikenali');
      }
      const readChoice = () => one(controls().filter((c) => c.state === wanted));
      const choice = await find(readChoice);
      if (!choice) return fail('pilihan rujukan tidak ditemukan atau ambigu');
      referralMatches = () => !!readChoice()?.checked && controls().every((c) => !c.checked || c.state === wanted);
      if (referralMatches()) return true;
      if (!automatic && controls().some((c) => c.checked)) return fail('status yang sudah dipilih berbeda');
      if (
        choice.radio.disabled ||
        choice.radio.getAttribute('aria-disabled') === 'true' ||
        !safeClick(choice.label || choice.radio)
      )
        return fail('pilihan rujukan tidak aktif');
      await wait(180);
      return !!(await find(referralMatches)) || fail('pilihan rujukan belum terkonfirmasi');
    }
    async function fill(key, f, value) {
      if (key === 'status_rujukan') return referral(value);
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
        value = value.replace(
          /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
          (_, d, m, y) => y + '-' + m.padStart(2, '0') + '-' + d.padStart(2, '0'),
        );
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return fail('gunakan format DD/MM/YYYY atau YYYY-MM-DD');
        if (!Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)
          return fail('tanggal tidak valid');
        const control = await find(() => dateControl(f), 2500);
        if (!control) return fail('tombol kalender tidak ditemukan');
        const expected = control.type === 'date' ? value : displayDate(value);
        dateMatches = () => dateText(control.isConnected && visible(control) ? control : dateControl(f)) === expected;
        if (dateMatches()) return true;
        // Only a freshly opened queue form can replace the portal's initial date.
        if (
          dateText(control) &&
          !/^(pilih tanggal( pelayanan)?|tanggal pelayanan)$/.test(dateText(control)) &&
          (!automatic || !/^(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})$/.test(dateText(control)))
        )
          return false;
        if (control.matches('input') && !control.readOnly) return write(control, expected, automatic);
        return chooseDate(control, value);
      }
      return write(el, value);
    }

    let identity;
    if (fields.no_rekam_medis) {
      const rm = (identity = input('no_rekam_medis', fields.no_rekam_medis));
      if (
        !rm ||
        typeof row.no_rekam_medis !== 'string' ||
        !row.no_rekam_medis.trim() ||
        row.no_rekam_medis.trim() === '-' ||
        (rm.value && rm.value.trim() !== row.no_rekam_medis.trim())
      ) {
        return invalid('Periksa nomor rekam medis dan gunakan formulir baru. Tidak ada isian yang diubah.');
      }
    }
    if (fields.judul) {
      const title = (identity = input('judul', fields.judul));
      if (!title || !row.judul || (title.value && title.value !== row.judul)) {
        return invalid('Periksa judul kegiatan dan gunakan formulir baru. Tidak ada isian yang diubah.');
      }
    }
    const skipped = [];
    let count = 0;
    if (automatic && identity.value.trim()) throw Error('Formulir sudah berisi data.');
    for (const [key, f] of Object.entries(fields)) {
      if (!active()) return;
      const value = row[key];
      if (key === 'status_rujukan' && automatic && (!value?.trim() || value.trim() === '-')) {
        await referral('');
        skipped.push('status_rujukan (kosong)');
        continue;
      }
      if (typeof value !== 'string' || !value.trim() || value === '-') continue;
      reason = '';
      try {
        if (await fill(key, f, value.trim())) count++;
        else skipped.push(key + ' (' + (reason || 'kolom atau pilihan tidak cocok') + ')');
      } catch {
        skipped.push(key + ' (kontrol gagal diisi)');
      }
      await wait(70);
    }
    if (active()) return { count, skipped, identity, dateMatches, diagnosisChecks, referralMatches };
  }

  // Keep the queue only in the initiating tab. A fresh form is opened in the
  // same secondary window per row so a navigation cannot mix two patients.
  async function runQueue(items, link) {
    const reject = (message) => {
      if (link) throw Error(message);
      alert(message);
    };
    const identity = fields.judul ? 'judul' : 'no_rekam_medis';
    const required = [identity, 'tanggal_pelayanan'];
    const seen = new Set();
    const signatures = new Set();
    for (const item of items) {
      if (
        !Number.isInteger(item?.number) ||
        item.number < 2 ||
        !item.row ||
        required.some((key) => typeof item.row[key] !== 'string' || !item.row[key].trim() || item.row[key].trim() === '-') ||
        Object.keys(item.row).some((key) => !Object.hasOwn(fields, key) || typeof item.row[key] !== 'string') ||
        seen.has(item.number)
      ) {
        return reject('Antrean tidak valid. Periksa data dan nomor baris, lalu salin lagi.');
      }
      const signature = JSON.stringify(Object.keys(fields).map((key) => item.row[key]?.trim() || ''));
      if (signatures.has(signature)) return reject('Ada data duplikat dalam antrean. Periksa kembali.');
      signatures.add(signature);
      seen.add(item.number);
    }
    const dialog = document.createElement('dialog');
    const title = document.createElement('strong');
    const message = document.createElement('p');
    const start = document.createElement('button');
    const stop = document.createElement('button');
    title.textContent = 'Otomasi draf · ' + sheet;
    message.textContent =
      items.length +
      ' draf akan disimpan di akun aktif untuk baris ' +
      items.map((i) => i.number).join(', ') +
      '. Pastikan data sudah diperiksa dan belum pernah disimpan. Biarkan kedua jendela terbuka.';
    dialog.style.cssText =
      'margin:auto;padding:24px;max-width:min(92vw,480px);border-radius:14px;background:white;color:#173d48;overflow-wrap:anywhere';
    message.style.cssText = 'margin:16px 0;max-height:40vh;overflow:auto';
    start.type = stop.type = 'button';
    start.textContent = 'Mulai simpan ' + items.length + ' draf';
    start.style.cssText = 'background:#08756c;color:white;padding:10px;border-radius:8px';
    stop.textContent = 'Batal';
    stop.style.cssText = 'margin-left:12px;padding:10px';
    dialog.append(title, message, start, stop);
    document.body.append(dialog);
    let stopped = false;
    stop.onclick = () => {
      stopped = true;
      dialog.close();
    };
    dialog.oncancel = () => {
      stopped = true;
    };
    const log = [];
    const report = (text) => [text, ...log].join('\n');
    message.style.whiteSpace = 'pre-wrap';
    const update = (text) => {
      text = report(text);
      message.textContent = text;
      link?.progress(text);
    };
    try {
      if (link) {
        link.onStop(() => stop.click());
        dialog.showModal();
      } else if (
        !(await new Promise((resolve) => {
          dialog.onclose = () => resolve(false);
          start.onclick = () => resolve(true);
          dialog.showModal();
        }))
      )
        return;
      let target;
      let done = 0;
      let current = items[0].number;
      let attempted = false;
      const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const check = () => {
        if ((link && !link.alive()) || stopped || !dialog.open || target.closed || location.href !== original)
          throw Error('Antrean dihentikan.');
      };
      // Navigate inside the working frame. Leave the dashboard that owns the port untouched.
      async function openFromDashboard(previous) {
        const [facility, category] = sheet.split('_');
        const group = facility === 'RS' ? 'logbook rumah sakit' : 'logbook puskesmas';
        const other = facility === 'RS' ? 'logbook puskesmas' : 'logbook rumah sakit';
        const item = category === 'TM' ? 'tindakan medis' : category.toLowerCase();
        const label = (el) => el.textContent.replace(/\s+/g, ' ').trim().toLowerCase();
        const visible = (el) =>
          el.getClientRects().length &&
          !el.disabled &&
          el.getAttribute('aria-disabled') !== 'true' &&
          target.getComputedStyle(el).visibility !== 'hidden';
        const matches = (root, text) => {
          const nodes = [...root.querySelectorAll('a,button,[role=button],[role=menuitem],li,span,div,p')].filter(
            (el) => visible(el) && label(el) === text,
          );
          return nodes.filter((el) => !nodes.some((child) => child !== el && el.contains(child)));
        };
        const pick = (nodes) => {
          if (nodes.length > 1) throw Error('Ada beberapa pilihan menu yang sama. Otomasi dihentikan.');
          return nodes[0];
        };
        const click = (el) => {
          check();
          const action = el.closest('a,button,[role=button],[role=menuitem]') || el;
          if (
            !visible(action) ||
            action.closest('form') ||
            (action.target && action.target !== '_self') ||
            (action.href && (action.origin !== url.origin || !action.pathname.startsWith('/peserta/')))
          )
            throw Error('Tujuan menu tidak sesuai. Otomasi dihentikan.');
          action.click();
        };
        const findItem = (heading) => {
          for (let scope = heading.parentElement; scope && scope !== target.document.body; scope = scope.parentElement) {
            if (matches(scope, other).length) break;
            const entry = pick(matches(scope, item));
            if (entry) return entry;
          }
        };
        let firstSeen;
        let expanded = false,
          selected = false;
        target.location.replace(url.origin + '/peserta/home');
        const deadline = Date.now() + 12000;
        while (Date.now() < deadline) {
          await pause(200);
          check();
          const page = target.document;
          if (page === previous || page.readyState === 'loading') continue;
          if (page.querySelector('input[type=password]'))
            throw Error('Sesi berakhir. Login ulang dan hubungkan kembali iLogbook.');
          if (target.location.href === forms[sheet].formUrl) return;
          if (!selected) {
            const heading = pick(matches(page, group));
            if (!heading) continue;
            // Wait for the portal to attach its handlers to server-rendered menus.
            firstSeen ??= Date.now();
            if (Date.now() - firstSeen < 400) continue;
            const entry = findItem(heading);
            if (entry) {
              update('Membuka ' + group + ' → ' + item + '…');
              click(entry);
              selected = true;
            } else if (!expanded) {
              click(heading);
              expanded = true;
            }
            continue;
          }
          const add = pick(
            [...page.querySelectorAll('button,a,[role=button]')].filter(
              (el) =>
                visible(el) &&
                ['tambah data ' + item, 'tambah ' + item, 'tambah data ' + category.toLowerCase()].includes(
                  label(el).replace(/^\+\s*/, ''),
                ),
            ),
          );
          if (add) {
            update('Membuka formulir baru untuk ' + sheet + '…');
            click(add);
            return;
          }
        }
        // Keep the known form URL for layouts without a usable sidebar.
        check();
        target.location.replace(forms[sheet].formUrl);
      }
      start.remove();
      stop.textContent = 'Hentikan';
      try {
        if (Math.abs(Date.now() - packet.time) > 600000) throw Error('Salinan kedaluwarsa. Salin ulang antrean.');
        if (link) {
          const frame = document.createElement('iframe');
          frame.title = 'Formulir draf iLogbook';
          frame.style.cssText = 'display:block;width:100%;min-width:1280px;height:60vh;margin-top:12px';
          dialog.style.maxWidth = '94vw';
          dialog.style.width = '1340px';
          dialog.append(frame);
          target = frame.contentWindow;
        } else target = window.open('about:blank', '_blank', 'popup,width=1100,height=850');
        if (!target) throw Error('Izinkan jendela pop-up untuk iLogbook.');
        for (const item of items) {
          current = item.number;
          attempted = false;
          check();
          update(done + ' dari ' + items.length + ' draf tersimpan. Menyiapkan baris ' + current + '.');
          const previous = target.document;
          if (link) await openFromDashboard(previous);
          else target.location.replace(forms[sheet].formUrl);
          const limit = Date.now() + 25000;
          let doc;
          while (Date.now() < limit) {
            check();
            if (target.document !== previous && target.document.querySelector('input[type=password]'))
              throw Error('Sesi berakhir. Login ulang dan hubungkan kembali iLogbook.');
            if (
              target.document !== previous &&
              target.location.href === forms[sheet].formUrl &&
              target.document.readyState !== 'loading' &&
              !target.document.querySelector('input[type=password]') &&
              [...target.document.querySelectorAll('button')].some((b) =>
                /^simpan sebagai dra(f|ft)$/i.test(b.textContent.trim()),
              )
            ) {
              doc = target.document;
              break;
            }
            await pause(200);
          }
          if (!doc && ['/peserta/home', '/peserta/loading'].includes(target.location.pathname.replace(/\/$/, '')))
            throw Error(
              'iLogbook mengalihkan formulir ke Beranda atau halaman pemuatan. Buka menu logbook sesuai sheet dan periksa akses Tambah data. Belum ada penyimpanan untuk baris ini.',
            );
          if (!doc) {
            log.push('Baris ' + current + ' · Dilewati · Formulir belum siap setelah 25 detik.');
            continue;
          }
          await pause(350);
          check();
          const stillHere = () =>
            (!link || link.alive()) &&
            !stopped &&
            dialog.open &&
            !target.closed &&
            location.href === original &&
            target.document === doc &&
            target.location.href === forms[sheet].formUrl;
          const notes = [];
          async function saveRow() {
            const result = await processRow(doc, item, stillHere, true);
            check();
            if (!result || !stillHere()) throw Error('Formulir berubah. Periksa baris ini.');
            notes.push(...result.skipped);
            if (fields.diagnosis && !item.row.diagnosis) notes.push('diagnosis (kosong)');
            if (!result.identity?.isConnected || result.identity.value.trim() !== item.row[identity].trim())
              throw Error('Identitas formulir tidak cocok.');
            if (!result.diagnosisChecks.every((check) => check()))
              throw Error('Pilihan diagnosis berubah. Periksa kembali.');
            if (fields.status_rujukan && !result.referralMatches?.()) throw Error('status_rujukan tidak dapat dipastikan.');
            if (!result.dateMatches?.()) throw Error('tanggal_pelayanan tidak sesuai Excel.');
            const visible = (el) => el.getClientRects().length && target.getComputedStyle(el).visibility !== 'hidden';
            const buttons = (root) =>
              [...root.querySelectorAll('button')].filter(
                (b) => visible(b) && !b.disabled && b.getAttribute('aria-disabled') !== 'true',
              );
            const label = (b) => b.textContent.trim().replace(/\s+/g, ' ');
            const save = /^simpan (?:sebagai )?draft?$/i;
            // Keep the site's click handler, but never trigger the form's default submit action.
            const press = (b) => {
              check();
              if (!stillHere()) throw Error('Formulir berubah.');
              b.addEventListener('click', (e) => e.preventDefault(), { once: true, capture: true });
              b.click();
            };
            const boxes = () =>
              [...doc.querySelectorAll('dialog,[role=dialog],[role=alertdialog],[aria-modal=true],.swal2-popup')].filter(
                visible,
              );
            const feedback = () =>
              [...doc.querySelectorAll('[role=alert],[role=status],.toast-success,.toast-error')].filter(visible);
            // The portal returns to the list and shows plain text without a toast role or the word "draf".
            const receipt = 'data ' + sheet.split('_')[1].toLowerCase() + ' berhasil tersimpan';
            const saved = (page) =>
              [...page.querySelectorAll('div,span,p,strong,output,[role=alert],[role=status]')].some(
                (el) =>
                  label(el).toLowerCase().replace(/[.!]$/, '') === receipt &&
                  visible(el) &&
                  !el.closest('form,textarea,[contenteditable=true]'),
              );
            const draft = buttons(doc).filter((b) => save.test(label(b)));
            if (
              draft.length !== 1 ||
              boxes().length ||
              saved(doc) ||
              feedback().some((el) => /berhasil|gagal|sukses/i.test(label(el)))
            )
              throw Error('Status awal formulir tidak jelas.');
            update('Menyimpan draf baris ' + current + ' · Memeriksa notifikasi iLogbook…');
            attempted = true;
            press(draft[0]);
            // UKP reuses the generic Tambah dialog after Simpan Sebagai Draf.
            // Accept only the observed prompt in this save cycle, never a page-level Tambah.
            const compact = (text) => text.replace(/\s+/g, '').toLowerCase();
            const ukpAdd = (box) => {
              if (!sheet.endsWith('_UKP') || !box) return;
              const actions = buttons(box);
              if (actions.length !== 2 || !/^batal$/i.test(label(actions[0])) || !/^tambah$/i.test(label(actions[1])))
                return;
              if (
                compact(box.innerText) ===
                compact('Tambah data UKP Apakah Anda yakin ingin menambah data UKP baru ke logbook ? Batal Tambah')
              )
                return actions[1];
            };
            const end = Date.now() + 15000;
            let verified = false,
              confirmed = false;
            while (Date.now() < end) {
              check();
              const page = target.document;
              if (page !== doc) {
                if (!target.location.pathname.startsWith('/peserta/') || page.querySelector('input[type=password]')) break;
                if (saved(page)) {
                  verified = true;
                  break;
                }
                await pause(150);
                continue;
              }
              const dialogs = boxes();
              const responses = [...dialogs, ...feedback()];
              const unsafe = /kirim|final|ajukan|publikasi|submit|hapus|buang|tambah data/i;
              if (responses.some((el) => /gagal|tidak berhasil|kesalahan|belum berhasil/i.test(label(el))))
                throw Error('Penyimpanan belum terkonfirmasi. iLogbook menampilkan pesan gagal.');
              const add = dialogs.length === 1 && ukpAdd(dialogs[0]);
              if (add) {
                if (!confirmed && stillHere()) {
                  confirmed = true;
                  press(add);
                }
                await pause(150);
                continue;
              }
              const blocked = dialogs.find(
                (el) => unsafe.test(label(el)) || buttons(el).some((b) => /^tambah$/i.test(label(b))),
              );
              if (blocked) {
                const cancel = buttons(blocked).filter((b) => /^batal$/i.test(label(b)));
                if (cancel.length === 1 && stillHere()) press(cancel[0]);
                throw Error('Konfirmasi bukan khusus draf. Otomasi tidak menekan Tambah atau Kirim.');
              }
              if (
                saved(doc) ||
                responses.some(
                  (el) => /berhasil|sukses/i.test(label(el)) && /draf/i.test(label(el)) && !unsafe.test(label(el)),
                )
              ) {
                verified = true;
                break;
              }
              if (!confirmed && dialogs.length === 1 && stillHere()) {
                const box = dialogs[0];
                const ok = buttons(box).filter((b) => save.test(label(b)) || /^(ya|simpan)$/i.test(label(b)));
                if (
                  ok.length === 1 &&
                  /draf/i.test(label(box)) &&
                  ((/yakin|konfirmasi/i.test(label(box)) && /simpan|menyimpan/i.test(label(box))) || save.test(label(ok[0])))
                ) {
                  confirmed = true;
                  press(ok[0]);
                }
              }
              await pause(150);
            }
            if (!verified) throw Error('Penyimpanan belum terkonfirmasi.');
          }
          try {
            await saveRow();
            done++;
            attempted = false;
            if (notes.length) log.push('Baris ' + current + ' · Draf tersimpan, periksa ' + notes.join(', '));
          } catch (error) {
            check();
            if (target.document.querySelector('input[type=password]')) throw Error('Sesi berakhir. Login ulang.');
            log.push(
              'Baris ' +
                current +
                (attempted ? ' · Belum terkonfirmasi, cek sebelum mengulang' : ' · Dilewati') +
                ' · ' +
                [...notes, error.message].join(' · '),
            );
            attempted = false;
          }
          if (item !== items[items.length - 1]) await pause(900);
        }
        message.textContent = report(
          done + ' draf terkonfirmasi dari ' + items.length + ' baris. Periksa hasil di iLogbook.',
        );
      } catch (error) {
        const detail = error instanceof DOMException ? 'Jendela formulir tidak dapat diakses.' : error.message;
        const report =
          done +
          ' dari ' +
          items.length +
          ' draf terkonfirmasi. Berhenti di baris ' +
          current +
          '. ' +
          detail +
          (attempted ? ' Periksa draf di iLogbook sebelum mengulang agar tidak ganda.' : '');
        message.textContent = [report, ...log].join('\n');
        if (!link && !dialog.open) alert(message.textContent);
      }
      if (link) return message.textContent;
      stop.textContent = 'Tutup';
      if (dialog.open)
        await new Promise((resolve) => {
          dialog.onclose = resolve;
        });
    } finally {
      dialog.remove();
    }
  }
})();
