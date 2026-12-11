export const modes = ['tug', 'fleet', 'four', 'draw', 'rhythm', 'canvas', 'defusal'] as const;
export type Mode = typeof modes[number];
export type GameAction = { kind: string; [field: string]: unknown };
export type Mark = { x: number; y: number; toX?: number; toY?: number; ink: number; label?: string };
export type Round = {
  ids: string[];
  start: number;
  end: number;
  turn: number;
  tug: number;
  presses: Record<string, number>;
  board: number[];
  ready: string[];
  shots: [Record<number, boolean>, Record<number, boolean>];
  pending: number | null;
  hits: Record<number, string[]>;
  beatLanes: number[];
  combo: number;
  marks: Mark[];
  puzzle: number[];
  manual: number[];
  progress: number;
  result: string[] | null;
  reason: string;
};
export type Match = {
  version: number;
  mode: Mode;
  rounds: number;
  target: number;
  number: number;
  scores: Record<string, number>;
  round: Round | null;
};

export const initialMatch: Match = { version: 0, mode: 'tug', rounds: 3, target: 3, number: 0, scores: {}, round: null };
export const fleetSizes = [4, 3, 2];
export const palette = ['#111827', '#dc2626', '#ea580c', '#047857', '#2563eb', '#9333ea'];
export const stickers = ['💖', '⭐', '🌸', '🎉', '😊'];
export const arrows = ['←', '↓', '↑', '→'];
export const symbols = ['◆', '●', '▲', '■', '★', '✿'];
export const beatInterval = 690;
export const beatWindow = 245;

export function raceOver(game: Match) {
  return game.number >= game.rounds || Object.values(game.scores).some(score => score >= game.target);
}

export function startRound(game: Match, players: string[], time: number): Round {
  const { mode } = game;
  const ids = mode === 'fleet' || mode === 'four'
    ? [players[game.number % players.length], players[(game.number + 1) % players.length]]
    : players;
  const countdown = time + 1500;
  const start = mode === 'draw' ? countdown + 2100 + Math.floor(Math.random() * 2700) : countdown;
  const manual = symbols.map((_, index) => index);
  for (let index = manual.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [manual[swap], manual[index]] = [manual[index], manual[swap]];
  }
  return {
    ids, start, end: mode === 'tug' ? start + 15_000 : mode === 'draw' ? start + 4500 : mode === 'rhythm' ? start + 15 * beatInterval + 500 : mode === 'defusal' ? start + 60_000 : 0,
    turn: 0, tug: 0, presses: {}, board: Array(42).fill(0), ready: [], shots: [{}, {}], pending: null,
    hits: {}, beatLanes: Array.from({ length: 16 }, () => Math.floor(Math.random() * 4)), combo: 0,
    marks: [], puzzle: Array.from({ length: 5 }, () => Math.floor(Math.random() * symbols.length)), manual,
    progress: 0, result: null, reason: '',
  };
}

function scored(game: Match, round: Round, result: string[], reason: string): Match {
  const scores = { ...game.scores };
  for (const id of result) scores[id] = (scores[id] ?? 0) + 1;
  return { ...game, scores, round: { ...round, result, reason } };
}

export function placement(start: number, size: number, vertical: boolean) {
  if (start < 0 || start >= 64 || (vertical ? Math.floor(start / 8) : start % 8) + size > 8) return [];
  return Array.from({ length: size }, (_, index) => start + index * (vertical ? 8 : 1));
}

export function autoFleet() {
  const cells: number[] = [];
  for (const size of fleetSizes) {
    const choices = Array.from({ length: 128 }, (_, index) => placement(index % 64, size, index >= 64))
      .filter(ship => ship.length === size && ship.every(cell => !cells.includes(cell)));
    cells.push(...choices[Math.floor(Math.random() * choices.length)]);
  }
  return cells;
}

export function fourInLine(board: number[], row: number, col: number, team: number) {
  return [[0, 1], [1, 0], [1, 1], [1, -1]].some(([dy, dx]) => {
    let count = 1;
    for (const sign of [-1, 1]) {
      let y = row + dy * sign;
      let x = col + dx * sign;
      while (y >= 0 && y < 6 && x >= 0 && x < 7 && board[y * 7 + x] === team) {
        count++;
        y += dy * sign;
        x += dx * sign;
      }
    }
    return count >= 4;
  });
}

function index(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < max;
}

function point(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 1;
}

export function relayMatch(game: Match, actor: string, action: GameAction, time: number, players: string[]): Match {
  const round = game.round;
  if (action.kind === 'tick' && round && !round.result) {
    if ((game.mode === 'four' || game.mode === 'fleet') && round.ids.some(id => !players.includes(id))) {
      return scored(game, round, round.ids.filter(id => players.includes(id)), 'left');
    }
    if (game.mode === 'defusal' && !players.includes(round.ids[0])) return scored(game, round, [], 'left');
    if (game.mode === 'rhythm' && round.ids.some(id => !players.includes(id))) return scored(game, round, [], 'left');
    if (game.mode === 'draw') {
      const entries = Object.entries(round.presses);
      const valid = entries.filter(([, at]) => at >= round.start).sort((a, b) => a[1] - b[1]);
      if (valid.length && time >= valid[0][1] + 320) {
        const fastest = valid.filter(([, at]) => at === valid[0][1]);
        return scored(game, round, fastest.length === 1 ? [fastest[0][0]] : [], fastest.length === 1 ? 'fastest' : 'tie');
      }
      const eligible = round.ids.filter(id => players.includes(id) && (round.presses[id] ?? Infinity) >= round.start);
      if (entries.length && eligible.length <= 1) return scored(game, round, eligible, 'foul');
    }
    if (!round.end || time < round.end) return game;
    if (game.mode === 'tug') return tugResult(game, round);
    if (game.mode === 'rhythm') return scored(game, round, round.combo >= 8 ? round.ids : [], 'harmony');
    return scored(game, round, [], 'timeout');
  }

  if (!round || round.result || !round.ids.includes(actor) || action.round !== round.start) return game;
  const player = round.ids.indexOf(actor);
  switch (game.mode) {
    case 'tug': {
      if (action.kind !== 'tap' || !index(action.count, 21) || time < round.start || time >= round.end) return game;
      const tug = round.tug + action.count * (player % 2 === 0 ? 1 : -1);
      const next = { ...round, tug };
      return Math.abs(tug) >= 50 ? tugResult(game, next) : { ...game, round: next };
    }
    case 'fleet': {
      if (action.kind === 'ready' && !round.ready.includes(actor)) return { ...game, round: { ...round, ready: [...round.ready, actor] } };
      if (round.ready.length !== 2 || !index(action.cell, 64)) return game;
      const { cell } = action;
      if (action.kind === 'fire' && player === round.turn && round.pending === null && !(cell in round.shots[player])) {
        return { ...game, round: { ...round, pending: cell } };
      }
      if (action.kind === 'impact' && player !== round.turn && round.pending === cell && typeof action.hit === 'boolean') {
        const hits = { ...round.shots[round.turn], [cell]: action.hit };
        const shots: Round['shots'] = round.turn === 0 ? [hits, round.shots[1]] : [round.shots[0], hits];
        const next = { ...round, shots, pending: null, turn: player };
        return Object.values(hits).filter(Boolean).length === 9 ? scored(game, next, [round.ids[round.turn]], 'fleet') : { ...game, round: next };
      }
      return game;
    }
    case 'four': {
      if (action.kind !== 'drop' || player !== round.turn || !index(action.column, 7)) return game;
      const col = action.column;
      const board = [...round.board];
      let row = 5;
      while (row >= 0 && board[row * 7 + col]) row--;
      if (row < 0) return game;
      board[row * 7 + col] = player + 1;
      const next = { ...round, board, turn: 1 - player };
      if (fourInLine(board, row, col, player + 1)) return scored(game, next, [actor], 'line');
      return board.every(Boolean) ? scored(game, next, [], 'tie') : { ...game, round: next };
    }
    case 'draw': {
      if (action.kind !== 'shoot' || actor in round.presses || time >= round.end || typeof action.offset !== 'number' || !Number.isFinite(action.offset)) return game;
      const at = round.start + action.offset;
      if (Math.abs(at - time) > 1000) return game;
      return { ...game, round: { ...round, presses: { ...round.presses, [actor]: at } } };
    }
    case 'rhythm': {
      if (action.kind !== 'beat' || !index(action.beat, round.beatLanes.length) || round.beatLanes[action.beat] !== action.lane) return game;
      if (typeof action.offset !== 'number' || !Number.isFinite(action.offset) || Math.abs(action.offset) > beatWindow) return game;
      if (Math.abs(time - (round.start + action.beat * beatInterval)) > 1250) return game;
      const previous = round.hits[action.beat] ?? [];
      if (previous.includes(actor)) return game;
      const together = [...previous, actor];
      const hits = { ...round.hits, [action.beat]: together };
      let combo = round.combo;
      if (together.length === round.ids.length) {
        let streak = 0;
        for (let beat = 0; beat < round.beatLanes.length; beat++) {
          streak = hits[beat]?.length === round.ids.length ? streak + 1 : 0;
          combo = Math.max(combo, streak);
        }
      }
      return { ...game, round: { ...round, hits, combo } };
    }
    case 'canvas': {
      if (action.kind !== 'mark' || round.marks.length >= 600 || !Array.isArray(action.marks) || action.marks.length > 16) return game;
      const marks: Mark[] = [];
      for (const candidate of action.marks) {
        if (!candidate || !point(candidate.x) || !point(candidate.y) || !index(candidate.ink, palette.length)) continue;
        const mark: Mark = { x: candidate.x, y: candidate.y, ink: candidate.ink };
        if (typeof candidate.label === 'string' && candidate.label.trim()) mark.label = candidate.label.slice(0, 64);
        else if (point(candidate.toX) && point(candidate.toY)) [mark.toX, mark.toY] = [candidate.toX, candidate.toY];
        else continue;
        marks.push(mark);
      }
      return marks.length ? { ...game, round: { ...round, marks: [...round.marks, ...marks].slice(0, 600) } } : game;
    }
    case 'defusal': {
      if (action.kind !== 'solve' || player !== 0 || !index(action.tile, symbols.length) || time < round.start || time >= round.end) return game;
      if (action.tile !== round.manual[round.puzzle[round.progress]]) {
        const next = { ...round, end: round.end - 8000 };
        return time >= next.end ? scored(game, next, [], 'timeout') : { ...game, round: next };
      }
      const next = { ...round, progress: round.progress + 1 };
      return next.progress === round.puzzle.length ? scored(game, next, round.ids, 'solved') : { ...game, round: next };
    }
  }
}

function tugResult(game: Match, round: Round) {
  return scored(game, round, round.tug ? round.ids.filter((_, i) => i % 2 === Number(round.tug < 0)) : [], round.tug ? 'tug' : 'tie');
}
