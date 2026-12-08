import { useState } from 'react';
import labData from '../../data/lab-units.json';
import { convertLabValue } from '../../utils/lab-units.mjs';
import { useLanguage } from '../../i18n/LanguageContext';

type Analyte = typeof labData.analytes[number];
const field = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';

export function LabUnitConverter() {
  const { language } = useLanguage();
  const en = language === 'en';
  const [selected, setSelected] = useState(labData.analytes[0].id);
  const [value, setValue] = useState('100');
  const analyte = labData.analytes.find((item) => item.id === selected) as Analyte;
  const [from, setFrom] = useState(analyte.units[0].id);
  const [to, setTo] = useState(analyte.units[1].id);
  const number = Number(value);
  let result: number | null = null;
  let error = '';
  if (value.trim() === '' || !Number.isFinite(number) || number < 0 || number > 1_000_000) error = en ? 'Enter a value from 0 to 1,000,000.' : 'Masukkan nilai dari 0 sampai 1.000.000.';
  else { try { result = convertLabValue(number, analyte, from, to); } catch { error = en ? 'The selected units are not valid.' : 'Satuan yang dipilih tidak valid.'; } }

  const chooseAnalyte = (id: string) => {
    const next = labData.analytes.find((item) => item.id === id)!;
    setSelected(id); setFrom(next.units[0].id); setTo(next.units[1].id);
    setValue(id === 'glucose' ? '100' : id === 'creatinine' ? '1' : id === 'cholesterol' ? '200' : id === 'hemoglobin' ? '14' : '6.5');
  };
  const copy = async () => { if (result === null) return; try { await navigator.clipboard.writeText(`${new Intl.NumberFormat(en ? 'en-US' : 'id-ID', { maximumFractionDigits: 6 }).format(result)} ${analyte.units.find((unit) => unit.id === to)?.label}`); } catch { /* clipboard may be unavailable outside secure contexts */ } };
  const formatted = result === null ? '—' : new Intl.NumberFormat(en ? 'en-US' : 'id-ID', { maximumFractionDigits: 6 }).format(result);

  return <section className="mx-auto max-w-4xl space-y-5">
    <header className="rounded-2xl bg-gradient-to-r from-slate-900 to-blue-900 p-6 text-white"><h1 className="text-2xl font-bold">{en ? 'Lab Unit Converter' : 'Konversi Satuan Laboratorium'}</h1><p className="mt-2 text-sm text-blue-100">{en ? 'Convert common laboratory units locally. No patient data is saved or uploaded.' : 'Ubah satuan hasil laboratorium langsung di perangkat. Nilai pasien tidak disimpan atau dikirim.'}</p></header>
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <label className="block text-sm font-medium text-slate-700">{en ? 'Analyte' : 'Analit'}<select className={field} value={selected} onChange={(event) => chooseAnalyte(event.target.value)}>{labData.analytes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <button type="button" onClick={() => chooseAnalyte(selected)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{en ? 'Try the reference example' : 'Coba dengan angka contoh'}</button>
      <div className="grid gap-3 sm:grid-cols-3"><label className="block text-sm font-medium text-slate-700">{en ? 'Value' : 'Nilai'}<input className={field} type="number" min="0" max="1000000" value={value} onChange={(event) => setValue(event.target.value)}/></label>
        <label className="block text-sm font-medium text-slate-700">{en ? 'From' : 'Dari'}<select className={field} value={from} onChange={(event) => setFrom(event.target.value)}>{analyte.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></label>
        <label className="block text-sm font-medium text-slate-700">{en ? 'To' : 'Ke'}<select className={field} value={to} onChange={(event) => setTo(event.target.value)}>{analyte.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></label></div>
      {error ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : <div role="status" className="rounded-xl bg-blue-50 p-4"><p className="text-xs text-slate-600">{en ? 'Converted value' : 'Hasil konversi'}</p><p className="mt-1 text-2xl font-bold text-slate-900">{formatted} {analyte.units.find((unit) => unit.id === to)?.label}</p><button type="button" onClick={() => void copy()} className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700">{en ? 'Copy result' : 'Salin hasil'}</button></div>}
      <details className="rounded-lg border border-slate-200 p-3 text-sm"><summary className="cursor-pointer font-medium">{en ? 'Formula and sources' : 'Rumus dan sumber'}</summary><p className="mt-2 text-slate-600">{selected === 'hba1c' ? 'IFCC (mmol/mol) = (NGSP (%) − 2.15) × 10.929; NGSP = IFCC ÷ 10.929 + 2.15.' : en ? 'Converted value = input × source unit factor ÷ target unit factor.' : 'Hasil = nilai input × faktor satuan asal ÷ faktor satuan tujuan.'}</p><ul className="mt-2 list-disc pl-5 text-xs text-slate-500">{analyte.units.map((unit) => <li key={unit.id}><a href={unit.source} target="_blank" rel="noreferrer" className="underline">{unit.label}: {unit.source}</a></li>)}</ul></details>
      <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">{en ? 'Unit conversion only. This is not a diagnostic tool. Reference ranges vary; verify results with an accredited laboratory or official source.' : 'Ini hanya konversi satuan, bukan alat diagnosis. Rentang rujukan berbeda antar laboratorium; verifikasi hasil ke laboratorium atau sumber resmi.'}</p>
    </section>
  </section>;
}
