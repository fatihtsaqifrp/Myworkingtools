import { randomBytes } from 'node:crypto';

const RESERVED_SLUGS = new Set([
  'api', 'assets', 'favicon', 'ilogbook-automation', 'index', 'manifest',
  'seasonal', 'templates', 'workbox',
]);

export function normalizeShortSlug(value) {
  if (typeof value !== 'string') throw new Error('Nama link harus berupa teks.');
  const slug = value.trim().toLowerCase();
  if (!slug) return '';
  if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(slug)) {
    throw new Error('Nama link harus 3–32 karakter: huruf, angka, tanda hubung, atau garis bawah.');
  }
  if (RESERVED_SLUGS.has(slug)) throw new Error('Nama link tersebut dipakai oleh halaman aplikasi.');
  return slug;
}

export function normalizeDestination(value) {
  if (typeof value !== 'string' || value.trim().length > 2048) {
    throw new Error('URL tujuan wajib diisi dan maksimal 2048 karakter.');
  }
  let destination;
  try { destination = new URL(value.trim()); }
  catch { throw new Error('Masukkan URL lengkap, termasuk https:// atau http://.'); }
  if (!['http:', 'https:'].includes(destination.protocol) || destination.username || destination.password) {
    throw new Error('URL tujuan harus memakai HTTP/HTTPS dan tidak boleh berisi kredensial.');
  }
  return destination.href;
}

export function generateShortSlug(existingSlugs) {
  let slug;
  do { slug = randomBytes(5).toString('hex').slice(0, 8); }
  while (existingSlugs.has(slug));
  return slug;
}
