export type ClipContent = { kind: 'text' | 'image'; value: string };
const encoder = new TextEncoder();

function encode(bytes: Uint8Array) {
  // Small chunks keep large images below the argument-count limit.
  let binary = '';
  for (let start = 0; start < bytes.length; start += 8192) binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function decode(value: string) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}

export function createClipKey() {
  return encode(crypto.getRandomValues(new Uint8Array(32)));
}

export async function importClipKey(secret: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(secret)) throw new Error('pairing');
  const bytes = decode(secret);
  if (encode(bytes) !== secret) throw new Error('pairing');
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const proof = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode('fwt-clipboard-join-v1:' + secret))));
  return { key, proof };
}

export async function sealClip(key: CryptoKey, code: string, content: ClipContent) {
  const body = encoder.encode(JSON.stringify(content));
  if (body.byteLength > 385_000) throw new Error('size');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(code) }, key, body);
  return { iv: encode(iv), ciphertext: encode(new Uint8Array(ciphertext)) };
}

export async function openClip(key: CryptoKey, code: string, { iv, ciphertext }: Record<string, unknown>): Promise<ClipContent | null> {
  try {
    if (typeof iv !== 'string' || iv.length !== 16 || typeof ciphertext !== 'string' || ciphertext.length > 515_000) return null;
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(iv), additionalData: encoder.encode(code) }, key, decode(ciphertext));
    const item = JSON.parse(new TextDecoder().decode(plain));
    if (typeof item?.value !== 'string') return null;
    if (item.kind === 'text') return { kind: 'text', value: item.value };
    if (item.kind === 'image' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(item.value)) return { kind: 'image', value: item.value };
  } catch { /* Invalid envelopes and unauthenticated ciphertext are discarded. */ }
  return null;
}

export async function compressClipImage(file: File): Promise<ClipContent> {
  if (!file.type.startsWith('image/') || file.size > 25 * 1024 * 1024) throw new Error('image');
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('image');
    let scale = Math.min(1, 1280 / Math.max(image.width, image.height));
    for (let attempt = 0; attempt < 8; attempt++) {
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const value = canvas.toDataURL('image/jpeg', attempt === 0 ? .85 : .72);
      // A single Base64 layer inside the payload leaves enough space for encrypted Base64.
      if (value.length * .75 < 350_000 && value.length < 384_000) return { kind: 'image', value };
      scale *= .75;
    }
    throw new Error('size');
  } finally {
    image.close();
  }
}
