import { createContext, useContext, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ADDRESS_FIELDS, MODES, type AddressField } from '../../../utils/smart-mailing/model';

export const MailingLanguage = createContext(false);
export function useMailingText() {
  const en = useContext(MailingLanguage);
  return { en, t: (id: string, english: string) => en ? english : id };
}
export function useDebounced(value: string, delay = 160) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`smail-field ${className ?? ''}`}><span>{label}</span>{children}</label>;
}
export function Button({ children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={`smail-button ${className}`}>{children}</button>;
}
export function NumberField({ label, value, onChange, min = 0, max = 1500, step = 0.1 }: {
  label: string; value: number; onChange: (value: number) => void; min?: number; max?: number; step?: number;
}) {
  return <Field label={label}><input type="number" min={min} max={max} step={step} value={value} onChange={(event) => {
    if (event.currentTarget.value === '') return;
    const next = event.currentTarget.valueAsNumber;
    if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, step === 1 ? Math.round(next) : next)));
  }}/></Field>;
}
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <label className="smail-toggle"><input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)}/>{label}</label>;
}
const englishFields = [
  'Company name', 'Alias', 'Branch', 'Business unit', 'Department', 'Contact person', 'Attention',
  'Street address', 'Building / floor', 'City', 'District', 'Province / state', 'Postal code', 'Country', 'Phone', 'Email', 'Notes', 'Category', 'Tags',
];
const indonesianFields = [
  'Nama perusahaan', 'Alias', 'Cabang', 'Unit bisnis', 'Departemen', 'Nama PIC', 'Attention / UP',
  'Alamat jalan', 'Gedung / lantai', 'Kota', 'Kabupaten', 'Provinsi', 'Kode pos', 'Negara', 'Telepon', 'Email', 'Catatan', 'Kategori', 'Tag',
];
export const fieldName = (field: AddressField, en: boolean) => (en ? englishFields : indonesianFields)[ADDRESS_FIELDS.indexOf(field)];
const englishModes = ['Paired', 'Recipient only', 'Sender only', 'Independent quantities', 'Duplex', 'Separate batches', 'Grouped'];
const indonesianModes = ['Berpasangan', 'Penerima saja', 'Pengirim saja', 'Jumlah independen', 'Dua sisi', 'Batch terpisah', 'Dikelompokkan'];
export const modes = (en: boolean) => MODES.map((mode, index) => ({ mode, label: (en ? englishModes : indonesianModes)[index] }));
export type Update = (operation: (state: import('../../../utils/smart-mailing/model').MailingState) => import('../../../utils/smart-mailing/model').MailingState) => boolean;
export type ReportError = (message: string) => void;

export function issueText(issue: string, en: boolean) {
  if (issue.startsWith('font:')) return (en ? 'PDF font fallback ' : 'Font pengganti PDF ') + issue.slice(5);
  const [code, sequence, kind] = issue.split(':');
  const role = kind === 'recipient' ? en ? 'recipient' : 'penerima' : kind === 'sender' ? en ? 'sender' : 'pengirim' : kind;
  if (code === 'overflow') return en ? `Mailing ${sequence}, ${role}: text exceeds the box. Resize it or reduce the font size.` : `Surat ${sequence}, ${role}: teks melebihi kotak. Perbesar kotak atau kecilkan font.`;
  if (code === 'glyph') return en ? `Mailing ${sequence}, ${role}: select or upload a font that supports every character.` : `Surat ${sequence}, ${role}: pilih atau unggah font yang mendukung semua karakter.`;
  const labels: Record<string, [string, string]> = {
    'grid-does-not-fit': ['Grid tidak muat pada kertas. Sesuaikan margin, ukuran slot, orientasi, atau template.', 'The grid does not fit on the paper. Adjust margins, slot size, orientation, or the template.'],
    'invalid-start': ['Posisi awal berada di luar grid.', 'The starting position is outside the grid.'],
    'missing-label': ['Template tidak memiliki kotak yang diperlukan untuk mode ini.', 'The template lacks a required box for this mode.'],
    'missing-address': ['Pilih alamat yang diperlukan untuk setiap surat.', 'Choose the required addresses for each mailing.'],
    'batch-limit': ['Maksimum 5.000 surat per batch.', 'A batch can contain up to 5,000 mailings.'],
    'outside-slot': ['Elemen melewati batas slot. Sesuaikan ukuran atau posisi di editor.', 'An element extends beyond its slot. Adjust its size or position in the designer.'],
    'outside-paper': ['Elemen melewati area cetak. Periksa margin atau offset printer.', 'An element extends beyond the printable area. Check margins or printer offsets.'],
    overlap: ['Ada elemen yang saling tumpang tindih.', 'Some elements overlap.'],
    'invalid-page-selection': ['Rentang halaman tidak valid.', 'Enter a valid page range.'],
    'missing-font': ['Font template belum tersedia. Pulihkan font dari Backup Lokal atau unggah dan pilih kembali.', 'A template font is missing. Restore it from Local Backup or upload and select it again.'],
    'noto-regular': ['Noto Sans bawaan menggunakan varian regular. Unggah varian lain untuk mendapatkan gaya yang tepat.', 'Built-in Noto Sans uses the regular face. Upload another face to use its exact style.'],
    'custom-font-style': ['Font unggahan memakai gaya dari file. Unggah varian bold atau italic secara terpisah.', 'Uploaded fonts use the style in the file. Upload bold or italic variants separately.'],
    'missing-logo': ['Pilih file logo untuk elemen logo.', 'Choose an image for the logo element.'],
    'invalid-logo': ['Logo tidak dapat dibaca.', 'The logo could not be decoded.'],
    'popup-blocked': ['Izinkan tab baru agar PDF dapat dibuka untuk dicetak.', 'Allow a new tab to open the PDF for printing.'],
  };
  return labels[code]?.[en ? 1 : 0] ?? issue;
}
