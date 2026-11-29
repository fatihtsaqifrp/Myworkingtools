import { useState } from 'react';
import { OfficeToolFrame } from './OfficeToolFrame';
import { NumericInput } from '../../common/NumericInput';
import { useOfficeWorker } from './useOfficeWorker';

export function ImageOptimizerTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [maxDimension, setMaxDimension] = useState(2000);
  const [quality, setQuality] = useState(0.82);
  const [watermarkText, setWatermarkText] = useState('');
  const [watermarkLogo, setWatermarkLogo] = useState<File | null>(null);
  const { status, run, stop } = useOfficeWorker();

  const optimize = () => {
    if (!files.length) return;
    run(
      () => new Worker(new URL('../../../workers/image-optimizer.worker.ts', import.meta.url), { type: 'module' }),
      { files, maxDimension, quality, watermarkText, watermarkLogo }
    );
  };

  return (
    <OfficeToolFrame
      title="Bulk Image Optimizer"
      description="Kompres banyak gambar dengan format asli, atur batas dimensi, dan tambahkan watermark teks atau logo."
      actionLabel="Kompres dan unduh gambar"
      status={status}
      onSubmit={optimize}
      onCancel={stop}
    >
      <label className="block space-y-2 text-sm font-medium text-gray-700">
        Pilih gambar
        <input required type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple onChange={(event) => setFiles(Array.from(event.target.files ?? []))} className="block w-full rounded-xl border border-gray-200 p-3 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700" />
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
