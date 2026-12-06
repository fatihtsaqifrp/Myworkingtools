import { useState } from 'react';
import { OfficeToolFrame } from './OfficeToolFrame';
import { useOfficeWorker } from './useOfficeWorker';
import { NumericInput } from '../../common/NumericInput';
import { useLanguage } from '../../../i18n/LanguageContext';

type MediaMode = 'compress' | 'trim' | 'audio';

export function MediaTool() {
  const { language } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<MediaMode>('compress');
  const [startSeconds, setStartSeconds] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(30);
  const { status, run, stop } = useOfficeWorker();

  const process = () => {
    if (!file) return;
    run(
      () => new Worker(new URL('../../../workers/media.worker.ts', import.meta.url), { type: 'module' }),
      { file, mode, startSeconds, durationSeconds }
    );
  };

  return (
    <OfficeToolFrame
      title="Audio & Video Compressor"
      description="Kompres video ke MP4, potong klip berdasarkan waktu, atau ekstrak audio MP3. FFmpeg WebAssembly dimuat hanya saat alat ini dijalankan."
      actionLabel={mode === 'audio' ? 'Ekstrak MP3' : mode === 'trim' ? 'Potong video' : 'Kompres video'}
      status={status}
      onSubmit={process}
      onCancel={stop}
    >
      <div className="space-y-1 text-xs leading-5 text-gray-600">
        <p>{language === 'id' ? 'Cara pakai: 1. Pilih file audio/video (maks. 250 MB). 2. Pilih kompres, potong klip, atau ekstrak MP3. 3. Tunggu proses selesai, lalu unduh hasil.' : 'How to use: 1. Choose an audio/video file (up to 250 MB). 2. Choose compress, trim, or extract MP3. 3. Wait for processing, then download the result.'}</p>
        <p>{language === 'id' ? 'File diproses lokal di browser dan menggunakan memori perangkat. File besar bisa memerlukan waktu lama; tombol Batalkan menghentikan proses.' : 'Files are processed locally in your browser and use device memory. Large files may take time; Cancel stops processing.'}</p>
      </div>
      <label className="block space-y-2 text-sm font-medium text-gray-700">
        Pilih audio atau video
        <input required type="file" accept="video/*,audio/*,.mp4,.mov,.webm,.mkv,.mp3,.wav,.m4a" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="block w-full rounded-xl border border-gray-200 p-3 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700" />
        <span className="text-xs font-normal text-gray-400">
          File media disimpan seluruhnya di memori tab. File besar memerlukan RAM dan waktu lebih banyak.
        </span>
      </label>

      <label className="block space-y-1.5 text-xs font-semibold text-gray-600">
        Aksi
        <select value={mode} onChange={(event) => setMode(event.target.value as MediaMode)} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800">
          <option value="compress">Kompres ke MP4 (H.264)</option>
          <option value="trim">Potong klip ke MP4</option>
          <option value="audio">Ekstrak audio ke MP3</option>
        </select>
      </label>

      {mode === 'trim' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-semibold text-gray-600">
            Mulai (detik)
            <NumericInput min={0} step={0.1} value={startSeconds} onValueChange={setStartSeconds} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-normal" />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-gray-600">
            Durasi potongan (detik)
            <NumericInput min={0.1} step={0.1} value={durationSeconds} onValueChange={(value) => setDurationSeconds(Math.max(0.1, value))} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-normal" />
          </label>
        </div>
      )}
    </OfficeToolFrame>
  );
}
