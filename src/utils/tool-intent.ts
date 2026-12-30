import type { ClinicalModule } from '../components/tools/ClinicalCalculatorTool';
import type { FinanceSection } from '../components/tools/FinanceTool';
import type { SuiteTab } from '../components/tools/OfficeSuiteTool';
import { normalizeToolQuery } from './dashboard-preferences.mjs';

export type ToolIntent =
  | { toolId: 'finance-personal' | 'finance-business'; section: FinanceSection }
  | { toolId: 'office-suite'; tab: SuiteTab }
  | { toolId: 'clinical-calculator'; module: ClinicalModule };

const financeSections = new Map<string, FinanceSection>([
  ['tambah transaksi', 'transactions'], ['input transaksi', 'transactions'],
  ['impor transaksi csv', 'csv-import'], ['import transactions csv', 'csv-import'],
  ['unduh laporan pdf', 'reports'], ['ekspor laporan pdf', 'reports'], ['download pdf report', 'reports'],
  ['catat transaksi', 'transactions'], ['transaksi', 'transactions'], ['jurnal', 'transactions'], ['add transaction', 'transactions'], ['transactions', 'transactions'],
  ['impor csv', 'csv-import'], ['import csv', 'csv-import'], ['csv import', 'csv-import'],
  ['rekening', 'accounts'], ['akun', 'accounts'], ['accounts', 'accounts'],
  ['laporan', 'reports'], ['laporan pdf', 'reports'], ['ekspor laporan', 'reports'], ['reports', 'reports'], ['pdf report', 'reports'],
]);

const officeTabs = new Map<string, SuiteTab>([
  ['buat dokumen', 'docs'], ['create document', 'docs'], ['office docs', 'docs'],
  ['buat spreadsheet', 'sheets'], ['buat tabel', 'sheets'], ['create spreadsheet', 'sheets'], ['office sheets', 'sheets'],
  ['buat presentasi', 'slides'], ['create presentation', 'slides'], ['office slides', 'slides'],
]);

const clinicalModules = new Map<string, ClinicalModule>([
  ['siklus ovulasi', 'cycle'], ['ovulation calculator', 'cycle'],
  ['hpl', 'pregnancy'], ['kehamilan hpl', 'pregnancy'], ['due date calculator', 'pregnancy'],
  ['dosis', 'dose'], ['dosis obat', 'dose'], ['dose calculator', 'dose'],
  ['infus', 'infusion'], ['tetesan infus', 'infusion'], ['infusion rate', 'infusion'],
  ['imt', 'bmi'], ['imt dewasa', 'bmi'], ['bmi', 'bmi'], ['bmi calculator', 'bmi'],
  ['gcs', 'gcs'], ['skor gcs', 'gcs'], ['glasgow coma scale', 'gcs'],
  ['cockcroft gault', 'renal'], ['kreatinin clearance', 'renal'], ['creatinine clearance', 'renal'],
  ['egfr', 'egfr'], ['qsofa', 'qsofa'], ['news2', 'news2'], ['apgar', 'apgar'],
]);

export function resolveToolIntent(query: string): ToolIntent | undefined {
  const phrase = normalizeToolQuery(query);
  const qualifiers = /\b(?:keuangan|finance|perusahaan|usaha|bisnis|business|company|pribadi|personal)\b/g;
  const action = phrase.replace(qualifiers, '').replace(/ +/g, ' ').trim();
  const section = financeSections.get(action);
  if (section && action !== phrase) {
    const business = /\b(?:perusahaan|usaha|bisnis|business|company)\b/.test(phrase);
    const personal = /\b(?:pribadi|personal)\b/.test(phrase);
    if (business && personal) return;
    return { toolId: business ? 'finance-business' : 'finance-personal', section };
  }

  const tab = officeTabs.get(phrase);
  if (tab) return { toolId: 'office-suite', tab };

  const module = clinicalModules.get(phrase.replace(/^kalkulator /, ''));
  if (module) return { toolId: 'clinical-calculator', module };
}
