import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, Brain, Dices, Gamepad2, Joystick, Layers, Maximize, Search, Shuffle, Star, Trophy, Users, WandSparkles } from 'lucide-react';
import { embedGamesCatalog, lifeSimPage, type EmbedGameCategory, type EmbedGameItem } from '../../data/embedGamesCatalog';
import { useLanguage } from '../../i18n/LanguageContext';

const FAVORITES_KEY = 'fwt_embed_game_favorites';
const PAGE_SIZE = 30;
const categories = {
  puzzle: ['Puzzle', 'Puzzle', Brain],
  card: ['Kartu', 'Cards', Layers],
  arcade: ['Arkade', 'Arcade', Joystick],
  casual: ['Santai', 'Casual', Gamepad2],
  word: ['Kata & Matematika', 'Word & Math', BookOpen],
  quiz: ['Kuis', 'Quizzes', Brain],
  'two-player': ['2 Pemain', '2 Players', Users],
  sports: ['Olahraga', 'Sports', Trophy],
  party: ['Pesta & Kartu Pertanyaan', 'Party & Question Cards', Dices],
  simulator: ['Simulator', 'Simulators', Gamepad2],
  generator: ['Generator', 'Generators', WandSparkles],
} as const;

const filterOrder = [
  'two-player', 'puzzle', 'arcade', 'card', 'casual', 'party', 'quiz', 'simulator', 'word', 'sports', 'generator',
] as const satisfies readonly EmbedGameCategory[];

function normalized(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{Diacritic}/gu, '').replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim();
}

function readFavorites() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]');
    return new Set(Array.isArray(saved) ? embedGamesCatalog.filter(game => saved.includes(game.id)).map(game => game.id) : []);
  } catch {
    return new Set<string>();
  }
}

type Lang = 'id' | 'en';
const gameTitle = (game: EmbedGameItem, lang: Lang) => lang === 'id' ? game.titleId : game.titleEn;
const gameDescription = (game: EmbedGameItem, lang: Lang) => lang === 'id' ? game.descriptionId : game.descriptionEn;
const searchIndex = embedGamesCatalog.map(game => {
  const [id, en] = categories[game.category];
  return { game, text: normalized([game.id, game.titleId, game.titleEn, game.descriptionId, game.descriptionEn, id, en].join(' ')) };
});

function ArcadePlayer({ game, language, onBack }: { game: EmbedGameItem; language: Lang; onBack: () => void }) {
  const [showFrame, setShowFrame] = useState(false);
  const [fullscreenUnavailable, setFullscreenUnavailable] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const isId = language === 'id';
  const source = lifeSimPage(game.id, language);
  const title = gameTitle(game, language);

  useEffect(() => { heading.current?.focus(); }, []);

  return <article className="space-y-4 p-4 sm:p-7">
    <button className="arcade-button" type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />{isId ? 'Kembali ke koleksi' : 'Back to collection'}</button>
    <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">{title}</h2>
    <div className="arcade-notice space-y-3 p-4">
      <p>
        {isId
          ? 'Game ini dimuat dari lifesim.com dan memerlukan koneksi internet. Saat kamu memuat game, browser menghubungi LifeSim dan interaksi di dalam game diproses oleh LifeSim.'
          : 'This game is hosted by lifesim.com and needs an internet connection. When you load it, your browser connects to LifeSim and LifeSim handles your interactions inside the game.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {!showFrame && <button type="button" className="arcade-button primary" onClick={() => setShowFrame(true)}>{isId ? 'Muat game dari LifeSim' : 'Load game from LifeSim'}</button>}
        {showFrame && <button type="button" className="arcade-button" onClick={async () => {
          try {
            await screen.current!.requestFullscreen();
            setFullscreenUnavailable(false);
          } catch { setFullscreenUnavailable(true); }
        }}><Maximize size={17} aria-hidden="true" />{isId ? 'Layar penuh' : 'Fullscreen'}</button>}
        <a className="arcade-button" href={source} target="_blank" rel="noopener noreferrer">
          {isId ? 'Buka di tab baru' : 'Open in a new tab'}<ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
      {fullscreenUnavailable && <p role="status" className="text-sm">{isId ? 'Layar penuh tidak tersedia di browser ini. Kamu bisa membuka game di tab baru.' : 'Fullscreen is unavailable in this browser. You can open the game in a new tab.'}</p>}
    </div>
    {showFrame && <>
      <div ref={screen} className="arcade-screen arcade-notice overflow-hidden" style={{ '--arcade-height': game.defaultHeight + 'px' } as CSSProperties}>
        <iframe title={title} src={game.embedUrl} width="100%" height={game.defaultHeight}
          sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" allow="fullscreen" allowFullScreen />
      </div>
      <p className="arcade-muted text-sm">{isId ? 'Jika layar kosong atau game terblokir, pilih Buka di tab baru.' : 'If the screen stays blank or the game is blocked, choose Open in a new tab.'}</p>
    </>}
    <p className="arcade-muted text-sm">
      {isId ? 'Game oleh ' : 'Game by '}
      <a className="font-semibold underline underline-offset-2" href={source} rel="noopener noreferrer" target="_blank">LifeSim</a>.
    </p>
  </article>;
}

function GameCard({ game, language, favorite, onFavorite, onPlay }: {
  game: EmbedGameItem; language: Lang; favorite: boolean; onFavorite: () => void; onPlay: (button: HTMLButtonElement) => void;
}) {
  const [id, en, CategoryIcon] = categories[game.category];
  const title = gameTitle(game, language);
  const label = language === 'id' ? 'Favorit' : 'Favorite';
  return <li className="arcade-card grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1 p-1.5">
    <button onClick={event => onPlay(event.currentTarget)} data-arcade-game={game.id} type="button" className="min-w-0 rounded-lg p-2.5 text-left">
      <span className="arcade-muted mb-2 flex items-center gap-1.5 text-xs font-semibold">
        <CategoryIcon size={15} aria-hidden="true" />{language === 'id' ? id : en}
      </span>
      <span className="block break-words font-bold">{title}</span>
      <span className="arcade-muted mt-1 block text-sm leading-5">{gameDescription(game, language)}</span>
    </button>
    <button className="arcade-favorite arcade-button p-2" type="button" aria-pressed={favorite} aria-label={label + ' · ' + title} onClick={onFavorite}>
      <Star size={17} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  </li>;
}

export default function EmbedArcadeTool() {
  const { language } = useLanguage();
  const isId = language === 'id';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<EmbedGameCategory | 'all'>('all');
  const [favorites, setFavorites] = useState(readFavorites);
  const [rememberError, setRememberError] = useState(false);
  const [active, setActive] = useState<EmbedGameItem | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const focusSelector = useRef<string | null>(null);
  const lastPlayed = useRef<string | null>(null);
  const panel = useRef<HTMLElement>(null);

  const results = useMemo(() => {
    const terms = normalized(query).split(' ').filter(Boolean);
    const matching = searchIndex.filter(({ game, text }) => (filter === 'all' || game.category === filter) && terms.every(term => text.includes(term)));
    return [...matching.filter(({ game }) => favorites.has(game.id)), ...matching.filter(({ game }) => !favorites.has(game.id))]
      .map(({ game }) => game);
  }, [query, filter, favorites]);
  const visible = results.slice(0, limit);
  const pinned = visible.filter(game => favorites.has(game.id));
  const other = visible.filter(game => !favorites.has(game.id));

  useEffect(() => {
    if (!active && focusSelector.current) {
      panel.current?.querySelector<HTMLButtonElement>(focusSelector.current)?.focus();
      focusSelector.current = null;
    }
  }, [active]);

  function open(game: EmbedGameItem, button: HTMLButtonElement) {
    focusSelector.current = button.hasAttribute('data-arcade-game')
      ? '[data-arcade-game="' + game.id + '"]'
      : '[data-arcade-random]';
    lastPlayed.current = game.id;
    setActive(game);
  }

  function random(button: HTMLButtonElement) {
    const choices = results.length > 1 ? results.filter(game => game.id !== lastPlayed.current) : results;
    const game = choices[Math.floor(Math.random() * choices.length)];
    if (game) open(game, button);
  }

  function toggleFavorite(id: string) {
    const next = new Set(favorites);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setFavorites(next);
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify([...next]));
      setRememberError(false);
    } catch { setRememberError(true); }
  }

  function cards(items: EmbedGameItem[]) {
    return <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(game => <GameCard key={game.id} game={game} language={language} favorite={favorites.has(game.id)}
        onFavorite={() => toggleFavorite(game.id)} onPlay={button => open(game, button)} />)}
    </ul>;
  }

  return <section ref={panel} className="arcade-panel mx-auto max-w-5xl">
    <header className="arcade-hero flex flex-wrap items-center justify-between gap-4 p-5 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{isId ? 'Koleksi Game Web' : 'Web Game Collection'}</h1>
        <p className="mt-1 text-sm">{isId ? 'Game dari LifeSim yang bisa dimainkan saat online.' : 'Games from LifeSim to play when you’re online.'}</p>
      </div>
      {!active && <button className="arcade-button" data-arcade-random type="button" disabled={!results.length} onClick={event => random(event.currentTarget)}>
        <Shuffle size={17} aria-hidden="true" />{isId ? 'Pilih game acak' : 'Pick a random game'}
      </button>}
    </header>

    {active ? <ArcadePlayer key={active.id} game={active} language={language} onBack={() => setActive(null)} /> : <div className="space-y-5 p-4 sm:p-7">
      <label className="arcade-search flex items-center gap-2 px-3">
        <Search size={18} className="arcade-muted shrink-0" aria-hidden="true" />
        <input value={query} type="search" aria-label={isId ? 'Cari game' : 'Search games'} placeholder={isId ? 'Cari nama atau deskripsi game…' : 'Search game names or descriptions…'}
          onChange={event => { setQuery(event.target.value); setLimit(PAGE_SIZE); }} className="w-full bg-transparent py-2.5" />
      </label>
      <div role="group" aria-label={isId ? 'Filter kategori' : 'Filter by category'} className="flex gap-2 overflow-x-auto px-1 py-1 sm:flex-wrap">
        {(['all', ...filterOrder] as const).map(category => <button key={category} type="button" className="arcade-pill shrink-0 whitespace-nowrap" aria-pressed={category === filter}
          onClick={() => { setFilter(category); setLimit(PAGE_SIZE); }}>
          {category === 'all' ? (isId ? 'Semua' : 'All') : categories[category][isId ? 0 : 1]}
        </button>)}
      </div>
      <p role="status" className="arcade-muted text-sm">{isId ? results.length + ' hasil' : results.length + (results.length === 1 ? ' result' : ' results')}</p>
      {rememberError && <p role="status">{isId ? 'Favorit tidak dapat disimpan di browser ini.' : 'Favorites could not be saved in this browser.'}</p>}
      {!!pinned.length && <section className="space-y-2">
        <h2 className="font-bold">{isId ? 'Favorit' : 'Favorites'}</h2>
        {cards(pinned)}
      </section>}
      {!!other.length && cards(other)}
      {!results.length && <p>{isId ? 'Tidak ada game yang cocok. Coba nama atau kategori lain.' : 'No matching games. Try another name or category.'}</p>}
      {results.length > limit && <button className="arcade-button" type="button" onClick={() => setLimit(limit + PAGE_SIZE)}>
        {isId ? 'Tampilkan lebih banyak' : 'Show more games'}
      </button>}
    </div>}
  </section>;
}
