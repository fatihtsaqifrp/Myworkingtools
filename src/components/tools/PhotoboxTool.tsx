import { useEffect, useRef, useState } from 'react';
import { Camera, Download, ImagePlus, RotateCcw, Sparkles, Timer, Video, X, Users, Copy } from 'lucide-react';

type Layout = { id: string; name: string; count: number; columns: number; aspect: string; note: string };
const LAYOUTS: Layout[] = [
  { id: 'strip3', name: 'Strip 1 × 3', count: 3, columns: 1, aspect: '2 / 3', note: 'Classic photo strip' },
  { id: 'strip4', name: 'Strip 1 × 4', count: 4, columns: 1, aspect: '2 / 3', note: 'Long memories' },
  { id: 'grid22', name: 'Classic 2 × 2', count: 4, columns: 2, aspect: '1 / 1', note: 'Four little moments' },
  { id: 'grid23', name: 'Multi-pose 2 × 3', count: 6, columns: 2, aspect: '2 / 3', note: 'Six poses, one story' },
  { id: 'polaroid', name: 'Polaroid single', count: 1, columns: 1, aspect: '4 / 5', note: 'One frame to keep' },
  { id: 'double', name: 'Polaroid double', count: 2, columns: 2, aspect: '1 / 1', note: 'A pair of keepsakes' },
];
const FILTERS = [{ id: 'none', label: 'Original', css: 'none' }, { id: 'vintage', label: '80s cozy', css: 'sepia(.22) saturate(.85) hue-rotate(-8deg)' }, { id: 'bw', label: 'B&W', css: 'grayscale(1)' }, { id: 'sepia', label: 'Sepia', css: 'sepia(.75)' }, { id: 'warm', label: 'Warm', css: 'sepia(.18) saturate(1.3)' }];
const FRAMES = [
  { id: 'winter', name: 'Winter rose', paper: '#f8f1e5', trim: '#a95554', mark: '✦' },
  { id: 'cherry', name: 'Cherry soda', paper: '#fff0ed', trim: '#d83b58', mark: '♥' },
  { id: 'rose', name: 'Rose garden', paper: '#f8e7e9', trim: '#ad647b', mark: '❀' },
  { id: 'lavender', name: 'Lavender dream', paper: '#f0eafa', trim: '#8066a8', mark: '✿' },
  { id: 'sage', name: 'Sage botanical', paper: '#eaf0e5', trim: '#58755d', mark: '❧' },
  { id: 'lemon', name: 'Lemon cream', paper: '#fff6d9', trim: '#b68a28', mark: '✳' },
  { id: 'sky', name: 'Baby blue', paper: '#e8f3f7', trim: '#5687a2', mark: '☁' },
  { id: 'peach', name: 'Peachy', paper: '#fff0e4', trim: '#c77b57', mark: '♡' },
  { id: 'disco', name: 'Disco 80s', paper: '#f3e5f0', trim: '#9b4c94', mark: '✦' },
  { id: 'checker', name: 'Picnic check', paper: '#fff5e8', trim: '#b65350', mark: '▦' },
  { id: 'midnight', name: 'Midnight blue', paper: '#e8eaf2', trim: '#424c75', mark: '☾' },
  { id: 'kraft', name: 'Kraft paper', paper: '#ead6b8', trim: '#70513e', mark: '✎' },
  { id: 'candy', name: 'Candy stripe', paper: '#fff0f4', trim: '#cb5575', mark: '✿' },
  { id: 'chrome', name: 'Silver star', paper: '#eef0f1', trim: '#64717a', mark: '✧' },
  { id: 'tropical', name: 'Tropical', paper: '#e8f2e8', trim: '#377c6a', mark: '❋' },
  { id: 'minimal', name: 'Minimal cream', paper: '#faf8f2', trim: '#867a68', mark: '·' },
];

export function PhotoboxTool() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const rtcRef = useRef<RTCPeerConnection | null>(null);
  const hostRef = useRef(false);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const [layoutId, setLayoutId] = useState('strip4');
  const [frameId, setFrameId] = useState('winter');
  const [filter, setFilter] = useState('vintage');
  const [delay, setDelay] = useState(3);
  const [photos, setPhotos] = useState<string[]>([]);
  const [cameraOn, setCameraOn] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [error, setError] = useState('');
  const [shared, setShared] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [roomStatus, setRoomStatus] = useState('Belum terhubung');
  const [isHost, setIsHost] = useState(false);
  const [remoteReady, setRemoteReady] = useState(false);
  const layout = LAYOUTS.find((item) => item.id === layoutId)!;
  const selectedFilter = FILTERS.find((item) => item.id === filter)!.css;
  const frame = FRAMES.find((item) => item.id === frameId)!;

  useEffect(() => () => { socketRef.current?.close(); rtcRef.current?.close(); streamRef.current?.getTracks().forEach((track) => track.stop()); }, []);
  useEffect(() => { if (videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current; }, [cameraOn]);

  async function toggleCamera() {
    if (cameraOn) { streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; setCameraOn(false); return; }
    try { setError(''); streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); setCameraOn(true); }
    catch { setError('Kamera tidak dapat dibuka. Izinkan akses kamera atau unggah foto dari perangkat.'); }
  }
  function takePhoto() {
    if (!videoRef.current || videoRef.current.readyState < 2) return;
    const canvas = document.createElement('canvas'); canvas.width = videoRef.current.videoWidth; canvas.height = videoRef.current.videoHeight;
    const context = canvas.getContext('2d'); if (!context) return;
    context.filter = selectedFilter; context.translate(canvas.width, 0); context.scale(-1, 1); context.drawImage(videoRef.current, 0, 0);
    const photo = canvas.toDataURL('image/jpeg', .94);
    setPhotos((current) => [...current, photo].slice(-layout.count));
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'capture', photo }));
    setFlash(true); window.setTimeout(() => setFlash(false), 220);
  }
  function startSequence() {
    if (!cameraOn) { void toggleCamera(); return; }
    if (photos.length >= layout.count) setPhotos([]);
    let remaining = delay; setCountdown(remaining);
    const timer = window.setInterval(() => { remaining -= 1; if (remaining <= 0) { window.clearInterval(timer); setCountdown(null); takePhoto(); } else setCountdown(remaining); }, 1000);
  }
  async function connectRoom(action: 'create' | 'join') {
    if (!streamRef.current) { try { streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); setCameraOn(true); } catch { setError('Izinkan kamera sebelum membuat atau bergabung ke sesi bersama.'); return; } }
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws/photobox`);
    socketRef.current = socket; setRoomStatus('Menghubungkan…');
    socket.onopen = () => socket.send(JSON.stringify(action === 'create' ? { type: 'create' } : { type: 'join', code: joinCode.trim() }));
    socket.onmessage = async (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'created') { setRoomCode(message.code); hostRef.current = true; setIsHost(true); setRoomStatus('Menunggu teman bergabung'); }
      if (message.type === 'joined') { setRoomCode(message.code); setRoomStatus('Terhubung ke sesi'); }
      if (message.type === 'error') setRoomStatus(message.message);
      if (message.type === 'peer-left') { setRemoteReady(false); setRoomStatus('Teman terputus'); rtcRef.current?.close(); rtcRef.current = null; }
      if (message.type === 'peer-joined') {
        setRoomStatus('Teman bergabung · menyambungkan video');
        if (hostRef.current && streamRef.current) {
          const pc = createPeer(); streamRef.current.getTracks().forEach((track) => pc.addTrack(track, streamRef.current!));
          const offer = await pc.createOffer(); await pc.setLocalDescription(offer); socket.send(JSON.stringify({ type: 'offer', description: pc.localDescription }));
        }
      }
      if (message.type === 'offer' && streamRef.current) {
        const pc = createPeer(); streamRef.current.getTracks().forEach((track) => pc.addTrack(track, streamRef.current!));
        await pc.setRemoteDescription(message.description); const answer = await pc.createAnswer(); await pc.setLocalDescription(answer); socket.send(JSON.stringify({ type: 'answer', description: pc.localDescription }));
      }
      if (message.type === 'answer') await rtcRef.current?.setRemoteDescription(message.description);
      if (message.type === 'ice' && message.candidate) await rtcRef.current?.addIceCandidate(message.candidate);
      if (message.type === 'capture' && message.photo) setPhotos((current) => [...current, message.photo].slice(-layout.count));
      if (message.type === 'countdown') { let left = message.value; setCountdown(left); const timer = window.setInterval(() => { left -= 1; if (left <= 0) { window.clearInterval(timer); setCountdown(null); takePhoto(); } else setCountdown(left); }, 1000); }
      if (message.type === 'layout') { setLayoutId(message.layoutId); setPhotos([]); }
      if (message.type === 'frame') setFrameId(message.frameId);
    };
    socket.onclose = () => setRoomStatus('Sesi berakhir');
    socket.onerror = () => setRoomStatus('Koneksi sesi gagal. Pastikan server mendukung WebSocket.');
  }
  function createPeer() {
    rtcRef.current?.close(); const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }); rtcRef.current = pc;
    pc.onicecandidate = (event) => { if (event.candidate) socketRef.current?.send(JSON.stringify({ type: 'ice', candidate: event.candidate })); };
    pc.ontrack = (event) => { if (remoteVideoRef.current) remoteVideoRef.current.srcObject = event.streams[0]; setRemoteReady(true); setRoomStatus('Video tersambung'); };
    return pc;
  }
  function sharedCountdown() {
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'countdown', value: delay }));
    startSequence();
  }
  function addUploads(files: FileList | null) {
    if (!files) return;
    Promise.all(Array.from(files).slice(0, layout.count - photos.length).map((file) => new Promise<string>((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsDataURL(file); }))).then((images) => setPhotos((current) => [...current, ...images].slice(0, layout.count)));
  }
  function download() {
    if (!photos.length) return;
    const width = 1200; const columns = layout.columns; const rows = Math.ceil(layout.count / columns); const gap = 20; const margin = 56;
    const cellW = (width - margin * 2 - gap * (columns - 1)) / columns; const cellH = cellW * (layout.aspect === '1 / 1' ? 1 : layout.aspect === '4 / 5' ? 1.25 : 1.5);
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = rows * cellH + (rows - 1) * gap + margin * 2 + 80;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.fillStyle = frame.paper; ctx.fillRect(0, 0, canvas.width, canvas.height);
    let loaded = 0; const imgs = photos.map((src) => { const img = new Image(); img.onload = () => { loaded++; if (loaded === photos.length) paint(); }; img.src = src; return img; });
    function paint() {
      imgs.forEach((img, index) => { const x = margin + (index % columns) * (cellW + gap); const y = margin + Math.floor(index / columns) * (cellH + gap); ctx!.fillStyle = '#fffdf8'; ctx!.fillRect(x - 10, y - 10, cellW + 20, cellH + 20); ctx!.strokeStyle = frame.trim; ctx!.lineWidth = 5; ctx!.strokeRect(x - 8, y - 8, cellW + 16, cellH + 16); ctx!.save(); ctx!.beginPath(); ctx!.rect(x, y, cellW, cellH); ctx!.clip(); ctx!.filter = selectedFilter; const scale = Math.max(cellW / img.width, cellH / img.height); const iw = img.width * scale; const ih = img.height * scale; ctx!.drawImage(img, x + (cellW - iw) / 2, y + (cellH - ih) / 2, iw, ih); ctx!.restore(); });
      ctx!.fillStyle = frame.trim; ctx!.font = '600 30px Georgia'; ctx!.textAlign = 'center'; ctx!.fillText(`${frame.mark}  ${frame.name}  ${frame.mark}`, width / 2, canvas.height - 26);
      const a = document.createElement('a'); a.download = `winter-photobox-${Date.now()}.jpg`; a.href = canvas!.toDataURL('image/jpeg', .94); a.click();
    }
  }

  return <div className="overflow-hidden rounded-[28px] border border-[#e9d9c7] bg-[#fbf7ef] text-[#433733] shadow-xl shadow-[#68433b]/10">
    <style>{`.pb-grain:after{content:"";pointer-events:none;position:absolute;inset:0;opacity:.12;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.28'/%3E%3C/svg%3E")}`}</style>
    <header className="relative overflow-hidden border-b border-[#eadbc9] bg-gradient-to-br from-[#fff9ef] via-[#f8eee1] to-[#f4e5df] px-6 py-7 sm:px-9">
      <div className="absolute -right-8 -top-12 h-48 w-48 rounded-full bg-[#d89a83]/15 blur-2xl" />
      <div className="relative flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.24em] text-[#a05c54]">A little winter magic</p><h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#573b38] sm:text-4xl">Photobox <span className="text-[#b87568]">✦</span></h1><p className="mt-2 max-w-xl text-sm leading-6 text-[#796661]">Simpan momen kecil dalam bingkai hangat ala kamera analog.</p></div><span className="rounded-full border border-[#e7cbbb] bg-white/70 px-3 py-1.5 text-xs font-medium text-[#91554f]">♡ winter edition</span></div>
    </header>
      <div className="flex gap-2 px-4 pt-4 sm:px-7"><button onClick={() => setShared(false)} className={`rounded-full px-4 py-2 text-xs font-semibold ${!shared ? 'bg-[#a95554] text-white' : 'border border-[#eaded1] bg-white text-[#705b55]'}`}>Solo</button><button onClick={() => setShared(true)} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${shared ? 'bg-[#a95554] text-white' : 'border border-[#eaded1] bg-white text-[#705b55]'}`}><Users size={14}/> Sesi bersama</button></div>
      {shared && <section className="mx-4 mt-4 rounded-2xl border border-[#eadbc9] bg-white/70 p-4 sm:mx-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-serif font-semibold">Sesi bersama</h2><p className="mt-1 text-xs text-[#8b7770]">{roomStatus}{roomCode ? ` · ${roomCode}` : ''}</p></div>{roomCode && <button onClick={() => void navigator.clipboard?.writeText(roomCode)} className="inline-flex items-center gap-1 rounded-lg bg-[#f7e9df] px-3 py-2 text-xs font-semibold text-[#89554d]"><Copy size={13}/> Salin kode</button>}</div><div className="mt-3 flex flex-wrap gap-2"><button onClick={() => connectRoom('create')} disabled={!!roomCode} className="rounded-lg bg-[#a95554] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Buat room</button><input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="XMAS-1234" className="w-32 rounded-lg border border-[#eaded1] bg-white px-3 py-2 text-xs uppercase"/><button onClick={() => connectRoom('join')} disabled={!!roomCode || !joinCode} className="rounded-lg border border-[#e4d4c6] bg-white px-3 py-2 text-xs font-semibold text-[#654944] disabled:opacity-50">Gabung</button></div>{remoteReady && <div className="mt-3 overflow-hidden rounded-xl border-[5px] border-white bg-[#e8dcd0] shadow" style={{ aspectRatio: layout.aspect }}><video ref={remoteVideoRef} autoPlay playsInline muted className="h-full w-full object-cover" style={{ filter: selectedFilter }}/><p className="px-2 py-1 text-[10px] text-[#806a63]">Kamera teman</p></div>}<p className="mt-2 text-[11px] text-[#8b7770]">Untuk video dua arah, kedua perangkat perlu membuka kamera. Browser meminta izin kamera saat dibuka.</p></section>}
      <div className="grid gap-6 p-4 sm:p-7 lg:grid-cols-[1.1fr_.9fr]">
      <section><div className="mb-3 flex items-center justify-between"><h2 className="font-serif text-lg font-semibold">Pilih layout</h2><span className="text-xs text-[#8b7770]">{LAYOUTS.length} bingkai</span></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{LAYOUTS.map((item) => <button key={item.id} onClick={() => { setLayoutId(item.id); setPhotos([]); if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'layout', layoutId: item.id })); }} className={`rounded-2xl border p-3 text-left transition ${layoutId === item.id ? 'border-[#bd8172] bg-[#f7e9df] ring-2 ring-[#e7c9ba]/60' : 'border-[#eaded1] bg-white/70 hover:border-[#d7aa9a]'}`}><div className="mx-auto mb-3 flex h-[74px] w-[58px] items-center justify-center rounded-md bg-[#fffdf9] p-1.5 shadow-sm" style={{ aspectRatio: item.aspect }}><div className="grid h-full w-full gap-1" style={{ gridTemplateColumns: `repeat(${item.columns}, 1fr)`, gridTemplateRows: `repeat(${Math.ceil(item.count / item.columns)}, 1fr)` }}>{Array.from({ length: item.count }, (_, i) => <span key={i} className="rounded-[3px] bg-[#d6b8a8]" />)}</div></div><span className="block text-xs font-semibold">{item.name}</span><span className="mt-1 block text-[10px] text-[#8b7770]">{item.note}</span></button>)}</div>
      <div className="mt-6 mb-2 flex items-center justify-between"><h2 className="font-serif text-lg font-semibold">Pilih desain bingkai</h2><span className="text-xs text-[#8b7770]">{FRAMES.length} gaya</span></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{FRAMES.map((item) => <button key={item.id} type="button" onClick={() => { setFrameId(item.id); if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'frame', frameId: item.id })); }} className={`flex items-center gap-2 rounded-xl border p-2 text-left text-[11px] font-medium transition ${frameId === item.id ? 'border-[#bd8172] ring-2 ring-[#e7c9ba]/60' : 'border-[#eaded1] hover:border-[#d7aa9a]'}`}><span className="grid h-9 w-8 shrink-0 place-items-center rounded border-2 bg-white text-base" style={{ borderColor: item.trim, color: item.trim, backgroundColor: item.paper }}>{item.mark}</span>{item.name}</button>)}</div>
      <div className="mt-6 mb-2 flex items-center justify-between"><h2 className="font-serif text-lg font-semibold">Nuansa film</h2><Sparkles size={16} className="text-[#b87869]" /></div><div className="flex flex-wrap gap-2">{FILTERS.map((item) => <button key={item.id} onClick={() => setFilter(item.id)} className={`rounded-full border px-3 py-1.5 text-xs transition ${filter === item.id ? 'border-[#b97a6b] bg-[#b97a6b] text-white' : 'border-[#eaded1] bg-white/70 text-[#705b55]'}`}>{item.label}</button>)}</div>
      <div className="mt-5 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-xs text-[#796661]"><Timer size={15} /> Hitung mundur <select value={delay} onChange={(e) => setDelay(Number(e.target.value))} className="rounded-lg border border-[#eaded1] bg-white px-2 py-1.5 text-[#573b38]">{[3,5,10].map((n) => <option key={n}>{n}</option>)}</select> detik</label><label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#eaded1] bg-white px-3 py-2 text-xs font-medium text-[#705b55] hover:border-[#bd8172]"><ImagePlus size={15} /> Unggah foto<input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => addUploads(e.target.files)} /></label></div>
      </section>
      <section><div className="mb-3 flex items-center justify-between"><h2 className="font-serif text-lg font-semibold">Studio foto</h2><span className="text-xs text-[#8b7770]">{photos.length} / {layout.count} foto</span></div><div className="relative overflow-hidden rounded-2xl border-[9px] bg-[#e8dcd0] shadow-md" style={{ aspectRatio: layout.aspect, borderColor: frame.trim }}><video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" style={{ filter: selectedFilter, transform: 'scaleX(-1)', display: cameraOn ? 'block' : 'none' }} />{!cameraOn && <div className="flex h-full min-h-56 flex-col items-center justify-center gap-3" style={{ backgroundColor: frame.paper, color: frame.trim }}><Camera size={38} strokeWidth={1.2} /><span className="text-sm">Kamera siap mengabadikan</span><span>{frame.mark} {frame.name} {frame.mark}</span></div>}{flash && <div className="absolute inset-0 bg-white" />}{countdown !== null && <div className="absolute inset-0 grid place-items-center bg-black/20"><span className="font-serif text-7xl font-bold text-white drop-shadow-lg">{countdown}</span></div>}<div className="pb-grain pointer-events-none absolute inset-0" />{photos.length > 0 && <div className="absolute bottom-2 left-2 flex gap-1.5">{photos.map((photo, i) => <img key={`${photo}-${i}`} src={photo} className="h-12 w-9 rounded border-2 border-white object-cover shadow" style={{ filter: selectedFilter }} />)}</div>}</div>
      {error && <p role="alert" className="mt-2 text-xs text-[#a23e3e]">{error}</p>}<div className="mt-3 flex gap-2"><button onClick={toggleCamera} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#e4d4c6] bg-white px-3 py-2.5 text-sm font-medium text-[#654944] hover:bg-[#fffaf5]">{cameraOn ? <X size={16} /> : <Video size={16} />}{cameraOn ? 'Matikan kamera' : 'Buka kamera'}</button><button onClick={shared ? sharedCountdown : startSequence} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#a95554] px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#914949]"><Camera size={16} />{photos.length >= layout.count ? 'Ulangi sesi' : 'Ambil foto'}</button></div><div className="mt-2 flex gap-2"><button disabled={!photos.length} onClick={download} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#ead5be] px-3 py-2.5 text-sm font-semibold text-[#654944] transition hover:bg-[#e2c7aa] disabled:cursor-not-allowed disabled:opacity-50"><Download size={16} /> Unduh kolase</button><button onClick={() => setPhotos([])} disabled={!photos.length} aria-label="Hapus semua foto" className="rounded-xl border border-[#e4d4c6] bg-white px-3 text-[#806a63] hover:bg-[#fffaf5] disabled:opacity-40"><RotateCcw size={16} /></button></div><p className="mt-2 text-[11px] leading-5 text-[#8b7770]">Foto diproses di perangkat ini. Unduhan kolase disimpan sebagai JPEG.</p></section>
    </div>
    <footer className="flex items-center justify-center gap-2 border-t border-[#eadbc9] bg-[#f8f0e6] px-4 py-3 text-xs text-[#947b70]"><Sparkles size={13} /> made for the moments you want to keep <span>♡</span></footer>
  </div>;
}
