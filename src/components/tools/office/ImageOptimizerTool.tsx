import { useState } from 'react';
import { OfficeToolFrame } from './OfficeToolFrame';
import { NumericInput } from '../../common/NumericInput';
import { useOfficeWorker } from './useOfficeWorker';
import { useLanguage } from '../../../i18n/LanguageContext';

export function ImageOptimizerTool() {
  const { language } = useLanguage();
  const [files, setFiles] = useState<File[]>([]);
  const [maxDimension, setMaxDimension] = useState(2000);
  const [quality, setQuality] = useState(0.82);
  const [watermarkText, setWatermarkText] = useState('');
  const [watermarkLogo, setWatermarkLogo] = useState<File | null>(null);
  const { status, run, stop } = useOfficeWorker();

  const optimize = () => {
    if (!files.length) return;
    const settings = { files, maxDimension, quality, watermarkText, watermarkLogo };
    run(
      () => new Worker(new URL('../../../workers/image-optimizer.worker.ts', import.meta.url), { type: 'module' }),
      settings,
      [],
      {
        manualDownload: window.matchMedia('(any-pointer: coarse)').matches,
        fallback: async (progress, signal) => {
          const { optimizeImages } = await import('../../../utils/optimize-images');
          return optimizeImages(settings, progress, signal);
        },
      },
    );
  };

  const loadExample = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 420;
    const context = canvas.getContext('2d');
    if (!context) return;
    const gradient = context.createLinearGradient(0, 0, 640, 420);
    gradient.addColorStop(0, '#dbeafe');
    gradient.addColorStop(1, '#60a5fa');
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#1e3a8a';
    context.font = 'bold 32px sans-serif';
    context.fillText('Synthetic example', 36, 72);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) return;
    setFiles([new File([blob], 'contoh-gambar.png', { type: 'image/png' })]);
    setMaxDimension(480);
  };

  return (
    <OfficeToolFrame
      title="Bulk Image Optimizer"
      description="Kompres banyak gambar dengan format asli, atur batas dimensi, dan tambahkan watermark teks atau logo."
      actionLabel="Kompres dan unduh gambar"
      status={status}
      onSubmit={optimize}
      onCancel={stop}
      imageResults
    >
      <div className="space-y-1 text-xs text-gray-600">
        <p>{language === 'id' ? 'Cara pakai: 1. Pilih gambar atau coba contoh. 2. Atur ukuran dan kualitas; watermark opsional. 3. Kompres, lalu unduh setiap hasil.' : 'How to use: 1. Choose images or try the example. 2. Set size and quality; watermark is optional. 3. Optimize, then download each result.'}</p>
        <p>{language === 'id' ? 'Gambar contoh dibuat lokal di browser dan tidak diunggah. Hasil memakai format gambar yang sama.' : 'The sample image is created locally in your browser and is not uploaded. Output keeps the image format.'}</p>
        <button type="button" onClick={() => void loadExample()} className="font-semibold text-blue-700 underline">{language === 'id' ? 'Coba dengan contoh' : 'Try an example'}</button>
      </div>
      <label className="block space-y-2 text-sm font-medium text-gray-700">
        Pilih gambar
        <input required={!files.length} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple onChange={(event) => setFiles(Array.from(event.target.files ?? []))} className="block w-full min-w-0 rounded-xl border border-gray-200 p-3 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700" />
        <span className="text-xs font-normal text-gray-400">{files.length ? `${files.length} gambar dipilih` : 'Mendukung JPG, PNG, dan WebP. Format hasil mengikuti ekstensi file.'}</span>
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1.5 text-xs font-semibold text-gray-600">
          Sisi terpanjang (px)
          <NumericInput min={128} max={12000} step={1} value={maxDimension} onValueChange={setMaxDimension} className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 text-xs font-semibold text-gray-600">
          Kualitas {Math.round(quality * 100)}%
          <input type="range" min={0.4} max={1} step={0.02} value={quality} onChange={(event) => setQuality(Number(event.target.value))} className="w-full accent-blue-600" />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5 text-xs font-semibold text-gray-600">
          Watermark teks
          <input value={watermarkText} maxLength={120} onChange={(event) => setWatermarkText(event.target.value)} placeholder="Opsional" className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 text-xs font-semibold text-gray-600">
          Logo watermark
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setWatermarkLogo(event.target.files?.[0] ?? null)} className="block w-full rounded-lg border border-gray-200 p-2 text-xs font-normal" />
        </label>
      </div>
    </OfficeToolFrame>
  );
}
