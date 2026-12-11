import { useEffect, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { useLanguage } from '../../../i18n/LanguageContext';
import './live.css';

export function useLiveLabels() {
  const { language } = useLanguage();
  return (id: string, en: string) => language === 'id' ? id : en;
}

export function useLiveError() {
  const t = useLiveLabels();
  return (error: unknown) => {
    switch (error instanceof Error ? error.message : '') {
      case 'pairing': return t('Kunci undangan tidak cocok dengan PIN.', 'The invitation key does not match the PIN.');
      case 'missing': return t('Room tidak ditemukan atau kedaluwarsa.', 'The room was not found or has expired.');
      case 'full': return t('Room sudah penuh.', 'The room is full.');
      case 'rate': return t('Terlalu banyak permintaan. Coba lagi sebentar.', 'Too many requests. Try again shortly.');
      case 'size': return t('Data melampaui batas 512 KB.', 'The data exceeds the 512 KB limit.');
      case 'capacity': return t('Kapasitas room penuh. Coba lagi nanti.', 'Room capacity reached. Try again later.');
      case 'offline': return t('Sambungan sedang terputus.', 'The connection is temporarily unavailable.');
      default: return t('Tindakan gagal. Coba lagi.', 'The action failed. Try again.');
    }
  };
}

export function LivePanel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <section className="live-panel mx-auto max-w-5xl">
    <header className="live-header">
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm">{description}</p>
    </header>
    <div className="space-y-5 p-4 sm:p-7">{children}</div>
  </section>;
}

export function LiveInvite({ code, url }: { code: string; url: string }) {
  const t = useLiveLabels();
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(url, { width: 160, margin: 2, errorCorrectionLevel: 'M' })
      .then(value => { if (active) setQr(value); }).catch(() => {});
    return () => { active = false; };
  }, [url]);

  return <div className="live-box flex flex-wrap items-center gap-4">
    {qr && <img className="h-28 w-28 rounded-lg bg-white" src={qr} alt={t('QR undangan', 'Invitation QR code')} />}
    <div className="min-w-0 flex-1 space-y-2">
      <p className="text-sm">{t('Kode room', 'Room code')}</p>
      <p className="font-mono text-3xl font-bold tracking-widest">{code}</p>
      <input className="live-input" readOnly aria-label={t('Link undangan', 'Invitation link')} value={url} onFocus={event => event.target.select()} />
      <button className="live-button" type="button" onClick={() => {
        void navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => setCopied(false));
      }}>{copied ? t('Link disalin', 'Link copied') : t('Salin link undangan', 'Copy invitation link')}</button>
    </div>
  </div>;
}
