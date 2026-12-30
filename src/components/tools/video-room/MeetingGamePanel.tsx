import type { useMeetingGame } from './meeting-game';

export function MeetingGamePanel({ state }: { state: ReturnType<typeof useMeetingGame> }) {
  const { game, board, owner, opponent, turn, self, error, submit, reset, participantCount } = state;
  if (!game) return <div className="video-room__game">
    <p className="video-room__status">Susun tiga tanda segaris. Dua orang bermain, peserta lain bisa menonton.</p>
    <button type="button" disabled={participantCount < 2} onClick={() => void submit({ kind: 'start' })}>Mulai game</button>
    {participantCount < 2 && <p className="video-room__status">Menunggu satu peserta lagi.</p>}
    {error && <p role="alert">{error}</p>}
  </div>;

  const waiting = !game.opponent;
  const opponentLeft = !waiting && !opponent;
  const ended = Boolean(board.winner || board.draw || opponentLeft);
  const canPlay = !waiting && !ended && turn?.identity === self;
  const playerName = (player: typeof opponent) => player?.identity === self ? 'Anda' : player?.name || 'Peserta';
  const status = opponentLeft ? 'Lawan keluar dari rapat.'
    : waiting ? 'Menunggu lawan.'
    : board.winner ? `${playerName(board.winner === 'X' ? owner : opponent)} menang.`
    : board.draw ? 'Seri.'
    : `Giliran ${playerName(turn)} · ${turn === owner ? 'X' : 'O'}`;

  return <div className="video-room__game">
    <p className="video-room__status" role="status">{status}</p>
    <div className="video-room__game-board" role="group" aria-label="Papan Tic-tac-toe">
      {board.cells.map((mark, index) => <button key={index} type="button" data-winning={board.line?.includes(index)}
        aria-label={`Kotak ${index + 1}${mark ? ` · ${mark}` : ''}`} disabled={!canPlay || mark !== null}
        onClick={() => void submit({ kind: 'move', id: game.id, cell: index, turn: game.moves.length })}>{mark}</button>)}
    </div>
    {waiting && self !== owner.identity && <button type="button" onClick={() => void submit({ kind: 'join', id: game.id })}>Ikut main</button>}
    {self === owner.identity && <div className="video-room__game-actions">
      {ended && <button type="button" onClick={() => void reset()}>Main lagi</button>}
      <button type="button" onClick={() => void reset(true)}>Tutup game</button>
    </div>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
