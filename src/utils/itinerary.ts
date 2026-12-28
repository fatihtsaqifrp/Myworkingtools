export function newId() {
  return crypto.getRandomValues(new Uint32Array(4)).join('-');
}

export type Stop = {
  id: string;
  day: number;
  start: string;
  end: string;
  title: string;
  place: string;
  cost: number;
  note: string;
};
export type Trip = {
  id: string;
  title: string;
  date: string;
  days: number;
  budget: number;
  stops: Stop[];
};

export function schedule(stops: Stop[], day: number) {
  const items = stops.filter((s) => s.day === day).sort((a, b) => a.start.localeCompare(b.start));
  const clashes = new Set<string>();
  let latest: Stop | undefined;
  for (const item of items) {
    if (latest && item.start < latest.end) {
      clashes.add(item.id);
      clashes.add(latest.id);
    }
    if (!latest || item.end > latest.end) latest = item;
  }
  return { items, clashes };
}

export function dateAt(date: string, day: number) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + day - 1);
  return value;
}

export const total = (items: Stop[]) => items.reduce((sum, s) => sum + s.cost, 0);

export function example(date: string, english: boolean): Trip {
  return {
    id: newId(),
    title: english ? 'Explore Yogyakarta' : 'Jelajah Yogyakarta',
    date,
    days: 2,
    budget: 500000,
    stops: [
      {
        day: 1,
        start: '08:00',
        end: '09:00',
        title: english ? 'Breakfast' : 'Sarapan gudeg',
        place: 'Gudeg Yu Djum Wijilan',
        cost: 40000,
      },
      {
        day: 1,
        start: '09:30',
        end: '11:00',
        title: english ? 'Palace tour' : 'Tur keraton',
        place: 'Keraton Yogyakarta',
        cost: 30000,
      },
      {
        day: 1,
        start: '15:00',
        end: '17:00',
        title: english ? 'City walk' : 'Jalan sore',
        place: 'Jalan Malioboro, Yogyakarta',
        cost: 75000,
      },
      {
        day: 2,
        start: '08:30',
        end: '11:30',
        title: english ? 'Temple visit' : 'Wisata candi',
        place: 'Candi Prambanan',
        cost: 100000,
      },
    ].map((s) => ({ ...s, id: newId(), note: '' })),
  };
}
