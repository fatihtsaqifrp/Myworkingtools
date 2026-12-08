export const PROFESSION_OPTIONS = ['teacher', 'student', 'health', 'business-it', 'admin-hr', 'finance-sme', 'creator', 'engineer', 'other'];
const isToolId = (id, validIds) => validIds.includes(id);

export function readToolIds(raw, validIds, limit = Infinity) {
  try {
    const parsed = JSON.parse(raw ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((id) => typeof id === 'string' && isToolId(id, validIds)))].slice(0, limit);
  } catch { return []; }
}

export function rankToolMatch(title, description, group, query) {
  const terms = `${title} ${description} ${group}`.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  let score = 0;
  for (const word of words) {
    const exact = terms.indexOf(word);
    const prefix = terms.findIndex((term) => term.startsWith(word));
    const partial = terms.findIndex((term) => term.includes(word));
    if (exact >= 0) score += 4;
    else if (prefix >= 0) score += 3;
    else if (partial >= 0) score += 1;
    else return 0;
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
