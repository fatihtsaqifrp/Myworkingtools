import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink, PanelsTopLeft } from 'lucide-react';
import { bookmark, rowPacket } from '../../utils/ilogbook-autofill';
import { unknownLabels } from '../../utils/ilogbook';

type Row = Record<string, string>;
type Sheet = { name: string; numbers: number[]; required: string[] };
type FloatingAPI = { requestWindow(options: { width: number; height: number }): Promise<Window> };
const official = 'https://internsip-logbook.kemkes.go.id/peserta/';
const button =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-40';
const fieldName = (key: string) => key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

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
        <h2 className="text-lg font-semibold">Isian iLogbook</h2>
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
        <select
          aria-label="Sheet Excel"
          className={button}
          value={sheet.name}
          onChange={(e) => {
            setName(e.target.value);
            setIndex(0);
          }}
        >
          {available.map((s) => (
            <option key={s.name}>{s.name}</option>
          ))}
        </select>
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
          Login dan isi CAPTCHA di situs Kemenkes. Buka formulir tambah data sesuai sheet.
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
        <h2 className="font-semibold">Isi otomatis tanpa ekstensi</h2>
        <p>
          Sekali saja di komputer, seret tombol ini ke bilah bookmark browser. Tampilkan bilah dengan Ctrl + Shift + B atau ⌘
          + Shift + B.
        </p>
        <a
          ref={(el) => {
            if (el) el.setAttribute('href', bookmark);
          }}
          draggable
          onClick={(e) => {
            e.preventDefault();
            setMessage('Seret tombol Isi iLogbook ke bilah bookmark, lalu gunakan dari formulir Kemenkes.');
          }}
          className="inline-flex cursor-grab items-center gap-2 rounded-lg border border-dashed border-teal-700 bg-white px-4 py-2 font-semibold text-teal-800"
        >
          Isi iLogbook
        </a>
        <p>
          Untuk setiap pasien atau kegiatan, pilih <strong>Salin untuk isi otomatis</strong>. Di formulir Kemenkes, klik
          bookmark <strong>Isi iLogbook</strong>, tempel sekali, lalu tekan OK. Periksa hasilnya dan simpan sendiri.
        </p>
        <p className="text-xs leading-5">
          Bookmark tidak menyimpan data pasien. Jika browser tidak mendukung bookmark ini, gunakan Salin per kolom.
        </p>
      </div>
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
        Salinan tetap ada di papan klip setelah 10 menit. Bersihkan setelah digunakan. Bookmark tidak menekan Simpan atau
        Kirim.
      </p>
    </div>
  );
}
