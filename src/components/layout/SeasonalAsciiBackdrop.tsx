import { useEffect, useRef } from 'react';
import { makeSeasonalAsciiScene, type AsciiPoint, type SpecialTheme } from './seasonalAsciiScenes';

const columns = 72;
const rows = 40;
const cellWidth = 6;
const cellHeight = 9;
const width = columns * cellWidth;
const height = rows * cellHeight;
const animationSeconds = 4.7;

function drawScene(ctx: CanvasRenderingContext2D, scene: ReturnType<typeof makeSeasonalAsciiScene>) {
  const nearest = new Float32Array(columns * rows);
  const opacity = new Float32Array(nearest.length);
  const visible: (AsciiPoint | undefined)[] = new Array(nearest.length);
  const clamp = (value: number) => Math.min(1, Math.max(0, value));

  return (elapsed: number) => {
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
        opacity[cell] = fade * (index === 0 ? .43 : .44 + .56 * shade);
      }
    }

    for (let cell = 0; cell < visible.length; cell++) {
      const point = visible[cell];
      if (!point) continue;
      ctx.fillStyle = scene.palette[point.ink];
      ctx.globalAlpha = opacity[cell];
      ctx.fillText(point.glyph, (cell % columns + .5) * cellWidth, (Math.floor(cell / columns) + .54) * cellHeight);
    }
    ctx.globalAlpha = 1;
  };
}

export default function SeasonalAsciiBackdrop({ theme }: { theme: SpecialTheme }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.scale(canvas.width / width, canvas.height / height);
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const draw = drawScene(ctx, makeSeasonalAsciiScene(theme));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let start: number | undefined;
    let lastDraw = -Infinity;

    const animate = (now: number) => {
      start ??= now;
      const elapsed = (now - start) / 1000;
      if (elapsed >= animationSeconds) {
        draw(animationSeconds);
        return;
      }
      if (now - lastDraw >= 1000 / 30) {
        draw(elapsed);
        lastDraw = now;
      }
      frame = requestAnimationFrame(animate);
    };

    const settle = () => {
      if (!reducedMotion.matches) return;
      cancelAnimationFrame(frame);
      draw(animationSeconds);
    };

    if (reducedMotion.matches) settle();
    else frame = requestAnimationFrame(animate);

    reducedMotion.addEventListener('change', settle);
    return () => {
      cancelAnimationFrame(frame);
      reducedMotion.removeEventListener('change', settle);
    };
  }, [theme]);

  return (
    <div className="seasonal-ascii-backdrop" aria-hidden="true">
      <canvas ref={canvasRef} width={width} height={height} />
    </div>
  );
}
