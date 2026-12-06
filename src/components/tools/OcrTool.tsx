import { useEffect, useRef, useState } from 'react';
import { DropZone } from '../common/DropZone';
import { formatBytes, formatDuration } from '../../utils/natural-sort';
import { takePendingToolFile } from '../../utils/pending-tool-files';
import { useLanguage } from '../../i18n/LanguageContext';

const OCR_FUNCTION_URL = '/api/ocr';
const MAX_FILE_SIZE = 1024 * 1024;
const ACCEPTED_FILES = '.pdf,.png,.jpg,.jpeg,.gif,.tif,.tiff,.bmp,application/pdf,image/png,image/jpeg,image/gif,image/tiff,image/bmp';

interface OcrResponse {
  text?: unknown;
  error?: unknown;
  processingTimeMs?: unknown;
}

export function OcrTool() {
  const { language } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [copied, setCopied] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number | null>(null);
  const [apiProcessingMs, setApiProcessingMs] = useState<number | null>(null);
  const [consentToSend, setConsentToSend] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const loadExample = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 240;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#111827';
    context.font = 'bold 32px sans-serif';
    context.fillText('SAMPLE RECEIPT', 32, 70);
    context.font = '24px sans-serif';
    context.fillText('Coffee  2 x 3.00', 32, 120);
    context.fillText('TOTAL  6.00', 32, 175);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) return;
    setFile(new File([blob], 'contoh-struk.png', { type: 'image/png' }));
    setConsentToSend(false);
    setExtractedText('');
    setError(null);
  };

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  useEffect(() => {
    const pendingFile = takePendingToolFile('ocr');
    if (!pendingFile) return;
    setFile(pendingFile);
    setExtractedText('');
    setError(null);
  }, []);

  useEffect(() => {
    if (file || isProcessing) return;

    const handlePaste = (event: ClipboardEvent) => {
      const image = Array.from(event.clipboardData?.items ?? [])
        .find((item) => item.type.startsWith('image/'))
        ?.getAsFile();
      if (!image) return;

      const extension = image.type === 'image/jpeg' ? 'jpg' : image.type.split('/')[1] || 'png';
      setFile(new File([image], `screenshot.${extension}`, { type: image.type }));
      setExtractedText('');
      setError(null);
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [file, isProcessing]);

  const handleStartOcr = async () => {
    if (!file || !consentToSend) return;
    if (file.size > MAX_FILE_SIZE) {
      setError('Paket gratis OCR.space membatasi ukuran file hingga 1 MB.');
      return;
    }

    setIsProcessing(true);
    setExtractedText('');
    setError(null);
    setElapsedSeconds(null);
    setApiProcessingMs(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const startTime = performance.now();

    try {
      const formData = new FormData();
      formData.append('file', file, file.name);
      const response = await fetch(OCR_FUNCTION_URL, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      let result: OcrResponse;
      try {
        result = await response.json() as OcrResponse;
      } catch {
        throw new Error('Layanan OCR tidak tersedia. Pastikan server aplikasi berjalan.');
      }

      if (!response.ok) {
        throw new Error(typeof result.error === 'string'
          ? result.error
          : `Layanan OCR gagal memproses file (HTTP ${response.status}).`);
      }

      if (typeof result.text !== 'string' || !result.text.trim()) {
        throw new Error('Tidak ada teks yang berhasil dibaca dari file ini.');
      }

      setExtractedText(result.text.trim());
      setElapsedSeconds((performance.now() - startTime) / 1000);
      const processingTime = Number(result.processingTimeMs);
      if (Number.isFinite(processingTime)) setApiProcessingMs(processingTime);
    } catch (requestError) {
      if (requestError instanceof Error && requestError.name === 'AbortError') return;
      setError(requestError instanceof TypeError
        ? 'Tidak dapat menghubungi layanan OCR. Periksa koneksi lalu coba lagi.'
        : requestError instanceof Error
          ? requestError.message
          : 'Gagal memproses OCR. Coba lagi.');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsProcessing(false);
      }
    }
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsProcessing(false);
  };

  const handleCopy = async () => {
    if (!extractedText) return;
    try {
      await navigator.clipboard.writeText(extractedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Tidak dapat menyalin teks. Periksa izin clipboard browser.');
    }
  };

  const handleDownloadTxt = () => {
    if (!extractedText) return;
    const blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file?.name.replace(/\.[^.]+$/, '') || 'hasil_ocr'}_ocr.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900 sm:text-xl">{language === 'id' ? 'Ekstrak Teks (OCR)' : 'Extract Text (OCR)'}</h2>
        <p className="text-xs text-gray-500">
          {language === 'id' ? 'Baca teks dari gambar atau PDF scan menggunakan OCR.space Engine 3.' : 'Read text from an image or scanned PDF using OCR.space Engine 3.'}
        </p>
        <div className="mt-2 space-y-1 text-xs text-gray-600">
          <p>{language === 'id' ? 'Cara pakai: 1. Pilih gambar/PDF atau coba contoh. 2. Setujui pengiriman setelah memastikan file aman dibagikan. 3. Mulai OCR, lalu salin atau unduh teks.' : 'How to use: 1. Choose an image/PDF or try the example. 2. Consent to sending it after checking it is safe to share. 3. Run OCR, then copy or download the text.'}</p>
          <p>{language === 'id' ? 'Contoh dibuat di browser. Saat diproses, file tetap dikirim ke layanan OCR.space; gunakan data sintetis saja.' : 'The example is created in your browser. When processed, it is still sent to OCR.space; use synthetic data only.'}</p>
          <button type="button" onClick={() => void loadExample()} className="font-semibold text-blue-700 underline">{language === 'id' ? 'Coba dengan contoh' : 'Try an example'}</button>
        </div>
      </div>

      {!file && (
        <DropZone
          multiple={false}
          allowFolder={false}
          accept={ACCEPTED_FILES}
          fileSizeLabel="1 MB (PDF maks. 3 halaman)"
          onFilesSelected={(files) => {
            if (files[0]) {
              setFile(files[0]);
              setConsentToSend(false);
              setExtractedText('');
              setError(null);
            }
          }}
          title="Pilih PDF atau gambar untuk OCR"
          subtitle="Seret file ke sini, atau tempel screenshot dari clipboard (Cmd/Ctrl+V)"
        />
      )}

      {file && !isProcessing && !extractedText && (
        <div className="space-y-5 rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <p className="text-xs font-bold text-gray-900">{file.name}</p>
              <p className="text-[11px] text-gray-400">{formatBytes(file.size)}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setConsentToSend(false);
                setError(null);
              }}
              className="text-xs text-red-600 hover:underline"
            >
              Ganti File
            </button>
          </div>

          <p className="text-[11px] text-amber-800">
            {language === 'id' ? 'File dikirim ke server lalu diteruskan ke OCR.space. Jangan proses dokumen rahasia. Maksimal 1 MB per file dan PDF 3 halaman.' : 'The file is sent to the server and forwarded to OCR.space. Do not process confidential documents. Maximum 1 MB per file and 3 PDF pages.'}
          </p>

          <label className="flex items-start gap-2 text-xs text-gray-700">
            <input type="checkbox" checked={consentToSend} onChange={(event) => setConsentToSend(event.target.checked)} className="mt-0.5" />
            <span>{language === 'id' ? 'Saya setuju mengirim file ini ke OCR.space untuk dibaca. Saya sudah memastikan file tidak berisi data rahasia atau informasi pribadi yang tidak perlu.' : 'I agree to send this file to OCR.space for reading. I have checked that it contains no confidential data or unnecessary personal information.'}</span>
          </label>

          <button
            type="button"
            onClick={handleStartOcr}
            disabled={!consentToSend}
            className="w-full rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700 active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mulai OCR dengan OCR.space
          </button>
        </div>
      )}

      {isProcessing && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
          <div className="flex items-center gap-3" role="status">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <div>
              <p className="text-xs font-semibold text-blue-900">OCR.space sedang membaca file...</p>
              <p className="text-[11px] text-blue-700">Waktu proses tergantung ukuran file dan antrean layanan.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            Batalkan
          </button>
        </div>
      )}

      {extractedText && (
        <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
            <h3 className="text-xs font-bold text-gray-900">Teks Hasil Ekstraksi:</h3>
            <div className="flex items-center gap-2">
              {elapsedSeconds !== null && (
                <span className="text-[11px] text-gray-400">
                  Waktu: {formatDuration(elapsedSeconds)}
                  {apiProcessingMs !== null && ` (server ${formatDuration(apiProcessingMs / 1000)})`}
                </span>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="rounded border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                {copied ? 'Tersalin' : 'Salin Teks'}
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
              >
                Unduh .TXT
              </button>
            </div>
          </div>

          <textarea
            readOnly
            value={extractedText}
            rows={12}
            className="w-full rounded-md border border-gray-200 bg-gray-50 p-3 font-mono text-xs text-gray-800 focus:outline-none"
          />

          <button
            type="button"
            onClick={() => {
              setExtractedText('');
              setFile(null);
              setError(null);
              setApiProcessingMs(null);
            }}
            className="text-xs text-gray-500 hover:underline"
          >
            ← Pindai Dokumen Lain
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          Gagal: {error}
        </div>
      )}
    </div>
  );
}
