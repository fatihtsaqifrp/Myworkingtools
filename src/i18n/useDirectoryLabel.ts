import { groupCatalogEN } from './catalog.en';
import { useLanguage } from './LanguageContext';

export function useDirectoryLabel(group: string | null, search: string) {
  const { language, t } = useLanguage();
  const en = language === 'en';
  if (search.trim()) return en ? 'Search results' : 'Hasil pencarian';
  if (!group) return en ? 'Categories' : 'Kategori';
  if (group === 'all') return en ? 'All tools' : 'Semua alat';
  if (group === 'favorites') return t.favorites;
  if (group === 'recent') return en ? 'Recent' : 'Terakhir';
  return en ? groupCatalogEN[group]?.name ?? group : group;
}
