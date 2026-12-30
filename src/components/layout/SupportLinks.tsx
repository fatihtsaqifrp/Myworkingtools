import { Bug, CircleHelp, ExternalLink } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

const repo = 'https://github.com/fatihtsaqifrp/Myworkingtools';
const linkClass = 'inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-blue-600 hover:underline focus-visible:outline-2 focus-visible:outline-blue-500';

export function SupportLinks({ footer = false }: { footer?: boolean }) {
  const { language } = useLanguage();
  const id = language === 'id';
  return (
    <nav aria-label={id ? 'Bantuan di GitHub' : 'GitHub support'}
      className={`flex flex-wrap items-center justify-center ${footer ? '' : 'order-last w-full lg:order-none lg:ml-auto lg:w-auto'}`}>
      <a className={linkClass} href={`${repo}/wiki/Bantuan`} target="_blank" rel="noopener noreferrer">
        <CircleHelp size={15} aria-hidden="true"/>{id ? 'Bantuan' : 'Help'}
      </a>
      <a className={linkClass} href={`${repo}/issues?q=is%3Aissue%20label%3Abug`} target="_blank" rel="noopener noreferrer">
        <Bug size={15} aria-hidden="true"/>{id ? 'Lihat bug' : 'View bugs'}
      </a>
      {footer && <a title={id ? 'Perlu login GitHub' : 'Requires GitHub sign-in'} className={linkClass} href={`${repo}/issues/new?template=feature.yml`} target="_blank" rel="noopener noreferrer">
        <ExternalLink size={15} aria-hidden="true"/>{id ? 'Usulkan fitur' : 'Request a feature'}
      </a>}
      {footer && <a title={id ? 'Perlu login GitHub' : 'Requires GitHub sign-in'} className={linkClass} href={`${repo}/issues/new?template=bug.yml`} target="_blank" rel="noopener noreferrer">
        <ExternalLink size={15} aria-hidden="true"/>{id ? 'Laporkan bug' : 'Report a bug'}
      </a>}
    </nav>
  );
}
