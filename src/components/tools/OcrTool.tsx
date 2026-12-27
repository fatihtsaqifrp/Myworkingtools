import { scanPages } from '../../utils/scan-pages';
import { useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw, X } from 'lucide-react';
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
  const [engines, setEngines] = useState({ unlimited: false, space: true });
  const [scan, setScan] = useState(false);
  const provider = scan ? 'Baidu Unlimited-OCR' : 'OCR.space';
  useEffect(() => {
    const controller = new AbortController();
    fetch(OCR_FUNCTION_URL + '?engine=capabilities', { signal: controller.signal })
      .then(response => response.json())
      .then(data => {
        if (data.unlimited !== true || controller.signal.aborted) return;
        setEngines(data);
        if (!data.space) {
          setConsentToSend(false);
          setScan(true);
        }
      }).catch(() => {});
    return () => controller.abort();
  }, []);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState('');

  const abortControllerRef = useRef<AbortController | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!cameraOpen) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    setCameraError('');
    const openCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error(language === 'id' ? 'Browser tidak menyediakan kamera. Buka situs melalui HTTPS atau pilih foto dari perangkat.' : 'This browser does not provide camera access. Open the site over HTTPS or choose a photo from your device.');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: cameraFacing } }, audio: false });
      if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => undefined); }
    };
    void openCamera().catch((cause: unknown) => {
      if (cancelled) return;
      const errorName = cause instanceof DOMException ? cause.name : '';
      const message = errorName === 'NotAllowedError' || errorName === 'SecurityError'
        ? (language === 'id' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan situs, lalu coba lagi.' : 'Camera permission was denied. Allow camera access in site settings, then try again.')
        : errorName === 'NotFoundError'
          ? (language === 'id' ? 'Kamera tidak ditemukan di perangkat ini. Kamu masih bisa memilih gambar.' : 'No camera was found on this device. You can still choose an image.')
          : (language === 'id' ? 'Kamera tidak bisa dibuka. Pastikan tidak sedang dipakai aplikasi lain dan situs memakai HTTPS.' : 'Could not open the camera. Check that another app is not using it and that this site uses HTTPS.');
      setCameraError(message);
    });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraOpen, cameraFacing, language]);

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
    if (file.size > MAX_FILE_SIZE * (scan ? 4 : 1)) {
      setError(scan ? 'Batas file Unlimited-OCR di aplikasi ini 4 MB.' : 'Paket gratis OCR.space membatasi ukuran file hingga 1 MB.');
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
      const formData = scan ? await scanPages(file, controller.signal) : new FormData();
      if (!scan) formData.append('file', file, file.name);
      const response = await fetch(scan ? OCR_FUNCTION_URL + '?engine=unlimited' : OCR_FUNCTION_URL, {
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

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth) {
      setCameraError(language === 'id' ? 'Kamera sedang menyiapkan gambar. Coba lagi sebentar.' : 'The camera is still preparing the image. Try again in a moment.');
      return;
    }
    try {
      const scale = Math.min(1, 1800 / video.videoWidth, 1800 / video.videoHeight);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext('2d');
      if (!context) throw new Error(language === 'id' ? 'Tidak bisa menyiapkan gambar kamera.' : 'Could not prepare the camera image.');
      let quality = 0.9; let blob: Blob | null = null;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (blob && blob.size <= MAX_FILE_SIZE) break;
        if (quality > 0.6) quality -= 0.1;
        else { canvas.width = Math.round(canvas.width * 0.82); canvas.height = Math.round(canvas.height * 0.82); quality = 0.8; }
      }
      canvas.width = 0; canvas.height = 0;
      if (!blob || blob.size > MAX_FILE_SIZE) throw new Error(language === 'id' ? 'Ukuran hasil kamera masih lebih dari 1 MB. Coba ambil gambar lebih dekat atau gunakan pencahayaan yang baik.' : 'The camera image is still larger than 1 MB. Move closer or improve the lighting and try again.');
      const capturedFile = new File([blob], `kamera-ocr-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`, { type: 'image/jpeg' });
      setFile(capturedFile); setConsentToSend(false); setExtractedText(''); setError(null); setCameraOpen(false); setCameraError('');
    } catch (cause) {
      setCameraError(cause instanceof Error ? cause.message : (language === 'id' ? 'Gagal mengambil gambar. Coba lagi.' : 'Could not capture the image. Try again.'));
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

  const handleDownload = () => {
    if (!extractedText) return;
    const blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file?.name.replace(/\.[^.]+$/, '') || 'hasil_ocr'}_ocr.${scan ? 'md' : 'txt'}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900 sm:text-xl">{language === 'id' ? 'Ekstrak Teks (OCR)' : 'Extract Text (OCR)'}</h2>
        <p className="text-xs text-gray-500">
          {language === 'id' ? 'Baca teks dari gambar atau PDF scan.' : 'Read text from an image or scanned PDF.'}
        </p>
        <div className="mt-2 space-y-1 text-xs text-gray-600">
          <p>{language === 'id' ? 'Cara pakai: 1. Pilih gambar/PDF atau coba contoh. 2. Setujui pengiriman setelah memastikan file aman dibagikan. 3. Mulai OCR, lalu salin atau unduh teks.' : 'How to use: 1. Choose an image/PDF or try the example. 2. Consent to sending it after checking it is safe to share. 3. Run OCR, then copy or download the text.'}</p>
          <p>{language === 'id' ? 'Contoh dibuat di browser. Saat diproses, file tetap dikirim ke layanan yang dipilih; gunakan data sintetis saja.' : 'The example is created in your browser. When processed, it is still sent to the selected service; use synthetic data only.'}</p>
          <button type="button" disabled={isProcessing} onClick={() => void loadExample()} className="font-semibold text-blue-700 underline">{language === 'id' ? 'Coba dengan contoh' : 'Try an example'}</button>
        </div>
      </div>

      {engines.unlimited && !isProcessing && !extractedText && (
        <label className="block space-y-2 text-xs font-semibold text-gray-800">
          {language === 'id' ? 'Mesin OCR' : 'OCR engine'}
          <select className="block w-full rounded-lg border border-gray-300 bg-white p-2"
            value={scan ? 'unlimited' : 'space'}
            onChange={event => {
              setScan(event.target.value === 'unlimited');
              setConsentToSend(false);
              setError(null);
            }}>
            {engines.space && <option value="space">OCR.space · {language === 'id' ? 'Foto dan teks biasa' : 'Photos and plain text'}</option>}
            <option value="unlimited">Baidu Unlimited-OCR · {language === 'id' ? 'Scan, tabel dan kolom (Markdown)' : 'Scans, tables and columns (Markdown)'}</option>
          </select>
        </label>
      )}

      {!file && (
        <>
          <DropZone
            multiple={false}
            allowFolder={false}
            accept={scan ? '.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg' : ACCEPTED_FILES}
            fileSizeLabel={scan ? 'JPG, PNG, PDF · 4 MB (PDF maks. 8 halaman)' : '1 MB (PDF maks. 3 halaman)'}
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
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-gray-300 bg-white p-4 text-center sm:flex-row sm:justify-center sm:gap-4">
            <span className="text-xs text-gray-600">{language === 'id' ? 'Tidak punya foto? Ambil gambar dokumen sekarang.' : 'No photo ready? Take a picture of the document now.'}</span>
            <button type="button" onClick={() => { setCameraError(''); setCameraOpen(true); }} className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100">
              <Camera size={15}/>{language === 'id' ? 'Buka kamera' : 'Open camera'}
            </button>
          </div>
        </>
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
            {scan ? (language === 'id'
              ? 'Gambar atau hasil render halaman PDF dikirim ke server Unlimited-OCR yang dikonfigurasi pengelola. Maksimal 4 MB untuk file dan total gambar, hingga 8 halaman. Periksa kembali angka dan tabel.'
              : 'Images or rendered PDF pages go to the configured Unlimited-OCR server. Both the file and combined images must fit within 4 MB, up to 8 pages. Verify numbers and tables.')
              : language === 'id' ? 'File dikirim ke server lalu diteruskan ke OCR.space. Jangan proses dokumen rahasia. Maksimal 1 MB per file dan PDF 3 halaman.' : 'The file is sent to the server and forwarded to OCR.space. Do not process confidential documents. Maximum 1 MB per file and 3 PDF pages.'}
          </p>

          <label className="flex items-start gap-2 text-xs text-gray-700">
            <input type="checkbox" checked={consentToSend} onChange={(event) => setConsentToSend(event.target.checked)} className="mt-0.5" />
            <span>{language === 'id' ? `Saya setuju mengirim dokumen ini ke ${provider} untuk dibaca. Saya sudah memastikan file tidak berisi data rahasia atau informasi pribadi yang tidak perlu.` : `I agree to send this document to ${provider} for reading. I have checked that it contains no confidential data or unnecessary personal information.`}</span>
          </label>

          <button
            type="button"
            onClick={handleStartOcr}
            disabled={!consentToSend}
            className="w-full rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700 active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mulai OCR dengan {provider}
          </button>
        </div>
      )}

      {isProcessing && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
          <div className="flex items-center gap-3" role="status">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <div>
              <p className="text-xs font-semibold text-blue-900">{provider} sedang membaca file...</p>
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
                onClick={handleDownload}
                className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
              >
                Unduh {scan ? '.MD' : '.TXT'}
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
              setConsentToSend(false);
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

      {cameraOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setCameraOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="ocr-camera-title" className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 sm:px-5">
              <div><h3 id="ocr-camera-title" className="text-sm font-bold text-gray-900">{language === 'id' ? 'Foto dokumen untuk OCR' : 'Photograph a document for OCR'}</h3><p className="mt-0.5 text-[11px] text-gray-500">{language === 'id' ? 'Arahkan kamera ke teks dan pastikan halaman cukup terang.' : 'Point the camera at the text and make sure the page is well lit.'}</p></div>
              <button type="button" onClick={() => setCameraOpen(false)} aria-label={language === 'id' ? 'Tutup kamera' : 'Close camera'} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={18}/></button>
            </div>
            <div className="bg-black">
              <video ref={videoRef} autoPlay playsInline muted className="max-h-[65vh] min-h-48 w-full object-contain" />
            </div>
            <div className="space-y-3 p-4 sm:p-5">
              {cameraError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs leading-5 text-rose-800">{cameraError}</p>}
              <p className="text-[11px] leading-5 text-gray-500">{language === 'id' ? 'Gambar diambil di perangkat ini dan dikecilkan agar memenuhi batas OCR 1 MB. File baru dikirim ke layanan yang dipilih setelah kamu menyetujui langkah berikutnya.' : 'The image is captured on this device and resized to fit the 1 MB OCR limit. It is only sent to the selected service after you agree on the next step.'}</p>
              <div className="flex flex-wrap justify-between gap-2">
                <button type="button" onClick={() => setCameraFacing((current) => current === 'environment' ? 'user' : 'environment')} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"><RotateCcw size={14}/>{language === 'id' ? 'Balik kamera' : 'Switch camera'}</button>
                <button type="button" onClick={() => void captureFromCamera()} disabled={Boolean(cameraError)} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><Camera size={15}/>{language === 'id' ? 'Ambil gambar' : 'Take picture'}</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
