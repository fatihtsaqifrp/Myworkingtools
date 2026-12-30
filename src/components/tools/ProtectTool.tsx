import { useState, useRef, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import { DropZone } from '../common/DropZone';
import { ResultCard } from '../common/ResultCard';
import type { ProcessResult } from '../../types';
import { formatBytes } from '../../utils/natural-sort';
import { pdfjsLib, renderPageToDataUrl } from '../../utils/pdfjs-config';
import { useToolFileHandoff } from '../common/ToolFileHandoff';
import { useLanguage } from '../../i18n/LanguageContext';
import { createPdfExampleFile } from '../../utils/pdf-example';
import { readPdfMetadata, sanitizePdfMetadata } from '../../utils/pdf-metadata.mjs';
import type { PdfMetadata } from '../../utils/pdf-metadata.mjs';

export function ProtectTool() {
  const { language } = useLanguage();
  const takeHandoff = useToolFileHandoff()?.take;
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'redact' | 'unlock' | 'metadata'>('redact');
  const [metadata, setMetadata] = useState<PdfMetadata | null>(null);

  // Redact state
  const [redactPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pagePreviewUrl, setPagePreviewUrl] = useState('');
  const [redactBoxes, setRedactBoxes] = useState<{ x: number; y: number; w: number; h: number }[]>([
    { x: 20, y: 30, w: 60, h: 8 },
  ]);

  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileBufferRef = useRef<ArrayBuffer | null>(null);

  const handleFileSelect = (selected: File) => {
    setError(null);
    setResult(null);
    setFile(selected);
  };

  useEffect(() => {
    setPagePreviewUrl('');
    if (!file) return;
    let active = true;
    let task: ReturnType<typeof pdfjsLib.getDocument> | undefined;
    const releasePreview = () => {
      const preview = task;
      task = undefined;
      return preview?.destroy().catch(() => undefined);
    };
    void (async () => {
      try {
        const buf = await file.arrayBuffer();
        if (!active) return;
        fileBufferRef.current = buf.slice(0);
        const info = await readPdfMetadata(buf);
        if (!active) return;
        setMetadata(info);
        task = pdfjsLib.getDocument({ data: buf });
        const doc = await task.promise;
        if (!active) return;
        setTotalPages(doc.numPages);
        const { dataUrl } = await renderPageToDataUrl(doc, 1, 1.2, 0.85);
        if (!active) return;
        setPagePreviewUrl(dataUrl);
      } catch {
        if (active) setError('Gagal membaca PDF');
      } finally {
        await releasePreview();
      }
    })();
    return () => {
      active = false;
      fileBufferRef.current = null;
      void releasePreview();
    };
  }, [file]);

  const loadExample = async () => {
    const example = await createPdfExampleFile('contoh-sensor.pdf', ['CONTOH: DATA RAHASIA']);
    const pdf = await PDFDocument.load(await example.arrayBuffer());
    pdf.getPages()[0].drawText('SECRET-SYNTHETIC-654321', { x: 48, y: 545, size: 16 });
    const bytes = await pdf.save();
    const fileBytes = new Uint8Array(bytes.length);
    fileBytes.set(bytes);
    setMode('redact');
    handleFileSelect(new File([fileBytes.buffer], example.name, { type: 'application/pdf' }));
  };

  useEffect(() => {
    const pendingFile = takeHandoff?.('protect');
    if (pendingFile) void handleFileSelect(pendingFile);
  }, [takeHandoff]);

  const handleExecute = async () => {
    if (!file || !fileBufferRef.current) return;
    setIsProcessing(true);
    setError(null);
    const startTime = Date.now();

    try {
      if (mode === 'metadata') {
        const pdfBytes = await sanitizePdfMetadata(fileBufferRef.current);
        const cleaned = await readPdfMetadata(pdfBytes);
        setMetadata(cleaned);
        const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
        const elapsed = (Date.now() - startTime) / 1000;
        setResult({ blob, fileName: `${file.name.replace(/\.pdf$/i, '')}_metadata_clean`, totalPages, originalSize: file.size, resultSize: blob.size, elapsedSeconds: elapsed, speedPagesPerSec: 0 });
      } else if (mode === 'redact') {
        const sourcePdf = await PDFDocument.load(fileBufferRef.current.slice(0), {
          ignoreEncryption: true,
        });
        const previewTask = pdfjsLib.getDocument({ data: fileBufferRef.current.slice(0) });
        try {
          const previewPdf = await previewTask.promise;
          if (redactPage < 1 || redactPage > sourcePdf.getPageCount()) {
            throw new Error('Halaman yang dipilih untuk disensor tidak tersedia.');
          }
          const outputPdf = await PDFDocument.create();
          for (let pageIndex = 0; pageIndex < sourcePdf.getPageCount(); pageIndex += 1) {
            if (pageIndex + 1 !== redactPage) {
              const [copiedPage] = await outputPdf.copyPages(sourcePdf, [pageIndex]);
              outputPdf.addPage(copiedPage);
              continue;
            }

            // Flatten the redacted page so sensitive text/content is not recoverable underneath a black overlay.
            const sourcePage = await previewPdf.getPage(redactPage);
            const baseViewport = sourcePage.getViewport({ scale: 1 });
            const renderScale = Math.min(2, 3000 / Math.max(baseViewport.width, baseViewport.height));
            const rendered = await renderPageToDataUrl(previewPdf, redactPage, renderScale, 1, 'blob', 'image/png');
            const bitmap = await createImageBitmap(rendered.blob);
            const canvas = document.createElement('canvas');
            canvas.width = rendered.width;
            canvas.height = rendered.height;
            try {
              const context = canvas.getContext('2d', { alpha: false });
              if (!context) throw new Error('Browser tidak menyediakan canvas untuk menyensor PDF.');
              context.drawImage(bitmap, 0, 0);
              context.fillStyle = '#000000';
              for (const box of redactBoxes) {
                context.fillRect(
                  (box.x / 100) * canvas.width,
                  (box.y / 100) * canvas.height,
                  (box.w / 100) * canvas.width,
                  (box.h / 100) * canvas.height,
                );
              }
              const flattenedBlob = await new Promise<Blob>((resolve, reject) => {
                canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Tidak bisa membuat halaman PDF yang disensor.')), 'image/png');
              });
              const flattenedImage = await outputPdf.embedPng(await flattenedBlob.arrayBuffer());
              const outputPage = outputPdf.addPage([rendered.width / renderScale, rendered.height / renderScale]);
              outputPage.drawImage(flattenedImage, {
                x: 0,
                y: 0,
                width: rendered.width / renderScale,
                height: rendered.height / renderScale,
              });
            } finally {
              bitmap.close();
              canvas.width = 0;
              canvas.height = 0;
            }
          }

          const pdfBytes = await outputPdf.save({ useObjectStreams: false });
          const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
          const elapsed = (Date.now() - startTime) / 1000;

          setResult({
            blob,
            fileName: `${file.name.replace(/\.pdf$/i, '')}_redacted`,
            totalPages: outputPdf.getPageCount(),
            originalSize: file.size,
            resultSize: blob.size,
            elapsedSeconds: elapsed,
            speedPagesPerSec: 0,
          });
        } finally {
          await previewTask.destroy();
        }
      } else {
        const pdfDoc = await PDFDocument.load(fileBufferRef.current.slice(0), {
          ignoreEncryption: true,
        });

        const pdfBytes = await pdfDoc.save({ useObjectStreams: false });
        const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
        const elapsed = (Date.now() - startTime) / 1000;

        setResult({
          blob,
          fileName: `${file.name.replace(/\.pdf$/i, '')}_unlocked`,
          totalPages: pdfDoc.getPageCount(),
          originalSize: file.size,
          resultSize: blob.size,
          elapsedSeconds: elapsed,
          speedPagesPerSec: 0,
        });
      }
      setFile(null);
      setIsProcessing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses keamanan dokumen');
      setIsProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900 sm:text-xl">
          Sensor (Redact) & Buka Proteksi PDF
        </h2>
        <p className="text-xs text-gray-500">
          {language === 'id'
            ? 'Tutup informasi sensitif pada halaman pertama PDF, atau simpan ulang PDF tanpa batasan proteksi. Pemrosesan dilakukan di browser.'
            : 'Cover sensitive information on the first PDF page, or save a PDF copy without protection restrictions. Processing happens in your browser.'}
        </p>
        <div className="mt-2 space-y-1 text-xs text-gray-600">
          <p>{language === 'id' ? 'Cara pakai: 1. Pilih PDF atau coba contoh. 2. Atur kotak pada pratinjau halaman pertama. 3. Terapkan sensor, lalu buka ulang hasilnya.' : 'How to use: 1. Choose a PDF or try the example. 2. Position the box on the first-page preview. 3. Apply redaction, then reopen the result.'}</p>
          <p>{language === 'id' ? 'Penting: hanya halaman pertama yang disensor. Halaman lain tetap utuh. Halaman yang disensor diratakan menjadi gambar, sehingga teksnya tidak dapat dicari atau disalin.' : 'Important: only the first page is redacted. Other pages stay unchanged. The redacted page is flattened into an image, so its text cannot be searched or copied.'}</p>
          <button type="button" onClick={() => void loadExample()} className="font-semibold text-blue-700 underline">{language === 'id' ? 'Coba dengan contoh' : 'Try an example'}</button>
        </div>
      </div>

      {!file && !result && (
        <DropZone
          multiple={false}
          allowFolder={false}
          onFilesSelected={(files) => {
            if (files[0]) handleFileSelect(files[0]);
          }}
          title="Pilih dokumen PDF"
          subtitle="Tutup area sensitif atau simpan ulang PDF tanpa proteksi"
        />
      )}

      {file && !result && !isProcessing && (
        <div className="space-y-5 rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <p className="text-xs font-bold text-gray-900 truncate max-w-sm">
                {file.name}
              </p>
              <p className="text-[11px] text-gray-400">{formatBytes(file.size)}</p>
            </div>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="text-xs text-red-600 hover:underline"
            >
              Ganti File
            </button>
          </div>

          {/* Submode Switcher */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              { id: 'redact', title: 'Sensor Area Tertentu (Kotak Hitam)' },
              { id: 'unlock', title: 'Buka Proteksi / Salin Bersih' },
              { id: 'metadata', title: language === 'id' ? 'Lihat & Hapus Metadata' : 'View & Remove Metadata' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id as any)}
                className={`rounded-lg border p-2.5 text-xs font-semibold transition ${
                  mode === m.id
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {m.title}
              </button>
            ))}
          </div>

          {/* Redaction Controls */}
          {mode === 'redact' && (
            <div className="space-y-3 rounded-lg bg-gray-50 p-4">
              <h4 className="text-xs font-semibold text-gray-800">
                Atur Kotak Sensor (Halaman 1 dari {totalPages})
              </h4>
              <p className="text-[11px] leading-relaxed text-gray-600">
                {language === 'id'
                  ? 'Halaman ini diratakan menjadi gambar agar isi yang disensor tidak bisa dipulihkan dari balik kotak. Teks pada halaman ini tidak lagi bisa dicari atau disalin. Pastikan kotak menutup semua informasi sensitif.'
                  : 'This page is flattened into an image so redacted content cannot be recovered from underneath the box. Text on this page will no longer be searchable or selectable. Make sure the box covers all sensitive information.'}
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] text-gray-600">
                    Posisi Vertikal Kotak: {redactBoxes[0]?.y}%
                  </label>
                  <input
                    type="range"
                    min="5"
                    max="90"
                    value={redactBoxes[0]?.y || 30}
                    onChange={(e) =>
                      setRedactBoxes([
                        { ...redactBoxes[0], y: parseInt(e.target.value, 10) },
                      ])
                    }
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-gray-600">
                    Tinggi Kotak Sensor: {redactBoxes[0]?.h}%
                  </label>
                  <input
                    type="range"
                    min="3"
                    max="30"
                    value={redactBoxes[0]?.h || 8}
                    onChange={(e) =>
                      setRedactBoxes([
                        { ...redactBoxes[0], h: parseInt(e.target.value, 10) },
                      ])
                    }
                    className="w-full accent-blue-600"
                  />
                </div>
              </div>

              {pagePreviewUrl && (
                <div className="relative mx-auto flex max-h-60 w-full items-center justify-center overflow-hidden rounded bg-gray-200 p-2">
                  <div className="relative inline-block border border-gray-300 bg-white">
                    <img
                      src={pagePreviewUrl}
                      alt="Pratinjau Sensor"
                      className="max-h-52 w-auto object-contain"
                    />
                    {redactBoxes.map((b, i) => (
                      <div
                        key={i}
                        className="absolute bg-black pointer-events-none"
                        style={{
                          left: `${b.x}%`,
                          top: `${b.y}%`,
                          width: `${b.w}%`,
                          height: `${b.h}%`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === 'unlock' && (
            <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
              Menghasilkan salinan PDF baru yang bebas dari pembatasan cetak atau sunting.
            </div>
          )}

          {mode === 'metadata' && metadata && (
            <div className="space-y-3 rounded-lg bg-gray-50 p-4 text-xs text-gray-700">
              <h4 className="font-semibold text-gray-900">{language === 'id' ? 'Metadata sebelum / sesudah' : 'Metadata before / after'}</h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(metadata).map(([key, value]) => (
                  <div key={key} className="rounded border border-gray-200 bg-white p-2">
                    <span className="font-semibold">{key}: </span>{String(value || (language === 'id' ? 'kosong' : 'empty'))}
                  </div>
                ))}
              </div>
              <p>{language === 'id' ? 'PDF bertanda tangan digital dapat kehilangan keabsahan setelah disimpan ulang. Metadata di lampiran tertanam dan data privat nonstandar mungkin tidak tercakup.' : 'Saving a digitally signed PDF may invalidate its signature. Metadata in embedded attachments and nonstandard private data may not be covered.'}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleExecute}
            className="w-full rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700 active:bg-blue-800"
          >
            {mode === 'redact' ? 'Terapkan Sensor & Simpan PDF' : mode === 'metadata' ? (language === 'id' ? 'Hapus Metadata & Simpan PDF' : 'Remove Metadata & Save PDF') : 'Buka Proteksi Dokumen'}
          </button>
        </div>
      )}

      {isProcessing && (
        <div className="rounded-lg border border-gray-200 bg-white p-6 text-center text-xs text-gray-600">
          Sedang memproses...
        </div>
      )}

      {result && (
        <ResultCard
          result={result}
          onDownload={(customName) => {
            const url = URL.createObjectURL(result.blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${customName || result.fileName}.pdf`;
            a.click();
          }}
          onReset={() => {
            setResult(null);
            setFile(null);
          }}
          title={mode === 'redact' ? 'Sensor Dokumen Selesai' : mode === 'metadata' ? (language === 'id' ? 'Metadata PDF Dihapus' : 'PDF Metadata Removed') : 'Dokumen Berhasil Dibuka'}
        />
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          Gagal: {error}
        </div>
      )}
    </div>
  );
}
