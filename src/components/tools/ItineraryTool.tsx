import { useState, useRef, useEffect, type FormEvent } from 'react';
import {
  Plus,
  MapPin,
  Route,
  Download,
  Pencil,
  Trash2,
  X,
  CalendarDays,
  Plane,
  TriangleAlert,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  breakdown,
  budgetRows,
  categoryName,
  categoryKeys,
  type Category,
  newId,
  schedule,
  dateAt,
  example,
  type Trip,
  type Stop,
} from '../../utils/itinerary';
import './itinerary.css';

import { Preparation, BudgetPlan, money } from './TripPlanning';

const key = 'fwt-itinerary-v1';
function load(): Trip[] | null {
  try {
    const trips = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(trips) &&
      trips.every(
        (t) =>
          Array.isArray(t.stops) &&
          Number.isInteger(t.days) &&
          t.days > 0 &&
          t.days <= 365 &&
          Number.isFinite(Date.parse(t.date)),
      )
      ? trips
      : null;
  } catch {
    return null;
  }
}
type Editor = { type: 'trip'; value?: Trip } | { type: 'stop'; general?: boolean; value?: Stop };

export default function ItineraryTool() {
  const en = useLanguage().language === 'en';
  const t = (id: string, english: string) => (en ? english : id);
  const [trips, setTrips] = useState(load);
  const [view, setView] = useState<'prep' | 'agenda' | 'budget'>('agenda');
  const [day, setDay] = useState(1);
  const [editor, edit] = useState<Editor | null>(null);
  const general = editor?.type === 'stop' && editor.general;
  const [error, setError] = useState('');
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const trip = trips?.[0];
  const today = new Date().toLocaleDateString('sv-SE');
  useEffect(() => {
    if (editor) {
      setError('');
      dialog.current?.showModal();
    }
  }, [editor]);
  useEffect(() => {
    tabs.current
      ?.querySelector('[aria-pressed=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [day, trip?.id]);
  if (!trips)
    return (
      <p role="alert">
        {t(
          'Data perjalanan tidak dapat dibaca. Periksa penyimpanan browser.',
          'Unable to read trips. Check browser storage.',
        )}
      </p>
    );
  const date = (n: number, short = false) =>
    dateAt(trip?.date ?? today, n).toLocaleDateString(en ? 'en-GB' : 'id-ID', {
      day: 'numeric',
      month: 'short',
      year: short ? undefined : 'numeric',
      timeZone: 'UTC',
    });
  const days = Array.from({ length: trip?.days || 0 }, (_, i) => i + 1);
  const { items, clashes } = schedule(trip?.stops ?? [], day);
  const { forecast: spent, actual, estimated } = breakdown(trip?.stops ?? []);
  const remaining = (trip?.budget ?? 0) - spent;
  function save(next: Trip[], selected = 1) {
    setTrips(next);
    setDay(selected);
    edit(null);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  function select(value: Trip, selected = 1) {
    save([value, ...trips!.filter((x) => x.id !== value.id)], selected);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? '').trim();
    const title = field('title');
    if (!title) return setError(t('Isi nama terlebih dahulu.', 'Enter a name.'));
    const id = editor?.value?.id ?? newId();
    if (editor?.type === 'trip') {
      const stops = editor.value?.stops ?? [];
      const count = Number(field('days'));
      if (stops.some((s) => s.day > count))
        return setError(
          t(
            'Pindahkan kegiatan di luar durasi baru terlebih dahulu.',
            'Move activities outside the new date range first.',
          ),
        );
      select(
        {
          ...editor.value,
          id,
          title,
          date: field('date'),
          days: count,
          budget: Number(field('budget')),
          stops,
        },
        editor.value ? Math.min(day, count) : 1,
      );
    } else if (trip) {
      const start = field('start'),
        end = field('end');
      if (!general && end <= start)
        return setError(
          t(
            'Jam selesai harus setelah jam mulai pada hari yang sama.',
            'End time must be later on the same day.',
          ),
        );
      const stop = {
        id,
        title,
        start,
        end,
        day: general ? 0 : Number(field('day')),
        category: field('category') as Category,
        actual: field('actual') === '' ? undefined : Number(field('actual')),
        place: field('place'),
        cost: Number(field('cost')),
        note: field('note'),
      };
      select({ ...trip, stops: [...trip.stops.filter((s) => s.id !== id), stop] }, stop.day || day);
    }
  }
  function download() {
    if (!trip) return;
    const lines = [
      trip.title,
      ...(trip.tasks ?? []).map((x) => (x.done ? '[x] ' : '[ ] ') + x.title),
      ...trip.stops
        .filter((s) => !s.day)
        .map((s) =>
          [
            s.title,
            categoryName(s.category, en),
            money(s.cost),
            s.actual === undefined ? '' : t('Aktual ', 'Actual ') + money(s.actual),
            s.note,
          ]
            .filter(Boolean)
            .join(' · '),
        ),
      ...days.flatMap((n) => {
        const { items, clashes } = schedule(trip.stops, n);
        return [
          '',
          date(n) + ' · ' + money(breakdown(items).forecast),
          ...items.map((s) =>
            [
              s.start + '–' + s.end,
              s.title,
              s.place,
              categoryName(s.category, en),
              money(s.cost),
              s.actual === undefined ? '' : t('Aktual ', 'Actual ') + money(s.actual),
              s.note,
              clashes.has(s.id) ? t('Bentrok', 'Overlap') : '',
            ]
              .filter(Boolean)
              .join(' · '),
          ),
        ];
      }),
      '',
      t('Estimasi ', 'Estimate ') + money(estimated),
      t('Aktual ', 'Actual ') + money(actual),
      t('Proyeksi total ', 'Total forecast ') + money(spent),
      t('Per orang ', 'Per person ') + money(spent / (trip.people ?? 1)),
      ...budgetRows(trip).map(
        (r) =>
          categoryName(r.category, en) +
          ' · ' +
          money(r.forecast) +
          (r.limit === undefined ? '' : ' / ' + money(r.limit)),
      ),
    ];
    if (trip.budget) lines.push(t('Anggaran ', 'Budget ') + money(trip.budget));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
    link.download = 'Itinerary-' + trip.date + '.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
  const addTrip = t('Perjalanan baru', 'New trip');
  const addStop = t('Tambah kegiatan', 'Add activity');
  const remove = t('Hapus', 'Delete');
  const labelDay = t('Hari', 'Day');
  const budget = t('Anggaran', 'Budget');
  const editTrip = t('Edit perjalanan', 'Edit trip');
  const editStop = t('Edit kegiatan', 'Edit activity');
  return (
    <section className="journey">
      <header>
        <h1>
          <Plane size={22} /> Itinerary
        </h1>
        {trip && (
          <>
            <select
              aria-label={t('Pilih perjalanan', 'Choose trip')}
              value={trip.id}
              onChange={(e) => select(trips.find((x) => x.id === e.target.value)!)}
            >
              {trips.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.date} · {x.title}
                </option>
              ))}
            </select>
            <button onClick={() => edit({ type: 'trip' })}>
              <Plus />
              {addTrip}
            </button>
            <button onClick={download}>
              <Download /> TXT
            </button>
          </>
        )}
      </header>
      {failed && (
        <p role="alert">
          {t(
            'Perubahan hanya tersimpan di memori. Unduh TXT sebelum keluar.',
            'Changes are in memory only. Download TXT before leaving.',
          )}
        </p>
      )}
      <div className="journey-cover">
        <svg viewBox="0 0 500 200" preserveAspectRatio="none" aria-hidden="true">
          <circle cx="368" cy="79" r="45" fill="#ffda8c" />
          <path fill="#549eac" d="M0 200L180 117L207 124L304 54L343 101L367 98L500 165V200Z" />
          <path fill="#dfefe6" d="M263 84L304 54L330 85L304 73L293 82L289 75Z" />
          <path fill="#207385" d="M0 200L140 155L207 172L326 132L342 137L446 82L500 105V200Z" />
          <path fill="#104c61" d="M0 200Q119 129 242 174T500 129V200Z" />
          <path d="M90 100Q170 -4 250 42T466 20" stroke="#fff" strokeDasharray="5 6" fill="none" />
        </svg>
        <div>
          <small>
            {trip
              ? date(1) + (trip.days > 1 ? ' — ' + date(trip.days) : '')
              : t('RENCANA PERJALANAN', 'TRIP PLANNER')}
          </small>
          <h2>{trip?.title ?? t('Mau ke mana?', 'Where to next?')}</h2>
          {trip ? (
            <button onClick={() => edit({ type: 'trip', value: trip })}>
              <Pencil />
              {editTrip}
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => edit({ type: 'trip' })}>
                <Plus />
                {addTrip}
              </button>
              <button onClick={() => select(example(today, en))}>
                {t('Coba contoh Jogja', 'Try a Jogja example')}
              </button>
            </div>
          )}
        </div>
      </div>
      {trip && (
        <>
          <nav className="flex flex-wrap gap-2 mt-4 mb-4">
            {(['prep', 'agenda', 'budget'] as const).map((k) => (
              <button key={k} aria-pressed={view === k} onClick={() => setView(k)}>
                {k === 'prep'
                  ? t('Persiapan', 'Preparation')
                  : k === 'agenda'
                    ? t('Agenda', 'Schedule')
                    : budget}
              </button>
            ))}
          </nav>
          {view === 'prep' ? (
            <Preparation
              trip={trip}
              en={en}
              update={(v) => select(v, day)}
              date={date}
              go={(n) => {
                setDay(n);
                setView('agenda');
              }}
            />
          ) : view === 'budget' ? (
            <BudgetPlan
              key={trip.id}
              trip={trip}
              en={en}
              update={(v) => select(v, day)}
              edit={(value) => edit({ type: 'stop', value, general: !value?.day })}
            />
          ) : (
            <>
              <div className="journey-days" ref={tabs}>
                {days.map((n) => (
                  <button key={n} aria-pressed={day === n} onClick={() => setDay(n)}>
                    <b>
                      {labelDay} {n}
                    </b>
                    {date(n, true)}
                  </button>
                ))}
              </div>
              <div className="journey-grid">
                <div>
                  <header>
                    <h3>
                      <CalendarDays />
                      {date(day)}
                    </h3>
                    <button className="primary" onClick={() => edit({ type: 'stop' })}>
                      <Plus />
                      {addStop}
                    </button>
                  </header>
                  {!items.length && (
                    <p className="p-8 text-center">
                      {t('Belum ada kegiatan untuk hari ini.', 'No activities for this day yet.')}
                    </p>
                  )}
                  {items.map((s, i) => {
                    const prev = items[i - 1];
                    return (
                      <article key={s.id}>
                        <div className="journey-time">
                          {s.start}
                          <small>{s.end}</small>
                        </div>
                        <div className="min-w-0 grow">
                          <b>{s.title}</b>
                          {clashes.has(s.id) && (
                            <strong>
                              <TriangleAlert />
                              {t('Jadwal bentrok', 'Time conflict')}
                            </strong>
                          )}
                          {s.place && (
                            <div>
                              <a
                                target="_blank"
                                rel="noreferrer"
                                href={
                                  'https://www.google.com/maps/search/?api=1&query=' +
                                  encodeURIComponent(s.place)
                                }
                              >
                                <MapPin />
                                {s.place}
                              </a>
                              {prev?.place && (
                                <a
                                  target="_blank"
                                  rel="noreferrer"
                                  href={
                                    'https://www.google.com/maps/dir/?api=1&origin=' +
                                    encodeURIComponent(prev.place) +
                                    '&destination=' +
                                    encodeURIComponent(s.place)
                                  }
                                >
                                  <Route />
                                  {t('Rute dari sebelumnya', 'Route from previous stop')}
                                </a>
                              )}
                            </div>
                          )}
                          {s.note && <p className="whitespace-pre-wrap">{s.note}</p>}
                          <small>
                            {categoryName(s.category, en)} ·{' '}
                            {s.actual === undefined
                              ? t('Estimasi ', 'Estimate ')
                              : t('Aktual ', 'Actual ')}
                            {money(s.actual ?? s.cost)}
                          </small>
                        </div>
                        <button
                          aria-label={editStop + ' ' + s.title}
                          onClick={() => edit({ type: 'stop', value: s })}
                        >
                          <Pencil />
                        </button>
                      </article>
                    );
                  })}
                </div>
                <aside>
                  <h3>{t('Proyeksi biaya', 'Cost forecast')}</h3>
                  <h2>{money(spent)}</h2>
                  {trip.budget > 0 ? (
                    <>
                      <progress max={trip.budget} value={spent} />
                      <p>
                        {t('Dari ', 'Of ')}
                        {money(trip.budget)}
                      </p>
                      <p className={remaining < 0 ? 'text-red-700' : 'text-teal-700'}>
                        {remaining < 0 ? t('Melebihi ', 'Over by ') : t('Sisa ', 'Remaining ')}
                        {money(Math.abs(remaining))}
                      </p>
                    </>
                  ) : (
                    <button onClick={() => edit({ type: 'trip', value: trip })}>
                      {t('Atur anggaran', 'Set budget')}
                    </button>
                  )}
                  <hr className="my-4 border-slate-200" />
                  <p>
                    {labelDay} {day} · {items.length} {t('kegiatan', 'activities')}
                  </p>
                  <b>{money(breakdown(items).forecast)}</b>
                  <button className="mt-3" onClick={() => setView('budget')}>
                    {t('Rincian anggaran', 'Budget details')}
                  </button>
                </aside>
              </div>
            </>
          )}
        </>
      )}
      <p className="mt-4 text-xs">
        {t(
          'Data disimpan di browser ini. Tautan lokasi dan rute dibuka di Google Maps.',
          'Trips are saved in this browser. Places and routes open in Google Maps.',
        )}
      </p>
      {editor && (
        <dialog ref={dialog} onCancel={() => edit(null)}>
          <form onSubmit={submit}>
            <header>
              <h3>
                {general
                  ? t('Biaya umum', 'General cost')
                  : editor.type === 'trip'
                    ? editor.value
                      ? editTrip
                      : addTrip
                    : editor.value
                      ? editStop
                      : addStop}
              </h3>
              <button type="button" aria-label={t('Tutup', 'Close')} onClick={() => edit(null)}>
                <X />
              </button>
            </header>
            <label>
              {general
                ? t('Nama biaya', 'Expense name')
                : editor.type === 'trip'
                  ? t('Nama perjalanan', 'Trip name')
                  : t('Kegiatan', 'Activity')}
              <input name="title" required maxLength={100} defaultValue={editor.value?.title} />
            </label>
            {editor.type === 'trip' ? (
              <>
                <label>
                  {t('Tanggal berangkat', 'Departure date')}
                  <input
                    type="date"
                    name="date"
                    required
                    max="9998-12-31"
                    defaultValue={editor.value?.date ?? today}
                  />
                </label>
                <label>
                  {t('Durasi (hari)', 'Duration (days)')}
                  <input
                    type="number"
                    min={1}
                    max={365}
                    required
                    name="days"
                    defaultValue={editor.value?.days ?? 3}
                  />
                </label>
                <label>
                  {budget} (Rp)
                  <input
                    type="number"
                    name="budget"
                    min="0"
                    max="999999999999"
                    defaultValue={editor.value?.budget || ''}
                  />
                </label>
              </>
            ) : (
              <>
                {!general && (
                  <>
                    <label>
                      {labelDay}
                      <select name="day" defaultValue={editor.value?.day ?? day}>
                        {days.map((n) => (
                          <option key={n} value={n}>
                            {labelDay} {n} · {date(n)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label>
                        {t('Mulai', 'Start')}
                        <input
                          name="start"
                          required
                          type="time"
                          defaultValue={editor.value?.start ?? '09:00'}
                        />
                      </label>
                      <label>
                        {t('Selesai', 'End')}
                        <input
                          name="end"
                          required
                          type="time"
                          defaultValue={editor.value?.end ?? '10:00'}
                        />
                      </label>
                    </div>
                    <label>
                      {t('Lokasi', 'Location')}
                      <input name="place" maxLength={250} defaultValue={editor.value?.place} />
                    </label>
                  </>
                )}
                <label>
                  {t('Kategori', 'Category')}
                  <select name="category" defaultValue={editor.value?.category ?? 'other'}>
                    {categoryKeys.map((k) => (
                      <option key={k} value={k}>
                        {categoryName(k, en)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('Estimasi biaya', 'Estimated cost')} (Rp)
                  <input
                    type="number"
                    min="0"
                    max="999999999999"
                    name="cost"
                    defaultValue={editor.value?.cost}
                  />
                </label>
                <label>
                  {t('Biaya aktual (Rp)', 'Actual cost (IDR)')}
                  <input
                    type="number"
                    name="actual"
                    min="0"
                    max="999999999999"
                    defaultValue={editor.value?.actual}
                    placeholder={t('Kosongkan jika belum dibayar', 'Leave blank if unpaid')}
                  />
                </label>
                <label>
                  {t('Catatan', 'Notes')}
                  <textarea name="note" defaultValue={editor.value?.note} />
                </label>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <footer className="flex justify-between gap-3">
              {editor.value && (
                <button
                  type="button"
                  className="text-red-700"
                  onClick={() => {
                    const value = editor.value!;
                    if (
                      !confirm(
                        remove +
                          ' “' +
                          value.title +
                          '”' +
                          (editor.type === 'trip'
                            ? t(' beserta semua kegiatan', ' and all activities')
                            : '') +
                          '?',
                      )
                    )
                      return;
                    if (editor.type === 'trip') save(trips.slice(1));
                    else if (trip)
                      select({ ...trip, stops: trip.stops.filter((s) => s.id !== value.id) }, day);
                  }}
                >
                  <Trash2 />
                  {remove}
                </button>
              )}
              <button className="primary ml-auto" type="submit">
                {t('Simpan', 'Save')}
              </button>
            </footer>
          </form>
        </dialog>
      )}
    </section>
  );
}
