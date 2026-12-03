import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, Copy, ExternalLink, Link2, Sparkles } from 'lucide-react';

type CreatedLink = { slug: string; shortUrl: string; destination: string };

export function LinkShortenerTool() {
  const [url, setUrl] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [createdLinks, setCreatedLinks] = useState<CreatedLink[]>([]);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function createLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const slug = customSlug.trim();
    if (slug && !/^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$/.test(slug)) {
      setError('Custom akhiran harus 3–32 huruf, angka, tanda hubung, atau garis bawah.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/short-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, slug: customSlug }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Link tidak dapat dibuat. Coba lagi.');
      const link = { slug: result.slug, shortUrl: new URL(result.path, window.location.origin).href, destination: url.trim() };
      setCreatedLinks((links) => [link, ...links]);
      setUrl('');
      setCustomSlug('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Link tidak dapat dibuat. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function copyLink(link: CreatedLink) {
    try {
      await navigator.clipboard.writeText(link.shortUrl);
      setCopiedSlug(link.slug);
      window.setTimeout(() => setCopiedSlug((current) => current === link.slug ? null : current), 1800);
    } catch {
      setError('Gagal menyalin link. Salin alamat yang tampil secara manual.');
    }
  }

  return (
    <div className="overflow-hidden rounded-[28px] border border-indigo-100 bg-white shadow-xl shadow-indigo-950/5">
      <header className="relative overflow-hidden bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-700 px-6 py-8 text-white sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[32px] border-white/10" />
        <div className="pointer-events-none absolute bottom-0 right-[22%] h-24 w-24 rounded-full bg-pink-300/15 blur-2xl" />
        <div className="relative z-10 flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/20"><Link2 size={24} /></div>
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[.2em] text-fuchsia-100"><Sparkles size={13} /> Link studio</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Bikin link jadi ringkas.</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100">Pilih alamat pendek yang gampang diingat, lalu bagikan ke siapa saja.</p>
          </div>
        </div>
      </header>

      <div className="grid gap-6 p-5 sm:p-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,.85fr)]">
        <form onSubmit={createLink} className="space-y-5">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-800">Link tujuan</span>
            <input
              type="url"
              required
              maxLength={2048}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://contoh.com/halaman-panjang"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
            />
            <span className="mt-1.5 block text-xs text-slate-500">Gunakan alamat lengkap yang diawali https:// atau http://.</span>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-800">Custom akhiran <span className="font-normal text-slate-400">(opsional)</span></span>
            <span className="flex overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition focus-within:border-indigo-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-100">
              <span className="flex shrink-0 items-center border-r border-slate-200 bg-slate-100 px-3 text-xs text-slate-500">{window.location.host}/</span>
              <input
                type="text"
                maxLength={32}
                value={customSlug}
                onChange={(event) => setCustomSlug(event.target.value)}
                placeholder="nama-keren"
                className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
            </span>
            <span className="mt-1.5 block text-xs text-slate-500">Kosongkan untuk membuat akhiran acak. Custom akhiran harus unik.</span>
          </label>

          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">{error}</p>}
          <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-700/15 transition hover:-translate-y-0.5 hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-60">
            <Link2 size={17} />{busy ? 'Membuat link…' : 'Buat link pendek'}<ArrowUpRight size={16} />
          </button>
          <p className="text-xs leading-5 text-slate-500">Periksa alamat tujuan sebelum dibagikan. Link pendek akan langsung mengarahkan pengunjung ke situs tujuan.</p>
        </form>

        <aside className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-fuchsia-50 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950"><Sparkles size={16} className="text-violet-600" /> Link yang baru dibuat</div>
          {createdLinks.length ? (
            <ul className="mt-4 space-y-3">
              {createdLinks.map((link) => (
                <li key={link.slug} className="rounded-xl border border-white bg-white/90 p-3.5 shadow-sm">
                  <a href={link.shortUrl} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 break-all font-semibold text-indigo-700 hover:text-violet-700">
                    {link.shortUrl}<ExternalLink size={13} className="shrink-0" />
                  </a>
                  <p className="mt-1 truncate text-xs text-slate-500" title={link.destination}>{link.destination}</p>
                  <button type="button" onClick={() => void copyLink(link)} className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-indigo-100 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50">
                    {copiedSlug === link.slug ? <Check size={14} /> : <Copy size={14} />}
                    {copiedSlug === link.slug ? 'Tersalin' : 'Salin link'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 grid min-h-44 place-items-center rounded-xl border border-dashed border-indigo-200 bg-white/60 px-5 text-center">
              <div><div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-white text-indigo-500 shadow-sm"><Link2 size={21} /></div><p className="mt-3 text-sm font-medium text-slate-700">Link pendekmu akan muncul di sini</p><p className="mt-1 text-xs leading-5 text-slate-500">Buat custom akhiran atau gunakan kode acak.</p></div>
            </div>
          )}
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2.5 text-[11px] leading-5 text-amber-800">Penyimpanan sementara: link dapat hilang saat server Render restart atau deploy ulang.</p>
        </aside>
      </div>
    </div>
  );
}
