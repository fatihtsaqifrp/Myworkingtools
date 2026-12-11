import { useEffect, useRef, useState } from 'react';
import { newAddress, type Address, type AddressField, type Role } from '../../../utils/smart-mailing/model';
import { indexAddresses, searchAddresses } from '../../../utils/smart-mailing/search';
import { Button, Field, Toggle, useMailingText } from './controls';

const keys = ['companyName', 'branch', 'address', 'city', 'province', 'postalCode', 'phone'] as const satisfies readonly AddressField[];
type Match = Record<typeof keys[number], string | null> & {
  sources: { url: string; title: string }[]; searchedAt: string; verification: 'grounded';
};
function isMatch(value: unknown): value is Match {
  const item = value as Partial<Match> | null;
  return Boolean(item && keys.every((key) => item[key] === null || typeof item[key] === 'string')
    && item.companyName && item.address && item.verification === 'grounded' && typeof item.searchedAt === 'string' && Number.isFinite(Date.parse(item.searchedAt))
    && Array.isArray(item.sources) && item.sources.length > 0 && item.sources.every((source) => /^https:\/\/[^\s]+$/.test(source.url) && typeof source.title === 'string'));
}

export default function AddressFinder({ query, role, index, onReview, onCancel }: {
  query: string; role: Role; index: ReturnType<typeof indexAddresses>; onReview: (address: Address) => void; onCancel: () => void;
}) {
  const { t } = useMailingText();
  const [text, setText] = useState(query.slice(0, 250));
  const [consent, setConsent] = useState(false);
  const [results, setResults] = useState<Match[]>([]);
  const [searchQueries, setSearchQueries] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest' });
    return () => active.current?.abort();
  }, []);
  async function search() {
    const value = text.trim();
    if (!consent || value.length < 3 || busy) return;
    if (searchAddresses(index, value).some((address) => address.roles.includes(role))) {
      setMessage(t('Alamat serupa tersedia di buku alamat. Ubah pencarian jika Anda mencari cabang lain.', 'Similar addresses exist locally. Refine the query if you need a different branch.'));
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setMessage('');
    setResults([]);
    setSearchQueries([]);
    try {
      const response = await fetch('/api/ai/address-search', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: value, consent: true }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(40_000)]),
      });
      if (response.status === 429) throw new Error(t('Kuota pencarian penuh atau batas permintaan tercapai. Coba lagi nanti.', 'Search quota or rate limit reached. Try again later.'));
      if (response.status === 504) throw new Error(t('Waktu pencarian habis.', 'Address search timed out.'));
      if (!response.ok) throw new Error(t('Pencarian alamat publik sedang tidak tersedia.', 'Public address search is currently unavailable.'));
      const payload = await response.json();
      if (!Array.isArray(payload.results) || !payload.results.every(isMatch)) throw new Error(t('Respons pencarian tidak valid.', 'Invalid address search response.'));
      setResults(payload.results);
      setSearchQueries(Array.isArray(payload.searchQueries) ? payload.searchQueries.filter((item: unknown) => typeof item === 'string') : []);
      if (!payload.results.length) setMessage(t('Alamat dengan sumber pendukung tidak ditemukan. Perjelas kata kunci atau tambahkan alamat manual.', 'No address with supporting sources was found. Refine the query or add the address manually.'));
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error && error.name !== 'TimeoutError' ? error.message : t('Waktu pencarian habis.', 'Address search timed out.'));
    } finally {
      if (active.current === controller) { active.current = null; setBusy(false); }
    }
  }
  return <section className="smail-panel smail-stack">
    <div className="smail-row smail-split"><h2 ref={heading} tabIndex={-1} className="smail-address-heading">{t('Pencarian alamat publik dengan Gemini', 'Find a public address with Gemini')}</h2><Button onClick={onCancel}>{t('Tutup', 'Close')}</Button></div>
    <Field label={t('Nama perusahaan, cabang, kota, atau situs resmi', 'Company name, branch, city, or official website')}>
      <input value={text} maxLength={250} onChange={(event) => { setText(event.target.value); setConsent(false); }} disabled={busy}/>
    </Field>
    <Toggle label={t('Saya menyetujui pengiriman kueri alamat publik ini ke Gemini. Saya sudah memeriksa bahwa kueri bebas data pribadi dan rahasia.', 'I approve sending this public-address query to Gemini. I checked it contains no personal or confidential data.')}
      value={consent} onChange={setConsent}/>
    <div className="smail-row">
      <Button className="smail-primary" disabled={!consent || text.trim().length < 3 || busy} onClick={() => void search()}>{busy ? t('Mencari…', 'Searching…') : t('Cari dengan Gemini', 'Search with Gemini')}</Button>
      {busy && <Button onClick={() => active.current?.abort()}>{t('Batalkan pencarian', 'Cancel search')}</Button>}
    </div>
    {message && <p role="status">{message}</p>}
    {results.map((match, index) => <article className="smail-panel smail-stack" key={index}>
      <strong>{[match.companyName, match.branch].filter(Boolean).join(' · ')}</strong>
      <p className="smail-pre">{match.address}</p>
      <small>{[match.city, match.province, match.postalCode, match.phone].filter(Boolean).join(' · ')}</small>
      <small>{t('Didukung sumber pencarian, perlu pemeriksaan pengguna', 'Search-grounded, pending user review')} · {match.searchedAt.slice(0, 10)}</small>
      <div className="smail-row">{match.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.title || t('Buka sumber', 'Open source')}</a>)}</div>
      <Button onClick={() => {
        const address = newAddress(role);
        for (const key of keys) if (match[key]) address.fields[key] = match[key];
        onReview({ ...address, verification: 'review', sources: match.sources.map((source) => ({ file: source.title || 'Google Search', url: source.url, searchedAt: match.searchedAt })) });
      }}>{t('Tinjau dan edit', 'Review and edit')}</Button>
    </article>)}
    {!!searchQueries.length && <small>{t('Kueri Google Search', 'Google Search queries')} · {searchQueries.join(' · ')}</small>}
  </section>;
}
