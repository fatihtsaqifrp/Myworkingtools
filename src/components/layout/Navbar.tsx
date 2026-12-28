import { SupportLinks } from './SupportLinks';
import { Files, Moon, Sun } from 'lucide-react';
import { useRef } from 'react';
import type { ToolId } from '../../types';
import { getToolFileFormat } from '../../utils/file-format';
import type { SeasonalTheme } from './SeasonalEffects';
import { useLanguage } from '../../i18n/LanguageContext';

const specialBrand: Partial<Record<SeasonalTheme, { mark: string; label: string }>> = {
  newyear: { mark: '✦', label: 'New Year edition' },
  islamic: { mark: '☾', label: 'Islamic edition' },
  ramadan: { mark: '☾', label: 'Ramadan edition' },
  imlek: { mark: '福', label: 'Lunar new year' },
  nyepi: { mark: 'ॐ', label: 'Nyepi edition' },
  eid: { mark: '✦', label: 'Eid edition' },
  christian: { mark: '✝', label: 'Easter season' },
  labour: { mark: '✊', label: 'Labour day' },
  buddhist: { mark: '☸', label: 'Vesak edition' },
  'mothers-day': { mark: '', label: 'Mother’s Day' },
  national: { mark: '🇮🇩', label: 'Indonesia edition' },
};
const specialBrandID: Partial<Record<SeasonalTheme, string>> = {
  'mothers-day': 'Hari Ibu',
  newyear: 'Edisi Tahun Baru 2027',
  islamic: 'Edisi Islam', imlek: 'Tahun Baru Imlek', nyepi: 'Edisi Nyepi', eid: 'Edisi Idulfitri',
  christian: 'Masa Paskah', labour: 'Hari Buruh', buddhist: 'Edisi Waisak', national: 'Edisi Indonesia', ramadan: 'Edisi Ramadan',
};

interface NavbarProps {
  activeTool: ToolId | null;
  onSelectTool: (id: ToolId | null) => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  seasonalTheme: SeasonalTheme;
  onOpenThemeAdmin: () => void;
}

export function Navbar({ activeTool, onSelectTool, isDarkMode, onToggleDarkMode, seasonalTheme, onOpenThemeAdmin }: NavbarProps) {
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
          aria-label={language === 'id' ? 'fatihworkingtools - kembali ke semua alat' : 'fatihworkingtools - back to all tools'}
          className="flex cursor-pointer items-center gap-2 select-none"
        >
          {seasonalTheme === 'default' ? <span className="wordmark">
            <Files size={32} aria-hidden="true" />
            <span>fatih<span>working</span>tools</span>
          </span> : seasonalTheme === 'christmas' ? <span className="christmas-brand-lockup"><img src="/seasonal/christmas-logo-transparent-v3.webp" alt={language === 'id' ? 'fatihworkingtools edisi Natal' : 'fatihworkingtools Christmas edition'} className="seasonal-special-logo seasonal-special-logo-christmas" /><img src="/seasonal/christmas-santa-header.webp" alt={language === 'id' ? 'Santa melambaikan tangan' : 'Santa waving'} className="christmas-santa-header-art" /></span> : <span className={`seasonal-event-brand seasonal-event-brand-${seasonalTheme}`}>
            <span className="seasonal-event-brand-mark seasonal-event-brand-mark-document" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 2.75h9l5 5v13.5H5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M14 2.75v5h5M8 12h8M8 15h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="m8 18 2 2 5-5" stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
            <span className="seasonal-event-brand-copy"><strong className="seasonal-event-wordmark"><span>fatih</span>working<span>tools</span><i>_</i></strong><small>{language === 'id' ? specialBrandID[seasonalTheme] ?? 'Edisi spesial' : specialBrand[seasonalTheme]?.label ?? 'Special edition'}</small></span>
          </span>}

          {activeTool ? (
            <span className={`format-chip format-chip-${getToolFileFormat(activeTool).color}`}>
              {getToolFileFormat(activeTool).label}
            </span>
          ) : null}
        </button>

        <SupportLinks />
        {/* Right Navigation */}
        <div className="nav-actions">
          {activeTool
            ? <button type="button" onClick={() => onSelectTool(null)}>{t.navMenu}</button>
            : <button type="button" onClick={handleKonversiClick} title={t.conversion}>{t.conversion}</button>}
          <a href="https://fatih.luminaspace.id" target="_blank" rel="noopener noreferrer">{t.about}</a>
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
    </header>
  );
}
