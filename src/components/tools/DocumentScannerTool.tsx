import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, Camera, Copy, FileImage, FileText, ImagePlus, RefreshCw, RotateCw, ScanLine, Shield, Trash2, X } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { DropZone } from '../common/DropZone';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';
import type { ProcessResult, ProcessTelemetry } from '../../types';
import { formatBytes } from '../../utils/natural-sort';
import { canHandoffPdf, pdfHandoffFile } from '../../utils/pending-tool-files';
import { useToolFileHandoff } from '../common/ToolFileHandoff';

type Point = { x: number; y: number };
type Filter = 'original' | 'magic' | 'bw' | 'gray';
type ScannerPage = { id: string; file: File; url: string; name: string; width: number; height: number; rotation: number; corners: Point[]; filter: Filter; brightness: number; contrast: number; sharpness: number; threshold: number };
type PageFormat = 'fit' | 'a4' | 'letter' | 'f4';
type WorkerResult = { id: number; width?: number; height?: number; pixels?: ArrayBuffer; error?: string };

const initialCorners = (width: number, height: number): Point[] => [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }];
const orientedSize = (page: ScannerPage) => page.rotation % 180 ? { width: page.height, height: page.width } : { width: page.width, height: page.height };
const aspectFor = (preset: string): number | null => preset === 'a4' ? 210 / 297 : preset === 'f4' ? 210 / 330 : preset === 'id' ? 85.6 / 54 : preset === 'receipt' ? 0.48 : null;
const roundedName = (name: string, index: number, ext: string) => `${name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '-') || 'halaman'}-${String(index + 1).padStart(2, '0')}.${ext}`;

function loadImage(url: string) { return new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error('Format gambar ini belum bisa dibuka browser. Coba ubah ke JPG atau PNG.')); image.src = url; }); }
function orientedCanvas(image: HTMLImageElement, rotation: number) {
  const canvas = document.createElement('canvas'); const swap = rotation % 180 !== 0;
  canvas.width = swap ? image.naturalHeight : image.naturalWidth; canvas.height = swap ? image.naturalWidth : image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  if (rotation === 90) { ctx.translate(canvas.width, 0); ctx.rotate(Math.PI / 2); }
  else if (rotation === 180) { ctx.translate(canvas.width, canvas.height); ctx.rotate(Math.PI); }
  else if (rotation === 270) { ctx.translate(0, canvas.height); ctx.rotate(-Math.PI / 2); }
  ctx.drawImage(image, 0, 0); return canvas;
}
function canvasBlob(canvas: HTMLCanvasElement, mime: 'image/jpeg' | 'image/png', quality: number) { return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Tidak bisa menyiapkan gambar hasil.')), mime, quality)); }

function runPerspectiveWorker(source: ImageData, corners: Point[], options: { filter: Filter; brightness: number; contrast: number; threshold: number; sharpness: number; aspectRatio: number | null; maxDimension: number }) {
  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    const worker = new Worker(new URL('../../workers/document-scanner.worker.ts', import.meta.url), { type: 'module' });
    const requestId = Math.random();
    worker.onmessage = (event: MessageEvent<WorkerResult>) => {
      worker.terminate(); const result = event.data;
      if (result.error || !result.pixels || !result.width || !result.height) { reject(new Error(result.error || 'Gagal meluruskan halaman.')); return; }
      const canvas = document.createElement('canvas'); canvas.width = result.width; canvas.height = result.height;
      const context = canvas.getContext('2d'); if (!context) { reject(new Error('Canvas tidak tersedia.')); return; }
      context.putImageData(new ImageData(new Uint8ClampedArray(result.pixels), result.width, result.height), 0, 0); resolve(canvas);
    };
    worker.onerror = (event) => { worker.terminate(); reject(new Error(event.message || 'Pemrosesan halaman gagal.')); };
    worker.postMessage({ id: requestId, width: source.width, height: source.height, pixels: source.data.buffer, corners, ...options }, [source.data.buffer]);
  });
}

export function DocumentScannerTool() {
  const handoff = useToolFileHandoff();
  const pendingSend = useRef<AbortController | null>(null);
  const [pages, setPages] = useState<ScannerPage[]>([]); const [activeId, setActiveId] = useState(''); const activePage = pages.find((page) => page.id === activeId) ?? pages[0];
  const [filter, setFilter] = useState<Filter>('magic'); const [brightness, setBrightness] = useState(0); const [contrast, setContrast] = useState(8); const [sharpness, setSharpness] = useState(18); const [threshold, setThreshold] = useState(175); const [preset, setPreset] = useState('auto');
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(null); const [showOriginal, setShowOriginal] = useState(true); const [dragIndex, setDragIndex] = useState<number | null>(null); const [dragPoint, setDragPoint] = useState<Point | null>(null);
  const [status, setStatus] = useState(''); const [error, setError] = useState(''); const [telemetry, setTelemetry] = useState<ProcessTelemetry | null>(null); const [result, setResult] = useState<ProcessResult | null>(null); const [resultKind, setResultKind] = useState<'pdf' | 'zip'>('pdf');
  const [pageFormat, setPageFormat] = useState<PageFormat>('fit'); const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto'); const [margin, setMargin] = useState<'none' | 'small' | 'medium'>('small'); const [quality, setQuality] = useState<'high' | 'balanced' | 'small'>('high'); const [outputName, setOutputName] = useState('hasil-scan');
  const [cameraOn, setCameraOn] = useState(false); const [cameraId, setCameraId] = useState(''); const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]); const [cameraError, setCameraError] = useState('');
  const [jpegZip, setJpegZip] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null); const streamRef = useRef<MediaStream | null>(null); const stageRef = useRef<SVGSVGElement>(null); const rawCanvasRef = useRef<HTMLCanvasElement>(null); const resultCanvasRef = useRef<HTMLCanvasElement>(null); const magnifierRef = useRef<HTMLCanvasElement>(null); const workerCancelRef = useRef(false); const urlsRef = useRef(new Set<string>());
  const qRatio = aspectFor(preset);
  const totalOriginalBytes = pages.reduce((sum, page) => sum + page.file.size, 0);
  useLayoutEffect(() => () => {
    pendingSend.current?.abort();
    workerCancelRef.current = true;
  }, []);

  const addFiles = useCallback(async (files: File[]) => {
    setError(''); const created: ScannerPage[] = [];
    for (const file of files) {
      if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) continue;
      const url = URL.createObjectURL(file); urlsRef.current.add(url);
      try { const image = await loadImage(url); created.push({ id: crypto.randomUUID(), file, url, name: file.name, width: image.naturalWidth, height: image.naturalHeight, rotation: 0, corners: initialCorners(image.naturalWidth, image.naturalHeight), filter, brightness, contrast, sharpness, threshold }); }
      catch (reason) { URL.revokeObjectURL(url); urlsRef.current.delete(url); setError(reason instanceof Error ? reason.message : 'Gambar tidak bisa dibuka.'); }
    }
    if (created.length) { setPages((old) => [...old, ...created]); setActiveId(created[0].id); setResult(null); setStatus(`${created.length} halaman ditambahkan.`); }
  }, [filter, brightness, contrast, sharpness, threshold]);

  useEffect(() => () => { urlsRef.current.forEach((url) => URL.revokeObjectURL(url)); urlsRef.current.clear(); }, []);
  useEffect(() => {
    if (!cameraOn) { streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; return; }
    if (!window.isSecureContext) { setCameraError('Kamera hanya bisa dibuka di HTTPS atau localhost. Buka situs melalui koneksi aman, atau pilih foto dari perangkat.'); setCameraOn(false); return; }
    if (!navigator.mediaDevices?.getUserMedia) { setCameraError('Browser ini tidak menyediakan akses kamera. Izinkan kamera di pengaturan situs atau pilih foto dari perangkat.'); setCameraOn(false); return; }
    let alive = true;
    void navigator.mediaDevices?.getUserMedia({ video: cameraId ? { deviceId: { exact: cameraId } } : { facingMode: { ideal: 'environment' } }, audio: false }).then(async (stream) => {
      if (!alive) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => undefined); }
      const devices = await navigator.mediaDevices.enumerateDevices(); setCameras(devices.filter((device) => device.kind === 'videoinput'));
      setCameraError('');
    }).catch((reason: unknown) => { if (alive) { const name = reason instanceof DOMException ? reason.name : ''; const message = name === 'NotAllowedError' || name === 'SecurityError' ? 'Izin kamera ditolak. Izinkan akses kamera untuk situs ini di pengaturan browser, lalu coba lagi.' : name === 'NotFoundError' ? 'Kamera tidak ditemukan di perangkat ini.' : name === 'NotReadableError' ? 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.' : 'Kamera tidak bisa dibuka. Periksa izin kamera dan pastikan browser menggunakan HTTPS. Kamu tetap bisa memilih foto dari perangkat.'; setCameraError(message); setCameraOn(false); } });
    return () => { alive = false; streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; };
  }, [cameraOn, cameraId]);

  useEffect(() => { if (cameraOn && streamRef.current && videoRef.current) videoRef.current.srcObject = streamRef.current; }, [cameraOn, pages.length]);

  useEffect(() => {
    let canceled = false; const timer = window.setTimeout(async () => {
      if (!activePage) { setPreviewCanvas(null); return; }
      try {
        const image = await loadImage(activePage.url); const oriented = orientedCanvas(image, activePage.rotation);
        if (canceled) return;
        if (rawCanvasRef.current) { rawCanvasRef.current.width = oriented.width; rawCanvasRef.current.height = oriented.height; rawCanvasRef.current.getContext('2d')?.drawImage(oriented, 0, 0); }
        const scale = Math.min(1, 1200 / Math.max(oriented.width, oriented.height)); const working = document.createElement('canvas'); working.width = Math.max(1, Math.round(oriented.width * scale)); working.height = Math.max(1, Math.round(oriented.height * scale));
        const ctx = working.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(oriented, 0, 0, working.width, working.height);
        const scaledCorners = activePage.corners.map((point) => ({ x: point.x * scale, y: point.y * scale }));
        const generated = await runPerspectiveWorker(ctx.getImageData(0, 0, working.width, working.height), scaledCorners, { filter: activePage.filter, brightness: activePage.brightness, contrast: activePage.contrast, threshold: activePage.threshold, sharpness: activePage.sharpness, aspectRatio: qRatio, maxDimension: 1100 });
        if (!canceled) setPreviewCanvas(generated);
      } catch (reason) { if (!canceled) setError(reason instanceof Error ? reason.message : 'Pratinjau gagal dibuat.'); }
    }, 180);
    return () => { canceled = true; window.clearTimeout(timer); };
  }, [activePage?.id, activePage?.url, activePage?.rotation, activePage?.corners, activePage?.filter, activePage?.brightness, activePage?.contrast, activePage?.threshold, activePage?.sharpness, qRatio]);

  useEffect(() => {
    if (!activePage) return;
    const size = orientedSize(activePage);
    if (showOriginal) { if (rawCanvasRef.current && resultCanvasRef.current) { resultCanvasRef.current.width = size.width; resultCanvasRef.current.height = size.height; resultCanvasRef.current.getContext('2d')?.drawImage(rawCanvasRef.current, 0, 0); } }
    else if (previewCanvas && resultCanvasRef.current) { resultCanvasRef.current.width = previewCanvas.width; resultCanvasRef.current.height = previewCanvas.height; resultCanvasRef.current.getContext('2d')?.drawImage(previewCanvas, 0, 0); }
  }, [activePage, showOriginal, previewCanvas]);

  useEffect(() => {
    if (!dragPoint || !magnifierRef.current || !rawCanvasRef.current) return;
    const canvas = magnifierRef.current; const source = rawCanvasRef.current; const context = canvas.getContext('2d');
    if (!context) return;
    const width = 90; const height = 68; const x = Math.max(0, Math.min(source.width - width, dragPoint.x - width / 2)); const y = Math.max(0, Math.min(source.height - height, dragPoint.y - height / 2));
    context.clearRect(0, 0, canvas.width, canvas.height); context.drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#ef4444'; context.lineWidth = 2; context.beginPath(); context.moveTo(canvas.width / 2, 0); context.lineTo(canvas.width / 2, canvas.height); context.moveTo(0, canvas.height / 2); context.lineTo(canvas.width, canvas.height / 2); context.stroke();
  }, [dragPoint, activePage?.id]);

  const buildCanvas = useCallback(async (page: ScannerPage, maxDimension: number) => {
    const image = await loadImage(page.url); const oriented = orientedCanvas(image, page.rotation); const ctx = oriented.getContext('2d', { willReadFrequently: true })!;
    return runPerspectiveWorker(ctx.getImageData(0, 0, oriented.width, oriented.height), page.corners, { filter: page.filter, brightness: page.brightness, contrast: page.contrast, threshold: page.threshold, sharpness: page.sharpness, aspectRatio: qRatio, maxDimension });
  }, [qRatio]);

  const updateTelemetry = (index: number, started: number, label: string) => { const elapsed = (Date.now() - started) / 1000; setTelemetry({ current: index + 1, total: pages.length, pagesProcessed: index + 1, currentFileName: label, speedPagesPerSec: elapsed ? (index + 1) / elapsed : 0, elapsedSeconds: elapsed, etaSeconds: index ? elapsed / (index + 1) * (pages.length - index - 1) : null }); };
  const imageQuality = quality === 'high' ? 0.94 : quality === 'balanced' ? 0.82 : 0.62;
  const buildPdf = async () => {
    if (!pages.length) throw new Error('Tambahkan minimal satu halaman terlebih dahulu.');
    workerCancelRef.current = false; setError(''); setTelemetry(null); const started = Date.now(); const pdf = await PDFDocument.create();
    for (let index = 0; index < pages.length; index += 1) {
      if (workerCancelRef.current) throw new Error('Proses dibatalkan.');
      updateTelemetry(index, started, `Meluruskan halaman ${index + 1} dari ${pages.length}`);
      const canvas = await buildCanvas(pages[index], quality === 'high' ? 3200 : quality === 'balanced' ? 2400 : 1500);
      if (workerCancelRef.current) throw new Error('Proses dibatalkan.');
      const blob = await canvasBlob(canvas, 'image/jpeg', imageQuality); const bytes = await blob.arrayBuffer(); const image = await pdf.embedJpg(bytes);
      const imageRatio = image.width / image.height;
      let pageWidth = pageFormat === 'fit' ? image.width * 0.75 : pageFormat === 'a4' ? 595.28 : pageFormat === 'letter' ? 612 : 595.28;
      let pageHeight = pageFormat === 'fit' ? image.height * 0.75 : pageFormat === 'a4' ? 841.89 : pageFormat === 'letter' ? 792 : 935.43;
      const useLandscape = orientation === 'landscape' || (orientation === 'auto' && imageRatio > 1);
      if (pageFormat !== 'fit' && useLandscape !== (pageWidth > pageHeight)) [pageWidth, pageHeight] = [pageHeight, pageWidth];
      const pad = pageFormat === 'fit' ? 0 : margin === 'none' ? 0 : margin === 'small' ? 18 : 36;
      const availableWidth = Math.max(1, pageWidth - pad * 2); const availableHeight = Math.max(1, pageHeight - pad * 2);
      const drawWidth = Math.min(availableWidth, availableHeight * imageRatio); const drawHeight = drawWidth / imageRatio;
      const pageDoc = pdf.addPage([pageWidth, pageHeight]);
      pageDoc.drawImage(image, { x: (pageWidth - drawWidth) / 2, y: (pageHeight - drawHeight) / 2, width: drawWidth, height: drawHeight });
    }
    if (workerCancelRef.current) throw new Error('Proses dibatalkan.');
    const buffer = await pdf.save(); const safeBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer; const blob = new Blob([safeBuffer], { type: 'application/pdf' });
    return { blob, elapsed: (Date.now() - started) / 1000 };
  };

  const exportPdf = async () => {
    try { setStatus('Menyusun PDF…'); const { blob, elapsed } = await buildPdf(); const fileName = outputName.trim() || 'hasil-scan'; setResultKind('pdf'); setResult({ blob, fileName, totalPages: pages.length, totalFiles: pages.length, originalSize: totalOriginalBytes, resultSize: blob.size, elapsedSeconds: elapsed, speedPagesPerSec: elapsed ? pages.length / elapsed : 0 }); setTelemetry(null); setStatus('PDF siap diunduh.'); }
    catch (reason) { setTelemetry(null); setError(reason instanceof Error ? reason.message : 'Gagal membuat PDF.'); }
  };
  const exportZip = async () => {
    if (!pages.length) return; workerCancelRef.current = false; setError(''); const started = Date.now(); setStatus('Menyiapkan gambar…');
    try { const zip = new JSZip(); for (let i = 0; i < pages.length; i += 1) { if (workerCancelRef.current) throw new Error('Proses dibatalkan.'); updateTelemetry(i, started, `Memproses halaman ${i + 1} dari ${pages.length}`); const canvas = await buildCanvas(pages[i], quality === 'high' ? 3200 : quality === 'balanced' ? 2400 : 1500); if (workerCancelRef.current) throw new Error('Proses dibatalkan.'); const blob = await canvasBlob(canvas, jpegZip ? 'image/jpeg' : 'image/png', imageQuality); zip.file(roundedName(pages[i].name, i, jpegZip ? 'jpg' : 'png'), blob); } if (workerCancelRef.current) throw new Error('Proses dibatalkan.'); const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }); const elapsed = (Date.now() - started) / 1000; const fileName = outputName.trim() || 'hasil-scan'; setResultKind('zip'); setResult({ blob, fileName, totalPages: pages.length, totalFiles: pages.length, originalSize: totalOriginalBytes, resultSize: blob.size, elapsedSeconds: elapsed, speedPagesPerSec: elapsed ? pages.length / elapsed : 0 }); setTelemetry(null); setStatus('ZIP siap diunduh.'); }
    catch (reason) { setTelemetry(null); setError(reason instanceof Error ? reason.message : 'Gagal membuat ZIP.'); }
  };

  const downloadResult = (name?: string) => { if (!result) return; const url = URL.createObjectURL(result.blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${(name || outputName || 'hasil-scan').replace(/\.(pdf|zip)$/i, '')}.${resultKind}`; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 2000); };
  const resetResult = () => { pendingSend.current?.abort(); setResult(null); setStatus(''); };
  const cancelProcessing = () => { workerCancelRef.current = true; pendingSend.current?.abort(); setStatus('Pembatalan diminta, menyelesaikan halaman yang sedang diproses…'); };

  const setCorner = (index: number, event: React.PointerEvent<SVGSVGElement>) => {
    if (dragIndex === null || !activePage || !stageRef.current) return; const point = stageRef.current.createSVGPoint(); point.x = event.clientX; point.y = event.clientY; const local = point.matrixTransform(stageRef.current.getScreenCTM()?.inverse()); const bounds = orientedSize(activePage);
    const next = { x: Math.max(0, Math.min(bounds.width, local.x)), y: Math.max(0, Math.min(bounds.height, local.y)) }; setDragPoint(next);
    setPages((old) => old.map((page) => page.id === activePage.id ? { ...page, corners: page.corners.map((corner, i) => i === dragIndex ? next : corner) } : page));
  };
  const autoDetect = async () => {
    if (!activePage) return;
    try { const image = await loadImage(activePage.url); const canvas = orientedCanvas(image, activePage.rotation); const ctx = canvas.getContext('2d', { willReadFrequently: true })!; const { width, height } = canvas; const data = ctx.getImageData(0, 0, width, height).data;
      let background = 0; let samples = 0; const step = Math.max(1, Math.floor(Math.min(width, height) / 100));
      for (let x = 0; x < width; x += step) for (const y of [0, height - 1]) { const i = (y * width + x) * 4; background += (data[i] + data[i + 1] + data[i + 2]) / 3; samples += 1; }
      for (let y = 0; y < height; y += step) for (const x of [0, width - 1]) { const i = (y * width + x) * 4; background += (data[i] + data[i + 1] + data[i + 2]) / 3; samples += 1; }
      background /= Math.max(samples, 1); const thresholdValue = background > 128 ? background - 34 : background + 34; let left = width; let right = 0; let top = height; let bottom = 0; let found = 0;
      for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) { const i = (y * width + x) * 4; const gray = (data[i] + data[i + 1] + data[i + 2]) / 3; if (background > 128 ? gray < thresholdValue : gray <= thresholdValue) continue; left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); found += 1; }
      if (found < 20 || (right - left) * (bottom - top) < width * height * 0.15) { setError('Batas belum terdeteksi dengan yakin. Atur empat titiknya secara manual atau gunakan Full Frame.'); return; }
      const inset = step * 1.5; const newCorners = [{ x: left + inset, y: top + inset }, { x: right - inset, y: top + inset }, { x: right - inset, y: bottom - inset }, { x: left + inset, y: bottom - inset }]; setPages((old) => old.map((page) => page.id === activePage.id ? { ...page, corners: newCorners } : page)); setError(''); setStatus('Batas otomatis ditemukan. Kamu masih bisa menggeser sudutnya.');
    } catch { setError('Batas otomatis gagal. Atur titik secara manual atau gunakan Full Frame.'); }
  };
  const rotatePage = (page: ScannerPage, degrees: number) => {
    const oldSize = orientedSize(page); const newRotation = (page.rotation + degrees + 360) % 360;
    const corners = page.corners.map(({ x, y }) => degrees === 90 ? ({ x: oldSize.height - y, y: x }) : ({ x: y, y: oldSize.width - x }));
    setPages((old) => old.map((item) => item.id === page.id ? { ...item, rotation: newRotation, corners } : item));
  };
  const movePage = (index: number, direction: number) => setPages((old) => { const to = index + direction; if (to < 0 || to >= old.length) return old; const copy = [...old]; [copy[index], copy[to]] = [copy[to], copy[index]]; return copy; });
  const duplicatePage = async (page: ScannerPage) => { const url = URL.createObjectURL(page.file); urlsRef.current.add(url); const duplicate = { ...page, id: crypto.randomUUID(), file: new File([page.file], page.file.name, { type: page.file.type }), url, corners: page.corners.map((corner) => ({ ...corner })) }; setPages((old) => { const index = old.findIndex((item) => item.id === page.id); const next = [...old]; next.splice(index + 1, 0, duplicate); return next; }); setActiveId(duplicate.id); };
  const deletePage = (page: ScannerPage) => { URL.revokeObjectURL(page.url); urlsRef.current.delete(page.url); setPages((old) => { const next = old.filter((item) => item.id !== page.id); setActiveId((current) => current === page.id ? next[0]?.id ?? '' : current); return next; }); setResult(null); };
  const resetAll = () => { if (pages.length && !window.confirm('Hapus semua halaman dan pengaturan scan?')) return; pages.forEach((page) => { URL.revokeObjectURL(page.url); urlsRef.current.delete(page.url); }); setPages([]); setActiveId(''); setResult(null); setTelemetry(null); setStatus(''); setError(''); setFilter('magic'); setBrightness(0); setContrast(8); setSharpness(18); setThreshold(175); setPreset('auto'); };
  const updateActiveSettings = (changes: Partial<Pick<ScannerPage, 'filter' | 'brightness' | 'contrast' | 'sharpness' | 'threshold'>>) => { if (changes.filter !== undefined) setFilter(changes.filter); if (changes.brightness !== undefined) setBrightness(changes.brightness); if (changes.contrast !== undefined) setContrast(changes.contrast); if (changes.sharpness !== undefined) setSharpness(changes.sharpness); if (changes.threshold !== undefined) setThreshold(changes.threshold); if (activePage) setPages((old) => old.map((page) => page.id === activePage.id ? { ...page, ...changes } : page)); };
  const selectPage = (page: ScannerPage) => { setActiveId(page.id); setShowOriginal(true); setFilter(page.filter); setBrightness(page.brightness); setContrast(page.contrast); setSharpness(page.sharpness); setThreshold(page.threshold); };
  const applyFilterToAll = () => { if (!activePage) return; const settings = { filter: activePage.filter, brightness: activePage.brightness, contrast: activePage.contrast, sharpness: activePage.sharpness, threshold: activePage.threshold }; setPages((old) => old.map((page) => ({ ...page, ...settings }))); setStatus('Pengaturan tampilan halaman ini disalin ke semua halaman.'); };

  const capturePhoto = async () => { const video = videoRef.current; if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth) { setCameraError('Kamera sedang menyiapkan gambar. Coba jepret lagi sebentar.'); return; } try { const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight; canvas.getContext('2d')?.drawImage(video, 0, 0); const blob = await canvasBlob(canvas, 'image/jpeg', 0.96); await addFiles([new File([blob], `kamera-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`, { type: 'image/jpeg' })]); setCameraError(''); } catch (reason) { setCameraError(reason instanceof Error ? reason.message : 'Gagal mengambil foto. Coba lagi.'); } };
  const switchCamera = () => { if (cameras.length < 2) return; const activeDeviceId = cameraId || streamRef.current?.getVideoTracks()[0]?.getSettings().deviceId; const currentIndex = cameras.findIndex((camera) => camera.deviceId === activeDeviceId); setCameraId(cameras[(currentIndex + 1) % cameras.length].deviceId); };
  const sendActiveToOcr = async () => {
    if (!activePage || !handoff || pendingSend.current) return;
    const pending = new AbortController();
    pendingSend.current = pending;
    try {
      const canvas = await buildCanvas(activePage, 2000);
      const blob = await canvasBlob(canvas, 'image/jpeg', 0.82);
      const file = new File([blob], `${activePage.name.replace(/\.[^.]+$/, '')}-scan.jpg`, { type: 'image/jpeg' });
      if (!pending.signal.aborted && !handoff.send('ocr', file)) setError('Halaman melebihi batas file untuk diteruskan.');
    } catch (reason) {
      if (!pending.signal.aborted) setError(reason instanceof Error ? reason.message : 'Gagal menyiapkan halaman untuk OCR.');
    } finally {
      pendingSend.current = null;
    }
  };

  const sendPdfToRedact = async (useResult = false) => {
    if (!handoff || pendingSend.current) return;
    if (useResult && result && resultKind === 'pdf') {
      if (canHandoffPdf(result)) handoff.send('protect', pdfHandoffFile(result, result.fileName));
      return;
    }
    const pending = new AbortController();
    pendingSend.current = pending;
    try {
      // A scan exported as ZIP can still build a separate PDF for redaction.
      const { blob } = await buildPdf();
      const file = new File([blob], `${outputName || 'hasil-scan'}.pdf`, { type: 'application/pdf' });
      if (!pending.signal.aborted && !handoff.send('protect', file)) setError('PDF melebihi batas file untuk diteruskan.');
    } catch (reason) {
      if (!pending.signal.aborted) setError(reason instanceof Error ? reason.message : 'Gagal menyiapkan PDF.');
    } finally {
      setTelemetry(null);
      pendingSend.current = null;
    }
  };
  const applyFilterPreset = (next: Filter) => updateActiveSettings({ filter: next, brightness: 0, contrast: next === 'magic' ? 8 : next === 'bw' ? 30 : 0, sharpness: next === 'magic' ? 18 : 0 });
  const resetFilters = () => updateActiveSettings({ filter: 'original', brightness: 0, contrast: 0, sharpness: 0, threshold: 175 });

  const outline = useMemo(() => activePage?.corners.map((corner) => `${corner.x},${corner.y}`).join(' ') ?? '', [activePage?.corners]);

  return <section className="document-scanner mx-auto max-w-6xl space-y-5">
    <header className="rounded-2xl bg-gradient-to-r from-slate-900 to-blue-900 p-5 text-white shadow-sm sm:p-6"><div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><ScanLine size={23}/><div><h1 className="text-xl font-bold sm:text-2xl">Document Scanner</h1><p className="mt-1 text-sm text-blue-100">Pindai, rapikan, dan gabungkan dokumen dari perangkatmu.</p></div></div><span className="inline-flex rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200">Lokal di browser · Tanpa unggah server</span></div></header>
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-900"><Shield size={15} className="mr-1 inline"/> Foto, crop, filter, PDF, dan ZIP diproses di perangkat. PaddleOCR membaca halaman di perangkat. OCR.space hanya menerima gambar jika kamu memilih mode cloud dan menyetujuinya.</div>
    {error && <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Tutup pesan"><X size={16}/></button></div>}
    {status && <p role="status" className="text-xs text-slate-500">{status}</p>}
    {!pages.length && !result && <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><h2 className="font-semibold">Tambah halaman</h2><DropZone accept="image/*,.heic,.heif" multiple allowFolder onFilesSelected={(files) => void addFiles(files)} title="Tarik foto dokumen ke sini" subtitle="Atau pilih beberapa gambar sekaligus" fileSizeLabel="Diproses di perangkat"/><p className="text-xs text-slate-500">JPG, PNG, WebP, dan format lain yang dapat dibuka browser. HEIC bergantung dukungan browser/perangkat.</p></div>
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white shadow-sm sm:p-6"><div><h2 className="font-semibold">Pindai dengan kamera</h2><p className="mt-1 text-sm text-slate-300">Buka kamera layar penuh untuk memotret halaman dengan nyaman.</p></div><button type="button" onClick={() => { setCameraError(''); setCameraOn(true); }} className="flex min-h-20 w-full items-center justify-center gap-3 rounded-xl bg-blue-600 px-5 py-4 text-base font-semibold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-500 active:scale-[.99]"><Camera size={23}/>Buka kamera</button>{cameraError && <p role="alert" className="rounded-lg bg-amber-400/10 p-3 text-sm text-amber-200">{cameraError}</p>}</div>
    </div>}

    {pages.length > 0 && <div className="grid items-start gap-4 xl:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"><div className="flex items-center justify-between px-1"><h2 className="text-sm font-semibold">Halaman · {pages.length}</h2><button type="button" onClick={resetAll} className="text-xs font-medium text-rose-600 hover:underline">Reset semua</button></div><DropZone accept="image/*,.heic,.heif" multiple allowFolder onFilesSelected={(files) => void addFiles(files)} title="Tambah foto" subtitle="JPG, PNG, WebP"/><button type="button" onClick={() => { setCameraError(''); setCameraOn(true); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Camera size={17}/> Buka kamera</button><div className="max-h-[60vh] space-y-2 overflow-y-auto">{pages.map((page, index) => <div key={page.id} draggable onDragStart={() => setDragIndex(index)} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (dragIndex !== null && dragIndex !== index) setPages((old) => { const copy = [...old]; const [picked] = copy.splice(dragIndex, 1); copy.splice(index, 0, picked); return copy; }); setDragIndex(null); }} className={`rounded-xl border p-2 ${activePage?.id === page.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white'}`}><button type="button" onClick={() => selectPage(page)} className="flex w-full items-center gap-2 text-left"><img src={page.url} alt={`Pratinjau halaman ${index + 1}`} className="h-16 w-12 rounded border border-slate-200 object-cover"/><span className="min-w-0 flex-1"><span className="block text-xs font-semibold">Halaman {index + 1}</span><span className="block truncate text-[10px] text-slate-500">{page.name}</span></span></button><div className="mt-2 flex justify-end gap-1"><button type="button" onClick={() => movePage(index, -1)} aria-label={`Pindah halaman ${index + 1} ke atas`} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><ArrowUp size={14}/></button><button type="button" onClick={() => movePage(index, 1)} aria-label={`Pindah halaman ${index + 1} ke bawah`} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><ArrowDown size={14}/></button><button type="button" onClick={() => void duplicatePage(page)} aria-label="Duplikasi halaman" className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><Copy size={14}/></button><button type="button" onClick={() => rotatePage(page, 90)} aria-label="Putar halaman 90 derajat" className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><RotateCw size={14}/></button><button type="button" onClick={() => deletePage(page)} aria-label="Hapus halaman" className="rounded p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 size={14}/></button></div></div>)}</div></aside>

      <div className="min-w-0 space-y-4">
        {activePage && <><div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Rapikan halaman {pages.findIndex((page) => page.id === activePage.id) + 1}</h2><p className="text-xs text-slate-500">Seret empat titik sudut untuk meluruskan dokumen.</p></div><div className="flex gap-2"><button type="button" onClick={() => setShowOriginal(true)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${showOriginal ? 'bg-blue-600 text-white' : 'border border-slate-200 text-slate-600'}`}>Foto asli</button><button type="button" onClick={() => setShowOriginal(false)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${!showOriginal ? 'bg-blue-600 text-white' : 'border border-slate-200 text-slate-600'}`}>Lihat hasil</button></div></div>
          <div className="relative mx-auto w-full overflow-hidden rounded-xl bg-slate-900/5"><canvas ref={rawCanvasRef} className="hidden"/><canvas ref={resultCanvasRef} className="mx-auto block max-h-[65vh] max-w-full object-contain"/><svg ref={stageRef} viewBox={`0 0 ${orientedSize(activePage).width} ${orientedSize(activePage).height}`} preserveAspectRatio="xMidYMid meet" className={`absolute inset-0 h-full w-full touch-none ${showOriginal ? 'cursor-crosshair' : 'hidden'}`} onPointerMove={(event) => setCorner(dragIndex ?? -1, event)} onPointerUp={(event) => { if (stageRef.current?.hasPointerCapture(event.pointerId)) stageRef.current.releasePointerCapture(event.pointerId); setDragIndex(null); setDragPoint(null); }} onPointerCancel={() => { setDragIndex(null); setDragPoint(null); }}><polygon points={outline} fill="rgb(37 99 235 / 10%)" stroke="#2563eb" strokeWidth={Math.max(2, orientedSize(activePage).width / 350)} vectorEffect="non-scaling-stroke"/>{activePage.corners.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r={Math.max(12, orientedSize(activePage).width / 36)} fill="#2563eb" stroke="white" strokeWidth={Math.max(2, orientedSize(activePage).width / 250)} vectorEffect="non-scaling-stroke" onPointerDown={(event) => { event.preventDefault(); event.currentTarget.ownerSVGElement?.setPointerCapture(event.pointerId); setDragIndex(index); setDragPoint(point); }}/>)}</svg>{dragPoint && <div className="pointer-events-none absolute bottom-3 right-3 overflow-hidden rounded-xl border-2 border-blue-500 bg-white p-1 shadow-lg"><canvas ref={magnifierRef} width={180} height={136} className="h-[90px] w-[120px] rounded-lg object-cover"/><span className="block pt-1 text-center text-[10px] font-semibold text-blue-800">Zoom sudut {dragIndex! + 1}</span></div>}</div>
          <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => void autoDetect()} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"><ScanLine size={14}/> Auto-detect batas</button><button type="button" onClick={() => setPages((old) => old.map((page) => page.id === activePage.id ? { ...page, corners: initialCorners(orientedSize(page).width, orientedSize(page).height) } : page))} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700">Full frame</button><label className="flex items-center gap-2 text-xs font-medium text-slate-600">Bentuk hasil<select value={preset} onChange={(e) => setPreset(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"><option value="auto">Bebas / otomatis</option><option value="a4">A4</option><option value="f4">F4</option><option value="id">Kartu / ID</option><option value="receipt">Kwitansi / struk</option></select></label></div>
          <p className="mt-2 text-[11px] text-slate-500">Auto-detect memberi titik awal berdasarkan kontras tepi; cek dan geser titik bila belum tepat.</p></div>

        <div className="grid gap-4 lg:grid-cols-2"><section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><h2 className="font-semibold">Tampilan dokumen</h2><button type="button" onClick={resetFilters} className="text-xs font-medium text-blue-700 hover:underline">Reset filter</button></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{([['original', 'Original'], ['magic', 'Magic'], ['bw', 'B&W Tajam'], ['gray', 'Grayscale']] as [Filter, string][]).map(([value, label]) => <button key={value} type="button" onClick={() => applyFilterPreset(value)} aria-pressed={filter === value} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${filter === value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{label}</button>)}</div><label className="block text-xs font-medium text-slate-700">Pencahayaan · {brightness}<input type="range" min={-60} max={60} value={brightness} onChange={(e) => updateActiveSettings({ brightness: Number(e.target.value) })} className="mt-1.5 w-full accent-blue-600"/></label><label className="block text-xs font-medium text-slate-700">Kontras · {contrast}<input type="range" min={-50} max={80} value={contrast} onChange={(e) => updateActiveSettings({ contrast: Number(e.target.value) })} className="mt-1.5 w-full accent-blue-600"/></label><label className="block text-xs font-medium text-slate-700">Ketajaman · {sharpness}<input type="range" min={0} max={60} value={sharpness} onChange={(e) => updateActiveSettings({ sharpness: Number(e.target.value) })} className="mt-1.5 w-full accent-blue-600"/></label>{filter === 'bw' && <label className="block text-xs font-medium text-slate-700">Ambang hitam-putih · {threshold}<input type="range" min={70} max={240} value={threshold} onChange={(e) => updateActiveSettings({ threshold: Number(e.target.value) })} className="mt-1.5 w-full accent-blue-600"/></label>}<button type="button" onClick={applyFilterToAll} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">Terapkan filter ke semua halaman</button></section>

          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><h2 className="font-semibold">Simpan hasil</h2><label className="block text-xs font-medium text-slate-700">Nama file<input value={outputName} onChange={(e) => setOutputName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"/></label><div className="grid grid-cols-2 gap-2"><label className="text-xs font-medium text-slate-700">Ukuran PDF<select value={pageFormat} onChange={(e) => setPageFormat(e.target.value as PageFormat)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"><option value="fit">Fit ke halaman</option><option value="a4">A4</option><option value="letter">Letter</option><option value="f4">F4 / Legal</option></select></label><label className="text-xs font-medium text-slate-700">Arah halaman<select value={orientation} onChange={(e) => setOrientation(e.target.value as typeof orientation)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"><option value="auto">Otomatis</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label><label className="text-xs font-medium text-slate-700">Margin<select value={margin} onChange={(e) => setMargin(e.target.value as typeof margin)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"><option value="none">Tanpa margin</option><option value="small">Kecil</option><option value="medium">Sedang</option></select></label><label className="text-xs font-medium text-slate-700">Kualitas<select value={quality} onChange={(e) => setQuality(e.target.value as typeof quality)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"><option value="high">Tinggi / tajam</option><option value="balanced">Seimbang</option><option value="small">Hemat ukuran</option></select></label></div><label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={jpegZip} onChange={(e) => setJpegZip(e.target.checked)}/> ZIP sebagai JPG (matikan untuk PNG)</label><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => void exportPdf()} disabled={!pages.length || Boolean(telemetry)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><FileText size={15}/> Unduh PDF</button><button type="button" onClick={() => void exportZip()} disabled={!pages.length || Boolean(telemetry)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><FileImage size={15}/> Unduh ZIP gambar</button></div><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => void sendActiveToOcr()} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">Buka halaman di OCR</button><button type="button" onClick={() => void sendPdfToRedact()} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">Sensor PDF</button></div></section></div></>}
      </div>
    </div>}
    {telemetry && <ProgressBar telemetry={telemetry} onCancel={cancelProcessing} title="Menyiapkan halaman hasil scan…"/>}
    {result && <ResultCard result={result} onDownload={downloadResult} onReset={resetResult} title={resultKind === 'pdf' ? 'PDF scan selesai' : 'ZIP gambar selesai'} isZip={resultKind === 'zip'} hasRedactAction/> }
    {result && <div className="flex flex-wrap gap-2"><button type="button" onClick={() => void sendActiveToOcr()} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700">Buka halaman aktif di OCR</button><button type="button" disabled={resultKind === 'pdf' && !canHandoffPdf(result)} onClick={() => void sendPdfToRedact(true)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700">Buka di Sensor PDF</button><button type="button" onClick={resetAll} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"><ImagePlus size={14} className="mr-1 inline"/>Pindai baru</button></div>}
    {result && <p className="text-xs text-slate-500">{result.totalPages} halaman · sumber {formatBytes(totalOriginalBytes)} · hasil {formatBytes(result.resultSize ?? 0)}</p>}
    <p className="text-center text-[11px] text-slate-400">Hasil bergantung pada pencahayaan, ketajaman foto, dan ketepatan sudut. Pastikan halaman terbaca sebelum dibagikan.</p>
    {cameraOn && createPortal(<div className="scanner-camera fixed inset-0 z-[100] flex min-h-[100dvh] flex-col overflow-hidden bg-[#05070b] text-white" role="dialog" aria-modal="true" aria-label="Kamera pemindai dokumen">
      <div className="z-10 flex items-center justify-between px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6"><button type="button" onClick={() => setCameraOn(false)} aria-label="Tutup kamera" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"><X size={21}/></button><div className="text-center"><p className="text-xs font-bold tracking-[.2em] text-white/90">KAMERA SCANNER</p><p className="mt-1 text-[11px] text-white/55">{pages.length ? `${pages.length} halaman · siap memindai` : 'Posisikan dokumen di dalam bingkai'}</p></div><button type="button" onClick={switchCamera} disabled={cameras.length < 2} aria-label="Ganti kamera" title={cameras.length < 2 ? 'Kamera lain tidak tersedia' : 'Ganti kamera'} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30"><RefreshCw size={19}/></button></div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"><video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-contain"/><div aria-hidden="true" className="pointer-events-none relative aspect-[.72] max-h-[72%] w-[76vw] max-w-[440px] rounded-3xl border border-white/70 shadow-[0_0_0_100vmax_rgb(0_0_0_/_34%)]"><span className="absolute -left-px -top-px h-8 w-8 rounded-tl-3xl border-l-[3px] border-t-[3px] border-blue-400"/><span className="absolute -right-px -top-px h-8 w-8 rounded-tr-3xl border-r-[3px] border-t-[3px] border-blue-400"/><span className="absolute -bottom-px -left-px h-8 w-8 rounded-bl-3xl border-b-[3px] border-l-[3px] border-blue-400"/><span className="absolute -bottom-px -right-px h-8 w-8 rounded-br-3xl border-b-[3px] border-r-[3px] border-blue-400"/><span className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/35"/></div><span className="absolute bottom-4 rounded-full bg-black/45 px-3 py-1.5 text-xs text-white/85 backdrop-blur-sm">Paskan seluruh halaman di dalam bingkai</span></div>
      <div className="z-10 flex flex-col items-center gap-3 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4"><div className="flex min-h-5 items-center justify-center" aria-live="polite">{cameraError && <p role="alert" className="rounded-full bg-red-500/15 px-3 py-1 text-xs text-red-200">{cameraError}</p>}</div><div className="flex w-full max-w-sm items-center justify-between"><span className="w-12 text-center text-xs text-white/70">{pages.length ? `${pages.length} hlm` : 'PDF'}</span><button type="button" onClick={() => void capturePhoto()} aria-label="Jepret halaman" className="flex h-[76px] w-[76px] items-center justify-center rounded-full border-[3px] border-white bg-white/15 shadow-[0_0_0_5px_rgb(255_255_255_/_12%)] transition active:scale-95"><span className="h-[58px] w-[58px] rounded-full bg-white shadow-inner"/></button><span className="flex w-12 justify-center"><Camera size={19} className="text-white/70"/></span></div><p className="text-[11px] text-white/55">Ketuk tombol untuk mengambil foto</p></div>
    </div>, document.body)}
  </section>;
}
