import { useEffect, useState, useRef } from 'react';
import { Bookmark, ExternalLink, GripVertical, Pause, Play, RotateCcw } from 'lucide-react';
import { bookmark } from '../../utils/ilogbook-autofill';
import './ilogbook-guide.css';

const steps = [
  [
    'Pasang bookmark',
    'Seret tombol Isi iLogbook ke bilah bookmark di bawah alamat browser, lalu lepaskan. Ganti bookmark lama jika ada.',
  ],
  [
    'Buka iLogbook',
    'Masuk jika diminta. Setelah Beranda atau Progres kinerja selesai dimuat, klik Isi iLogbook di bilah bookmark browser.',
  ],
  [
    'Kembali ke Tools',
    'Cocokkan kode di tab koneksi dan di sini. Pilih baris Excel lalu klik Simpan otomatis. Biarkan tab iLogbook dan koneksi terbuka.',
  ],
];

function Demo({ step, playing, onEnd }: { step: number; playing: boolean; onEnd: () => void }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 184" className="block w-full select-none" style={{ pointerEvents: 'none' }}>
      <rect width="360" height="184" rx="12" fill="#e2e8f0" />
      {['#f87171', '#fbbf24', '#34d399'].map((color, i) => (
        <circle key={color} cx={12 + i * 10} cy="14" r="3" fill={color} />
      ))}
      {['Fatih Tools', 'iLogbook', 'Koneksi'].map(
        (tab, i) =>
          i <= step && (
            <g key={tab}>
              <rect
                x={45 + i * 98}
                y="5"
                width="96"
                height="23"
                rx="5"
                fill={(step === 1 ? 1 : 0) === i ? 'white' : '#cbd5e1'}
              />
              <text x={93 + i * 98} y="20" textAnchor="middle" fontSize="11" fontWeight="600" fill="#334155">
                {tab}
              </text>
            </g>
          ),
      )}
      <path d="M0 26H360V78H0Z" fill="white" />
      <rect x="10" y="31" width="340" height="19" rx="9" fill="#f1f5f9" />
      <text x="23" y="44" fontSize="10" fill="#475569">
        {step === 1 ? 'internsip-logbook.kemkes.go.id/peserta/home' : 'tools.luminaspace.id'}
      </text>
      <rect
        x="10"
        y="54"
        width="113"
        height="21"
        rx="5"
        stroke="#0d9488"
        strokeDasharray={step ? undefined : '4 3'}
        fill="#f0fdfa"
      />
      <text x="66" y="68" textAnchor="middle" fontSize="11" fontWeight="600" fill="#115e59">
        {step ? '★ Isi iLogbook' : 'Lepas di sini'}
      </text>
      <text x="133" y="68" fontSize="10" fill="#475569">
        Bilah bookmark
      </text>
      <rect x="6" y="80" width="348" height="98" rx="8" fill="#f8fafc" />
      <text x={step === 0 ? 181 : 21} y="103" fontSize="13" fontWeight="700" fill="#0f172a">
        {['Otomasi iLogbook', 'Beranda peserta', 'Otomasi draf'][step]}
      </text>
      {step === 0 && (
        <g>
          <rect x="181" y="124" width="138" height="34" rx="7" fill="#0f766e" />
          <text x="250" y="145" textAnchor="middle" fontSize="13" fontWeight="600" fill="white">
            ⠿ Isi iLogbook
          </text>
          <path
            d="M204 142 Q78 151 67 78 l-4 10 m4 -10 l8 8"
            fill="none"
            strokeWidth="1.8"
            stroke="#0d9488"
            strokeDasharray="4 4"
          />
        </g>
      )}
      {step === 1 && (
        <g fill="#cbd5e1">
          <rect x="22" y="114" width="72" height="49" rx="5" />
          <rect x="108" y="114" width="215" height="11" rx="4" />
          <rect x="108" y="135" width="161" height="10" rx="4" />
        </g>
      )}
      {step === 2 && (
        <g>
          <text x="21" y="124" fontSize="12" fill="#047857">
            ✓ Contoh koneksi aktif
          </text>
          <rect x="21" y="134" width="144" height="32" rx="7" fill="#0f766e" />
          <text x="93" y="154" textAnchor="middle" fontSize="12" fill="white">
            Simpan otomatis
          </text>
        </g>
      )}
      <g
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) onEnd();
        }}
        className={'ilog-demo-' + step}
        style={{ animationPlayState: playing ? 'running' : 'paused' }}
      >
        {step === 0 && (
          <g className="ilog-ghost" style={{ animationPlayState: playing ? 'running' : 'paused' }}>
            <rect x="-74" y="-12" width="105" height="24" rx="5" fill="#0f766e" />
            <text x="-65" y="4" fontSize="11" fill="white">
              ★ Isi iLogbook
            </text>
          </g>
        )}
        <circle r="13" fill="#fbbf24" opacity=".45" />
        <path
          d="M0 0 L2 20 L7 15 L12 24 L16 22 L11 13 L19 12Z"
          fill="#0f172a"
          stroke="white"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

export function IlogbookBookmarkGuide({ connected }: { connected: boolean }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(() => !connected && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hint, setHint] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [replay, setReplay] = useState(0);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.5), { threshold: 0.5 });
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (connected) {
      setPlaying(false);
      setStep(2);
      setHint(false);
    }
  }, [connected]);
  return (
    <section className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 text-sm text-slate-800">
      <div className="grid items-center gap-5 lg:grid-cols-[minmax(300px,420px)_1fr]">
        <div ref={stage} className="min-w-0">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Contoh di browser komputer · {step + 1}/3</span>
            <button
              type="button"
              className="motion-reduce:hidden flex items-center gap-1 rounded-lg px-2 py-1.5 text-teal-800 hover:bg-teal-100"
              onClick={() => {
                if (!playing && step === 2) setStep(0);
                setPlaying(!playing);
              }}
            >
              {playing ? (
                <>
                  <Pause size={14} /> Jeda
                </>
              ) : step === 2 ? (
                <>
                  <RotateCcw size={14} /> Ulangi
                </>
              ) : (
                <>
                  <Play size={14} /> Putar
                </>
              )}
            </button>
          </div>
          <Demo
            key={step + '-' + replay}
            step={step}
            playing={playing && visible}
            onEnd={() => {
              if (step === 2) setPlaying(false);
              else setStep(step + 1);
            }}
          />
        </div>
        <div className="min-w-0 space-y-3">
          <h2 className="text-base font-bold">Hubungkan iLogbook tanpa instalasi</h2>
          <div className="flex flex-wrap gap-1">
            {steps.map(([title], i) => (
              <button
                key={title}
                type="button"
                aria-pressed={step === i}
                className="rounded-lg border border-transparent px-2 py-1.5 text-xs font-semibold text-slate-600 aria-pressed:border-teal-200 aria-pressed:bg-white aria-pressed:text-teal-800"
                onClick={() => {
                  setPlaying(false);
                  setStep(i);
                }}
              >
                {i + 1}. {title}
              </button>
            ))}
          </div>
          <p className="min-h-[4.5rem] leading-6">{steps[step][1]}</p>
          <div className="flex flex-wrap gap-3">
            <a
              ref={(el) => {
                if (el) el.setAttribute('href', bookmark);
              }}
              draggable
              onClick={(e) => {
                e.preventDefault();
                setStep(0);
                setReplay((v) => v + 1);
                setHint(true);
                setPlaying(true);
              }}
              onDragStart={() => {
                setHint(false);
                setPlaying(false);
                setStep(0);
              }}
              className="inline-flex cursor-grab items-center gap-1.5 rounded-lg border-2 border-dashed border-teal-600 bg-white px-3 py-2 font-semibold text-teal-800 active:cursor-grabbing"
            >
              <GripVertical size={16} />
              <Bookmark size={16} />
              Isi iLogbook
            </a>
            <a
              href="https://internsip-logbook.kemkes.go.id/peserta/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                setPlaying(false);
                setStep(1);
                setHint(false);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-2 font-semibold text-white"
            >
              Buka iLogbook resmi <ExternalLink size={16} />
            </a>
          </div>
          {hint && (
            <p role="status" className="font-semibold text-amber-800">
              Klik dan tahan tombol bergaris putus-putus, lalu seret ke bilah bookmark di atas.
            </p>
          )}
          <p className="text-xs leading-5 text-slate-600">
            Tampilkan bilah bookmark Chrome dengan ⌘ + Shift + B di Mac atau Ctrl + Shift + B di Windows.
          </p>
        </div>
      </div>
      <details className="mt-3 border-t border-teal-100 pt-3">
        <summary className="cursor-pointer font-semibold text-teal-800">Tab koneksi tidak muncul?</summary>
        <p className="mt-2 leading-6">
          Pastikan kedua situs dibuka di profil browser yang sama. Izinkan pop-up untuk iLogbook Kemenkes, lalu klik bookmark
          dari Beranda setelah halaman selesai dimuat. Jika sesi berakhir, masuk lagi. Untuk cara manual, pilih Salin antrean
          dan tempel lewat bookmark di formulir baru.
        </p>
      </details>
    </section>
  );
}
