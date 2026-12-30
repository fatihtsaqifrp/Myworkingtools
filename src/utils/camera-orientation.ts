const CAMERA_FLIP_KEY = 'fwt-camera-flip';

export function readCameraFlip() {
  try { return localStorage.getItem(CAMERA_FLIP_KEY) === '1'; }
  catch { return false; }
}

export function rememberCameraFlip(flipped: boolean) {
  try { localStorage.setItem(CAMERA_FLIP_KEY, flipped ? '1' : '0'); }
  catch { /* The setting can still be used while this tool is open. */ }
}

export async function createFlippedCamera(source: MediaStream, signal: AbortSignal) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = source;
  const canvas = document.createElement('canvas');
  let output: MediaStream | undefined;
  let callback: number | undefined;
  const usesVideoFrames = typeof video.requestVideoFrameCallback === 'function';

  const stop = () => {
    if (callback !== undefined) {
      if (usesVideoFrames) video.cancelVideoFrameCallback(callback);
      else cancelAnimationFrame(callback);
    }
    output?.getTracks().forEach((track) => track.stop());
    video.pause();
    video.srcObject = null;
  };

  signal.addEventListener('abort', stop, { once: true });
  try {
    signal.throwIfAborted();
    await video.play();
    signal.throwIfAborted();
    const context = canvas.getContext('2d');
    if (!context || !video.videoWidth || !video.videoHeight) throw new Error('camera-frame-unavailable');

    const paint = () => {
      if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
      if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
      context.setTransform(-1, 0, 0, 1, canvas.width, 0);
      context.drawImage(video, 0, 0);
      callback = usesVideoFrames ? video.requestVideoFrameCallback(paint) : requestAnimationFrame(paint);
    };

    paint();
    output = canvas.captureStream(source.getVideoTracks()[0]?.getSettings().frameRate ?? 30);
    return { stream: output, stop };
  } catch (error) {
    stop();
    throw error;
  } finally {
    signal.removeEventListener('abort', stop);
  }
}
