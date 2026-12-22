import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink, PanelsTopLeft } from 'lucide-react';
import { bookmark, draftPacket, rowPacket } from '../../utils/ilogbook-autofill';
import { useIlogbookLink } from './useIlogbookLink';
import { unknownLabels } from '../../utils/ilogbook';

type Row = Record<string, string>;
type Sheet = { name: string; numbers: number[]; required: string[] };
type FloatingAPI = { requestWindow(options: { width: number; height: number }): Promise<Window> };
const menus: Record<string, string> = {
  RS_UKP: 'Logbook Rumah Sakit → UKP',
  RS_TM: 'Logbook Rumah Sakit → Tindakan medis',
  PKM_UKP: 'Logbook Puskesmas → UKP',
  PKM_UKM: 'Logbook Puskesmas → UKM',
  PKM_TM: 'Logbook Puskesmas → Tindakan medis',
};
const official = 'https://internsip-logbook.kemkes.go.id/peserta/';
const button =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-40';
const fieldName = (key: string) => key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

function DraftQueue({
  sheet,
  read,
  link,
}: {
  link: ReturnType<typeof useIlogbookLink>;
  sheet: Sheet;
  read: (sheet: string, number: number) => Promise<Row>;
}) {
  const [start, setStart] = useState(sheet.numbers[0]);
  const [end, setEnd] = useState(sheet.numbers[sheet.numbers.length - 1]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [fallback, setFallback] = useState('');
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const selected = sheet.numbers.filter((n) => n >= start && n <= end);

  async function prepare(direct = false) {
    setBusy(true);
    setMessage('Memeriksa baris…');
    setFallback('');
    try {
      const entries = [];
      for (const number of selected) {
        const row = await read(sheet.name, number);
        if (!mounted.current) return;
        entries.push({ number, row });
      }
      const text = draftPacket(sheet.name, sheet.required, entries);
      if (direct) {
        link.start(text, link.id);
        setMessage('');
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
        setMessage(
          `${selected.length} baris disalin. Di formulir ${sheet.name}, klik bookmark Isi iLogbook, tempel, tekan OK, lalu periksa jumlah draf sebelum memulai.`,
        );
      } catch {
        setMessage('Salin teks berikut lalu tempel satu kali di bookmark. Salinan berlaku 10 menit.');
        setFallback(text);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Antrean belum dapat disiapkan.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
      <h2 className="font-semibold">
        Otomasi draf · {menus[sheet.name]}
        {sheet.name.endsWith('_UKP') && ' → Tambah data UKP'}
      </h2>
      <p>
        Pilih baris yang sudah diperiksa dan belum pernah disimpan. Coba satu draf dahulu. Setiap formulir akan dibuka dan
        disimpan otomatis sebagai draf di akun aktif.
      </p>
      <p className="font-semibold">
        {link.id
          ? 'Terhubung · ' + link.id.slice(0, 6) + ' · Cocokkan kode dengan jendela koneksi.'
          : 'Menunggu koneksi dari Beranda atau Progres kinerja'}
      </p>
      <fieldset disabled={busy || link.busy} className="flex flex-wrap items-end gap-3">
        {[
          { label: 'Dari baris', value: start, set: setStart },
          { label: 'Sampai baris', value: end, set: setEnd },
        ].map(({ label, value, set }) => (
          <label key={label} className="grid gap-1 text-xs font-semibold">
            {label}
            <select
              className={button}
              value={value}
              onChange={(e) => {
                set(+e.target.value);
                setMessage('');
                setFallback('');
              }}
            >
              {sheet.numbers.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        ))}
        {link.id && (
          <button
            className="rounded-xl bg-teal-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
            disabled={!selected.length}
            onClick={() => void prepare(true)}
          >
            Simpan otomatis · {selected.length} draf
          </button>
        )}
        <button className={button} disabled={!selected.length} onClick={() => void prepare()}>
          Salin antrean · {selected.length} baris
        </button>
      </fieldset>
      {link.running && (
        <button className={button} onClick={link.stop}>
          Hentikan antrean
        </button>
      )}
      {link.status && <p role="status">{link.status}</p>}
      {message && (
        <p role="status" className="font-semibold">
          {message}
        </p>
      )}
      {fallback && (
        <textarea
          aria-label="Antrean draf"
          readOnly
          value={fallback}
          onFocus={(e) => e.target.select()}
          className="w-full rounded-lg border bg-white p-2"
        />
      )}
      <p className="text-xs leading-5">
        Jika memilih Salin antrean, salinan berisi data beberapa pasien atau kegiatan. Bersihkan papan klip setelah
        digunakan. Jika proses berhenti, periksa draf terakhir sebelum melanjutkan dari baris berikutnya.
      </p>
    </section>
  );
}

export function IlogbookEntryPanel({
  sheets,
  initial,
  diagnoses,
  read,
}: {
  sheets: Sheet[];
  initial: string;
  diagnoses: string[];
  read: (sheet: string, number: number) => Promise<Row>;
}) {
  const link = useIlogbookLink();
  const available = sheets.filter((s) => s.numbers.length);
  const [name, setName] = useState(initial);
  const sheet = available.find((s) => s.name === name) ?? available[0];
  const [index, setIndex] = useState(0);
  const number = sheet.numbers[index];
  const [row, setRow] = useState<Row | null>(null);
  const [message, setMessage] = useState('');
  const [packet, setPacket] = useState('');
  const [copied, setCopied] = useState<string[]>([]);
  const [floating, setFloating] = useState<Window | null>(null);
  const pip = (window as Window & { documentPictureInPicture?: FloatingAPI }).documentPictureInPicture;
  const list = useRef<HTMLDivElement>(null);
  const version = useRef(0);

  useEffect(() => {
    const id = ++version.current;
    setPacket('');
    setCopied([]);
    setMessage('');
    setRow(null);
    if (list.current) list.current.scrollTop = 0;
    read(sheet.name, number)
      .then((data) => {
        if (id === version.current) setRow(data);
      })
      .catch(() => {
        if (id === version.current) setMessage('Baris tidak bisa dibaca. Periksa workbook.');
      });
    return () => {
      version.current++;
    };
  }, [sheet.name, number, read]);

  useEffect(
    () => () => {
      floating?.close();
    },
    [floating],
  );

  async function floatPanel() {
    if (!pip) return;
    try {
      const view = await pip.requestWindow({ width: 430, height: 640 });
      view.document.title = 'Isian iLogbook';
      view.document.documentElement.lang = 'id';
      for (const style of document.querySelectorAll('link[rel="stylesheet"],style')) {
        view.document.head.appendChild(style.cloneNode(true));
      }
      view.document.body.className = 'bg-white p-3';
      view.addEventListener('pagehide', () => setFloating(null), { once: true });
      setFloating(view);
    } catch {
      setMessage('Panel melayang tidak tersedia. Gunakan dua tab atau jendela berdampingan.');
    }
  }

  async function copyRow() {
    if (!row) return;
    const id = version.current;
    const text = rowPacket(sheet.name, number, row);
    setPacket('');
    try {
      await (floating ?? window).navigator.clipboard.writeText(text);
      if (id === version.current)
        setMessage(`Baris ${number} disalin. Klik bookmark di formulir ${sheet.name}, tempel, lalu tekan OK.`);
    } catch {
      if (id !== version.current) return;
      setPacket(text);
      setMessage('Salin teks di bawah ini secara manual. Berlaku 10 menit.');
    }
  }

  async function copy(key: string, value: string) {
    setPacket('');
    const id = version.current;
    try {
      await (floating ?? window).navigator.clipboard.writeText(value);
      if (id !== version.current) return;
      setCopied((prev) => (prev.includes(key) ? prev : [...prev, key]));
      setMessage(fieldName(key) + ' disalin. Tempel di iLogbook.');
    } catch {
      if (id === version.current) setMessage('Pilih teks isian dan salin secara manual.');
    }
  }

  const fields = Object.entries(row ?? {});
  const missing = row ? sheet.required.filter((key) => !row[key] || row[key] === '-') : [];
  const unknown = row ? unknownLabels(row, diagnoses) : [];
  const identity = sheet.name === 'PKM_UKM' ? 'judul' : 'no_rekam_medis';
  const content = (
    <div className="min-w-0 space-y-3 text-sm text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Pratinjau dan isi satu baris</h2>
        {floating ? (
          <button className={button} onClick={() => floating.close()}>
            Kembali ke tab
          </button>
        ) : (
          pip && (
            <button className={button} onClick={floatPanel}>
              <PanelsTopLeft size={16} />
              Panel melayang
            </button>
          )
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold">{sheet.name}</span>
        <select aria-label="Baris Excel" className={button} value={index} onChange={(e) => setIndex(Number(e.target.value))}>
          {sheet.numbers.map((n, i) => (
            <option key={n} value={i}>
              Baris {n}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500">
          {index + 1} dari {sheet.numbers.length}
        </span>
        <div className="ml-auto flex gap-1">
          <button className={button} aria-label="Baris sebelumnya" disabled={!index} onClick={() => setIndex(index - 1)}>
            <ArrowLeft size={16} />
          </button>
          <button
            className={button}
            aria-label="Baris berikutnya"
            disabled={index === sheet.numbers.length - 1}
            onClick={() => setIndex(index + 1)}
          >
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
      <button
        className="w-full rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        disabled={!row || !fields.length || missing.includes(identity)}
        onClick={() => void copyRow()}
      >
        Salin untuk isi otomatis
      </button>
      <div className="rounded-xl bg-teal-50 p-3 text-xs text-teal-900">
        <p role="status">
          {message || (row ? 'Satu salinan untuk semua kolom yang didukung. Berlaku 10 menit.' : 'Membaca baris…')}
        </p>
        {packet && (
          <textarea
            aria-label="Data baris untuk bookmark"
            readOnly
            value={packet}
            onFocus={(event) => event.target.select()}
            className="mt-2 w-full rounded-lg border p-2"
          />
        )}
        {row && copied.length > 0 && (
          <p className="mt-1 font-semibold">
            {copied.length} dari {fields.length} isian disalin
          </p>
        )}
      </div>
      <div ref={list} className="max-h-[55vh] divide-y divide-slate-100 overflow-y-auto overscroll-contain">
        {missing.length > 0 && <p className="py-2 text-amber-800">Belum diisi: {missing.map(fieldName).join(', ')}</p>}
        {unknown.length > 0 && (
          <p className="py-2 text-amber-800">Periksa label di luar MASTER_ICD10: {unknown.join(' · ')}</p>
        )}
        {fields.map(([key, value]) => (
          <div key={key} className="flex items-start gap-2 py-3">
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-xs font-semibold text-slate-500">{fieldName(key)}</p>
              <p
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.clearData();
                  event.dataTransfer.setData('text/plain', value);
                  event.dataTransfer.effectAllowed = 'copy';
                }}
                className="cursor-grab select-text whitespace-pre-wrap break-words"
              >
                {value}
              </p>
            </div>
            <button className={button} aria-label={'Salin ' + key} onClick={() => void copy(key, value)}>
              {copied.includes(key) ? <Check size={15} /> : <Copy size={15} />}Salin
            </button>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-64 text-sm leading-6 text-slate-600">
          Masuk di situs Kemenkes jika diminta. Tetap di Beranda atau Progres kinerja setelah login.
        </p>
        <a
          href={official}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white"
        >
          Buka iLogbook resmi <ExternalLink size={16} />
        </a>
      </div>
      <div className="space-y-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm leading-6 text-teal-950">
        <h2 className="font-semibold">Otomasi tanpa instalasi</h2>
        <p>
          Seret tombol ini ke bilah bookmark komputer. Jika sudah punya versi lama, ganti dengan versi ini. Tampilkan bilah
          dengan Ctrl + Shift + B atau ⌘ + Shift + B.
        </p>
        <a
          ref={(el) => {
            if (el) el.setAttribute('href', bookmark);
          }}
          draggable
          onClick={(e) => {
            e.preventDefault();
            setMessage('Seret tombol Isi iLogbook ke bilah bookmark, lalu klik bookmark di Beranda atau Progres kinerja.');
          }}
          className="inline-flex cursor-grab items-center gap-2 rounded-lg border border-dashed border-teal-700 bg-white px-4 py-2 font-semibold text-teal-800"
        >
          Isi iLogbook
        </a>
        <p>
          Di Beranda atau Progres kinerja, klik bookmark <strong>Isi iLogbook</strong> sekali. Kembali ke sini dan pilih{' '}
          <strong>Simpan otomatis</strong>. Biarkan tab iLogbook dan jendela koneksi terbuka selama bekerja.
        </p>
        <p className="text-xs leading-5">
          Jika sesi berakhir, masuk dan hubungkan kembali. Bila pop-up diblokir, izinkan untuk iLogbook. Sebagai alternatif,
          gunakan Salin antrean lalu klik bookmark di formulir baru dan tempel.
        </p>
      </div>
      <label className="flex flex-wrap items-center gap-3 text-sm font-semibold">
        Sheet Excel
        <select
          aria-label="Sheet Excel"
          disabled={link.busy}
          className={button + ' min-w-0 max-w-full'}
          value={sheet.name}
          onChange={(e) => {
            setName(e.target.value);
            setIndex(0);
          }}
        >
          {available.map((s) => (
            <option key={s.name} value={s.name}>
              {s.name} · {menus[s.name]}
            </option>
          ))}
        </select>
      </label>
      <DraftQueue link={link} key={sheet.name} sheet={sheet} read={read} />
      {floating ? (
        <>
          <button className={button} onClick={() => floating.close()}>
            Kembalikan panel ke tab ini
          </button>
          {createPortal(content, floating.document.body)}
        </>
      ) : (
        content
      )}
      <p className="text-xs leading-5 text-slate-500">
        Mode satu baris hanya mengisi formulir. Mode antrean menyimpan draf. Keduanya tidak mengirim final.
      </p>
    </div>
  );
}
