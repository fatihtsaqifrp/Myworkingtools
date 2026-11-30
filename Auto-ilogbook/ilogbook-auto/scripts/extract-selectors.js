/**
 * CARA PAKAI:
 * 1. Buka halaman iLogbook yang ingin di-inspect di browser (misal halaman login, atau form Tambah UKP)
 * 2. Tekan F12 → buka tab Console
 * 3. Copy-paste SELURUH isi file ini ke console, lalu tekan Enter
 * 4. Hasilnya akan muncul di console — copy outputnya
 * 5. Kirim hasilnya ke saya (paste di chat) agar saya bisa update selectors.json
 */

(function extractSelectors() {
  const result = {
    url: window.location.href,
    title: document.title,
    forms: [],
    inputs: [],
    selects: [],
    textareas: [],
    buttons: [],
    captcha: [],
    links: [],
  };

  // Forms
  document.querySelectorAll('form').forEach((form, i) => {
    result.forms.push({
      index: i,
      id: form.id || null,
      name: form.name || null,
      action: form.action || null,
      method: form.method || null,
      class: form.className || null,
    });
  });

  // Inputs
  document.querySelectorAll('input').forEach((el) => {
    result.inputs.push({
      type: el.type,
      name: el.name || null,
      id: el.id || null,
      placeholder: el.placeholder || null,
      class: el.className || null,
      value: el.type === 'hidden' ? el.value : null,
      'aria-label': el.getAttribute('aria-label') || null,
      required: el.required,
      // parent label
      label: el.closest('label')?.textContent?.trim()?.slice(0, 80) || null,
      // preceding label
      prevLabel: el.previousElementSibling?.tagName === 'LABEL'
        ? el.previousElementSibling.textContent.trim().slice(0, 80)
        : null,
    });
  });

  // Selects
  document.querySelectorAll('select').forEach((el) => {
    const options = Array.from(el.options).map(o => ({
      value: o.value,
      text: o.textContent.trim(),
      selected: o.selected,
    }));
    result.selects.push({
      name: el.name || null,
      id: el.id || null,
      class: el.className || null,
      'aria-label': el.getAttribute('aria-label') || null,
      required: el.required,
      optionCount: options.length,
      options: options.slice(0, 20), // first 20
      label: el.closest('label')?.textContent?.trim()?.slice(0, 80) || null,
    });
  });

  // Textareas
  document.querySelectorAll('textarea').forEach((el) => {
    result.textareas.push({
      name: el.name || null,
      id: el.id || null,
      placeholder: el.placeholder || null,
      class: el.className || null,
      'aria-label': el.getAttribute('aria-label') || null,
      required: el.required,
      label: el.closest('label')?.textContent?.trim()?.slice(0, 80) || null,
    });
  });

  // Buttons
  document.querySelectorAll('button, input[type="submit"], input[type="button"]').forEach((el) => {
    result.buttons.push({
      tag: el.tagName.toLowerCase(),
      type: el.type || null,
      text: el.textContent?.trim()?.slice(0, 80) || null,
      id: el.id || null,
      class: el.className || null,
      name: el.name || null,
    });
  });

  // Captcha elements
  document.querySelectorAll('img[src*="captcha" i], img[alt*="captcha" i], canvas, iframe[src*="captcha" i], iframe[src*="recaptcha" i]').forEach((el) => {
    result.captcha.push({
      tag: el.tagName.toLowerCase(),
      id: el.id || null,
      class: el.className || null,
      src: el.src || null,
      alt: el.alt || null,
      width: el.width,
      height: el.height,
    });
  });

  // Navigation links (sidebar/menu)
  document.querySelectorAll('a[href]').forEach((el) => {
    const href = el.getAttribute('href');
    if (href && !href.startsWith('javascript') && !href.startsWith('#')) {
      result.links.push({
        text: el.textContent?.trim()?.slice(0, 80) || null,
        href: href,
        class: el.className?.slice(0, 100) || null,
      });
    }
  });

  // Output
  const output = JSON.stringify(result, null, 2);
  console.log('=== SELECTOR EXTRACTION RESULT ===');
  console.log(output);
  console.log('=== END ===');

  // Also copy to clipboard if possible
  try {
    copy(output);
    console.log('\n✅ Hasil sudah di-copy ke clipboard! Paste di chat.');
  } catch (e) {
    console.log('\n⚠️ Tidak bisa auto-copy. Klik kanan output di atas → Copy string contents, lalu paste di chat.');
  }

  return result;
})();
