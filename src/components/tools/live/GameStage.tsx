import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { LivePlayer } from '../../../utils/live-room';
import { arrows, autoFleet, beatInterval, fleetSizes, palette, placement, stickers, symbols, type GameAction, type Mark, type Mode, type Round } from '../../../utils/multiplayer-games';
import { useLiveLabels } from './ui';

type StageProps = { mode: Mode; round: Round; me: string; players: LivePlayer[]; now: () => number; act: (action: GameAction, quiet?: boolean) => void; connected: boolean };
type PlayProps = StageProps & { playing: boolean };
type TimedProps = PlayProps & { time: number };

function useKeypress(handler: (event: KeyboardEvent) => void) {
  const callback = useRef(handler);
  callback.current = handler;
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!event.repeat && !(event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) callback.current(event);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
}

export function GameStage(props: StageProps) {
  const t = useLiveLabels();
  const { mode, round, me, players, connected, now } = props;
  const [time, setTime] = useState(now);
  const playing = connected && round.ids.includes(me) && !round.result;
  useEffect(() => {
    if (!round.end || round.result) return;
    const timer = setInterval(() => setTime(now()), mode === 'rhythm' ? 24 : 60);
    return () => clearInterval(timer);
  }, [mode, round.end, round.result, now]);

  const names = round.result?.map(id => players.find(player => player.id === id)?.name ?? '').filter(Boolean);
  const result = round.reason === 'harmony' ? t('Kombo harmoni', 'Harmony combo') + ' · ' + round.combo + '/16'
    : round.reason === 'solved' ? t('Panel berhasil diamankan!', 'Panel secured!')
    : round.reason === 'foul' ? t('Foul · ada tembakan sebelum aba-aba.', 'Foul · a player fired before the signal.')
    : round.reason === 'timeout' ? t('Waktu habis.', 'Time is up.')
    : round.reason === 'left' ? t('Pemain aktif keluar dari room.', 'An active player left the room.')
    : names?.length ? t('Ronde selesai.', 'Round complete.') : t('Ronde seri.', 'Round tied.');

  return <div className="live-box space-y-3">
    {!round.ids.includes(me) && <p>{t('Kamu menonton ronde ini.', 'You are spectating this round.')}</p>}
    {round.end > 0 && !round.result && <p className="font-mono text-lg">{Math.max(0, Math.ceil(((mode === 'draw' && time < round.start ? round.end - round.start : round.end - time)) / 1000))}s</p>}
    {mode === 'tug' && <Tug {...props} playing={playing && time >= round.start && time < round.end} />}
    {mode === 'fleet' && <Fleet key={round.start} {...props} playing={playing} />}
    {mode === 'four' && <Four {...props} playing={playing} />}
    {mode === 'draw' && <Draw {...props} playing={playing} time={time} />}
    {mode === 'rhythm' && <Rhythm {...props} playing={playing} time={time} />}
    {mode === 'defusal' && <Defusal {...props} playing={playing && time >= round.start} />}
    {mode === 'canvas' && <Postcard {...props} playing={playing} />}
    {round.result && <p className="font-semibold" role="status">{result} {names?.length ? '· ' + names.join(', ') : ''}</p>}
  </div>;
}

function Tug({ round, me, players, playing, act }: PlayProps) {
  const t = useLiveLabels();
  const pending = useRef(0);
  const send = useRef(act);
  send.current = act;
  useEffect(() => {
    if (!playing) return;
    const batch = setInterval(() => {
      const count = Math.min(20, pending.current);
      pending.current = 0;
      if (count) send.current({ kind: 'tap', count }, true);
    }, 90);
    return () => { clearInterval(batch); pending.current = 0; };
  }, [playing]);
  function tap() { if (playing) pending.current++; }
  useKeypress(event => { if (event.code === 'Space' && playing) { event.preventDefault(); tap(); } });
  const left = (50 - Math.max(-50, Math.min(50, round.tug)) * .78) + '%';
  return <div className="space-y-4">
    <p>{t('Tekan tombol atau spasi selama 15 detik. Capai batas untuk menang lebih awal.', 'Tap or press Space for 15 seconds. Reach the edge to win early.')}</p>
    <div className="flex justify-between gap-2 text-sm">
      {[0, 1].map(team => <span key={team}>{team === 0 ? '🔵' : '🟠'} {round.ids.filter((_, i) => i % 2 === team).map(id => players.find(player => player.id === id)?.name).filter(Boolean).join(', ')}</span>)}
    </div>
    <div className="relative h-16 overflow-hidden rounded-xl border border-current">
      <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-current" />
      <div className="absolute top-1/2 h-1 w-1/2 -translate-x-1/2 bg-amber-600 transition-[left]" style={{ left }} />
      <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left }}>
        <span className="live-spark block text-2xl" key={round.tug}>{round.tug ? '💥' : '🪢'}</span>
      </span>
    </div>
    <button className="live-button primary touch-manipulation" disabled={!playing} onClick={tap}>{t('Tarik!', 'Pull!')} {round.ids.includes(me) && (round.ids.indexOf(me) % 2 === 0 ? '🔵' : '🟠')}</button>
  </div>;
}

function Four({ round, playing, me, players, act }: PlayProps) {
  const t = useLiveLabels();
  const turn = round.ids[round.turn];
  return <div className="mx-auto max-w-md space-y-3">
    <p>{t('Giliran', 'Turn')} · {players.find(player => player.id === turn)?.name} {round.turn === 0 ? '🔴' : '🟡'}</p>
    <div className="grid grid-cols-7 gap-1 rounded-xl bg-blue-800 p-2 sm:gap-2">
      {Array.from({ length: 7 }, (_, column) => <button key={column} className="grid gap-1 rounded sm:gap-2" type="button" disabled={!playing || turn !== me || !!round.board[column]}
        aria-label={t('Jatuhkan keping ke kolom', 'Drop disc into column') + ' ' + (column + 1)}
        onClick={() => act({ kind: 'drop', column })}>
        {Array.from({ length: 6 }, (_, row) => {
          const value = round.board[row * 7 + column];
          return <span key={row} className={'aspect-square rounded-full ' + (value === 1 ? 'bg-red-500' : value === 2 ? 'bg-yellow-400' : 'bg-blue-950')} />;
        })}
      </button>)}
    </div>
  </div>;
}

function Fleet({ round, me, playing, act, players }: PlayProps) {
  const t = useLiveLabels();
  const [cells, setCells] = useState<number[]>([]);
  const [ships, setShips] = useState(0);
  const [vertical, setVertical] = useState(false);
  const member = round.ids.indexOf(me);
  const ready = round.ready.includes(me);
  const nextSize = fleetSizes[ships];
  const incoming = round.pending !== null && member >= 0 && member !== round.turn;
  useEffect(() => {
    if (!incoming || !playing || !ready) return;
    const cell = round.pending!;
    const reply = () => act({ kind: 'impact', cell, hit: cells.includes(cell) }, true);
    reply();
    const retry = setInterval(reply, 1200);
    return () => clearInterval(retry);
  }, [incoming, playing, ready, round.pending, cells, act]);

  function grid(enemy: boolean) {
    const shots = round.shots[enemy ? Math.max(0, member) : member === 0 ? 1 : 0];
    return <div className="grid grid-cols-8 gap-0.5 sm:gap-1">
      {Array.from({ length: 64 }, (_, cell) => {
        const coordinate = String.fromCharCode(65 + cell % 8) + (Math.floor(cell / 8) + 1);
        const effect = cell in shots;
        const filled = !enemy && cells.includes(cell);
        const enabled = playing && (enemy
          ? round.ready.length === 2 && round.ids[round.turn] === me && round.pending === null && !effect
          : !ready && !!nextSize);
        const label = effect ? (shots[cell] ? t('kena', 'hit') : t('meleset', 'miss')) : filled ? t('kapal', 'ship') : '';
        return <button type="button" key={cell} disabled={!enabled} className={'grid aspect-square min-w-0 place-items-center overflow-hidden rounded text-[9px] text-white sm:text-xs ' + (filled ? 'bg-slate-700' : 'bg-blue-700')}
          aria-label={(enemy ? t('Target', 'Target') : t('Armada', 'Fleet')) + ' ' + coordinate + ' ' + label} onClick={() => {
            if (enemy) return act({ kind: 'fire', cell });
            const ship = placement(cell, nextSize, vertical);
            if (!ship.length || ship.some(value => cells.includes(value))) return;
            setCells([...cells, ...ship]);
            setShips(ships + 1);
          }}>
          {effect ? <span className="live-spark text-sm sm:text-lg">{shots[cell] ? '💥' : '💦'}</span> : coordinate}
        </button>;
      })}
    </div>;
  }

  return <div className="space-y-3">
    {round.ready.length < 2 ? <p>{t('Susun 3 kapal secara rahasia dengan panjang 4, 3, dan 2 petak.', 'Privately place 3 ships of length 4, 3, and 2.')}</p>
      : <p>{t('Giliran menembak', 'Firing turn')} · {players.find(player => player.id === round.ids[round.turn])?.name}</p>}
    {member >= 0 && !ready && <div className="flex flex-wrap gap-2">
      <button className="live-button" disabled={!playing} aria-pressed={vertical} onClick={() => setVertical(!vertical)}>{vertical ? t('Vertikal', 'Vertical') : t('Horizontal', 'Horizontal')}</button>
      <button className="live-button" disabled={!playing} onClick={() => { setCells(autoFleet()); setShips(fleetSizes.length); }}>{t('Susun acak', 'Random placement')}</button>
      <button className="live-button" disabled={!playing} onClick={() => { setCells([]); setShips(0); }}>{t('Atur ulang', 'Reset placement')}</button>
      <button className="live-button primary" disabled={!playing || ships !== fleetSizes.length} onClick={() => act({ kind: 'ready' })}>{t('Armada siap', 'Fleet ready')}</button>
    </div>}
    <div className="grid gap-4 md:grid-cols-2">
      {member >= 0 && <div><h3 className="mb-2 font-semibold">{t('Armada kamu', 'Your fleet')}</h3>{grid(false)}</div>}
      <div><h3 className="mb-2 font-semibold">{t('Papan target', 'Target grid')}</h3>{grid(true)}</div>
    </div>
  </div>;
}

function Draw({ round, playing, me, act, time, now }: TimedProps) {
  const t = useLiveLabels();
  const locked = me in round.presses;
  const fired = useRef(0);
  const go = time >= round.start;
  function shoot() {
    if (!playing || locked || now() - fired.current < 300 || now() >= round.end) return;
    fired.current = now();
    act({ kind: 'shoot', offset: now() - round.start });
  }
  useKeypress(event => { if (event.code === 'Space' && playing) { event.preventDefault(); shoot(); } });
  return <button className={'live-button min-h-48 w-full touch-manipulation text-3xl ' + (go ? 'primary' : '')}
    disabled={!playing || locked} onClick={shoot}>
    {locked ? (round.presses[me] < round.start ? t('Foul', 'Foul') : t('Tembakan tercatat', 'Shot recorded')) : go ? t('TEMBAK!', 'DRAW!') : t('Bersiap…', 'Get ready…')}
  </button>;
}

function Rhythm({ round, playing, me, act, time, now }: TimedProps) {
  const t = useLiveLabels();
  const audio = useRef<AudioContext | null>(null);
  const queued = useRef(-1);
  const [sound, setSound] = useState(false);
  const beat = Math.round((time - round.start) / beatInterval);
  useEffect(() => () => { void audio.current?.close(); audio.current = null; }, []);
  useEffect(() => {
    const context = audio.current;
    if (!sound || !context || round.result) return;
    const next = Math.max(0, Math.ceil((time - round.start) / beatInterval));
    if (next <= queued.current || next >= round.beatLanes.length || round.start + next * beatInterval - time > 350) return;
    queued.current = next;
    const note = context.createOscillator();
    const volume = context.createGain();
    const start = context.currentTime + Math.max(0, (round.start + next * beatInterval - time) / 1000);
    note.frequency.value = [261.63, 329.63, 392, 523.25][round.beatLanes[next]];
    volume.gain.setValueAtTime(.075, start);
    volume.gain.exponentialRampToValueAtTime(.001, start + .16);
    note.connect(volume).connect(context.destination);
    note.start(start);
    note.stop(start + .18);
  }, [sound, time, round]);

  function tap(lane: number) {
    if (!playing) return;
    const at = now();
    const index = Math.round((at - round.start) / beatInterval);
    act({ kind: 'beat', beat: index, lane, offset: at - (round.start + index * beatInterval) }, true);
  }
  useKeypress(event => {
    const lane = ['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'].indexOf(event.key);
    if (lane >= 0 && playing) { event.preventDefault(); tap(lane); }
  });

  return <div className="space-y-3">
    <p>{t('Ketuk panah saat balok menyentuh garis. Delapan ketukan tim beruntun membuka harmoni.', 'Hit the arrow as each tile touches the line. Eight consecutive team hits unlock harmony.')}</p>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-semibold">{t('Kombo harmoni', 'Harmony combo')} · {round.combo}/16 <span className="live-spark inline-block" key={round.combo}>{round.combo >= 8 ? '💖🎆' : '🎵'}</span></p>
      <button className="live-button" aria-pressed={sound} onClick={async () => {
        if (sound) {
          setSound(false);
          await audio.current?.suspend().catch(() => {});
        } else {
          try {
            audio.current ??= new AudioContext();
            await audio.current.resume();
            setSound(true);
          } catch { setSound(false); }
        }
      }}>{t('Audio ritme', 'Rhythm audio')}</button>
    </div>
    <div className="relative grid h-44 grid-cols-4 overflow-hidden rounded-lg bg-slate-900 text-white">
      {arrows.map((arrow, lane) => <div key={arrow} className="relative border-r border-white/20">
        {round.beatLanes.map((note, index) => {
          const progress = 85 + (time - round.start - index * beatInterval) / 15;
          return note === lane && progress >= -16 && progress <= 110 && <span key={index}
            className="absolute inset-x-2 grid h-7 place-items-center rounded bg-violet-600" style={{ top: 'calc(' + progress + '% - 14px)' }}>{arrow}</span>;
        })}
      </div>)}
      <div className="pointer-events-none absolute inset-x-0 top-[85%] border-t-2 border-emerald-400" />
    </div>
    <div className="grid grid-cols-4 gap-2">
      {arrows.map((arrow, lane) => <button key={arrow} className="live-button touch-manipulation text-2xl" disabled={!playing}
        onClick={() => tap(lane)} aria-pressed={round.beatLanes[beat] === lane && round.hits[beat]?.includes(me)}>{arrow}</button>)}
    </div>
  </div>;
}

function drawMark(element: HTMLCanvasElement, mark: Mark) {
  const ctx = element.getContext('2d');
  if (!ctx) return;
  const { width, height } = element;
  ctx.fillStyle = ctx.strokeStyle = palette[mark.ink];
  if (mark.label) {
    ctx.font = '34px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(mark.label, mark.x * width, mark.y * height, width * (1 - mark.x));
  } else if (mark.toX !== undefined && mark.toY !== undefined) {
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(mark.x * width, mark.y * height);
    ctx.lineTo(mark.toX * width + .1, mark.toY * height);
    ctx.stroke();
  }
}

function Postcard({ round, playing, act }: PlayProps) {
  const t = useLiveLabels();
  const canvas = useRef<HTMLCanvasElement>(null);
  const pending = useRef<Mark[]>([]);
  const previous = useRef<{ x: number; y: number } | null>(null);
  const sender = useRef(act);
  sender.current = act;
  const [ink, setInk] = useState(0);
  const [stamp, setStamp] = useState('');
  const [message, setMessage] = useState('');
  const full = round.marks.length >= 600;

  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext('2d');
    if (!element || !ctx) return;
    ctx.fillStyle = '#fffaf2';
    ctx.fillRect(0, 0, element.width, element.height);
    for (const mark of [...round.marks, ...pending.current]) drawMark(element, mark);
  }, [round.marks]);

  useEffect(() => {
    if (!playing || full) return;
    const timer = setInterval(() => {
      if (pending.current.length) sender.current({ kind: 'mark', marks: pending.current.splice(0, 16) }, true);
    }, 85);
    return () => { clearInterval(timer); pending.current = []; };
  }, [playing, full]);

  function queue(mark: Mark) {
    if (!canvas.current || !playing || full || pending.current.length >= 32) return;
    pending.current.push(mark);
    drawMark(canvas.current, mark);
  }

  function coordinate(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const normalize = (value: number) => Math.max(0, Math.min(1, Math.round(value * 1000) / 1000));
    return { x: normalize((event.clientX - rect.left) / rect.width), y: normalize((event.clientY - rect.top) / rect.height) };
  }

  return <div className="space-y-3">
    <p>{t('Gambar di kanvas yang sama. Pilih stiker lalu ketuk lokasi untuk menempelkannya.', 'Draw on the shared canvas. Select a sticker, then tap its position to place it.')}</p>
    <div className="flex flex-wrap gap-2">
      <label>{t('Warna', 'Ink')} <select value={ink} className="live-button" onChange={event => setInk(Number(event.target.value))}>
        {palette.map((color, index) => <option value={index} key={color}>{t(['Hitam', 'Merah', 'Jingga', 'Hijau', 'Biru', 'Ungu'][index], ['Black', 'Red', 'Orange', 'Green', 'Blue', 'Purple'][index])}</option>)}
      </select></label>
      {stickers.map(icon => <button className="live-button" key={icon} aria-pressed={stamp === icon} onClick={() => setStamp(stamp === icon ? '' : icon)}>{icon}</button>)}
    </div>
    <canvas ref={canvas} width={900} height={550} className="w-full touch-none rounded-lg border border-current bg-[#fffaf2]"
      aria-label={t('Kanvas gambar bersama', 'Shared drawing canvas')}
      onPointerDown={event => {
        if (!playing || full || !event.isPrimary) return;
        const point = coordinate(event);
        if (stamp) queue({ ...point, ink, label: stamp });
        else {
          event.currentTarget.setPointerCapture(event.pointerId);
          previous.current = point;
          queue({ ...point, toX: point.x, toY: point.y, ink });
        }
      }}
      onPointerMove={event => {
        const from = previous.current;
        if (!event.isPrimary || !from) return;
        const to = coordinate(event);
        if (Math.hypot(to.x - from.x, to.y - from.y) < .004) return;
        queue({ ...from, toX: to.x, toY: to.y, ink });
        previous.current = to;
      }}
      onLostPointerCapture={() => { previous.current = null; }}
      onPointerCancel={() => { previous.current = null; }} />
    {full && <p>{t('Kartu sudah penuh. Kamu masih bisa mengunduhnya.', 'The postcard is full. You can still download it.')}</p>}
    <div className="flex flex-wrap gap-2">
      <input className="live-input flex-1" aria-label={t('Pesan kartu pos', 'Postcard message')} value={message} maxLength={64} onChange={event => setMessage(event.target.value)} />
      <button className="live-button" disabled={!playing || full || !message.trim()} onClick={() => {
        queue({ x: .05, y: .07 + round.marks.filter(mark => mark.label && !stickers.includes(mark.label)).length % 12 * .075, ink, label: message.trim() });
        setMessage('');
      }}>{t('Tambahkan pesan', 'Add message')}</button>
      <button className="live-button primary" onClick={() => {
        canvas.current?.toBlob(blob => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'live-postcard.png';
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
      }}>{t('Unduh kartu pos PNG', 'Download PNG postcard')}</button>
    </div>
  </div>;
}

function Defusal({ round, me, playing, act }: PlayProps) {
  const t = useLiveLabels();
  const operator = round.ids[0] === me;
  return <div className="space-y-3">
    <p>{t('Modul', 'Modules')} · {round.progress}/{round.puzzle.length}</p>
    {operator ? <>
      <p>{t('Kamu memegang panel virtual. Sebutkan simbol dan ikuti petunjuk tim. Jawaban salah mengurangi 8 detik.', 'You have the virtual panel. Read out the symbol and follow your team’s instructions. Wrong answers cost 8 seconds.')}</p>
      {round.progress < round.puzzle.length && <p className="text-4xl font-bold">{symbols[round.puzzle[round.progress]]}</p>}
      <div className="grid grid-cols-3 gap-2">
        {symbols.map((symbol, index) => <button className="live-button" disabled={!playing} key={symbol} onClick={() => act({ kind: 'solve', tile: index })}>
          <span className="mr-2" style={{ color: palette[index] }}>●</span>{symbol} · {index + 1}
        </button>)}
      </div>
    </> : <>
      <p>{t('Buku manual. Minta operator membacakan simbol modul, lalu sebutkan nomor tombol yang sesuai.', 'Manual. Ask the operator to read the module symbol and tell them which numbered button to press.')}</p>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {symbols.map((symbol, index) => <div key={symbol} className="flex justify-between rounded-lg border border-current p-2"><dt>{symbol}</dt><dd>{round.manual[index] + 1}</dd></div>)}
      </dl>
    </>}
  </div>;
}
