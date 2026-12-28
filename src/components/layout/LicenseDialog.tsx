import { useRef } from 'react';
import { Scale, X } from 'lucide-react';
import licenseText from '../../../LICENSE?raw';
import { useLanguage } from '../../i18n/LanguageContext';

const source = 'https://github.com/fatihtsaqifrp/Myworkingtools/blob/main';
const linkStyle = 'font-medium text-blue-600 underline underline-offset-2';

export function LicenseDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { language } = useLanguage();
  const id = language === 'id';
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-gray-300 px-3 font-semibold text-blue-600 hover:underline focus-visible:outline-2">
      <Scale size={15} aria-hidden="true"/>{id ? 'Lisensi MIT' : 'MIT License'}
    </button>
    <dialog ref={dialog} role="dialog" aria-labelledby="license-title"
      className="m-auto max-h-[85dvh] w-[min(92vw,36rem)] overflow-y-auto rounded-2xl border border-gray-200 bg-white text-left text-sm text-gray-800 shadow-xl backdrop:bg-black/50">
      <div className="sticky top-0 flex items-center justify-between border-b border-gray-200 bg-inherit px-5 py-3">
        <h2 id="license-title" className="text-lg font-bold">{id ? 'Lisensi MIT' : 'MIT License'}</h2>
        <button type="button" aria-label={id ? 'Tutup' : 'Close'} onClick={() => dialog.current?.close()}
          className="rounded-lg p-2 hover:bg-gray-100 focus-visible:outline-2"><X size={20}/></button>
      </div>
      <div className="space-y-4 p-5 leading-6">
        <p>{id
          ? 'Kode asli fatihworkingtools boleh digunakan, diubah, dan dibagikan, termasuk untuk keperluan komersial. Sertakan pemberitahuan hak cipta dan izin MIT pada semua salinan atau bagian substansial dari kode.'
          : 'You may use, modify and share the original fatihworkingtools code, including commercially. Include the copyright and MIT permission notices in all copies or substantial portions of the code.'}</p>
        <details className="rounded-xl border border-gray-200 p-3">
          <summary className="cursor-pointer font-semibold">{id ? 'Teks lengkap lisensi' : 'Full license text'}</summary>
          <pre translate="no" lang="en" className="mt-3 whitespace-pre-wrap font-mono text-xs leading-5">{licenseText}</pre>
        </details>
        <a className={linkStyle} href={source + '/LICENSE'} target="_blank" rel="noopener noreferrer">{id ? 'Buka LICENSE di GitHub' : 'View LICENSE on GitHub'} ↗</a>
        <h3 className="pt-2 font-semibold">{id ? 'Komponen pihak ketiga' : 'Third-party components'}</h3>
        <p>{id ? 'Pustaka, font, dan aset pihak ketiga mengikuti lisensi masing-masing.' : 'Third-party libraries, fonts and assets retain their own licenses.'}</p>
        <ul className="list-inside list-disc space-y-1 text-xs">
          <li><a className={linkStyle} href={source + '/THIRD_PARTY.md'} target="_blank" rel="noopener noreferrer">FFmpeg · GPL-2.0-or-later ↗</a></li>
          <li><a className={linkStyle} href="/fonts/fredoka/OFL.txt" target="_blank" rel="noopener noreferrer">Fredoka · SIL OFL 1.1 ↗</a></li>
          <li><a className={linkStyle} href="/fonts/instrument-sans/OFL.txt" target="_blank" rel="noopener noreferrer">Instrument Sans · SIL OFL 1.1 ↗</a></li>
          <li><a className={linkStyle} href="/fonts/smart-mailing/OFL.txt" target="_blank" rel="noopener noreferrer">Noto Sans · SIL OFL 1.1 ↗</a></li>
          {import.meta.env.PROD && <li><a className={linkStyle} href="/third-party-licenses.txt" target="_blank" rel="noopener noreferrer">{id ? 'Lisensi pustaka dalam bundel web' : 'Web bundle licenses'} ↗</a></li>}
        </ul>
      </div>
    </dialog>
  </>;
}
