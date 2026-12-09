import type { SeasonalTheme } from './SeasonalEffects';

export type SpecialTheme = Exclude<SeasonalTheme, 'default'>;
type Position = [x: number, y: number, z: number];
type Ink = 0 | 1 | 2 | 3;
type Entrance = 'drop' | 'grow' | 'trace';
export type AsciiPoint = {
  x: number;
  y: number;
  z: number;
  ink: Ink;
  glyph: string;
  delay: number;
  sparkle?: boolean;
};
export type AsciiLayer = { start: number; entrance: Entrance; origin?: Position; points: AsciiPoint[] };
type Profile = [y: number, radius: number][];

const tau = Math.PI * 2;
const glyphs = ':-+=x*#%@';
const gold = '#936315';

const palettes: Record<SpecialTheme, [string, string, string, string]> = {
  christmas: ['#176343', '#9b2b39', gold, '#426b6d'],
  newyear: ['#f7cc6a', '#ff9ac1', '#9adbf6', '#ccd7f5'],
  islamic: ['#146349', '#387d71', gold, '#5c7785'],
  ramadan: ['#137759', gold, '#475e91', '#56757c'],
  imlek: ['#9d2433', '#c13b34', gold, '#a05038'],
  nyepi: ['#36596a', '#517661', '#776027', '#587980'],
  eid: ['#17654b', '#567a24', gold, '#508077'],
  christian: ['#4a5f99', '#824a74', gold, '#4a755a'],
  labour: ['#9b3037', '#9f5429', '#78512c', '#655675'],
  buddhist: ['#a04465', '#a05725', gold, '#6b7540'],
  national: ['#b52941', '#9297a5', gold, '#6a505a'],
};

export function makeSeasonalAsciiScene(theme: SpecialTheme) {
  const layers: AsciiLayer[] = [];
  let layer: AsciiLayer;

  function stage(start: number, entrance: Entrance = 'drop', origin?: Position) {
    layer = { start, entrance, origin, points: [] };
    layers.push(layer);
  }

  function dot(x: number, y: number, z: number, ink: Ink, glyph?: string, delay = 0, sparkle?: boolean) {
    layer.points.push({ x, y, z, ink, glyph: glyph ?? glyphs[(layer.points.length * 13) % glyphs.length], delay, sparkle });
  }

  function line(from: Position, to: Position, ink: Ink, glyph?: string) {
    const [x, y, z] = from;
    const [dx, dy, dz] = to.map((value, axis) => value - from[axis]);
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) * 18));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      dot(x + dx * t, y + dy * t, z + dz * t, ink, glyph);
    }
  }

  function box(x: number, y: number, z: number, width: number, height: number, depth: number, ink: Ink) {
    const rows = Math.ceil(height * 10);
    const columns = Math.ceil(width * 13);
    const slices = Math.ceil(depth * 11);
    const left = x - width / 2;
    const back = z - depth / 2;
    for (let row = 0; row <= rows; row++) {
      const py = y + height * row / rows;
      line([left, py, back], [left, py, back + depth], ink);
      line([left + width, py, back], [left + width, py, back + depth], ink);
      line([left, py, back], [left + width, py, back], ink);
      line([left, py, back + depth], [left + width, py, back + depth], ink);
    }
    for (let slice = 1; slice < slices; slice++) {
      for (let column = 0; column <= columns; column++) {
        dot(left + width * column / columns, y + height, back + depth * slice / slices, ink);
      }
    }
  }

  function revolve(x: number, z: number, profile: Profile, ink: Ink) {
    for (let index = 1; index < profile.length; index++) {
      const [low, inner] = profile[index - 1];
      const [high, outer] = profile[index];
      const rows = Math.max(1, Math.ceil(Math.hypot(high - low, outer - inner) * 12));
      for (let row = 0; row <= rows; row++) {
        const radius = inner + (outer - inner) * row / rows;
        const count = Math.max(1, Math.ceil(radius * 72));
        for (let i = 0; i < count; i++) {
          const angle = tau * (i + (row % 2) / 2) / count;
          dot(x + radius * Math.cos(angle), low + (high - low) * row / rows, z + radius * Math.sin(angle), ink);
        }
      }
    }
  }

  function star(x: number, y: number, z: number, radius: number, ink: Ink) {
    const tip = (index: number): Position => {
      const angle = index * Math.PI / 5;
      const distance = index % 2 === 0 ? radius : radius * .42;
      return [x + Math.sin(angle) * distance, y + Math.cos(angle) * distance, z];
    };
    for (let i = 0; i < 10; i++) line(tip(i), tip(i + 1), ink, '*');
    dot(x, y, z, ink, '@');
  }

  function crescent(x: number, y: number, z: number, radius: number, ink: Ink) {
    for (let row = -15; row <= 15; row++) {
      for (let column = -20; column <= 20; column++) {
        const px = column / 20;
        const py = row / 15;
        if (px * px + py * py <= 1 && (px - .45) ** 2 + (py - .14) ** 2 > .83) {
          dot(x + px * radius, y + py * radius, z + .22 * Math.sqrt(1 - px * px - py * py), ink);
        }
      }
    }
  }

  function lantern(x: number, y: number, z: number, scale: number, shape: 'round' | 'tall') {
    const round = shape === 'round';
    const profile: Profile = round
      ? [[-1, .27], [-.85, .65], [-.55, .95], [0, 1.05], [.55, .95], [.85, .65], [1, .27]]
      : [[-1, .48], [-.78, .72], [.53, .72], [.75, .57], [1.05, .24], [1.16, .06]];
    revolve(x, z, profile.map(([height, radius]) => [y + height * scale, radius * scale]), 0);
    for (let i = 0; i < 12; i++) {
      const angle = i * tau / 12;
      for (let index = 1; index < profile.length; index++) {
        const p = ([height, radius]: [number, number]): Position => [
          x + (radius + .025) * Math.cos(angle) * scale,
          y + height * scale,
          z + (radius + .025) * Math.sin(angle) * scale,
        ];
        line(p(profile[index - 1]), p(profile[index]), round ? 2 : 1, '|');
      }
    }
    const trim: Ink = round ? 2 : 1;
    revolve(x, z, [[y - scale * 1.08, scale * .31], [y - scale * .94, scale * .34]], trim);
    line([x, y - scale * 1.3, z], [x, y - scale * 1.72, z], trim, ':');
    line([x, y + scale, z], [x, y + scale * 1.62, z], trim, '|');
  }

  // Low-contrast marks give each scene a depth reference while the main shapes assemble.
  stage(0, 'trace');
  for (let i = 0; i < 86; i++) {
    const angle = i * 2.39996;
    const radius = .9 + (i % 17) / 7;
    dot(Math.cos(angle) * radius, -2.34, Math.sin(angle) * radius, 3, i % 5 === 0 ? '~' : '.');
  }
  for (let i = 0; i < 28; i++) {
    const x = ((i * 53) % 101) / 100 * 6.6 - 3.3;
    const y = ((i * 37) % 103) / 102 * 4.8 - 1.95;
    dot(x, y, -2.3, 3, i % 5 === 0 ? '+' : '.', (i % 8) * .13);
  }

  switch (theme) {
    case 'christmas': {
      stage(0);
      box(0, -2.15, 0, .56, .66, .56, 3);
      const tiers = [[-1.63, 1.91, .12], [-1.06, 1.58, .63], [-.47, 1.25, 1.15], [.12, .92, 1.72], [.69, .63, 2.18]];
      tiers.forEach(([bottom, radius, top], index) => {
        stage(.21 + index * .27);
        revolve(0, 0, [[bottom - .13, radius * .78], [bottom, radius], [top, .025]], 0);
      });
      stage(1.68, 'trace');
      for (let i = 0; i <= 250; i++) {
        const t = i / 250;
        const angle = t * tau * 3.45 + .8;
        const radius = 1.85 * (1 - t) + .07;
        dot(Math.cos(angle) * radius, -1.48 + 3.46 * t, Math.sin(angle) * radius, 2, i % 6 === 0 ? '*' : '~', t * 1.12);
      }
      stage(2.48, 'grow');
      for (const [x, z, size] of [[-1.52, .88, .59], [.97, 1.28, .51], [1.65, .64, .76]]) {
        box(x, -2.17, z, size, size * .76, size, 1);
        line([x, -2.13, z + size / 2 + .02], [x, -2.17 + size * .77, z + size / 2 + .02], 2, '+');
        line([x - size / 2, -2.16 + size * .76, z], [x + size / 2, -2.16 + size * .76, z], 2, '+');
      }
      stage(3.1, 'trace');
      for (let i = 0; i < 39; i++) {
        const angle = i * 2.39996;
        const [bottom, radius, top] = tiers[i % tiers.length];
        const t = .12 + (i % 7) * .075;
        const y = bottom + (top - bottom) * t;
        const outside = tiers.reduce((outer, [base, edge, tip]) => (
          y >= base && y <= tip ? Math.max(outer, edge * (tip - y) / (tip - base)) : outer
        ), radius * (1 - t));
        const r = outside + .1;
        dot(Math.cos(angle) * r, y, Math.sin(angle) * r, i % 2 ? 2 : 1, i % 3 ? 'o' : '*', (i % 6) * .14, true);
      }
      stage(3.54, 'grow');
      star(0, 2.49, .13, .37, 2);
      dot(0, 2.49, .16, 2, '@', 0, true);
      break;
    }
    case 'newyear': {
      const bursts: [Position, number, Ink][] = [
        [[-.72, .92, .25], 1.52, 0], [[1.45, .22, .46], 1.17, 1], [[-1.72, -.92, .02], .83, 2],
      ];
      bursts.forEach(([center, size, ink], index) => {
        const [x, y, z] = center;
        stage(.25 + index * .83, 'grow', center);
        for (let ray = 0; ray < 34; ray++) {
          const h = 1 - 2 * ray / 33;
          const radius = Math.sqrt(1 - h * h);
          const angle = ray * 2.39996;
          for (let point = 2; point <= 12; point++) {
            const t = point / 12;
            const length = size * t * (.8 + (ray % 6) * .06);
            const glyph = point === 12 ? '*' : point % 3 === 0 ? '+' : '.';
            dot(x + radius * Math.cos(angle) * length, y + length * h - .26 * t * t, z + radius * Math.sin(angle) * length, ink, glyph, t * .63);
          }
        }
        star(x, y, z, .22, ink);
      });
      break;
    }
    case 'islamic': {
      stage(.12);
      box(0, -2.08, 0, 3.25, .19, 1.38, 1);
      stage(.61);
      box(0, -1.89, 0, 2.13, .94, 1.2, 0);
      for (const x of [-1.48, 1.48]) {
        box(x, -1.9, -.12, .29, 1.85, .3, 1);
        revolve(x, -.12, [[-.4, .15], [-.29, .26], [-.18, .18], [.11, .18], [.4, .025]], 2);
      }
      stage(1.25);
      revolve(0, 0, [[-.97, .82], [-.71, .85], [-.35, .72], [-.11, .4], [.19, .03]], 0);
      stage(1.86, 'trace');
      for (const x of [-.6, 0, .6]) {
        line([x - .14, -1.83, .63], [x - .14, -1.42, .63], 2, '|');
        line([x + .14, -1.83, .63], [x + .14, -1.42, .63], 2, '|');
        line([x - .14, -1.42, .63], [x, -1.23, .63], 2, '/');
        line([x, -1.23, .63], [x + .14, -1.42, .63], 2, String.fromCharCode(92));
      }
      stage(2.48, 'grow');
      crescent(-.3, 1.51, -.22, .94, 2);
      star(.69, 1.73, -.16, .28, 1);
      break;
    }
    case 'ramadan': {
      stage(.2, 'grow');
      crescent(-.16, 1.06, -.76, 1.25, 1);
      stage(.78);
      lantern(-.08, -.62, .48, .91, 'tall');
      stage(1.35);
      lantern(-1.84, .08, -.16, .53, 'tall');
      stage(1.82);
      lantern(1.63, -.24, -.03, .58, 'tall');
      stage(2.56, 'grow');
      star(.83, 1.55, -.29, .29, 2);
      star(-1.48, 1.69, -.36, .15, 1);
      break;
    }
    case 'imlek': {
      stage(.2);
      lantern(0, .28, .15, 1.23, 'round');
      stage(.78);
      lantern(-1.78, .59, -.43, .62, 'round');
      stage(1.16);
      lantern(1.83, -.02, -.34, .68, 'round');
      stage(1.95, 'grow');
      box(-1.17, -2.04, .65, .59, .76, .21, 1);
      box(1.17, -2.06, .76, .62, .63, .21, 1);
      star(-1.17, -1.64, .79, .23, 2);
      star(1.17, -1.73, .89, .22, 2);
      break;
    }
    case 'nyepi': {
      stage(.17);
      for (let i = 0; i < 4; i++) box(0, -2.16 + i * .2, .26 - i * .09, 3.59 - i * .4, .18, 1.63 - i * .21, 1);
      for (let i = 0; i < 6; i++) {
        stage(.51 + i * .27);
        const width = [1.14, .83, .75, .89, .67, .41][i];
        const offset = [0, -.01, -.12, -.22, -.37, -.46][i];
        for (const side of [-1, 1]) {
          box(side * (1.16 + offset), -1.42 + i * .45, 0, width, .43, .83 - i * .085, i % 3 === 0 ? 1 : 0);
          box(side * (1.16 + offset), -.99 + i * .45, 0, width + .13, .075, .89 - i * .085, 3);
        }
      }
      stage(2.34, 'grow');
      crescent(.33, 1.83, -1.43, .66, 2);
      break;
    }
    case 'eid': {
      const ketupat = (x: number, y: number, z: number, size: number) => {
        const bands = 22;
        for (let i = 0; i <= bands; i++) {
          for (let j = 0; j <= bands; j++) {
            const u = (i / bands - .5) * 2;
            const v = (j / bands - .5) * 2;
            const px = x + (u + v) * size / 2;
            const py = y + (v - u) * size / 2;
            const depth = .075 + .26 * (1 - u * u) * (1 - v * v);
            const ink = (Math.floor(i / 4) + Math.floor(j / 4)) % 2 ? 0 : 1;
            const glyph = i % 4 === 0 ? '/' : j % 4 === 0 ? String.fromCharCode(92) : '#';
            dot(px, py, z + depth, ink, glyph);
            dot(px, py, z - depth, ink, glyph);
          }
        }
        line([x, y + size, z], [x - .22, y + size + .58, z], 2, '/');
        line([x, y + size, z], [x + .25, y + size + .75, z], 1, '/');
        line([x, y - size, z], [x - .4, y - size - .58, z + .13], 1, '/');
        line([x, y - size, z], [x + .18, y - size - .74, z - .15], 0, '|');
      };
      stage(.18);
      ketupat(-.83, -.24, .28, 1.47);
      stage(.85);
      ketupat(1.15, .23, -.25, 1.18);
      stage(2.1, 'grow');
      crescent(.33, 1.94, -.77, .63, 2);
      star(1.02, 1.91, -.63, .19, 2);
      break;
    }
    case 'christian': {
      stage(.1);
      revolve(0, 0, [[-2.15, 2.05], [-2.01, 1.94], [-1.84, 1.62], [-1.6, 1.07], [-1.49, .15]], 3);
      stage(.54);
      box(0, -1.54, .12, .4, 3.59, .4, 0);
      stage(1.07);
      box(0, .61, .14, 2.19, .43, .42, 0);
      stage(1.73, 'trace');
      for (let i = 0; i < 38; i++) {
        const angle = i * tau / 38;
        for (let j = 0; j < 4; j++) {
          const radius = 1.53 + (i % 4) * .1 + j * .09;
          dot(Math.cos(angle) * radius, .81 + Math.sin(angle) * radius, -.38, 2, j === 3 ? '+' : '.', (i % 9) * .09);
        }
      }
      stage(2.37, 'grow');
      for (const [x, y, z] of [[-1.39, -1.47, .56], [-1.03, -1.16, .73], [1.41, -1.33, .61], [1.07, -1.43, .87]]) {
        line([x, -2.01, z], [x, y, z], 3, '|');
        revolve(x, z, [[y, .04], [y + .13, .17], [y + .25, .13]], 1);
      }
      break;
    }
    case 'labour': {
      const gear = (x: number, y: number, z: number, radius: number, teeth: number, ink: Ink) => {
        for (let i = 0; i < teeth * 14; i++) {
          const angle = tau * i / (teeth * 14);
          const rim = radius * (i % 14 < 7 ? 1 : .81);
          const inner = radius * .37;
          for (let row = 0; row <= 9; row++) {
            const r = inner + (rim - inner) * row / 9;
            dot(x + r * Math.cos(angle), y + r * Math.sin(angle), z + .18, ink);
            if (row === 0 || row === 9) dot(x + r * Math.cos(angle), y + r * Math.sin(angle), z, ink);
          }
        }
      };
      stage(.2, 'grow');
      gear(-.62, .26, 0, 1.83, 12, 0);
      stage(.92, 'grow');
      gear(1.58, -.93, .35, .99, 9, 1);
      stage(1.91, 'trace');
      for (let i = 0; i < 26; i++) {
        const angle = i * 2.39996;
        const distance = .12 + (i % 11) * .12;
        dot(1.19 + Math.cos(angle) * distance, 1.48 + Math.sin(angle) * distance, .35, 2, i % 4 ? '.' : '+', (i % 8) * .12);
      }
      break;
    }
    case 'buddhist': {
      stage(.12, 'trace');
      for (const radius of [.92, 1.75, 2.55]) {
        for (let i = 0; i < 102; i++) {
          const angle = i * tau / 102;
          dot(radius * Math.cos(angle), -1.34, radius * Math.sin(angle), 3, i % 8 === 0 ? '~' : '.', i / 150);
        }
      }
      function petals(count: number, length: number, lift: number, ink: Ink) {
        for (let i = 0; i < count; i++) {
          const angle = (i + .5) * tau / count;
          for (let step = 0; step <= 24; step++) {
            const t = step / 24;
            const radius = .13 + length * t;
            const width = .53 * Math.sin(t * Math.PI);
            for (let j = -5; j <= 5; j++) {
              const offset = width * j / 5;
              const y = -1.04 + lift * t - .66 * Math.sin(t * Math.PI) + .27 * (j / 5) ** 2;
              dot(Math.cos(angle) * radius - Math.sin(angle) * offset, y, Math.sin(angle) * radius + Math.cos(angle) * offset, ink, Math.abs(j) === 5 ? '+' : undefined);
            }
          }
        }
      }
      stage(.5, 'grow');
      petals(10, 2.4, .73, 0);
      stage(1.28, 'grow');
      petals(8, 1.51, 1.53, 1);
      stage(1.92, 'grow');
      petals(6, .87, 2.12, 0);
      stage(2.73, 'grow');
      revolve(0, 0, [[-.79, .17], [-.18, .19], [.12, .11]], 2);
      star(0, 1.74, -.14, .43, 2);
      break;
    }
    case 'national': {
      stage(.14);
      revolve(-1.77, .04, [[-2.12, .11], [1.96, .083], [2.12, .14], [2.23, .025]], 2);
      stage(.74, 'trace');
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        for (let j = 0; j <= 29; j++) {
          const v = j / 29;
          const wave = Math.sin(u * tau * 1.16) * u;
          dot(-1.72 + 3.85 * u, 1.94 - 2.18 * v + .37 * wave, .05 + .56 * wave, v < .5 ? 0 : 1, j % 14 === 0 ? '=' : undefined, u * 1.38);
        }
      }
      break;
    }
  }

  return { layers, palette: palettes[theme] };
}
