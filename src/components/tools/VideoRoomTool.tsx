import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from 'react';
import {
  ArrowLeft, AudioLines, Circle, Copy, Download, Ellipsis, ExternalLink, FlipHorizontal2, Gamepad2, LayoutGrid, Maximize, MessageSquare,
  Mic, MicOff, Minimize, Minus, MonitorUp, Moon, MousePointer2, PhoneOff, ScanFace, Sun, UsersRound, Video, VideoOff, X,
} from 'lucide-react';
import {
  ConnectionState, LocalVideoTrack, Room, RoomEvent, Track, VideoPresets,
  type LocalParticipant, type RemoteParticipant,
} from 'livekit-client';
import { recordLocally, type LocalRecording } from './video-room/recording';
import { readVideoNetworkStats, type VideoNetworkStats } from './video-room/network-stats';
import { useMeetingChat } from './video-room/meeting-chat';
import { MeetingGamePanel } from './video-room/MeetingGamePanel';
import { useMeetingGame } from './video-room/meeting-game';
import { ChatPanel } from './video-room/ChatPanel';
import { BrandMark, BrandName } from '../layout/BrandMark';
import type { SeasonalTheme } from '../layout/SeasonalEffects';
import { readCameraFlip, rememberCameraFlip } from '../../utils/camera-orientation';
import { toolBrandPalette, toolWordmark } from '../layout/tool-wordmark';
import './video-room/room.css';

const CAMERA_FLIP_ATTRIBUTE = 'fwt.cameraFlipped';
const POINTER_TOPIC = 'fwt.pointer.v1';
const INVITE = /^[A-Za-z0-9_-]{32}$/;
const participantName = (participant: LocalParticipant | RemoteParticipant) => participant.name || 'Peserta';
const errorMessages: Record<string, string> = {
  configuration: 'Layanan panggilan belum dikonfigurasi.',
  missing: 'Ruang sudah berakhir atau tautannya tidak valid. Minta undangan baru.',
  full: 'Ruang sudah penuh.',
  rate: 'Terlalu banyak percobaan. Coba lagi sebentar.',
  capacity: 'Layanan sedang penuh. Coba lagi sebentar.',
  provider: 'Server panggilan tidak dapat dijangkau.',
};

function readInvite(value: string) {
  try {
    const code = new URLSearchParams(new URL(value).hash.slice(1)).get('room');
    return INVITE.test(code ?? '') ? code ?? '' : '';
  } catch {
    return INVITE.test(value) ? value : '';
  }
}

function inviteLink(code: string, standalone = false) {
  const url = new URL('/', location.origin);
  url.searchParams.set('videoRoom', '');
  if (standalone) url.searchParams.set('view', 'meeting');
  if (code) url.hash = new URLSearchParams({ room: code }).toString();
  return url.href;
}

function VideoTrack({ track, source, videoRef, flipped = false }: {
  track: Track; source: 'camera' | 'screen'; videoRef?: React.RefObject<HTMLVideoElement | null>; flipped?: boolean;
}) {
  const ownRef = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? ownRef;
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    track.attach(video);
    return () => { track.detach(video); };
  }, [track, ref]);
  return <video ref={ref} muted playsInline autoPlay data-recording-source={source} data-camera-flipped={flipped || undefined} />;
}

function RemoteAudio({ track }: { track: Track }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    track.attach(audio);
    return () => { track.detach(audio); };
  }, [track]);
  return <audio ref={ref} autoPlay />;
}

function videoBounds(video: HTMLVideoElement) {
  const { width, height, left, top } = video.getBoundingClientRect();
  if (!width || !height || !video.videoWidth || !video.videoHeight) return null;
  const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
  const w = video.videoWidth * scale;
  const h = video.videoHeight * scale;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h, left, top };
}

function ScreenStage({ room, owner, track, pointerEnabled }: {
  room: Room; owner: LocalParticipant | RemoteParticipant; track: Track; pointerEnabled: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);
  const lastSent = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isPresenter = owner.identity === room.localParticipant.identity;

  function show(x: number, y: number) {
    const element = pointer.current;
    const box = video.current && videoBounds(video.current);
    if (!box || !element) return;
    element.dataset.x = String(x);
    element.dataset.y = String(y);
    element.style.transform = `translate(${box.x + x * box.w}px, ${box.y + y * box.h}px)`;
    element.hidden = false;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { element.hidden = true; }, 700);
  }

  useEffect(() => {
    function receive(data: Uint8Array, sender?: RemoteParticipant, _kind?: unknown, topic?: string) {
      if (topic !== POINTER_TOPIC || sender?.identity !== owner.identity || data.byteLength !== 4) return;
      const payload = new DataView(data.buffer, data.byteOffset, data.byteLength);
      show(payload.getUint16(0) / 65535, payload.getUint16(2) / 65535);
    }
    room.on(RoomEvent.DataReceived, receive);
    return () => {
      room.off(RoomEvent.DataReceived, receive);
      clearTimeout(timer.current);
      if (pointer.current) pointer.current.hidden = true;
    };
  }, [room, owner.identity]);

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!pointerEnabled || !isPresenter || !video.current || performance.now() - lastSent.current < 40) return;
    const box = videoBounds(video.current);
    if (!box) return;
    const x = (event.clientX - box.left - box.x) / box.w;
    const y = (event.clientY - box.top - box.y) / box.h;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    lastSent.current = performance.now();
    show(x, y);
    const data = new Uint8Array(4);
    const payload = new DataView(data.buffer);
    payload.setUint16(0, Math.round(x * 65535));
    payload.setUint16(2, Math.round(y * 65535));
    void room.localParticipant.publishData(data, { reliable: false, topic: POINTER_TOPIC }).catch(() => {});
  }

  return <div className={`video-room__screen ${pointerEnabled && isPresenter ? 'video-room__screen--pointer' : ''}`} onPointerMove={move} onPointerDown={move}>
    <VideoTrack track={track} source="screen" videoRef={video} />
    <span className="video-room__pointer" ref={pointer} hidden aria-hidden="true" />
    <span className="video-room__video-label">Layar · {participantName(owner)}</span>
  </div>;
}

function saveFile(blob: Blob) {
  const location = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = location;
  link.download = `ruang-video-${new Date().toISOString().replace(/[:.]/g, '-')}.${blob.type.startsWith('video/mp4') ? 'mp4' : 'webm'}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(location), 30_000);
}

function DevicePicker({ kind, label, devices, value, onChange, disabled }: {
  kind: 'audioinput' | 'videoinput';
  label: string;
  devices: MediaDeviceInfo[];
  value: string;
  onChange: (deviceId: string) => void;
  disabled: boolean;
}) {
  const inputs = devices.filter((device) => device.kind === kind && device.deviceId && device.deviceId !== 'default');
  return <label>{label}
    <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
      <option value="">Default sistem</option>
      {inputs.map((device, index) => <option key={device.deviceId} value={device.deviceId}>
        {device.label || `${label} ${index + 1}`}
      </option>)}
    </select>
  </label>;
}

export default function VideoRoomTool({
  standalone = false, seasonalTheme, darkMode, onToggleDarkMode,
  minimized = false, onConnectionChange, onMinimize, onRestore, onDismiss,
}: {
  standalone?: boolean; seasonalTheme: SeasonalTheme; darkMode: boolean; onToggleDarkMode: () => void;
  minimized?: boolean; onConnectionChange?: (connected: boolean) => void;
  onMinimize?: () => void; onRestore?: () => void; onDismiss?: () => void;
}) {
  const [room] = useState(() => new Room({
    adaptiveStream: true,
    dynacast: true,
    videoCaptureDefaults: { resolution: VideoPresets.h540.resolution },
    audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    publishDefaults: { simulcast: true, videoSimulcastLayers: [VideoPresets.h180] },
    dataStream: { maxPayloadByteLength: 65_536, maxOpenStreamsPerParticipant: 4 },
  }));
  const [name, setName] = useState('');
  const [code, setCode] = useState(() => readInvite(location.href));
  const [ready, setReady] = useState<boolean | null>(null);
  const [joining, setJoining] = useState(false);
  const [connected, setConnected] = useState(false);
  const [sidePanel, setSidePanel] = useState<'chat' | 'people' | 'game' | null>(null);
  const [layout, setLayout] = useState<'gallery' | 'speaker'>('gallery');
  const chat = useMeetingChat(room, connected, sidePanel === 'chat');
  const sideTitle = useRef<HTMLHeadingElement>(null);
  const chatButton = useRef<HTMLButtonElement>(null);
  const peopleButton = useRef<HTMLButtonElement>(null);
  const gameButton = useRef<HTMLButtonElement>(null);
  const game = useMeetingGame(room, connected);
  const [preview, setPreview] = useState(false);
  const [cameraFlipped, setCameraFlipped] = useState(readCameraFlip);
  const [startMic, setStartMic] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [cameraDevice, setCameraDevice] = useState('');
  const [micDevice, setMicDevice] = useState('');
  const [error, setError] = useState('');
  const [hint, setHint] = useState('');
  const [changing, setChanging] = useState(false);
  const [, refresh] = useState(0);
  const [screenOwner, setScreenOwner] = useState('');
  const [pointer, setPointer] = useState(false);
  const [shareAudio, setShareAudio] = useState(true);
  const [blur, setBlur] = useState(false);
  const [recording, setRecording] = useState(false);
  const [saved, setSaved] = useState<Blob | null>(null);
  const [network, setNetwork] = useState<VideoNetworkStats | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const restoreButton = useRef<HTMLButtonElement>(null);

  useEffect(() => { onConnectionChange?.(connected); }, [connected, onConnectionChange]);
  useEffect(() => { if (minimized) restoreButton.current?.focus(); }, [minimized]);
  const panel = useRef<HTMLElement>(null);
  const stage = useRef<HTMLElement>(null);
  const previewVideo = useRef<HTMLVideoElement>(null);
  const previewStream = useRef<MediaStream | null>(null);
  const recorder = useRef<LocalRecording | null>(null);
  const alive = useRef(false);
  const connecting = useRef<AbortController | null>(null);
  const deliberateExit = useRef(false);

  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    void fetch('/api/video-rooms', { signal: controller.signal })
      .then(async (response) => response.ok && Boolean((await response.json()).configured))
      .then(setReady).catch(() => { if (!controller.signal.aborted) setReady(false); });

    const redraw = () => refresh((value) => value + 1);
    const disconnected = () => {
      void recorder.current?.stop();
      setConnected(false);
      setSidePanel(null);
      setBlur(false);
      setPointer(false);
      setScreenOwner('');
      setNetwork(null);
      if (!deliberateExit.current) setError('Panggilan terputus. Masuk kembali untuk melanjutkan.');
    };
    const events = [
      RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackPublished,
      RoomEvent.TrackUnpublished, RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed,
      RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted,
      RoomEvent.ParticipantAttributesChanged, RoomEvent.ActiveSpeakersChanged, RoomEvent.ConnectionQualityChanged,
      RoomEvent.ConnectionStateChanged, RoomEvent.AudioPlaybackStatusChanged,
    ];
    events.forEach((event) => room.on(event, redraw));
    room.on(RoomEvent.Disconnected, disconnected);
    return () => {
      alive.current = false;
      controller.abort();
      connecting.current?.abort();
      events.forEach((event) => room.off(event, redraw));
      room.off(RoomEvent.Disconnected, disconnected);
      void (recorder.current?.stop() ?? Promise.resolve()).finally(() => { void room.disconnect(); });
    };
  }, [room]);

  useEffect(() => {
    if (sidePanel) sideTitle.current?.focus();
  }, [sidePanel]);

  useEffect(() => {
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === panel.current);
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!media?.enumerateDevices) return;
    let active = true;
    const update = async () => {
      const inputs = await media.enumerateDevices().catch(() => null);
      if (!active || !inputs) return;
      setDevices(inputs);
      setCameraDevice((id) => inputs.some((device) => device.deviceId === id) ? id : '');
      setMicDevice((id) => inputs.some((device) => device.deviceId === id) ? id : '');
    };
    void update();
    media.addEventListener('devicechange', update);
    return () => {
      active = false;
      media.removeEventListener('devicechange', update);
    };
  }, []);

  useEffect(() => {
    if (!startMic || connected || joining) return;
    let stopped = false;
    const checkMicrophone = async () => {
      try {
        const media = navigator.mediaDevices;
        const stream = await media.getUserMedia({ audio: micDevice ? { deviceId: { exact: micDevice } } : true });
        try {
          if (stopped) return;
          const inputs = await media.enumerateDevices().catch(() => null);
          if (!stopped && inputs) setDevices(inputs);
        } finally {
          stream.getTracks().forEach((track) => track.stop());
        }
      } catch {
        if (!stopped) {
          setStartMic(false);
          setError('Mikrofon tidak tersedia. Periksa izin browser atau masuk tanpa mikrofon.');
        }
      }
    };
    void checkMicrophone();
    return () => { stopped = true; };
  }, [startMic, micDevice, connected, joining]);

  useEffect(() => {
    if (!preview || connected || joining) return;
    let stopped = false;
    const open = async () => {
      try {
        const media = navigator.mediaDevices;
        const stream = await media.getUserMedia({
          video: { width: { ideal: 640 }, deviceId: cameraDevice ? { exact: cameraDevice } : undefined },
          audio: false,
        });
        if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; }
        previewStream.current = stream;
        if (previewVideo.current) previewVideo.current.srcObject = stream;
        const inputs = await media.enumerateDevices().catch(() => null);
        if (!stopped && inputs) setDevices(inputs);
      } catch {
        if (!stopped) {
          setPreview(false);
          setError('Kamera tidak tersedia. Periksa izin browser atau masuk tanpa kamera.');
        }
      }
    };
    void open();
    return () => {
      stopped = true;
      previewStream.current?.getTracks().forEach((track) => track.stop());
      previewStream.current = null;
    };
  }, [preview, cameraDevice, connected, joining]);

  useEffect(() => {
    if (!connected) return;
    let active = true;
    const sample = async () => {
      const participants = [room.localParticipant, ...room.remoteParticipants.values()];
      const track = participants.flatMap((person) => [...person.trackPublications.values()])
        .find((publication) => publication.track)?.track;
      try {
        const report = await track?.getRTCStatsReport();
        if (!active || room.state === ConnectionState.Disconnected) return;
        setNetwork(readVideoNetworkStats(report));
      } catch { if (active) setNetwork(null); }
    };
    void sample();
    const timer = setInterval(() => void sample(), 3000);
    return () => { active = false; clearInterval(timer); };
  }, [connected, room]);

  useEffect(() => {
    if (!recording && !saved) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [recording, saved]);

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (connecting.current || !ready || !name.trim()) return;
    const invite = code.trim() && readInvite(code.trim());
    if (code.trim() && !invite) { setError('Masukkan tautan undangan atau kode ruang yang valid.'); return; }
    const attempt = new AbortController();
    connecting.current = attempt;
    deliberateExit.current = false;
    setError('');
    setHint('');
    setJoining(true);
    previewStream.current?.getTracks().forEach((track) => track.stop());
    try {
      const response = await fetch('/api/video-rooms', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: attempt.signal,
        body: JSON.stringify({ action: invite ? 'join' : 'create', name, room: invite || undefined }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(errorMessages[data.error] ?? 'Ruang tidak bisa dibuka. Periksa jaringan dan coba lagi.');
      await room.connect(data.url, data.token);
      if (attempt.signal.aborted) { await room.disconnect(); return; }
      setCode(data.room);
      history.replaceState(history.state, '', inviteLink(data.room, standalone));
      setConnected(true);
      void room.startAudio().catch(() => {});
      if (cameraFlipped) {
        try { await room.localParticipant.setAttributes({ [CAMERA_FLIP_ATTRIBUTE]: '1' }); }
        catch { if (!attempt.signal.aborted) setHint('Arah kamera belum tersinkron. Coba opsi Balik kamera di rapat.'); }
      }
      if (attempt.signal.aborted) return;
      const permissions = await Promise.allSettled([
        ...(preview ? [room.localParticipant.setCameraEnabled(true, { deviceId: cameraDevice || undefined })] : []),
        ...(startMic ? [room.localParticipant.setMicrophoneEnabled(true, { deviceId: micDevice || undefined })] : []),
      ]);
      if (!attempt.signal.aborted && permissions.some((result) => result.status === 'rejected')) {
        setError('Anda sudah masuk. Kamera atau mikrofon belum aktif. Periksa izin browser.');
      }
    } catch (cause) {
      if (!attempt.signal.aborted) {
        setError(cause instanceof Error && Object.values(errorMessages).includes(cause.message)
          ? cause.message : 'Ruang tidak bisa dibuka. Periksa jaringan dan coba lagi.');
      }
    } finally {
      connecting.current = null;
      if (!attempt.signal.aborted) setJoining(false);
    }
  }

  const local = room.localParticipant;
  const participants = [local, ...room.remoteParticipants.values()];
  const screens = participants.filter((person) => person.getTrackPublication(Track.Source.ScreenShare)?.track);
  const presenter = screens.find((person) => person.identity === screenOwner) ?? screens[0];
  const screen = presenter?.getTrackPublication(Track.Source.ScreenShare)?.track;
  const screenAudio = presenter?.getTrackPublication(Track.Source.ScreenShareAudio);
  const recorders = participants.filter((person) => person.attributes.fwtRecording === 'yes' || (person === local && recording));
  const sharing = local.isScreenShareEnabled;
  const canShare = typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  const spotlight = !screen && layout === 'speaker' && participants.length > 1
    ? room.activeSpeakers[0]?.identity ?? participants[1].identity
    : null;

  function closePanel() {
    const trigger = { chat: chatButton, people: peopleButton, game: gameButton }[sidePanel ?? 'people'];
    setSidePanel(null);
    trigger.current?.focus();
  }

  async function media(job: () => Promise<unknown>, message: string) {
    if (changing) return;
    setChanging(true);
    setError('');
    try { await job(); }
    catch { setError(message); }
    finally { if (alive.current) setChanging(false); }
  }

  async function leave() {
    const keepDownload = Boolean(recorder.current || saved);
    deliberateExit.current = true;
    await recorder.current?.stop();
    await room.disconnect();
    setConnected(false);
    setPreview(false);
    setStartMic(false);
    setHint('');
    if (minimized && !keepDownload) onDismiss?.();
  }

  function toggleCameraFlip() {
    const next = !cameraFlipped;
    const update = () => {
      setCameraFlipped(next);
      rememberCameraFlip(next);
    };
    if (!connected) { update(); return; }
    return media(async () => {
      await room.localParticipant.setAttributes({ [CAMERA_FLIP_ATTRIBUTE]: next ? '1' : '' });
      update();
    }, 'Arah kamera belum bisa diubah. Coba lagi.');
  }

  function toggleCamera() {
    return media(async () => {
      await local.setCameraEnabled(!local.isCameraEnabled, { deviceId: cameraDevice || undefined });
      if (!local.isCameraEnabled) {
        const camera = local.getTrackPublication(Track.Source.Camera)?.track;
        if (camera instanceof LocalVideoTrack) await camera.stopProcessor();
        setBlur(false);
      }
    }, 'Kamera belum bisa diubah. Periksa izin browser.');
  }

  function toggleBlur() {
    return media(async () => {
      const camera = local.getTrackPublication(Track.Source.Camera)?.track;
      if (!(camera instanceof LocalVideoTrack) || !local.isCameraEnabled) throw new Error();
      if (blur) {
        await camera.stopProcessor();
        setBlur(false);
        return;
      }
      const effects = await import('@livekit/track-processors');
      if (!effects.supportsBackgroundProcessors()) throw new Error();
      await camera.setProcessor(effects.BackgroundProcessor({
        mode: 'background-blur',
        blurRadius: 10,
        assetPaths: {
          tasksVisionFileSet: '/assets/video-effects-0.10.14',
          modelAssetPath: '/video-effects/selfie-segmenter-v1.tflite',
        },
      }));
      setBlur(true);
    }, 'Blur tidak tersedia di browser atau perangkat ini. Panggilan tetap berjalan.');
  }

  async function toggleRecord() {
    if (recorder.current) { await recorder.current.stop(); return; }
    if (saved) { setHint('Unduh rekaman sebelumnya sebelum mulai lagi.'); return; }
    if (!stage.current || changing) return;
    await media(async () => {
      try {
        recorder.current = await recordLocally(
          stage.current!,
          () => [local, ...room.remoteParticipants.values()].flatMap((person) =>
            [...person.audioTrackPublications.values()].flatMap((publication) =>
              publication.track && !publication.isMuted ? [publication.track.mediaStreamTrack] : [])),
          () => local.setAttributes({ fwtRecording: 'yes' }),
          (blob, limited) => {
            recorder.current = null;
            void local.setAttributes({ fwtRecording: 'no' }).catch(() => {});
            if (!alive.current) { saveFile(blob); return; }
            setRecording(false);
            setSaved(blob);
            setHint(limited ? 'Batas ukuran tercapai. Unduh rekaman untuk menyimpannya.' : 'Rekaman siap diunduh.');
          },
          () => {
            recorder.current = null;
            void local.setAttributes({ fwtRecording: 'no' }).catch(() => {});
            if (alive.current) { setRecording(false); setError('Rekaman berhenti karena masalah di browser.'); }
          },
        );
        if (!alive.current) { await recorder.current.stop(); return; }
        setRecording(true);
      } catch (cause) {
        void local.setAttributes({ fwtRecording: 'no' }).catch(() => {});
        throw cause;
      }
    }, 'Rekaman lokal tidak dapat dimulai. Coba Chromium desktop atau periksa izin audio.');
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteLink(code));
      setHint('Tautan undangan disalin.');
    } catch { setHint('Salin tautan undangan dari bilah alamat.'); }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === panel.current) await document.exitFullscreen();
      else await panel.current?.requestFullscreen();
    } catch { setHint('Layar penuh tidak tersedia. Gunakan tab rapat untuk tampilan fokus.'); }
  }

  return <section ref={panel} className={`video-room${standalone ? '' : ' video-room--embedded'}${minimized ? ' video-room--floating' : ''} ${connected ? 'video-room--in-call' : 'video-room--prejoin'}`}
    onKeyDown={(event) => { if (event.key === 'Escape' && sidePanel && !document.fullscreenElement) closePanel(); }}>
    <header className="video-room__header">
      <div className="video-room__identity" data-brand-palette={toolBrandPalette('video-room')}>
        {standalone || fullscreen
          ? <span className="video-room__brand">
            <BrandMark theme={seasonalTheme} />
            <BrandName name={toolWordmark('video-room')} />
          </span>
          : <span className="video-room__mark"><BrandMark theme={seasonalTheme} /></span>}
        <div>
          <h1>Ruang Video</h1>
          {connected && <p><UsersRound size={14} aria-hidden="true" /> {participants.length}/8 peserta
            <span aria-label="Kualitas koneksi">· {room.state === ConnectionState.Reconnecting ? 'Menyambung ulang' : local.connectionQuality === 'poor' ? 'Koneksi lemah' : 'Terhubung'}
              {network?.relay ? ` · TURN${network.relayProtocol ? ' ' + network.relayProtocol.toUpperCase() : ''}` : ''}
              {network?.rtt != null ? ` · RTT ${network.rtt} ms` : ''}</span></p>}
        </div>
      </div>
      {recorders.length > 0 && connected && <p className="video-room__recording" role="status"><Circle size={10} fill="currentColor" /> Merekam lokal · {recorders.map(participantName).join(', ')}</p>}
      {minimized ? <div className="video-room__floating-actions">
        <button type="button" ref={restoreButton} aria-label="Buka kembali rapat" title="Buka kembali rapat" onClick={onRestore}><Maximize size={16} /></button>
        {!connected && !saved && <button type="button" aria-label="Tutup panel rapat" title="Tutup panel rapat" onClick={onDismiss}><X size={16} /></button>}
      </div> : <div className="video-room__header-actions">
        {standalone && !connected && <a className="video-room__link" href="/"><ArrowLeft size={16} aria-hidden="true" /> Semua alat</a>}
        {connected && <button type="button" onClick={() => void copy()}><Copy size={16} aria-hidden="true" /> Salin undangan</button>}
        {connected && onMinimize && !fullscreen && <button type="button" aria-label="Kecilkan rapat" title="Kecilkan rapat" onClick={onMinimize}><Minus size={18} /></button>}
        {document.fullscreenEnabled && <button type="button" aria-label={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          title={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'} aria-pressed={fullscreen} onClick={() => void toggleFullscreen()}>
          {fullscreen ? <Minimize size={17} aria-hidden="true" /> : <Maximize size={17} aria-hidden="true" />}
          {fullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
        </button>}
        {!standalone && <a className="video-room__link" aria-label="Buka tab rapat" title="Buka tab rapat" href={inviteLink(readInvite(code.trim()), true)} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={17} aria-hidden="true" />
          {!document.fullscreenEnabled && 'Tab rapat'}
        </a>}
        {(standalone || fullscreen) && <button type="button" aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          title={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'} onClick={onToggleDarkMode}>
          {darkMode ? <Sun size={17} /> : <Moon size={17} />}
        </button>}
      </div>}
    </header>
    {error && <p className="video-room__status video-room__status--error" role="alert">{error}</p>}
    {hint && <p className="video-room__status video-room__banner" role="status">{hint}</p>}
    {saved && <div className="video-room__download">
      <button type="button" onClick={() => { saveFile(saved); setSaved(null); setHint('Unduhan rekaman dimulai.'); }}><Download size={17} /> Unduh rekaman</button>
      <span>{(saved.size / 1024 / 1024).toFixed(1)} MB · tersimpan sementara di tab ini</span>
    </div>}
    {!connected ? minimized ? null : <div className="video-room__lobby">
      <div className="video-room__preflight">
        <div className="video-room__preview" data-camera={preview && !joining}>
          {preview && !joining ? <video ref={previewVideo} muted playsInline autoPlay data-camera-flipped={cameraFlipped || undefined} /> : <div className="video-room__preview-off">
            <VideoOff size={28} aria-hidden="true" /><span>Kamera mati</span>
          </div>}
          <div className="video-room__preview-name">{name.trim() || 'Pratinjau Anda'}</div>
          <div className="video-room__device-controls" role="group" aria-label="Kontrol sebelum masuk">
            <button type="button" aria-label="Mikrofon saat masuk" aria-pressed={startMic} disabled={joining}
              onClick={() => { setError(''); setStartMic(!startMic); }}>
              {startMic ? <Mic size={19} aria-hidden="true" /> : <MicOff size={19} aria-hidden="true" />}
              Mikrofon
            </button>
            <button type="button" aria-pressed={preview} disabled={joining}
              onClick={() => { setError(''); setPreview(!preview); }}>
              {preview ? <Video size={19} aria-hidden="true" /> : <VideoOff size={19} aria-hidden="true" />}
              Kamera
            </button>
          </div>
        </div>
        <div className="video-room__device-pickers">
          <DevicePicker kind="audioinput" label="Perangkat mikrofon" devices={devices} value={micDevice}
            onChange={setMicDevice} disabled={joining} />
          <DevicePicker kind="videoinput" label="Perangkat kamera" devices={devices} value={cameraDevice}
            onChange={setCameraDevice} disabled={joining} />
        </div>
        <div className="video-room__camera-orientation">
          <button type="button" title="Balik kiri-kanan" aria-pressed={cameraFlipped} disabled={joining} onClick={toggleCameraFlip}>
            <FlipHorizontal2 size={17} aria-hidden="true" /> Balik kamera
          </button>
        </div>
      </div>
      <form onSubmit={(event) => void join(event)}>
        <h2>{code ? 'Bergabung ke ruang' : 'Siap untuk panggilan?'}</h2>
        <label>Nama tampilan<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nama Anda" required maxLength={48} autoComplete="name" /></label>
        <label>Tautan atau kode ruang
          <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="Kosongkan untuk membuat ruang" autoComplete="off" spellCheck={false} maxLength={400} />
        </label>
        {ready === false && <p className="video-room__status">Layanan panggilan belum dikonfigurasi.</p>}
        <button className="video-room__primary" type="submit" disabled={ready !== true || joining}>
          <Video size={17} /> {joining ? 'Menyambung…' : code ? 'Bergabung' : 'Buat ruang'}
        </button>
      </form>
    </div> : <>
      {!room.canPlaybackAudio && <button type="button" className="video-room__start-audio" onClick={() => void room.startAudio()}><AudioLines size={17} /> Aktifkan suara panggilan</button>}
      <div className="video-room__workspace" data-panel={Boolean(sidePanel)} data-game={sidePanel === 'game'}>
        <section ref={stage} className="video-room__stage" aria-label="Video peserta dan layar bersama" data-presenting={Boolean(screen)}>
          {screen && presenter && <ScreenStage key={screen.sid ?? presenter.identity} track={screen} owner={presenter} room={room} pointerEnabled={pointer} />}
          {screen && <div className="video-room__presentation-info">
            <p className="video-room__status" role="status">
              {screenAudio?.track && !screenAudio.isMuted ? 'Audio layar dibagikan' : 'Layar dibagikan tanpa audio'}
            </p>
            {screens.length > 1 && <label className="video-room__screen-select">Layar aktif
              <select value={presenter?.identity} onChange={(event) => setScreenOwner(event.target.value)}>
                {screens.map((person) => <option key={person.identity} value={person.identity}>{participantName(person)}</option>)}
              </select>
            </label>}
          </div>}
          <div className={`video-room__tiles video-room__tiles--${screen ? 'strip' : spotlight ? 'focus' : 'gallery'}`}
            data-count={participants.length} style={{ '--participants': participants.length } as CSSProperties}>
            {participants.map((person) => {
              const camera = person.getTrackPublication(Track.Source.Camera);
              const label = participantName(person) + (person === local ? ' (Anda)' : '');
              return <article key={person.identity} className="video-room__tile" data-speaking={person.isSpeaking}
                data-spotlight={person.identity === spotlight} data-recording-participant={label}>
                {camera?.track && !camera.isMuted
                  ? <VideoTrack track={camera.track} source="camera" flipped={person.attributes[CAMERA_FLIP_ATTRIBUTE] === '1'} />
                  : <div className="video-room__avatar" aria-hidden="true">{Array.from(participantName(person))[0]?.toUpperCase()}</div>}
                <div className="video-room__video-label">{!person.isMicrophoneEnabled && <MicOff size={14} aria-label="Mikrofon mati" />} {label}</div>
                {person !== local && [...person.audioTrackPublications.values()].map((publication) =>
                  publication.track && <RemoteAudio key={publication.trackSid} track={publication.track} />)}
              </article>;
            })}
          </div>
        </section>
        {sidePanel && <aside className="video-room__side" id="meeting-sidebar" aria-labelledby="meeting-side-title">
          <div className="video-room__side-header">
            <h2 id="meeting-side-title" ref={sideTitle} tabIndex={-1}>{{ chat: 'Chat rapat', people: 'Peserta rapat', game: 'Tic-tac-toe' }[sidePanel]}</h2>
            <button type="button" aria-label="Tutup panel" title="Tutup panel" onClick={closePanel}><X size={18} aria-hidden="true" /></button>
          </div>
          {sidePanel === 'chat' ? <ChatPanel chat={chat} online={room.state === ConnectionState.Connected} />
            : sidePanel === 'game' ? <MeetingGamePanel state={game} />
            : <ul className="video-room__people">
              {participants.map((person) => <li key={person.identity}>
                <span className="video-room__person-avatar" aria-hidden="true">{Array.from(participantName(person))[0]?.toUpperCase()}</span>
                <span>{participantName(person)}{person === local ? ' (Anda)' : ''}</span>
                {person.isMicrophoneEnabled ? <Mic size={16} aria-label="Mikrofon aktif" /> : <MicOff size={16} aria-label="Mikrofon mati" />}
              </li>)}
            </ul>}
        </aside>}
      </div>
      <footer className="video-room__footer">
        <div className="video-room__toolbar" role="group" aria-label="Kontrol rapat">
          <button type="button" className="video-room__floating-control" disabled={changing} aria-label="Mikrofon" title="Mikrofon" aria-pressed={local.isMicrophoneEnabled} onClick={() => void media(
            () => local.setMicrophoneEnabled(!local.isMicrophoneEnabled, { deviceId: micDevice || undefined }), 'Mikrofon belum bisa diubah. Periksa izin browser.',
          )}>{local.isMicrophoneEnabled ? <Mic size={19} /> : <MicOff size={19} />} <span className="video-room__toolbar-label">Mikrofon</span></button>
          <button type="button" className="video-room__floating-control" disabled={changing} aria-label="Kamera" title="Kamera" aria-pressed={local.isCameraEnabled} onClick={() => void toggleCamera()}>
            {local.isCameraEnabled ? <Video size={19} /> : <VideoOff size={19} />} <span className="video-room__toolbar-label">Kamera</span>
          </button>
          <button type="button" disabled={changing || !canShare} aria-label={sharing ? 'Stop berbagi' : 'Bagikan layar'}
            title={sharing ? 'Stop berbagi' : 'Bagikan layar'} aria-pressed={sharing} onClick={() => void media(async () => {
            setHint('');
            await local.setScreenShareEnabled(!sharing, { audio: shareAudio, resolution: { width: 1920, height: 1080, frameRate: 15 } });
            if (!sharing) {
              setScreenOwner(local.identity);
              if (shareAudio && !local.getTrackPublication(Track.Source.ScreenShareAudio)?.track) {
                setHint('Layar sudah dibagikan. Untuk menyertakan suara, pilih tab atau layar yang mendukung audio dan aktifkan opsi audio di pemilih browser.');
              }
            } else setPointer(false);
          }, 'Layar belum dibagikan. Pilih layar dan izinkan akses di browser.')}><MonitorUp size={19} /> <span className="video-room__toolbar-label">{sharing ? 'Stop berbagi' : 'Bagikan layar'}</span></button>
          {sharing && <button type="button" aria-label="Pointer" title="Pointer" aria-pressed={pointer} onClick={() => { setScreenOwner(local.identity); setPointer(!pointer); }}><MousePointer2 size={19} /> <span className="video-room__toolbar-label">Pointer</span></button>}
          {recording && <button type="button" className="video-room__stop-recording" aria-label="Stop rekam" title="Stop rekam" onClick={() => void toggleRecord()}><Circle size={17} fill="currentColor" /> <span className="video-room__toolbar-label">Stop rekam</span></button>}
          <button ref={chatButton} type="button" aria-label="Chat" title="Chat" aria-expanded={sidePanel === 'chat'} aria-controls={sidePanel === 'chat' ? 'meeting-sidebar' : undefined} onClick={() => setSidePanel(sidePanel === 'chat' ? null : 'chat')}>
            <MessageSquare size={19} /> <span className="video-room__toolbar-label">Chat</span> {sidePanel !== 'chat' && chat.unread > 0 && <span className="video-room__unread" role="status" aria-label={`${chat.unread} pesan baru`}>{chat.unread > 99 ? '99+' : chat.unread}</span>}
          </button>
          <button ref={peopleButton} type="button" aria-label="Peserta" title="Peserta" aria-expanded={sidePanel === 'people'} aria-controls={sidePanel === 'people' ? 'meeting-sidebar' : undefined} onClick={() => setSidePanel(sidePanel === 'people' ? null : 'people')}>
            <UsersRound size={19} /> <span className="video-room__toolbar-label">Peserta</span>
          </button>
          <button ref={gameButton} type="button" aria-label="Game" title="Game" aria-expanded={sidePanel === 'game'}
            aria-controls={sidePanel === 'game' ? 'meeting-sidebar' : undefined} onClick={() => setSidePanel(sidePanel === 'game' ? null : 'game')}>
            <Gamepad2 size={19} /> <span className="video-room__toolbar-label">Game</span>
          </button>
          <details className="video-room__more">
            <summary aria-label="Opsi rapat" title="Opsi rapat"><Ellipsis size={20} /> <span className="video-room__toolbar-label">Opsi</span></summary>
            <div className="video-room__menu">
              <button type="button" aria-pressed={layout === 'speaker'} onClick={() => setLayout(layout === 'gallery' ? 'speaker' : 'gallery')}>
                <LayoutGrid size={17} /> Fokus pembicara
              </button>
              <button type="button" disabled={joining || changing} title="Balik kiri-kanan" aria-pressed={cameraFlipped} onClick={toggleCameraFlip}>
                <FlipHorizontal2 size={17} aria-hidden="true" /> Balik kamera
              </button>
              <button type="button" disabled={changing || !local.isCameraEnabled} aria-pressed={blur} onClick={() => void toggleBlur()}><ScanFace size={17} /> Blur latar</button>
              {!recording && <button type="button" disabled={changing} onClick={() => void toggleRecord()}><Circle size={17} /> Rekam lokal</button>}
              {!sharing && canShare && <label><input type="checkbox" checked={shareAudio} disabled={changing} onChange={(event) => setShareAudio(event.target.checked)} /> Sertakan audio layar</label>}
            </div>
          </details>
          <button type="button" className="video-room__leave video-room__floating-control" aria-label="Keluar" title="Keluar" disabled={changing} onClick={() => void leave()}><PhoneOff size={19} /> <span className="video-room__toolbar-label">Keluar</span></button>
        </div>
        {recording && <p className="video-room__privacy">Biarkan tab tetap terlihat agar video terekam lancar. Rekaman dibuat di perangkat ini.</p>}
      </footer>
    </>}
  </section>;
}
