import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Snowflake } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { makeSeasonalAsciiScene, type AsciiPoint, type SpecialTheme } from './seasonalAsciiScenes';

const columns = 72;
const rows = 40;
const cellWidth = 6;
const cellHeight = 9;
const width = columns * cellWidth;
const height = rows * cellHeight;
const animationSeconds = 4.7;
const fadeSeconds = 1.25;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function drawScene(ctx: CanvasRenderingContext2D, scene: ReturnType<typeof makeSeasonalAsciiScene>) {
  const nearest = new Float32Array(columns * rows);
  const opacity = new Float32Array(nearest.length);
  const visible: (AsciiPoint | undefined)[] = new Array(nearest.length);
  const pixelScale = ctx.getTransform().a;

  return (elapsed: number, fadeOut: number, twinkle: boolean) => {
    ctx.clearRect(0, 0, width, height);
    nearest.fill(-Infinity);
    visible.fill(undefined);

    const turn = .19 + .48 * (1 - clamp(elapsed / animationSeconds)) ** 2;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);

    // Project the nearest visible point into each character cell.
    for (const [index, layer] of scene.layers.entries()) {
      const time = elapsed - layer.start;
      if (time < 0) continue;

      const entrance = clamp(time / .72);
      const drop = layer.entrance === 'drop' ? 2.4 * (1 - entrance) ** 3 : 0;
      const scale = layer.entrance === 'grow' ? .44 + .56 * (1 - (1 - entrance) ** 3) : 1;
      const offsetX = (layer.origin?.[0] ?? 0) * (1 - scale);
      const offsetY = (layer.origin?.[1] ?? 0) * (1 - scale);
      const offsetZ = (layer.origin?.[2] ?? 0) * (1 - scale);

      for (const point of layer.points) {
        if (time < point.delay) continue;
        const px = point.x * scale + offsetX;
        const pz = point.z * scale + offsetZ;
        const x = px * cos + pz * sin;
        const depth = pz * cos - px * sin;
        const y = point.y * scale + offsetY + drop - depth * .17;
        const perspective = 13 / (13 - depth);
        const col = Math.floor(columns / 2 + x * perspective * 48 / cellWidth);
        const row = Math.floor(rows / 2 - y * perspective * 54 / cellHeight);
        if (col < 0 || col >= columns || row < 0 || row >= rows) continue;

        const cell = row * columns + col;
        const distance = depth + (index === 0 ? -5 : 0);
        if (distance < nearest[cell]) continue;
        nearest[cell] = distance;
        visible[cell] = point;
        const shade = clamp(.67 + depth * .14 - x * .065);
        const fade = clamp((time - point.delay) / .27);
        opacity[cell] = fade * (index === 0 ? .43 : fadeOut * (.44 + .56 * shade));
      }
    }

    for (let cell = 0; cell < visible.length; cell++) {
      const point = visible[cell];
      if (!point) continue;
      const x = (cell % columns + .5) * cellWidth;
      const y = (Math.floor(cell / columns) + .54) * cellHeight;
      ctx.fillStyle = scene.palette[point.ink];
      ctx.globalAlpha = opacity[cell];
      ctx.fillText(point.glyph, x, y);
      if (twinkle && point.sparkle) {
        const pulse = Math.max(0, Math.cos(elapsed * 2.8 + point.x * 9 + point.y * 13)) ** 6;
        if (pulse < .16) continue;
        ctx.globalAlpha = opacity[cell] * pulse;
        ctx.fillStyle = '#ffec9c';
        ctx.strokeStyle = '#d99728';
        ctx.shadowColor = '#ffbc43';
        ctx.shadowBlur = 12 * pulse * pixelScale;
        ctx.lineWidth = .7;
        const size = 3 + 6 * pulse;
        ctx.beginPath();
        ctx.moveTo(x, y - size);
        ctx.lineTo(x + size * .36, y - size * .22);
        ctx.lineTo(x + size * .82, y);
        ctx.lineTo(x + size * .36, y + size * .22);
        ctx.lineTo(x, y + size);
        ctx.lineTo(x - size * .36, y + size * .22);
        ctx.lineTo(x - size * .82, y);
        ctx.lineTo(x - size * .36, y - size * .22);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;
  };
}

export default function SeasonalAsciiBackdrop({ theme }: { theme: SpecialTheme }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playbackRef = useRef({ theme, elapsed: 0 });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const density = Math.min(Math.max(window.devicePixelRatio, 2), 3);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.scale(canvas.width / width, canvas.height / height);
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const draw = drawScene(ctx, makeSeasonalAsciiScene(theme));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const loopSeconds = 8;
    if (playbackRef.current.theme !== theme) playbackRef.current = { theme, elapsed: 0 };
    const playback = playbackRef.current;
    let frame = 0;
    let lastDraw: number | undefined;
    let inView = false;

    const drawFrame = () => {
      const { elapsed } = playback;
      draw(elapsed, clamp((loopSeconds - elapsed) / fadeSeconds), true);
    };

    const animate = (now: number) => {
      lastDraw ??= now;
      if (now - lastDraw >= 1000 / 30) {
        playback.elapsed = (playback.elapsed + (now - lastDraw) / 1000) % loopSeconds;
        drawFrame();
        lastDraw = now;
      }
      frame = requestAnimationFrame(animate);
    };

    const syncPlayback = () => {
      cancelAnimationFrame(frame);
      lastDraw = undefined;
      if (reducedMotion.matches) {
        draw(animationSeconds, 1, false);
      } else {
        drawFrame();
        if (!paused && inView && !document.hidden) frame = requestAnimationFrame(animate);
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(canvas);
    syncPlayback();
    reducedMotion.addEventListener('change', syncPlayback);
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reducedMotion.removeEventListener('change', syncPlayback);
      document.removeEventListener('visibilitychange', syncPlayback);
    };
  }, [theme, paused]);

  return (
    <>
      <div className="seasonal-ascii-backdrop" aria-hidden="true">
        <canvas ref={canvasRef} width={width} height={height} />
      </div>
      <BackdropPlaybackButton paused={paused} onToggle={() => setPaused((value) => !value)} />
    </>
  );
}

// Bulb centers in the 960 × 960 Christmas tree illustration.
const christmasTreeBulbs = [
  [510, 168, -1.7], [471, 200, -3.4], [547, 198, -.2],
  [408, 306, -4.2], [433, 322, -1.1], [426, 403, -2.8], [630, 450, -1.8],
  [325, 484, -.6], [321, 524, -4.1], [441, 520, -2.2], [492, 532, -3.9],
  [533, 556, -.9], [690, 530, -3.1], [265, 606, -1.5], [576, 643, -2.7],
  [639, 634, -.4], [350, 707, -3.5], [409, 698, -1.9], [730, 720, -4.4],
] as const;

export function ChristmasHeroBackdrop() {
  const [paused, setPaused] = useState(false);

  return (
    <>
      <div className="christmas-hero-art" aria-hidden="true" data-paused={paused}>
        <span className="christmas-hero-ornament christmas-hero-ornament-near"><Snowflake size={22} strokeWidth={1.25} /></span>
        <span className="christmas-hero-ornament christmas-hero-ornament-far"><Snowflake size={16} strokeWidth={1.3} /></span>
        <div className="christmas-hero-glints">
          <span /><span /><span /><span /><span />
        </div>
        <div className="christmas-hero-tree">
          <img src="/seasonal/christmas-hero-tree.webp" alt="" width={960} height={960} fetchPriority="high" />
          {christmasTreeBulbs.map(([x, y, delay]) => (
            <span
              key={`${x}-${y}`}
              className="christmas-tree-bulb"
              style={{ left: `${x / 9.6}%`, top: `${y / 9.6}%`, animationDelay: `${delay}s` }}
            />
          ))}
        </div>
      </div>
      <BackdropPlaybackButton paused={paused} onToggle={() => setPaused((value) => !value)} />
    </>
  );
}

export function BackdropPlaybackButton({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  const { language } = useLanguage();
  const label = language === 'id'
    ? (paused ? 'Lanjutkan animasi latar' : 'Jeda animasi latar')
    : (paused ? 'Resume background animation' : 'Pause background animation');

  return (
    <button type="button" className="seasonal-backdrop-playback" aria-pressed={paused} aria-label={label} title={label} onClick={onToggle}>
      {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
    </button>
  );
}
