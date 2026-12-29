import { HeroTitle } from '../layout/HeroTitle';
import { BackdropPlaybackButton } from '../layout/SeasonalAsciiBackdrop';
import { BackButton } from '../common/BackButton';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Brain, Gamepad2, Joystick, Maximize, RotateCw, Search, Shuffle, Star, Users } from 'lucide-react';
import { embedGamesCatalog, originalGamePage, PUTU_PROFILE, type EmbedGameCategory, type EmbedGameItem } from '../../data/embedGamesCatalog';
import { useLanguage } from '../../i18n/LanguageContext';
import { WEB_ARCADE_PATH } from './embed-arcade/GameMenu';

const FAVORITES_KEY = 'fwt_embed_game_favorites';
const PAGE_SIZE = 30;
const groups = {
  strategy: { id: 'Puzzle & Strategi', en: 'Puzzles & Strategy', icon: Brain },
  action: { id: 'Aksi & Olahraga', en: 'Action & Sports', icon: Joystick },
  social: { id: 'Mabar, Pesta & Kuis', en: 'Multiplayer, Party & Quizzes', icon: Users },
  casual: { id: 'Santai & Simulasi', en: 'Casual & Simulation', icon: Gamepad2 },
} as const;

type GameGroup = keyof typeof groups;
const categoryGroup: Record<EmbedGameCategory, GameGroup> = {
  puzzle: 'strategy', card: 'strategy', word: 'strategy',
  arcade: 'action', sports: 'action',
  'two-player': 'social', party: 'social', quiz: 'social',
  casual: 'casual', simulator: 'casual', generator: 'casual',
};
const categoryKeywords: Record<EmbedGameCategory, string> = {
  puzzle: 'puzzle logika logic', card: 'kartu cards', word: 'kata matematika word math',
  arcade: 'arkade arcade', sports: 'olahraga sports',
  'two-player': '2 pemain 2 players co-op', party: 'pesta party kartu pertanyaan question cards', quiz: 'kuis quiz quizzes',
  casual: 'santai casual', simulator: 'simulator simulators', generator: 'generator generators',
};
const filters = ['all', 'strategy', 'action', 'social', 'casual'] as const satisfies readonly (GameGroup | 'all')[];

function normalized(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{Diacritic}/gu, '').replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim();
}

function readFavorites() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]');
    const ids = new Set(Array.isArray(saved) ? saved : []);
    if (ids.delete('the-waves')) ids.add('the-true-waves');
    return new Set(embedGamesCatalog.filter(game => ids.has(game.id)).map(game => game.id));
  } catch {
    return new Set<string>();
  }
}

type Lang = 'id' | 'en';
const gameTitle = (game: EmbedGameItem, lang: Lang) => lang === 'id' ? game.titleId : game.titleEn;
const gameDescription = (game: EmbedGameItem, lang: Lang) => lang === 'id' ? game.descriptionId : game.descriptionEn;
const searchIndex = embedGamesCatalog.map(game => {
  const group = categoryGroup[game.category];
  const credits = game.provider === 'itch.io' ? 'Putu Cruxx ' + game.creator + ' ' + (game.collaborators ?? '') : 'LifeSim';
  const text = normalized([
    game.id, game.titleId, game.titleEn, game.descriptionId, game.descriptionEn,
    categoryKeywords[game.category], groups[group].id, groups[group].en, credits,
  ].join(' '));
  return { game, group, text };
});

function ArcadePlayer({ game, language, onBack }: { game: EmbedGameItem; language: Lang; onBack: () => void }) {
  const [frameVersion, setFrameVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fullscreenUnavailable, setFullscreenUnavailable] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const isId = language === 'id';
  const source = originalGamePage(game, language);
  const provider = game.provider === 'itch.io' ? 'itch.io' : 'LifeSim';
  const title = gameTitle(game, language);
  const downloadPlatform = game.provider === 'itch.io' ? game.downloadPlatform : undefined;
  const permissions = game.provider === 'itch.io' && game.requiresIsolation ? 'fullscreen; cross-origin-isolated' : 'fullscreen';

  useEffect(() => { heading.current?.focus(); }, []);

  return <article className="space-y-4 p-4 sm:p-7">
    <BackButton onClick={onBack}>{isId ? 'Kembali ke koleksi' : 'Back to collection'}</BackButton>
    <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">{title}</h2>
    <div className="flex flex-wrap items-center gap-2">
      {loading && <p className="arcade-muted mr-auto text-sm" role="status">{(isId ? 'Memuat sematan dari ' : 'Loading embed from ') + provider + '…'}</p>}
      <button type="button" className="arcade-button" onClick={() => {
        setLoading(true);
        setFrameVersion(version => version + 1);
      }}><RotateCw size={16} aria-hidden="true" />{isId ? 'Muat ulang' : 'Reload embed'}</button>
      {!downloadPlatform && <button type="button" className="arcade-button" onClick={async () => {
        try {
          await screen.current!.requestFullscreen();
          setFullscreenUnavailable(false);
        } catch { setFullscreenUnavailable(true); }
      }}><Maximize size={17} aria-hidden="true" />{isId ? 'Layar penuh' : 'Fullscreen'}</button>}
    </div>
    {fullscreenUnavailable && <p role="status" className="arcade-muted text-sm">
      {isId ? 'Layar penuh tidak tersedia di browser ini.' : 'Fullscreen is unavailable in this browser.'}
    </p>}
    {downloadPlatform && <p className="arcade-muted text-sm">{(isId ? 'Unduhan dari itch.io untuk ' : 'Download from itch.io for ') + downloadPlatform + '.'}</p>}
    <div ref={screen} className={'arcade-screen arcade-notice overflow-hidden' + (downloadPlatform ? ' arcade-widget' : '')}
      style={{ '--arcade-height': game.defaultHeight + 'px' } as CSSProperties}>
      <iframe key={frameVersion} title={title} src={game.embedUrl} width="100%" height={game.defaultHeight}
        onLoad={() => setLoading(false)} sandbox={downloadPlatform ? 'allow-popups allow-popups-to-escape-sandbox' : 'allow-scripts allow-same-origin'}
        referrerPolicy="no-referrer" allow={downloadPlatform ? undefined : permissions} allowFullScreen={!downloadPlatform} />
    </div>
    <p className="arcade-muted text-sm">{isId ? 'Jika sematan kosong, cek koneksi internet lalu pilih Muat ulang.' : 'If the embed stays blank, check your connection and choose Reload embed.'}</p>
    {game.provider === 'itch.io' ? <div className="arcade-muted space-y-1 text-sm">
      <p>
        {isId ? 'Kredit ' : 'Credits '}
        <a className="font-semibold underline underline-offset-2" href={PUTU_PROFILE} rel="noopener noreferrer" target="_blank">
          I Putu Wedana Kartikaputra (Cruxx)
        </a>
        {game.collaborators && ' · ' + game.collaborators}
      </p>
      <p>
        <a className="font-semibold underline underline-offset-2" href={source} rel="noopener noreferrer" target="_blank">
          {game.creator} {isId ? 'di itch.io' : 'on itch.io'}
        </a>
      </p>
    </div> : <p className="arcade-muted text-sm">
      {isId ? 'Game oleh ' : 'Game by '}
      <a className="font-semibold underline underline-offset-2" href={source} rel="noopener noreferrer" target="_blank">LifeSim</a>.
    </p>}
  </article>;
}

function GameCard({ game, language, favorite, onFavorite, onPlay }: {
  game: EmbedGameItem; language: Lang; favorite: boolean; onFavorite: () => void; onPlay: (button: HTMLButtonElement) => void;
}) {
  const group = groups[categoryGroup[game.category]];
  const CategoryIcon = group.icon;
  const title = gameTitle(game, language);
  const label = language === 'id' ? 'Favorit' : 'Favorite';
  return <li className="arcade-card grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1 p-1.5">
    <button onClick={event => onPlay(event.currentTarget)} data-arcade-game={game.id} type="button" className="min-w-0 rounded-lg p-2.5 text-left">
      <span className="arcade-muted mb-2 flex items-center gap-1.5 text-xs font-semibold">
        <CategoryIcon size={15} aria-hidden="true" />{group[language]}
      </span>
      <span className="block break-words font-bold">{title}</span>
      {game.provider === 'itch.io' && <span className="arcade-muted mt-1 block text-xs">
        Putu (Cruxx){game.creator !== 'Cruxx' && ' · ' + game.creator}
        {game.downloadPlatform && ' · ' + (language === 'id' ? 'Unduhan ' : 'Download for ') + game.downloadPlatform}
      </span>}
      <span className="arcade-muted mt-1 block text-sm leading-5">{gameDescription(game, language)}</span>
    </button>
    <button className="arcade-favorite arcade-button p-2" type="button" aria-pressed={favorite} aria-label={label + ' · ' + title} onClick={onFavorite}>
      <Star size={17} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  </li>;
}

export default function EmbedArcadeTool() {
  const [paused, setPaused] = useState(false);
  const { language } = useLanguage();
  const isId = language === 'id';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<GameGroup | 'all'>('all');
  const [favorites, setFavorites] = useState(readFavorites);
  const [rememberError, setRememberError] = useState(false);
  const threadedId = new URLSearchParams(location.search).get('godot');
  const [active, setActive] = useState<EmbedGameItem | null>(() =>
    embedGamesCatalog.find(game => game.id === threadedId && game.provider === 'itch.io' && game.requiresIsolation) ?? null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const focusSelector = useRef<string | null>(null);
  const lastPlayed = useRef<string | null>(null);
  const panel = useRef<HTMLElement>(null);

  const results = useMemo(() => {
    const terms = normalized(query).split(' ').filter(Boolean);
    const matching = searchIndex.filter(({ group, text }) => (filter === 'all' || group === filter) && terms.every(term => text.includes(term)));
    return [...matching.filter(({ game }) => favorites.has(game.id)), ...matching.filter(({ game }) => !favorites.has(game.id))]
      .map(({ game }) => game);
  }, [query, filter, favorites]);
  const playable = results.filter(game => game.provider === 'lifesim' || !game.downloadPlatform);
  const visible = results.slice(0, limit);
  const pinned = visible.filter(game => favorites.has(game.id));
  const other = visible.filter(game => !favorites.has(game.id));

  useEffect(() => {
    if (threadedId !== null && !active) {
      location.replace(WEB_ARCADE_PATH);
      return;
    }
    if (!active && focusSelector.current) {
      panel.current?.querySelector<HTMLButtonElement>(focusSelector.current)?.focus();
      focusSelector.current = null;
    }
  }, [active, threadedId]);

  function open(game: EmbedGameItem, button: HTMLButtonElement) {
    if (game.provider === 'itch.io' && game.requiresIsolation) {
      location.assign(WEB_ARCADE_PATH + '?godot=' + encodeURIComponent(game.id));
      return;
    }
    focusSelector.current = button.hasAttribute('data-arcade-game')
      ? '[data-arcade-game="' + game.id + '"]'
      : '[data-arcade-random]';
    lastPlayed.current = game.id;
    setActive(game);
  }

  function random(button: HTMLButtonElement) {
    const choices = playable.length > 1 ? playable.filter(game => game.id !== lastPlayed.current) : playable;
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
        <div className="flex items-center gap-4">
          <HeroTitle className="text-2xl font-bold sm:text-3xl" title={isId ? 'Koleksi Game' : 'Web Game'} accent={isId ? 'Web' : 'Collection'}/>
          <BackdropPlaybackButton paused={paused} onToggle={() => setPaused(value => !value)}/>
        </div>
        <p className="mt-3 text-sm">{isId ? 'Pilih judul untuk langsung memuat sematan dari LifeSim atau itch.io.' : 'Choose a title to load its embed from LifeSim or itch.io.'}</p>
      </div>
      {!active && <button className="arcade-button" data-arcade-random type="button" disabled={!playable.length} onClick={event => random(event.currentTarget)}>
        <Shuffle size={17} aria-hidden="true" />{isId ? 'Pilih game acak' : 'Pick a random game'}
      </button>}
    </header>

    {active ? <ArcadePlayer key={active.id} game={active} language={language} onBack={() => {
      if (threadedId !== null) location.replace(WEB_ARCADE_PATH);
      else setActive(null);
    }} /> : <div className="space-y-5 p-4 sm:p-7">
      <label className="arcade-search flex items-center gap-2 px-3">
        <Search size={18} className="arcade-muted shrink-0" aria-hidden="true" />
        <input value={query} type="search" aria-label={isId ? 'Cari game' : 'Search games'} placeholder={isId ? 'Cari nama atau deskripsi game…' : 'Search game names or descriptions…'}
          onChange={event => { setQuery(event.target.value); setLimit(PAGE_SIZE); }} className="w-full bg-transparent py-2.5" />
      </label>
      <div role="group" aria-label={isId ? 'Filter kategori' : 'Filter by category'} className="flex flex-wrap gap-2 px-1 py-1">
        {filters.map(category => <button key={category} type="button" className="arcade-pill shrink-0 whitespace-nowrap" aria-pressed={category === filter}
          onClick={() => { setFilter(category); setLimit(PAGE_SIZE); }}>
          {category === 'all' ? (isId ? 'Semua' : 'All') : groups[category][language]}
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
