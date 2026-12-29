import { BackButton } from '../common/BackButton';
import { useEffect, useRef, useState } from 'react';
import { enterRoom, exitRoom, inviteCode, inviteUrl, postEvent, useRoomStream, type Membership, type Presence, type Relay } from '../../utils/live-room';
import { initialMatch, modes, raceOver, relayMatch, startRound, type GameAction, type Match } from '../../utils/multiplayer-games';
import { filters, gameLabels } from './live/game-labels';
import { GameStage } from './live/GameStage';
import { LiveInvite, LivePanel, useLiveError, useLiveLabels } from './live/ui';

const avatars = ['😀', '🦊', '🐱', '🐼', '🐸', '🐙', '🐧', '🦄'];

export default function MultiplayerGameTool() {
  const t = useLiveLabels();
  const errorLabel = useLiveError();
  const [code, setCode] = useState(() => inviteCode('multiplayer-game'));
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(avatars[0]);
  const [room, setRoom] = useState<Membership | null>(null);
  const [match, setMatch] = useState(initialMatch);
  const [filter, setFilter] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const state = useRef(initialMatch);
  const clockOffset = useRef(0);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const posting = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function reset() {
    setRoom(null);
    state.current = initialMatch;
    setMatch(initialMatch);
    setCode('');
    dirty.current = false;
    const url = new URL(location.href);
    if (url.searchParams.has('liveGame')) {
      url.searchParams.delete('liveGame');
      history.replaceState(history.state, '', url);
    }
  }

  function receive(event: Relay) {
    const { payload, from, at } = event;
    const roster = currentPresence.current;
    if (!room || !roster) return;
    if (payload.kind === 'state' && from === roster.hostId && payload.state && typeof payload.state === 'object') {
      const snapshot = payload.state as Match;
      if (Number.isSafeInteger(snapshot.version) && snapshot.version >= state.current.version && modes.includes(snapshot.mode)) {
        state.current = snapshot;
        setMatch(snapshot);
      }
    } else if (roster.hostId === room.playerId) {
      if (payload.kind === 'sync') schedule();
      else if (typeof payload.kind === 'string') apply(from, payload as GameAction, at, roster);
    }
  }

  const { presence, connected, currentPresence } = useRoomStream(room, receive, () => {
    reset();
    setNotice(t('Room ditutup atau kedaluwarsa.', 'The room was closed or expired.'));
  });
  const host = !!room && presence?.hostId === room.playerId;
  const now = () => Date.now() + clockOffset.current;

  function schedule() {
    dirty.current = true;
    if (posting.current || timer.current || !room) return;
    timer.current = setTimeout(async () => {
      timer.current = undefined;
      if (currentPresence.current?.hostId !== room.playerId || !dirty.current) return;
      dirty.current = false;
      posting.current = true;
      try {
        await postEvent(room, { kind: 'state', state: state.current });
      } catch {
        dirty.current = true;
      } finally {
        posting.current = false;
        if (dirty.current && currentPresence.current?.hostId === room.playerId) schedule();
      }
    }, 85);
  }

  function update(next: Match) {
    if (next === state.current) return;
    state.current = { ...next, version: state.current.version + 1 };
    setMatch(state.current);
    schedule();
  }

  function apply(actor: string, action: GameAction, time: number, roster: Presence) {
    update(relayMatch(state.current, actor, action, time, roster.players.map(player => player.id)));
  }

  function act(action: GameAction, quiet = false) {
    if (!room || !connected || !currentPresence.current) return;
    const payload = { ...action, round: state.current.round?.start };
    if (currentPresence.current.hostId === room.playerId) apply(room.playerId, payload, now(), currentPresence.current);
    else void postEvent(room, payload).catch(error => { if (!quiet) setNotice(errorLabel(error)); });
  }

  useEffect(() => {
    if (!presence || !room) return;
    clockOffset.current = presence.serverTime - Date.now();
    if (presence.hostId === room.playerId) schedule();
  }, [presence, room]);

  useEffect(() => {
    if (!room || !connected || host) return;
    void postEvent(room, { kind: 'sync' }).catch(() => {});
  }, [room, connected, host]);

  useEffect(() => {
    if (!room || !connected || !host) return;
    const interval = window.setInterval(() => {
      const roster = currentPresence.current;
      if (roster?.hostId === room.playerId) apply(room.playerId, { kind: 'tick' }, now(), roster);
    }, 80);
    return () => clearInterval(interval);
  }, [room, connected, host]);

  useEffect(() => () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    dirty.current = false;
  }, [room]);

  async function join(create: boolean) {
    if (!name.trim() || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const membership = await enterRoom('multiplayer-game', create ? '' : code.trim().toUpperCase(), { name: name.trim(), avatar });
      if (mounted.current) setRoom(membership);
      else void exitRoom(membership).catch(() => {});
    } catch (error) {
      setNotice(errorLabel(error));
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    if (!room) return;
    setBusy(true);
    try {
      await exitRoom(room);
      reset();
    } catch (error) {
      if (error instanceof Error && error.message === 'missing') reset();
      else setNotice(errorLabel(error));
    } finally {
      setBusy(false);
    }
  }

  const players = presence?.players ?? [];
  const active = players.filter(player => player.connected);
  const title = t('Mini Games Multiplayer', 'Multiplayer Mini Games');
  const labels = gameLabels[match.mode];

  return <LivePanel title={title} description={t('Main bersama 2–8 pemain. Pilih duel refleks, strategi papan, atau permainan kerja sama.', 'Play with 2–8 players. Choose reflex duels, board strategy, or cooperative games.')}>
    {notice && <p className="live-box" role="status">{notice}</p>}
    {!room ? <form className="live-box grid gap-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); void join(false); }}>
      <label>{t('Nama panggilan', 'Nickname')}<input className="live-input" required maxLength={24} value={name} onChange={event => setName(event.target.value)} /></label>
      <label>{t('Avatar emoji', 'Emoji avatar')}<select className="live-input" value={avatar} onChange={event => setAvatar(event.target.value)}>{avatars.map(icon => <option key={icon}>{icon}</option>)}</select></label>
      <div className="space-y-2">
        <label>{t('Kode room', 'Room code')}<input className="live-input uppercase" required pattern="[A-HJ-NP-Za-hj-np-z2-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value)} /></label>
        <button className="live-button" disabled={busy}>{t('Gabung room', 'Join room')}</button>
      </div>
      <div className="flex items-end">
        <button type="button" className="live-button primary" disabled={busy || !name.trim()} onClick={() => void join(true)}>{t('Buat room baru', 'Create a room')}</button>
      </div>
    </form> : <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status">{connected ? t('Terhubung', 'Connected') : t('Menghubungkan…', 'Connecting…')} · {active.length}/8</p>
        <button className="live-button" disabled={busy} onClick={() => void leave()}>{t('Keluar room', 'Leave room')}</button>
      </div>
      {!match.round && <LiveInvite code={room.roomCode} url={inviteUrl('multiplayer-game', room.roomCode)} />}
      <div className="live-box">
        <h2 className="font-semibold">{t('Papan skor', 'Leaderboard')}</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {[...players].sort((a, b) => (match.scores[b.id] ?? 0) - (match.scores[a.id] ?? 0)).map(player =>
            <li key={player.id} title={player.connected ? undefined : t('Terputus', 'Disconnected')} className={'rounded-full border border-current px-3 py-1 text-sm ' + (player.connected ? '' : 'opacity-50')}>
              {player.avatar} {player.name}{player.id === presence?.hostId ? ' · Host' : ''} · {match.scores[player.id] ?? 0}
            </li>)}
        </ul>
      </div>
      {!match.round ? <>
        <nav className="flex flex-wrap gap-2" aria-label={t('Kategori game', 'Game categories')}>
          {filters.map(([id, en], index) => <button key={id} className="live-button" aria-pressed={filter === index} onClick={() => setFilter(index)}>{t(id, en)}</button>)}
        </nav>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {modes.filter(mode => !filter || gameLabels[mode][5] === filter).map(mode => {
            const [id, en, desc, description, icon] = gameLabels[mode];
            return <button key={mode} className="live-button text-left" aria-pressed={match.mode === mode} disabled={!host}
              onClick={() => update({ ...state.current, mode, number: 0, scores: {} })}>
              <span className="block">{icon} {t(id, en)}</span><span className="block text-sm font-normal">{t(desc, description)}</span>
            </button>;
          })}
        </div>
        <div className="live-box flex flex-wrap items-end gap-3">
          <label>{t('Jumlah ronde', 'Rounds')}<input className="live-input" type="number" min={1} max={10} disabled={!host || match.mode === 'canvas'} value={match.rounds} onChange={event => update({ ...state.current, rounds: Math.max(1, Math.min(10, Number(event.target.value))) })} /></label>
          <label>{t('Target poin', 'Target score')}<input className="live-input" type="number" min={1} max={10} disabled={!host || match.mode === 'canvas'} value={match.target} onChange={event => update({ ...state.current, target: Math.max(1, Math.min(10, Number(event.target.value))) })} /></label>
          {host ? <button className="live-button primary" disabled={active.length < 2} onClick={() => {
            const ids = active.map(player => player.id);
            update({ ...match, number: 1, scores: {}, round: startRound(match, ids, now()) });
          }}>{t('Mulai game', 'Start game')}</button> : <span>{t('Menunggu host memulai.', 'Waiting for the host to start.')}</span>}
        </div>
      </> : <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{labels[4]} {t(labels[0], labels[1])} · {t('Ronde', 'Round')} {match.number}/{match.rounds}</h2>
          {host && <BackButton onClick={() => update({ ...state.current, round: null, number: 0 })}>{t('Kembali ke lobi', 'Return to lobby')}</BackButton>}
        </div>
        <GameStage key={match.mode + ':' + match.number} mode={match.mode} round={match.round} me={room.playerId} now={now} act={act} connected={connected} players={players} />
        {match.round.result && host && !raceOver(match) && <button className="live-button primary" disabled={active.length < 2} onClick={() => {
          update({ ...match, number: match.number + 1, round: startRound(match, active.map(player => player.id), now()) });
        }}>{t('Ronde berikutnya', 'Next round')}</button>}
        {match.round.result && raceOver(match) && <p className="live-box" role="status">{t('Pertandingan selesai. Lihat skor akhir di atas.', 'Match complete. See the final scores above.')}</p>}
      </>}
    </>}
  </LivePanel>;
}
