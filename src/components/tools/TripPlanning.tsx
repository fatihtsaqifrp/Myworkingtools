import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  breakdown,
  budgetRows,
  categoryName,
  categoryKeys,
  newId,
  schedule,
  type Stop,
  type Trip,
} from '../../utils/itinerary';

export const money = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
}).format;
type Props = { trip: Trip; en: boolean; update: (trip: Trip) => void };

export function Preparation({
  trip,
  en,
  update,
  go,
  date,
}: Props & { go: (day: number) => void; date: (day: number) => string }) {
  const tasks = trip.tasks ?? [];
  const t = (id: string, english: string) => (en ? english : id);
  return (
    <div className="plan-columns">
      <section>
        <header>
          <h3>{t('Sebelum berangkat', 'Before departure')}</h3>
          {tasks.filter((x) => x.done).length} / {tasks.length}
        </header>
        <form
          className="flex gap-2 mb-3"
          onSubmit={(event) => {
            event.preventDefault();
            const input = event.currentTarget.elements.namedItem('task') as HTMLInputElement;
            if (!input.value.trim()) return;
            update({
              ...trip,
              tasks: [...tasks, { id: newId(), title: input.value.trim(), done: false }],
            });
            input.value = '';
          }}
        >
          <input
            className="min-w-0 grow"
            name="task"
            required
            maxLength={120}
            aria-label={t('Persiapan', 'Task')}
            placeholder={t('Misal, pesan tiket kereta', 'e.g. book train tickets')}
          />
          <button className="primary" aria-label={t('Tambah persiapan', 'Add task')}>
            <Plus />
          </button>
        </form>
        {tasks.map((task) => (
          <div className="plan-line" key={task.id}>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={task.done}
                onChange={() =>
                  update({
                    ...trip,
                    tasks: tasks.map((x) => (x === task ? { ...x, done: !x.done } : x)),
                  })
                }
              />
              <span className={task.done ? 'line-through text-slate-500' : ''}>{task.title}</span>
            </label>
            <button
              aria-label={t('Hapus ', 'Delete ') + task.title}
              onClick={() => update({ ...trip, tasks: tasks.filter((x) => x !== task) })}
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </section>
      <section>
        <header>
          <h3>{t('Rencana harian', 'Day overview')}</h3>
        </header>
        {Array.from({ length: trip.days }, (_, i) => {
          const n = i + 1;
          const { items, clashes } = schedule(trip.stops, n);
          return (
            <button className="plan-line w-full mb-2 text-left" key={n} onClick={() => go(n)}>
              <span>
                {date(n)}
                <small>
                  {items.length
                    ? items.length + t(' kegiatan', ' activities')
                    : t('Susun jadwal', 'Plan day')}
                </small>
                {clashes.size > 0 && (
                  <strong>
                    {clashes.size} {t('bentrok', 'overlapping')}
                  </strong>
                )}
              </span>
              {money(breakdown(items).forecast)}
            </button>
          );
        })}
      </section>
    </div>
  );
}

export function BudgetPlan({ trip, en, update, edit }: Props & { edit: (item?: Stop) => void }) {
  const t = (id: string, english: string) => (en ? english : id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(trip);
  const rows = budgetRows(trip);
  const { estimated, actual, pending, forecast } = breakdown(trip.stops);
  const people = trip.people ?? 1;
  const balance = trip.budget - forecast;
  const plan = editing ? draft : trip;
  const free = plan.budget - Object.values(plan.limits ?? {}).reduce((sum, n) => sum + (n ?? 0), 0);
  const allocation = (
    <p className={free < 0 ? 'text-red-700' : ''}>
      {free < 0
        ? t('Alokasi melebihi anggaran', 'Overallocated')
        : t('Belum dialokasikan', 'Unallocated')}{' '}
      · {money(Math.abs(free))}
    </p>
  );
  return (
    <div className="plan-columns">
      <section>
        <header>
          <h3>{t('Anggaran perjalanan', 'Trip budget')}</h3>
          {!editing && (
            <button
              onClick={() => {
                setDraft(trip);
                setEditing(true);
              }}
            >
              <Pencil />
              {t('Atur alokasi', 'Set allocations')}
            </button>
          )}
        </header>
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update({ ...trip, budget: draft.budget, people: draft.people, limits: draft.limits });
              setEditing(false);
            }}
          >
            <label>
              {t('Anggaran total (Rp)', 'Total budget (IDR)')}
              <input
                type="number"
                min="0"
                max="999999999999"
                name="budget"
                required
                defaultValue={trip.budget}
                onChange={(e) => setDraft({ ...draft, budget: Number(e.target.value) })}
              />
            </label>
            <label>
              {t('Jumlah orang', 'Travelers')}
              <input
                type="number"
                min="1"
                max="10000"
                name="people"
                required
                defaultValue={people}
                onChange={(e) => setDraft({ ...draft, people: Number(e.target.value) })}
              />
            </label>
            <p className="mb-2">
              {t(
                'Batas per kategori (Rp). Kosongkan jika belum ditentukan.',
                'Category limits (IDR). Leave blank if undecided.',
              )}
            </p>
            <div className="grid grid-cols-2 gap-x-3">
              {categoryKeys.map((k) => (
                <label key={k}>
                  {categoryName(k, en)}
                  <input
                    name={k}
                    type="number"
                    min="0"
                    max="999999999999"
                    defaultValue={trip.limits?.[k]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        limits: {
                          ...draft.limits,
                          [k]: e.target.value === '' ? undefined : Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>
              ))}
            </div>
            {allocation}
            <footer className="flex gap-2">
              <button type="button" onClick={() => setEditing(false)}>
                {t('Batal', 'Cancel')}
              </button>
              <button className="primary">{t('Simpan alokasi', 'Save allocations')}</button>
            </footer>
          </form>
        ) : (
          <>
            <h2>{money(trip.budget)}</h2>
            {allocation}
            <p className="my-3 text-xs">
              {t(
                'Proyeksi tiap kategori memakai biaya aktual jika sudah diisi, atau estimasi jika masih kosong.',
                'Category forecasts use actual costs when entered and estimates otherwise.',
              )}
            </p>
            {rows.map((r) => (
              <div className="plan-line" key={r.category}>
                <div>
                  <b>{categoryName(r.category, en)}</b>
                  <small>
                    {t('Aktual', 'Actual')} {money(r.actual)}
                  </small>
                </div>
                <div className="text-right">
                  {money(r.forecast)}
                  <small>
                    {r.limit === undefined
                      ? t('Tanpa batas', 'No limit')
                      : t('Batas ', 'Limit ') + money(r.limit)}
                  </small>
                  {r.limit !== undefined && r.forecast > r.limit && (
                    <strong>
                      {t('Lebih ', 'Over ')}
                      {money(r.forecast - r.limit)}
                    </strong>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </section>
      <section>
        <h3>{t('Proyeksi biaya', 'Cost forecast')}</h3>
        <h2>{money(forecast)}</h2>
        {trip.budget > 0 && (
          <p className={balance < 0 ? 'text-red-700' : 'text-teal-700'}>
            {balance < 0 ? t('Melebihi ', 'Over by ') : t('Sisa ', 'Remaining ')}
            {money(Math.abs(balance))}
          </p>
        )}
        <p>
          {money(forecast / people)} / {t('orang', 'person')} × {people}
        </p>
        <div className="plan-line">
          {t('Estimasi awal', 'Initial estimate')}
          <b>{money(estimated)}</b>
        </div>
        <div className="plan-line">
          {t('Aktual', 'Actual')}
          <b>{money(actual)}</b>
        </div>
        <div className="plan-line">
          {t('Estimasi tersisa', 'Pending estimates')}
          <b>{money(pending)}</b>
        </div>
        <header className="mt-5">
          <h3>{t('Rincian biaya', 'Expenses')}</h3>
          <button className="primary" disabled={editing} onClick={() => edit()}>
            <Plus />
            {t('Biaya umum', 'General cost')}
          </button>
        </header>
        <p>
          {t(
            'Tambahkan biaya di luar jadwal, seperti hotel. Edit tiap item untuk mencatat biaya aktual.',
            'Add unscheduled costs such as hotels. Edit an item to record its actual cost.',
          )}
        </p>
        {[...trip.stops]
          .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
          .map((s) => (
            <div className="plan-line" key={s.id}>
              <div>
                <b>{s.title}</b>
                <small>
                  {s.day ? t('Hari ', 'Day ') + s.day + ' · ' : ''}
                  {categoryName(s.category, en)}
                </small>
                <small>
                  {t('Estimasi ', 'Estimate ')}
                  {money(s.cost)}
                  {s.actual !== undefined ? ' · ' + t('Aktual ', 'Actual ') + money(s.actual) : ''}
                </small>
              </div>
              <button
                disabled={editing}
                aria-label={t('Edit biaya ', 'Edit cost ') + s.title}
                onClick={() => edit(s)}
              >
                <Pencil />
              </button>
            </div>
          ))}
      </section>
    </div>
  );
}
