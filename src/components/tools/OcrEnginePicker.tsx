import { useLanguage } from '../../i18n/LanguageContext';

export function OcrEnginePicker({ local, onChange, disabled }: {
  local: boolean;
  onChange: (local: boolean) => void;
  disabled?: boolean;
}) {
  const id = useLanguage().language === 'id';
  return (
    <div className="space-y-2 text-xs text-gray-700">
      <label className="block font-semibold">
        {id ? 'Mesin OCR' : 'OCR engine'}
        <select disabled={disabled} className="mt-1.5 block w-full rounded-lg border border-gray-200 bg-white p-2.5 text-sm"
          value={local ? 'paddle' : 'space'} onChange={event => onChange(event.target.value === 'paddle')}>
          <option value="paddle">PaddleOCR · {id ? 'Lokal di perangkat' : 'On this device'}</option>
          <option value="space">OCR.space · Cloud</option>
        </select>
      </label>
      {local && <p className="leading-relaxed text-emerald-800">{id
        ? 'File tetap di perangkat. Model untuk teks Latin dan komponen OCR (±47 MiB sebelum kompresi) diunduh saat pertama digunakan. Jika gagal, kamu bisa memilih OCR.space secara manual.'
        : 'Files stay on your device. The Latin text model and OCR components (about 47 MiB uncompressed) download on first use. You can switch to OCR.space manually if needed.'}</p>}
    </div>
  );
}
