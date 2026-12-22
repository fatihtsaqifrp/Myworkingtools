import catalog from '../../Auto-ilogbook/ilogbook-auto/config/icd10-master.json' with { type: 'json' };

export const diagnoses = catalog.diagnoses;
export const diagnosisFields = ['diagnosis', 'diagnosis_banding'] as const;
const normalize = (label: string) => label.trim().replace(/\s+/g, ' ').toLowerCase();
const index = (labels: string[]) => new Map(labels.map((label) => [normalize(label), label]));
const master = { diagnosis: index(diagnoses), diagnosis_banding: index(catalog.diagnosisBanding) };

// Keep rejected candidates separate from the editable row until explicitly reviewed.
export function checkLabels(input: Record<string, string>) {
  const row = { ...input };
  const rejected: string[] = [];
  for (const field of diagnosisFields) {
    if (!(field in row)) continue;
    const accepted = new Set<string>();
    for (const label of row[field]
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)) {
      const exact = master[field].get(normalize(label));
      if (exact) accepted.add(exact);
      else rejected.push(field + ' · ' + label);
    }
    row[field] = [...accepted].join(' ; ');
  }
  return { row, rejected };
}

export function requireMaster(input: Record<string, string>, location: string) {
  const { row, rejected } = checkLabels(input);
  if (rejected.length)
    throw Error(location + ' · Di luar MASTER_ICD10 — ' + rejected.join(' / ') + '. Perbaiki label sebelum melanjutkan.');
  return row;
}
