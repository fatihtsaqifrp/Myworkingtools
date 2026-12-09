import { addressName, normalize, type Address } from './model.ts';

function distance(one: string, two: string) {
  let row = Array.from({ length: two.length + 1 }, (_, i) => i);
  for (let a = 1; a <= one.length; a++) {
    const next = [a];
    for (let b = 1; b <= two.length; b++) {
      next[b] = Math.min(row[b] + 1, next[b - 1] + 1, row[b - 1] + Number(one[a - 1] !== two[b - 1]));
    }
    row = next;
  }
  return row[two.length];
}

export function indexAddresses(addresses: Address[]) {
  return addresses.map((address) => {
    const name = normalize(addressName(address));
    const acronym = name.split(' ').filter((part) => !['pt', 'cv', 'tbk', 'persero'].includes(part)).map((part) => part[0]).join('');
    const text = normalize([...Object.values(address.fields), acronym].join(' '));
    return { address, name, text, words: [...new Set(text.split(' '))] };
  });
}

export function searchAddresses(index: ReturnType<typeof indexAddresses>, query: string) {
  const text = normalize(query).slice(0, 200);
  const words = text ? text.split(' ') : [];
  return index.flatMap((item) => {
    let score = text && item.name.includes(text) ? 5 : 0;
    for (const word of words) {
      if (item.text.includes(word)) { score += 3; continue; }
      const tolerance = word.length >= 7 ? 2 : word.length >= 4 ? 1 : 0;
      if (!tolerance || !item.words.some((entry) => Math.abs(entry.length - word.length) <= tolerance && distance(entry, word) <= tolerance)) return [];
      score++;
    }
    return [{ address: item.address, score }];
  }).sort((a, b) => b.score - a.score || Number(b.address.favorite) - Number(a.address.favorite)
    || String(b.address.lastUsedAt ?? '').localeCompare(String(a.address.lastUsedAt ?? ''))
    || addressName(a.address).localeCompare(addressName(b.address))).map(({ address }) => address);
}
