import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Copy, PanelsTopLeft } from 'lucide-react';
import { IlogbookBookmarkGuide } from './IlogbookBookmarkGuide';
import { draftPacket, rowPacket } from '../../utils/ilogbook-autofill';
import { useIlogbookLink } from './useIlogbookLink';
import { checkLabels, requireMaster } from '../../utils/ilogbook-master';

type Row = Record<string, string>;
type Sheet = { name: string; numbers: number[]; required: string[] };
type FloatingAPI = { requestWindow(options: { width: number; height: number }): Promise<Window> };
const facilities = [
  {
    name: 'Rumah Sakit',
    items: [
      ['RS_UKP', 'UKP'],
      ['RS_TM', 'Tindakan medis'],
    ],
  },
  {
    name: 'Puskesmas',
    items: [
      ['PKM_UKP', 'UKP'],
      ['PKM_TM', 'Tindakan medis'],
      ['PKM_UKM', 'UKM'],
    ],
  },
] as const;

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
  const [missingReferrals, setMissingReferrals] = useState<number[]>([]);
  const [referrals, setReferrals] = useState<Record<number, string>>({});
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    setMessage('');
    setFallback('');
  }, [link.id]);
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
        entries.push({ number, row: requireMaster(row, 'Baris ' + number) });
      }
      if (sheet.name.endsWith('_UKP')) {
        const missing = entries.filter(({ row }) => !row.status_rujukan?.trim() || row.status_rujukan.trim() === '-');
        setMissingReferrals(missing.map((e) => e.number));
        if (missing.some((e) => !referrals[e.number])) {
          setMessage('Lengkapi status rujukan di bawah, lalu tekan tombol yang sama lagi.');
          return;
        }
        for (const entry of missing) entry.row = { ...entry.row, status_rujukan: referrals[entry.number] };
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
    <section className="space-y-4 text-sm text-slate-800">
      <fieldset disabled={busy || link.busy} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_1.6fr]">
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
                setMissingReferrals([]);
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
        <button
          className="col-span-2 rounded-xl bg-teal-700 px-3 py-2.5 font-semibold text-white hover:bg-teal-800 disabled:bg-slate-100 disabled:text-slate-500 sm:col-span-1"
          disabled={!link.id || !selected.length}
          onClick={() => void prepare(true)}
        >
          {busy ? 'Memeriksa baris…' : link.busy ? 'Sedang diproses…' : 'Simpan otomatis · ' + selected.length + ' draf'}
        </button>
      </fieldset>
      {!selected.length ? (
        <p role="alert" className="text-amber-800">
          Baris akhir harus sama atau lebih besar dari baris awal.
        </p>
      ) : (
        <p className="text-xs text-slate-600">
          {link.id
            ? 'Biarkan iLogbook di Beranda. Menu dan formulir dibuka otomatis. Hanya draf yang disimpan.'
            : 'Klik bookmark di Beranda iLogbook untuk mengaktifkan penyimpanan.'}
        </p>
      )}
      {missingReferrals.length > 0 && (
        <fieldset disabled={busy || link.busy} className="space-y-2 rounded-xl bg-amber-50 p-3">
          <h3 className="font-semibold">Status rujukan kosong di Excel</h3>
          <p className="text-xs">
            Pilih sesuai catatan masing-masing pasien. Pilihan ini hanya berlaku untuk antrean di panel ini dan tidak
            mengubah Excel.
          </p>
          {missingReferrals.map((number) => (
            <label key={number} className="flex flex-wrap items-center justify-between gap-2">
              Baris {number}
              <select
                className={button}
                aria-label={'Status rujukan baris ' + number}
                value={referrals[number] || ''}
                onChange={(e) => {
                  setReferrals({ ...referrals, [number]: e.target.value });
                  setMessage('');
                  setFallback('');
                }}
              >
                <option value="">Pilih status</option>
                <option>Rujuk</option>
                <option>Tidak rujuk</option>
              </select>
            </label>
          ))}
        </fieldset>
      )}
      {link.running && (
        <button className={button} onClick={link.stop}>
          Hentikan antrean
        </button>
      )}
      {link.status && (
        <p role="status" className="rounded-xl bg-slate-100 p-3 font-medium">
          {link.status}
        </p>
      )}
      {message && (
        <p role="status" className="font-semibold">
          {message}
        </p>
      )}
      <details key={link.id} className="border-t border-slate-100 pt-3 text-sm">
        <summary className="cursor-pointer font-medium text-slate-600">Alternatif · Salin antrean manual</summary>
        <button className={button + ' my-3'} disabled={link.busy || busy || !selected.length} onClick={() => void prepare()}>
          Salin antrean · {selected.length} baris
        </button>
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
      </details>
    </section>
  );
}

type SheetData = {
  read: (sheet: string, number: number) => Promise<Row>;
};

export function IlogbookEntryPanel({
  sheets,
  initial,
  read,
  openFile,
  addNote,
}: SheetData & {
  sheets: Sheet[];
  initial: string;
  openFile: (name: string) => void;
  addNote: (name: string) => void;
}) {
  const link = useIlogbookLink();
  const [name, setName] = useState(initial || 'RS_UKP');
  const sheet = sheets.find((s) => s.name === name);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Tujuan otomasi</h2>
        <button className={button} disabled={link.busy} onClick={() => openFile(name)}>
          Buka Excel
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-[2fr_3fr]">
        {facilities.map((facility) => (
          <fieldset key={facility.name} disabled={link.busy} className="min-w-0">
            <legend className="mb-2 text-sm font-semibold text-slate-600">{facility.name}</legend>
            <div className={'grid gap-2 ' + (facility.items.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3')}>
              {facility.items.map(([code, title]) => {
                const item = sheets.find((s) => s.name === code);
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={code === name}
                    className="relative flex min-w-0 flex-col items-start gap-1 rounded-xl border border-slate-200 p-3 text-left text-slate-700 hover:border-teal-400 aria-pressed:border-teal-600 aria-pressed:bg-teal-50 aria-pressed:text-teal-900"
                    onClick={() => {
                      if (name !== code) link.clearStatus();
                      setName(code);
                    }}
                  >
                    <span className="text-xs font-medium tracking-wide">{code}</span>
                    {code === name && <Check size={15} className="absolute right-2 top-3 text-teal-700" />}
                    <span className="text-sm font-semibold">{title}</span>
                    <span
                      className={
                        'mt-auto text-xs ' + (item?.numbers.length ? 'font-semibold text-teal-700' : 'text-slate-500')
                      }
                    >
                      {!item ? 'Tidak ada di file' : item.numbers.length ? item.numbers.length + ' baris' : 'Kosong'}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
      {!sheet?.numbers.length ? (
        <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
          <p>
            {sheet
              ? 'Sheet ' + name + ' masih kosong. Tambahkan catatan atau buka Excel yang sudah terisi.'
              : 'File ini tidak memuat sheet ' + name + '. Buka Excel yang memiliki sheet tersebut.'}
          </p>
          {sheet && (
            <button className={button} onClick={() => addNote(name)}>
              Tambah catatan {name}
            </button>
          )}
        </div>
      ) : (
        <>
          {link.id ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-900">
              <span className="flex items-center gap-2 font-semibold">
                <Check size={17} /> Terhubung · {link.id.slice(0, 6)}
              </span>
              <span>Cocokkan kode dan biarkan tab Kemenkes serta tab koneksi terbuka.</span>
            </div>
          ) : (
            <IlogbookBookmarkGuide />
          )}

          <FilledSheet key={name} sheet={sheet} read={read} link={link} />
        </>
      )}
    </div>
  );
}

function FilledSheet({ sheet, read, link }: SheetData & { sheet: Sheet; link: ReturnType<typeof useIlogbookLink> }) {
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
  const unknown = row ? checkLabels(row).rejected : [];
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
        disabled={!row || !fields.length || unknown.length > 0 || missing.includes(identity)}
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
          <p className="py-2 text-amber-800">
            Perbaiki di Excel lalu unggah ulang. Di luar MASTER_ICD10 — {unknown.join(' · ')}
          </p>
        )}
        {fields.map(([key, value]) => (
          <div key={key} className="flex items-start gap-2 py-3">
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-xs font-semibold text-slate-500">{fieldName(key)}</p>
              <p
                draggable={!checkLabels({ [key]: value }).rejected.length}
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
            <button
              disabled={!!checkLabels({ [key]: value }).rejected.length}
              className={button}
              aria-label={'Salin ' + key}
              onClick={() => void copy(key, value)}
            >
              {copied.includes(key) ? <Check size={15} /> : <Copy size={15} />}Salin
            </button>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-slate-200 p-4">
        <h2 className="font-semibold text-slate-900">Simpan draf · {sheet.name}</h2>
        <DraftQueue link={link} sheet={sheet} read={read} />
      </div>
      <details className="rounded-xl border border-slate-200 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-700">Pratinjau dan salin per baris</summary>
        <div className="mt-4">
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
        </div>
      </details>
    </div>
  );
}
