import type { Mode } from '../../../utils/multiplayer-games';

export const gameLabels = {
  tug: ['Tarik Tambang Kilat', 'Tap Tug-of-War', 'Ketuk cepat untuk membawa tali ke sisi timmu.', 'Tap quickly to pull the rope toward your team.', '⚡', 1],
  fleet: ['Kapal Perang Taktis', 'Battleship Grid', 'Susun armada rahasia, lalu bidik petak lawan.', 'Place a hidden fleet, then target your opponent’s grid.', '⚓', 2],
  four: ['Susun 4 Beruntun', 'Connect Four', 'Jatuhkan keping dan susun empat beruntun.', 'Drop discs and line up four in a row.', '🟡', 2],
  draw: ['Duel Refleks Cowboy', 'Quick Draw Duel', 'Tunggu aba-aba sebelum menembak.', 'Wait for the signal before you draw.', '🤠', 1],
  rhythm: ['Lantai Dansa Ritme', 'Co-op Rhythm Sync', 'Ketuk panah bersamaan untuk membangun kombo.', 'Tap arrows together to build a harmony combo.', '🎵', 3],
  canvas: ['Kanvas Lukis & Kartu Kenangan', 'Co-op Canvas & Postcard', 'Lukis dan unduh kartu pos bersama.', 'Draw together and save the result as a postcard.', '🎨', 3],
  defusal: ['Bom Waktu & Kode Sandi', 'Co-op Defusal', 'Cocokkan simbol panel virtual dengan manual tim sebelum waktu habis.', 'Match the virtual panel symbols with your team’s manual before time runs out.', '⏱️', 3],
} as const satisfies Record<Mode, readonly [string, string, string, string, string, number]>;

export const filters = [
  ['Semua', 'All'],
  ['Aksi & Refleks', 'Action & Reflexes'],
  ['Strategi & Papan', 'Strategy & Board'],
  ['Co-op & Romantis', 'Co-op & Romance'],
] as const;
