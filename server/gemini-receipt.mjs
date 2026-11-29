const MODEL = 'gemini-3.5-flash';
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MIME_BY_EXTENSION = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.heic': 'image/heic', '.heif': 'image/heif', '.pdf': 'application/pdf',
};
const RECEIPT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    merchantName: { type: 'STRING' },
    currency: { type: 'STRING' },
    items: {
      type: 'ARRAY', items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          quantity: { type: 'STRING' },
          amount: { type: 'NUMBER' },
        },
        required: ['name', 'quantity', 'amount'],
      },
    },
    subtotal: { type: 'NUMBER' },
    taxesIncludedInSubtotal: { type: 'BOOLEAN' },
    taxes: {
      type: 'ARRAY', items: {
        type: 'OBJECT',
        properties: { name: { type: 'STRING' }, amount: { type: 'NUMBER' } },
        required: ['name', 'amount'],
      },
    },
    serviceCharge: { type: 'NUMBER' },
    tip: { type: 'NUMBER' },
    discount: { type: 'NUMBER' },
    total: { type: 'NUMBER' },
    notes: { type: 'STRING' },
  },
  required: ['merchantName', 'currency', 'items', 'subtotal', 'taxesIncludedInSubtotal', 'taxes', 'serviceCharge', 'tip', 'discount', 'total', 'notes'],
};

function failure(status, error) {
  return { status, body: { error } };
}

function safeText(value, maxLength = 120) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function safeAmount(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount) : 0;
}

export async function parseReceiptWithGemini(file, apiKey) {
  if (!apiKey) return failure(503, 'Gemini belum dikonfigurasi. Admin perlu mengatur GEMINI_API_KEY di server.');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function' || !file.size) {
    return failure(400, 'Pilih foto atau PDF bon terlebih dahulu.');
  }
  if (file.size > MAX_FILE_BYTES) return failure(413, 'Ukuran bon maksimal 4 MB.');

  const extension = `.${String(file.name || '').split('.').pop()?.toLowerCase()}`;
  const mimeType = file.type || MIME_BY_EXTENSION[extension];
  if (!mimeType || !Object.values(MIME_BY_EXTENSION).includes(mimeType) || MIME_BY_EXTENSION[extension] !== mimeType) {
    return failure(415, 'Format tidak didukung. Gunakan JPG, PNG, WEBP, HEIC, atau PDF.');
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const prompt = [
    'Baca foto/PDF struk belanja atau restoran ini. Kembalikan hanya data sesuai JSON schema.',
    'Tujuan: split bill yang akurat. Ambil tiap barang sebagai satu item; pertahankan nama barang dan jumlah/satuan yang terlihat.',
    'amount adalah total baris barang, bukan harga satuan jika subtotal baris tersedia. Untuk pola qty × harga, gunakan jumlah baris tercetak; kalikan hanya jika jumlah numerik dan itu jelas harga satuan.',
    'Pisahkan subtotal, tiap pajak (termasuk PPN), service charge, tip, diskon, dan total ke kolomnya sendiri. Tandai taxesIncludedInSubtotal=true hanya jika struk menyatakan pajak sudah termasuk harga/subtotal; jika tidak jelas, false. Nilai uang berupa angka dalam satuan mata uang bon, tanpa simbol atau pemisah ribuan.',
    'JANGAN jadikan subtotal, total, PPN/pajak, biaya, pembayaran, kartu, kembalian, saldo, sisa limit, cicilan, atau riwayat pembayaran sebagai item barang.',
    'Jangan mengarang angka. Jika suatu nilai tidak tercetak atau tidak terbaca dengan yakin, gunakan 0. Gunakan nama mata uang ISO, misalnya IDR, jika dapat dikenali; jika tidak, gunakan UNKNOWN.',
    'Jika struk memiliki tulisan atau angka yang samar, jelaskan singkat di notes agar pengguna memeriksanya. Jangan mengembalikan data kartu atau informasi pribadi lain yang tidak diperlukan untuk hitungan.',
  ].join('\n');

  let upstream;
  try {
    upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType, data: bytes.toString('base64') } }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: RECEIPT_SCHEMA, temperature: 0.1, maxOutputTokens: 4096 },
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (error) {
    const timeout = error instanceof Error && error.name === 'TimeoutError';
    return failure(timeout ? 504 : 502, timeout ? 'Gemini terlalu lama membaca bon. Coba lagi dengan foto yang lebih jelas.' : 'Tidak dapat menghubungi Gemini. Periksa koneksi lalu coba lagi.');
  }

  let result;
  try { result = await upstream.json(); }
  catch { return failure(502, 'Gemini mengirim respons yang tidak valid.'); }
  if (!upstream.ok) {
    if (upstream.status === 429) return failure(429, 'Kuota gratis Gemini sedang habis atau terlalu banyak permintaan. Coba lagi nanti.');
    if ([400, 403, 404].includes(upstream.status)) return failure(502, 'Gemini menolak permintaan. Periksa konfigurasi key, akses model, dan format bon.');
    return failure(502, 'Gemini gagal membaca bon. Coba unggah gambar yang lebih jelas.');
  }

  const responseText = result?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('').trim();
  if (!responseText) return failure(422, 'Tidak ada hasil yang bisa dibaca dari bon ini.');
  let parsed;
  try { parsed = JSON.parse(responseText); }
  catch { return failure(502, 'Hasil Gemini belum berbentuk data yang valid. Silakan coba sekali lagi.'); }

  const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 100).map((item) => ({
    name: safeText(item?.name, 100),
    quantity: safeText(item?.quantity, 40),
    amount: safeAmount(item?.amount),
  })).filter((item) => item.name && item.amount > 0) : [];
  const taxes = Array.isArray(parsed.taxes) ? parsed.taxes.slice(0, 12).map((tax) => ({
    name: safeText(tax?.name, 40), amount: safeAmount(tax?.amount),
  })).filter((tax) => tax.amount > 0) : [];
  if (!items.length) return failure(422, 'Gemini belum menemukan item dengan harga yang cukup jelas. Coba foto lebih dekat atau masukkan item manual.');

  const itemsTotal = items.reduce((sum, item) => sum + item.amount, 0);
  return {
    status: 200,
    body: {
      merchantName: safeText(parsed.merchantName, 100),
      currency: safeText(parsed.currency, 12).toUpperCase() || 'UNKNOWN',
      items,
      subtotal: safeAmount(parsed.subtotal) || itemsTotal,
      taxesIncludedInSubtotal: parsed.taxesIncludedInSubtotal === true,
      taxes,
      serviceCharge: safeAmount(parsed.serviceCharge),
      tip: safeAmount(parsed.tip),
      discount: safeAmount(parsed.discount),
      total: safeAmount(parsed.total),
      notes: safeText(parsed.notes, 240),
      model: MODEL,
    },
  };
}
