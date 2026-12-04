import { FFmpeg } from '@ffmpeg/ffmpeg';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import classWorkerURL from '@ffmpeg/ffmpeg/worker?url';

self.onmessage = async (event: MessageEvent<{ video: Blob }>) => {
  const ffmpeg = new FFmpeg();
  try {
    const { video } = event.data;
    if (!video?.size) throw new Error('Grid video kosong. Coba buat ulang.');
    await ffmpeg.load({ coreURL, wasmURL, classWorkerURL });
    await ffmpeg.writeFile('photobox.webm', new Uint8Array(await video.arrayBuffer()));
    const exitCode = await ffmpeg.exec([
      '-i', 'photobox.webm',
      '-an',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '24',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      'photobox.mp4',
    ]);
    if (exitCode !== 0) throw new Error('Konversi MP4 gagal. Coba lagi atau gunakan browser lain.');
    const result = await ffmpeg.readFile('photobox.mp4');
    if (typeof result === 'string') throw new Error('FFmpeg menghasilkan file MP4 yang tidak valid.');
    const buffer = result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength);
    self.postMessage({ type: 'done', buffer }, { transfer: [buffer] });
  } catch (error) {
    self.postMessage({ type: 'error', error: error instanceof Error ? error.message : 'Grid video gagal dikonversi ke MP4.' });
  } finally {
    ffmpeg.terminate();
  }
};
