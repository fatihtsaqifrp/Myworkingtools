import { LicenseDialog } from './LicenseDialog';
import { SupportLinks } from './SupportLinks';
import { APP_VERSION } from '../../app-version';
import type { SeasonalTheme } from './SeasonalEffects';
import { useLanguage } from '../../i18n/LanguageContext';

export function Footer({ onOpenEasterEgg, seasonalTheme = 'default' }: { onOpenEasterEgg?: () => void; seasonalTheme?: SeasonalTheme }) {
  const { language } = useLanguage();
  return (
    <footer className={`seasonal-footer seasonal-footer-${seasonalTheme} ${seasonalTheme !== 'default' ? 'seasonal-footer-special' : ''} bg-transparent py-6 text-center text-xs text-gray-500`}>
      <div className="mx-auto max-w-5xl px-4 space-y-1">
        {seasonalTheme === 'christmas' && <p className="christmas-footer-edition">{language === 'id' ? 'Edisi Natal' : 'Christmas edition'}</p>}
        <p
          className="font-mono font-bold text-gray-800"
          style={{ fontFamily: "'Courier New', Courier, monospace" }}
        >
          <span className="text-blue-600">fatih</span><span className="text-gray-900">working</span><span className="text-red-600">tools</span>
        </p>
        <SupportLinks footer />
        <p className="text-gray-400 text-[11px]">
          &copy; {onOpenEasterEgg ? <button type="button" onClick={onOpenEasterEgg} aria-label="Buka kejutan kecil" className="rounded px-0.5 underline decoration-transparent underline-offset-2 transition hover:text-blue-600 hover:decoration-current focus-visible:outline-2 focus-visible:outline-blue-500">{new Date().getFullYear()}</button> : new Date().getFullYear()} Fatih Tsaqif
        </p>
        <LicenseDialog />
        <p className="font-mono text-[10px] text-gray-400" title="Versi aplikasi">v{APP_VERSION}</p>
      </div>
    </footer>
  );
}
