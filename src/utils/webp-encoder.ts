import encode, { init } from '@jsquash/webp/encode.js';
import wasm from '@jsquash/webp/codec/enc/webp_enc.wasm?url';
import simdWasm from '@jsquash/webp/codec/enc/webp_enc_simd.wasm?url';

let ready: ReturnType<typeof init> | undefined;

export async function encodeWebp(pixels: ImageData, quality: number) {
  ready ??= init({ locateFile: (name: string) => name.includes('simd') ? simdWasm : wasm });
  await ready;
  return encode(pixels, { quality: Math.round(quality * 100) });
}
