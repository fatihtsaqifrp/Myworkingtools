export const PROFESSION_OPTIONS = ['teacher', 'student', 'health', 'business-it', 'admin-hr', 'finance-sme', 'creator', 'engineer', 'other'];
const isToolId = (id, validIds) => validIds.includes(id);

export function readToolIds(raw, validIds, limit = Infinity) {
  try {
    const parsed = JSON.parse(raw ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((id) => typeof id === 'string' && isToolId(id, validIds)))].slice(0, limit);
  } catch { return []; }
}

export function normalizeToolQuery(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\b(?:itenerary|itenerari)\b/g, 'itinerary');
}

function rankWord(terms, word) {
  if (terms.includes(word)) return 4;
  if (terms.some((term) => term.startsWith(word))) return 3;
  return terms.some((term) => term.includes(word)) ? 1 : 0;
}

export function rankToolMatch(title, description, group, query) {
  const phrase = normalizeToolQuery(query);
  if (!phrase) return query.trim() ? 0 : 1;
  const titleText = normalizeToolQuery(title);
  const titles = titleText.split(' ');
  const details = normalizeToolQuery(`${description} ${group}`).split(' ');
  const words = phrase.split(' ');
  let score = words.length > 1 && ` ${titleText} `.includes(` ${phrase} `) ? 8 : 0;
  for (const word of words) {
    const titleScore = rankWord(titles, word);
    const detailScore = rankWord(details, word);
    if (!titleScore && !detailScore) return 0;
    score += Math.max(2 * titleScore, detailScore);
  }
  return score;
}

export function toolMatchesProfession(tool, profession) {
  const groups = {
    teacher: ['Pendidikan', 'Dokumen', 'Office Suite', 'Lainnya'], student: ['Pendidikan', 'Dokumen', 'Office Suite', 'Engineering', 'Lainnya'],
    health: ['Kesehatan', 'Dokumen', 'Lainnya'], 'business-it': ['Engineering', 'Dokumen', 'Office Suite'],
    'admin-hr': ['Dokumen', 'Office Suite', 'Keuangan'], 'finance-sme': ['Keuangan', 'Dokumen'],
    creator: ['Gambar', 'Media', 'Dokumen'], engineer: ['Engineering', 'Dokumen'], other: [],
  };
  return groups[profession]?.includes(tool.group) ?? false;
}
