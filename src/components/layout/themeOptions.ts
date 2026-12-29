import type { SeasonalTheme } from './SeasonalEffects';

export const THEME_OPTIONS: { id: SeasonalTheme; label: string; note: string }[] = [
  { id: 'default', label: 'Default', note: 'Tema standar' },
  { id: 'mothers-day', label: 'Hari Ibu', note: 'Cinta dalam Hal-Hal Kecil' },
  { id: 'christmas', label: 'Natal', note: 'Salju, pinus, dan cahaya hangat' },
  { id: 'newyear', label: 'Tahun Baru', note: 'Midnight blue dan kilau emas' },
  { id: 'islamic', label: 'Hari besar Islam', note: 'Hijau zamrud dan bulan sabit' },
  { id: 'ramadan', label: 'Awal Puasa Ramadan', note: 'Zamrud, emas, lentera, dan bulan sabit' },
  { id: 'imlek', label: 'Imlek', note: 'Merah keberuntungan dan emas' },
  { id: 'nyepi', label: 'Nyepi', note: 'Biru senja dan suasana hening' },
  { id: 'eid', label: 'Idulfitri & Iduladha', note: 'Hijau mint dan aksen emas' },
  { id: 'christian', label: 'Paskah & hari raya Kristiani', note: 'Biru langit dan ivory' },
  { id: 'labour', label: 'Hari Buruh', note: 'Merah bata dan charcoal' },
  { id: 'buddhist', label: 'Waisak', note: 'Saffron, ivory, dan cahaya lembut' },
  { id: 'national', label: 'Hari nasional Indonesia', note: 'Merah putih yang bersih' },
];
export const THEME_IDS = THEME_OPTIONS.map(({ id }) => id);
export const THEME_OPTIONS_EN: Record<SeasonalTheme, { label: string; note: string }> = {
  'mothers-day': { label: 'Mother’s Day', note: 'Love in the Little Things' },
  default: { label: 'Default', note: 'Standard theme' }, christmas: { label: 'Christmas', note: 'Snow, evergreens, and warm lights' }, newyear: { label: 'New Year', note: 'Midnight blue and golden sparkle' },
  islamic: { label: 'Islamic holidays', note: 'Emerald green and crescent moon' }, ramadan: { label: 'Ramadan begins', note: 'Emerald, gold, lanterns, and crescent moon' }, imlek: { label: 'Lunar New Year', note: 'Lucky red and gold' },
  nyepi: { label: 'Nyepi', note: 'Twilight blue and quiet atmosphere' }, eid: { label: 'Eid al-Fitr and Eid al-Adha', note: 'Mint green and gold accents' }, christian: { label: 'Christian holidays', note: 'Sky blue and ivory' },
  labour: { label: 'International Workers’ Day', note: 'Brick red and charcoal' }, buddhist: { label: 'Vesak', note: 'Saffron, ivory, and soft light' }, national: { label: 'Indonesian national days', note: 'Red and white' },
};
