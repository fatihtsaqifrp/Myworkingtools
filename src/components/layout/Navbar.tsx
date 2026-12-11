import { Ellipsis, Moon, Sun } from 'lucide-react';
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
  national: { mark: '🇮🇩', label: 'Indonesia edition' },
};
const specialBrandID: Partial<Record<SeasonalTheme, string>> = {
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
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const konversiClicks = useRef(0);
  const clickReset = useRef<number | undefined>(undefined);
  function handleKonversiClick() {
    konversiClicks.current += 1;
    window.clearTimeout(clickReset.current);
    if (konversiClicks.current >= 3) {
      konversiClicks.current = 0;
      if (mobileMenu.current) mobileMenu.current.open = false;
      onOpenThemeAdmin();
      return;
    }
    clickReset.current = window.setTimeout(() => { konversiClicks.current = 0; }, 2000);
  }
  return (
    <header className={`seasonal-navbar seasonal-navbar-${seasonalTheme} ${seasonalTheme !== 'default' && seasonalTheme !== 'christmas' && seasonalTheme !== 'newyear' ? 'seasonal-navbar-special' : ''}`}>
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:px-6">
        {/* Brand with Courier Monospace Typography */}
        <button
          type="button"
          onClick={() => { if (mobileMenu.current) mobileMenu.current.open = false; onSelectTool(null); }}
          aria-label={language === 'id' ? 'fatihworkingtools - kembali ke semua alat' : 'fatihworkingtools - back to all tools'}
          className="navbar-home flex min-w-0 cursor-pointer items-center gap-2 select-none"
        >
          {seasonalTheme === 'default' ? <div className="flex min-w-0 items-center gap-2 rounded-md border border-gray-300 bg-white px-2.5 py-1 shadow-2xs transition hover:border-gray-400">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-blue-600" fill="none">
              <path d="M5 2.75h9l5 5v13.5H5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M14 2.75v5h5M8 12h8M8 15h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="m8 18 2 2 5-5" stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span
              className="min-w-0 truncate text-sm font-bold tracking-tight text-gray-900"
              style={{ fontFamily: "'Courier New', Courier, monospace" }}
            >
              <span className="text-blue-600">fatih</span><span className="text-gray-900">working</span><span className="text-red-600">tools</span>
              <span className="text-red-600 animate-pulse">_</span>
            </span>
          </div> : seasonalTheme === 'christmas' ? <span className="christmas-brand-lockup"><img src="/seasonal/christmas-logo-transparent-v3.webp" alt={language === 'id' ? 'fatihworkingtools edisi Natal' : 'fatihworkingtools Christmas edition'} className="seasonal-special-logo seasonal-special-logo-christmas" /><img src="/seasonal/christmas-santa-header.webp" alt={language === 'id' ? 'Santa melambaikan tangan' : 'Santa waving'} className="christmas-santa-header-art" /></span> : <span className={`seasonal-event-brand seasonal-event-brand-${seasonalTheme}`}>
            <span className="seasonal-event-brand-mark seasonal-event-brand-mark-document" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 2.75h9l5 5v13.5H5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M14 2.75v5h5M8 12h8M8 15h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="m8 18 2 2 5-5" stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
            <span className="seasonal-event-brand-copy"><strong className="seasonal-event-wordmark"><span>fatih</span>working<span>tools</span><i>_</i></strong><small>{language === 'id' ? specialBrandID[seasonalTheme] ?? 'Edisi spesial' : specialBrand[seasonalTheme]?.label ?? 'Special edition'}</small></span>
          </span>}

          {activeTool ? (
            <span className={`format-chip format-chip-${getToolFileFormat(activeTool).color}`}>
              {getToolFileFormat(activeTool).label}
            </span>
          ) : seasonalTheme === 'default' ? (
            <div className="home-format-cloud" aria-label="Format file: PDF, XLSX, PNG, DOCX, dan MP3">
              <span className="home-format-file home-format-file-pdf">
                <svg aria-hidden="true" viewBox="0 0 30 34" className="h-8 w-7" fill="none">
                  <path d="M5 1.5h13l8 8v22a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-29a1 1 0 0 1 1-1Z" fill="white" stroke="#dc2626" strokeWidth="1.8" />
                  <path d="M18 1.5v8h8" stroke="#dc2626" strokeWidth="1.8" strokeLinejoin="round" />
                  <rect x="2" y="16" width="26" height="12" rx="3" fill="#dc2626" />
                  <text x="15" y="24.5" textAnchor="middle" fill="white" fontSize="6.8" fontWeight="800" fontFamily="ui-monospace, monospace">PDF</text>
                </svg>
                <span className="home-format-sparkle" aria-hidden="true">✦</span>
              </span>
              <span className="home-format-mini home-format-mini-xlsx">XLSX</span>
              <span className="home-format-mini home-format-mini-png">PNG</span>
              <span className="home-format-mini home-format-mini-docx">DOCX</span>
              <span className="home-format-mini home-format-mini-mp3">MP3</span>
            </div>
          ) : null}
        </button>

        {/* Right Navigation */}
        <div className="navbar-actions flex shrink-0 items-center gap-1 md:gap-3">
          <button type="button" onClick={() => setLanguage(language === 'id' ? 'en' : 'id')} aria-label={language === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'} className="navbar-language rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-100">{language === 'id' ? 'ID' : 'EN'}</button>
          <div className="hidden items-center gap-3 md:flex">
            {activeTool ? (
              <>
                <a href="https://fatih.luminaspace.id" target="_blank" rel="noopener noreferrer" className="text-xs font-mono font-semibold text-blue-600 hover:underline" style={{ fontFamily: "'Courier New', Courier, monospace" }}>{t.about}</a>
                <button
                  onClick={() => onSelectTool(null)}
                  className="text-xs font-mono font-semibold text-blue-600 hover:underline"
                  style={{ fontFamily: "'Courier New', Courier, monospace" }}
                >
                  {t.navMenu}
                </button>
              </>
            ) : (
              <span className="inline text-[10px] font-mono text-gray-400 sm:text-xs">
                <span className="hidden sm:inline">{language === 'id' ? 'Gabung · Pisah · Kompres · ' : 'Merge · Split · Compress · '}</span><button type="button" onClick={handleKonversiClick} className="cursor-text hover:text-gray-600" title={t.conversion}>{t.conversion}</button>
                <span aria-hidden="true"> · </span>
                <a href="https://fatih.luminaspace.id" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-gray-600">{t.about}</a>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={isDarkMode ? t.lightMode : t.darkMode}
            title={isDarkMode ? t.lightMode : t.darkMode}
            className="theme-toggle inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700 transition hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
          >
            {isDarkMode ? <Sun aria-hidden="true" size={17} /> : <Moon aria-hidden="true" size={17} />}
          </button>
          <details ref={mobileMenu} className="navbar-mobile-menu relative md:hidden" onKeyDown={(event) => {
            if (event.key === 'Escape' && event.currentTarget.open) {
              event.currentTarget.open = false;
              event.currentTarget.querySelector('summary')?.focus();
            }
          }}>
            <summary aria-label={language === 'id' ? 'Pilihan lainnya' : 'More options'} className="navbar-more grid size-11 cursor-pointer list-none place-items-center rounded-lg border border-gray-300 bg-white text-gray-700">
              <Ellipsis aria-hidden="true" size={20} />
            </summary>
            <div className="navbar-mobile-links absolute end-0 top-full mt-2 grid w-44 rounded-xl border border-gray-200 bg-white p-1.5 text-sm text-gray-900 shadow-lg">
              <a href="https://fatih.luminaspace.id" target="_blank" rel="noopener noreferrer" onClick={() => { if (mobileMenu.current) mobileMenu.current.open = false; }} className="flex min-h-11 items-center rounded-lg px-3 hover:bg-gray-100">{t.about}</a>
              {!activeTool && <button type="button" onClick={handleKonversiClick} className="min-h-11 rounded-lg px-3 text-start hover:bg-gray-100">{t.conversion}</button>}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
