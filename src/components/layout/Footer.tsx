import { SeasonalMark } from './SeasonalArt';
import { ArrowUp, UserRound } from 'lucide-react';
import { FolderMark } from './FolderMark';
import { LicenseDialog } from './LicenseDialog';
import { SupportLinks } from './SupportLinks';
import { APP_VERSION } from '../../app-version';
import type { SeasonalTheme } from './SeasonalEffects';
import { useLanguage } from '../../i18n/LanguageContext';

export function Footer({ onOpenEasterEgg, seasonalTheme = 'default' }: { onOpenEasterEgg?: () => void; seasonalTheme?: SeasonalTheme }) {
  const { language, t } = useLanguage();
  return (
    <footer className={`seasonal-footer seasonal-footer-${seasonalTheme} ${seasonalTheme !== 'default' ? 'seasonal-footer-special' : ''} desk-footer`}>
      <div className="footer-inner">
        <div className="footer-signature">
          {seasonalTheme === 'default' ? <FolderMark /> : <SeasonalMark theme={seasonalTheme} className="brand-art" />}
          <div>
            {seasonalTheme === 'christmas' && <p className="christmas-footer-edition">{language === 'id' ? 'Edisi Natal' : 'Christmas edition'}</p>}
            <p className="copyright">
              &copy; {onOpenEasterEgg ? <button type="button" onClick={onOpenEasterEgg} aria-label={language === 'id' ? 'Buka kejutan kecil' : 'Open a little surprise'} className="rounded px-0.5 underline decoration-transparent underline-offset-2 transition hover:text-blue-600 hover:decoration-current focus-visible:outline-2 focus-visible:outline-blue-500">{new Date().getFullYear()}</button> : new Date().getFullYear()} Fatih Tsaqif
            </p>
            <span className="footer-version" title={language === 'id' ? 'Versi aplikasi' : 'App version'}>v{APP_VERSION}</span>
          </div>
        </div>
        <div className="footer-links">
          <a href="https://fatih.luminaspace.id" target="_blank" rel="noopener noreferrer"><UserRound size={15} aria-hidden="true" />{t.about}</a>
          <SupportLinks footer />
          <LicenseDialog />
        </div>
        <button className="back-top" type="button" aria-label={language === 'id' ? 'Ke atas' : 'Back to top'}
          onClick={() => {
            document.querySelector<HTMLButtonElement>('.seasonal-navbar button')?.focus({ preventScroll: true });
            window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
          }}>
          <ArrowUp size={20} aria-hidden="true" />
        </button>
      </div>
    </footer>
  );
}
