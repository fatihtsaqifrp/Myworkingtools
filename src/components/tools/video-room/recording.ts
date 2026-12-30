const MAX_BYTES = 256 * 1024 * 1024;
const WIDTH = 1280;
const HEIGHT = 720;

export type LocalRecording = { stop: () => Promise<void> };

function drawContained(context: CanvasRenderingContext2D, video: HTMLVideoElement, x: number, y: number, width: number, height: number) {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) return null;
  const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
  const w = video.videoWidth * scale;
  const h = video.videoHeight * scale;
  const left = x + (width - w) / 2;
  const top = y + (height - h) / 2;
  if (video.dataset.cameraFlipped === 'true') {
    context.save();
    context.translate(left + w, top);
    context.scale(-1, 1);
    context.drawImage(video, 0, 0, w, h);
    context.restore();
  } else {
    context.drawImage(video, left, top, w, h);
  }
  return { left, top, w, h };
}

export async function recordLocally(
  stage: HTMLElement,
  audioTracks: () => MediaStreamTrack[],
  beforeStart: () => Promise<void>,
  onComplete: (file: Blob, limitReached: boolean) => void,
  onError: () => void,
): Promise<LocalRecording> {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    throw new Error('recording-unavailable');
  }
  const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((value) => MediaRecorder.isTypeSupported(value));
  if (!mimeType) throw new Error('recording-unavailable');

  const context = new AudioContext();
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const drawing = canvas.getContext('2d');
  if (!drawing) {
    await context.close();
    throw new Error('recording-unavailable');
  }
  const destination = context.createMediaStreamDestination();
  const mixer = context.createDynamicsCompressor();
  mixer.connect(destination);
  const videoStream = canvas.captureStream(20);
  const stream = new MediaStream([...videoStream.getVideoTracks(), ...destination.stream.getAudioTracks()]);
  const sources = new Map<MediaStreamTrack, MediaStreamAudioSourceNode>();
  const chunks: Blob[] = [];
  let bytes = 0;
  let limitReached = false;
  let failed = false;
  let frames: ReturnType<typeof setInterval> | undefined;
  let mixing: ReturnType<typeof setInterval> | undefined;

  function cleanup() {
    clearInterval(frames);
    clearInterval(mixing);
    for (const source of sources.values()) source.disconnect();
    for (const track of stream.getTracks()) track.stop();
    void context.close().catch(() => {});
  }

  function updateAudio() {
    const tracks = new Set(audioTracks().filter((track) => track.readyState === 'live'));
    for (const [track, source] of sources) {
      if (tracks.has(track)) continue;
      source.disconnect();
      sources.delete(track);
    }
    for (const track of tracks) {
      if (sources.has(track)) continue;
      const source = context.createMediaStreamSource(new MediaStream([track]));
      source.connect(mixer);
      sources.set(track, source);
    }
  }

  const draw = () => {
    drawing.fillStyle = '#111b24';
    drawing.fillRect(0, 0, WIDTH, HEIGHT);
    const screen = stage.querySelector<HTMLVideoElement>('video[data-recording-source="screen"]');
    if (screen && screen.readyState >= 2) {
      const box = drawContained(drawing, screen, 0, 0, WIDTH, HEIGHT);
      const pointer = stage.querySelector<HTMLElement>('.video-room__pointer:not([hidden])');
      if (box && pointer) {
        drawing.beginPath();
        drawing.arc(box.left + Number(pointer.dataset.x) * box.w, box.top + Number(pointer.dataset.y) * box.h, 7, 0, Math.PI * 2);
        drawing.fillStyle = '#ff5353';
        drawing.fill();
        drawing.strokeStyle = '#fff';
        drawing.lineWidth = 2;
        drawing.stroke();
      }
      return;
    }
    const tiles = Array.from(stage.querySelectorAll<HTMLElement>('[data-recording-participant]')).slice(0, 8);
    const columns = Math.max(1, Math.ceil(Math.sqrt(tiles.length)));
    const rows = Math.max(1, Math.ceil(tiles.length / columns));
    const w = WIDTH / columns;
    const h = HEIGHT / rows;
    tiles.forEach((tile, i) => {
      const x = (i % columns) * w;
      const y = Math.floor(i / columns) * h;
      drawing.fillStyle = i % 2 ? '#1d3040' : '#233b48';
      drawing.fillRect(x + 2, y + 2, w - 4, h - 4);
      const video = tile.querySelector('video');
      if (video) drawContained(drawing, video, x + 2, y + 2, w - 4, h - 4);
      drawing.fillStyle = '#101820';
      drawing.fillRect(x + 8, y + h - 37, w - 16, 29);
      drawing.font = '16px sans-serif';
      drawing.fillStyle = '#fff';
      drawing.fillText(tile.dataset.recordingParticipant ?? '', x + 16, y + h - 17, w - 32);
    });
  };

  try {
    await context.resume();
    await beforeStart();
    draw();
    updateAudio();
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 1_800_000,
      audioBitsPerSecond: 96_000,
    });
    const stopped = new Promise<void>((resolve) => {
      recorder.addEventListener('stop', () => {
        cleanup();
        if (!failed && chunks.length) onComplete(new Blob(chunks, { type: recorder.mimeType }), limitReached);
        resolve();
      }, { once: true });
    });
    recorder.addEventListener('dataavailable', ({ data }) => {
      if (!data.size) return;
      chunks.push(data);
      bytes += data.size;
      if (bytes >= MAX_BYTES && recorder.state !== 'inactive') {
        limitReached = true;
        recorder.stop();
      }
    });
    recorder.addEventListener('error', () => {
      failed = true;
      onError();
    });
    recorder.start(1000);
    frames = setInterval(draw, 50);
    mixing = setInterval(updateAudio, 250);
    return {
      stop: () => {
        if (recorder.state !== 'inactive') recorder.stop();
        return stopped;
      },
    };
  } catch (error) {
    cleanup();
    throw error;
  }
}
