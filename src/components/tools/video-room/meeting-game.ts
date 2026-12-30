import { useCallback, useEffect, useRef, useState } from 'react';
import { ConnectionState, RoomEvent, type RemoteParticipant, type Room } from 'livekit-client';

const GAME_KEY = 'fwt.meetingGame';
const ACTION_TOPIC = 'fwt.meeting-game.v1';
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
type Mark = 'X' | 'O';
type Game = { id: string; opponent: string; moves: number[] };
type Action = { kind: 'start' } | { kind: 'join'; id: string } | { kind: 'move'; id: string; cell: number; turn: number };

export function gameBoard(moves: number[]) {
  const cells: Array<Mark | null> = Array.from({ length: 9 }, () => null);
  moves.forEach((cell, turn) => { cells[cell] = turn % 2 === 0 ? 'X' : 'O'; });
  const line = LINES.find(([a, b, c]) => cells[a] && cells[a] === cells[b] && cells[a] === cells[c]);
  return { cells, line, winner: line ? cells[line[0]] : null, draw: !line && moves.length === 9 };
}

function validId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id);
}

export function readMeetingGame(value: string | undefined): Game | null {
  if (!value || value.length > 256) return null;
  try {
    const game = JSON.parse(value);
    if (!validId(game?.id) || (game.opponent !== '' && !validId(game.opponent)) ||
        !Array.isArray(game.moves) || game.moves.length > 9 || (!game.opponent && game.moves.length)) return null;
    const moves: number[] = [];
    for (const cell of game.moves) {
      if (!Number.isInteger(cell) || cell < 0 || cell > 8 || moves.includes(cell) || gameBoard(moves).winner) return null;
      moves.push(cell);
    }
    return { id: game.id, opponent: game.opponent, moves };
  } catch { return null; }
}

function roomGame(room: Room) {
  const players = [room.localParticipant, ...room.remoteParticipants.values()]
    .sort((a, b) => a.identity.localeCompare(b.identity));
  for (const owner of players) {
    const game = readMeetingGame(owner.attributes[GAME_KEY]);
    if (game && game.opponent !== owner.identity) return { players, owner, game };
  }
  return { players, owner: players[0], game: null };
}

function readAction(data: Uint8Array): Action | null {
  if (data.byteLength > 160) return null;
  try {
    const action = JSON.parse(new TextDecoder().decode(data));
    if (action?.kind === 'start') return { kind: 'start' };
    if (!validId(action?.id)) return null;
    if (action.kind === 'join') return { kind: 'join', id: action.id };
    if (action.kind === 'move' && Number.isInteger(action.cell) && action.cell >= 0 && action.cell < 9 &&
        Number.isInteger(action.turn) && action.turn >= 0 && action.turn < 9) {
      return { kind: 'move', id: action.id, cell: action.cell, turn: action.turn };
    }
    return null;
  } catch { return null; }
}

function applyAction(game: Game | null, owner: string, sender: string, action: Action): Game | null {
  if (action.kind === 'start') {
    return game ? null : { id: crypto.randomUUID(), opponent: sender === owner ? '' : sender, moves: [] };
  }
  if (!game || action.id !== game.id) return null;
  if (action.kind === 'join') return game.opponent || sender === owner ? null : { ...game, opponent: sender };
  const expected = game.moves.length % 2 === 0 ? owner : game.opponent;
  if (!game.opponent || sender !== expected || game.moves.length !== action.turn ||
      game.moves.includes(action.cell) || gameBoard(game.moves).winner) return null;
  return { ...game, moves: [...game.moves, action.cell] };
}

export function useMeetingGame(room: Room, connected: boolean) {
  const pending = useRef(Promise.resolve());
  const queued = useRef(0);
  const [error, setError] = useState('');
  const { players, owner, game } = roomGame(room);
  const self = room.localParticipant.identity;

  const enqueue = useCallback((job: () => Promise<void>) => {
    if (queued.current >= 16) return Promise.resolve();
    queued.current++;
    const result = pending.current.then(job).catch(() => setError('Game belum tersinkron. Coba lagi.'));
    pending.current = result.finally(() => { queued.current--; });
    return pending.current;
  }, []);

  useEffect(() => {
    if (!connected) { setError(''); return; }
    const receive = (data: Uint8Array, sender?: RemoteParticipant, _kind?: unknown, topic?: string) => {
      if (topic !== ACTION_TOPIC || !sender || !room.remoteParticipants.has(sender.identity)) return;
      const action = readAction(data);
      if (!action) return;
      void enqueue(async () => {
        if (room.state !== ConnectionState.Connected || !room.remoteParticipants.has(sender.identity)) return;
        const { owner, game } = roomGame(room);
        if (owner !== room.localParticipant) return;
        const next = applyAction(game, owner.identity, sender.identity, action);
        if (next) await owner.setAttributes({ [GAME_KEY]: JSON.stringify(next) });
      });
    };
    room.on(RoomEvent.DataReceived, receive);
    return () => { room.off(RoomEvent.DataReceived, receive); };
  }, [room, connected, enqueue]);

  function submit(action: Action) {
    setError('');
    return enqueue(async () => {
      if (room.state !== ConnectionState.Connected || room.localParticipant.identity !== self) return;
      const current = roomGame(room);
      if (current.players.length < 2) return;
      if (current.owner === room.localParticipant) {
        const next = applyAction(current.game, current.owner.identity, self, action);
        if (next) await room.localParticipant.setAttributes({ [GAME_KEY]: JSON.stringify(next) });
      } else {
        await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(action)), {
          reliable: true, topic: ACTION_TOPIC, destinationIdentities: [current.owner.identity],
        });
      }
    });
  }

  function reset(close = false) {
    setError('');
    return enqueue(async () => {
      if (room.state !== ConnectionState.Connected || room.localParticipant.identity !== self) return;
      const current = roomGame(room);
      const currentGame = current.game;
      if (!currentGame || currentGame.id !== game?.id || current.owner !== room.localParticipant) return;
      const opponent = current.players.some((player) => player.identity === currentGame.opponent) ? currentGame.opponent : '';
      await room.localParticipant.setAttributes({ [GAME_KEY]: close ? '' : JSON.stringify({ id: crypto.randomUUID(), opponent, moves: [] }) });
    });
  }

  const opponent = players.find((player) => player.identity === game?.opponent);
  const board = gameBoard(game?.moves ?? []);
  const turn = game && game.moves.length % 2 !== 0 ? opponent : owner;
  return { game, board, owner, opponent, turn, self, error, submit, reset, participantCount: players.length };
}
