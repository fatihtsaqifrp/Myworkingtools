import { FestivalGarland } from './FestivalFrame';
import { BrandMark } from './BrandMark';
import { ArrowRightLeft, Moon, Sun } from 'lucide-react';
import { useRef } from 'react';
import type { ToolId } from '../../types';
import { getToolFileFormat } from '../../utils/file-format';
import type { SeasonalTheme } from './SeasonalEffects';
import { useLanguage } from '../../i18n/LanguageContext';

const edition: Record<Exclude<SeasonalTheme, 'default'>, [string, string]> = {
  christmas: ['Edisi Natal', 'Christmas edition'],
  newyear: ['Edisi Tahun Baru 2027', 'New Year 2027'],
  islamic: ['Isra Mikraj', 'Isra Mi’raj'],
  ramadan: ['Edisi Ramadan', 'Ramadan edition'],
  imlek: ['Tahun Baru Imlek', 'Lunar New Year'],
  nyepi: ['Edisi Nyepi', 'Nyepi edition'],
  eid: ['Edisi Hari Raya', 'Eid edition'],
  christian: ['Masa Paskah', 'Easter season'],
  labour: ['Hari Buruh', 'Labour Day'],
  buddhist: ['Edisi Waisak', 'Vesak edition'],
  'mothers-day': ['Hari Ibu', 'Mother’s Day'],
  national: ['Edisi Indonesia', 'Indonesia edition'],
};

interface NavbarProps {
  returnLabel: string;
  activeTool: ToolId | null;
  onSelectTool: (id: ToolId | null) => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  seasonalTheme: SeasonalTheme;
  onOpenThemeAdmin: () => void;
}

export function Navbar({ returnLabel, activeTool, onSelectTool, isDarkMode, onToggleDarkMode, seasonalTheme, onOpenThemeAdmin }: NavbarProps) {
  const { language, setLanguage, t } = useLanguage();
  const konversiClicks = useRef(0);
  const clickReset = useRef<number | undefined>(undefined);
  function handleKonversiClick() {
    konversiClicks.current += 1;
    window.clearTimeout(clickReset.current);
    if (konversiClicks.current >= 3) { konversiClicks.current = 0; onOpenThemeAdmin(); return; }
    clickReset.current = window.setTimeout(() => { konversiClicks.current = 0; }, 2000);
  }
  return (
    <header className={`seasonal-navbar seasonal-navbar-${seasonalTheme} ${seasonalTheme !== 'default' && seasonalTheme !== 'christmas' && seasonalTheme !== 'newyear' ? 'seasonal-navbar-special' : ''}`}>
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-center gap-x-2 px-3 py-2 sm:justify-between sm:px-6 lg:py-3">
        <button
          type="button"
          onClick={() => onSelectTool(null)}
          aria-label={`fatihworkingtools - ${returnLabel}`}
          className="flex cursor-pointer items-center gap-2 select-none"
        >
          <span className="wordmark">
            <BrandMark theme={seasonalTheme} />
            <span className="brand-name">
              <strong>fatih<span>working</span>tools</strong>
              {seasonalTheme !== 'default' && <small>{edition[seasonalTheme][language === 'id' ? 0 : 1]}</small>}
            </span>
          </span>

          {activeTool ? (
            <span className={`format-chip format-chip-${getToolFileFormat(activeTool).color}`}>
              {getToolFileFormat(activeTool).label}
            </span>
          ) : null}
        </button>

        {/* Right Navigation */}
        <div className="nav-actions">
          {!activeTool && <button type="button" onClick={handleKonversiClick} className="conversion-action" title={t.conversion}><ArrowRightLeft size={15} aria-hidden="true" />{t.conversion}</button>}
          <button type="button" onClick={() => setLanguage(language === 'id' ? 'en' : 'id')} aria-label={language === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}>{language === 'id' ? 'ID' : 'EN'}</button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={isDarkMode ? t.lightMode : t.darkMode}
            title={isDarkMode ? t.lightMode : t.darkMode}
            className="theme-toggle inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700 transition hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
          >
            {isDarkMode ? <Sun aria-hidden="true" size={17} /> : <Moon aria-hidden="true" size={17} />}
          </button>
        </div>
      </div>
      <FestivalGarland theme={seasonalTheme} />
    </header>
  );
}
