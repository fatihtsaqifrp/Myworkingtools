import type { ToolId } from '../../../types';
import { useLanguage } from '../../../i18n/LanguageContext';
import './arcade.css';

export const WEB_ARCADE_PATH = '/web-arcade';

const games = [
  { id: 'games', idLabel: 'Game Lokal', enLabel: 'Local Games' },
  { id: 'multiplayer-games', idLabel: 'Multiplayer', enLabel: 'Multiplayer' },
  { id: 'embed-arcade', idLabel: 'Koleksi Game Web (Embed)', enLabel: 'Web Game Collection (Embed)' },
] as const;

export function GameMenu({ active, onSelect }: { active: ToolId; onSelect: (tool: ToolId) => void }) {
  const { language } = useLanguage();
  return <nav className="arcade-menu mx-auto flex max-w-5xl flex-wrap gap-1.5" aria-label="Mini Games">
    {games.map(({ id, idLabel, enLabel }) => <button key={id} type="button"
      aria-current={active === id ? 'page' : undefined} onClick={() => { if (active !== id) onSelect(id); }}>
      {language === 'id' ? idLabel : enLabel}
    </button>)}
  </nav>;
}
