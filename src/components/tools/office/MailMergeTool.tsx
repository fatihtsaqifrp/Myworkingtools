import { useState } from 'react';
import { OfficeToolFrame } from './OfficeToolFrame';
import { useOfficeWorker } from './useOfficeWorker';
import { useLanguage } from '../../../i18n/LanguageContext';
import { Document, Packer, Paragraph, TextRun } from 'docx';

export function MailMergeTool() {
  const { language } = useLanguage();
  const [template, setTemplate] = useState<File | null>(null);
  const [dataFile, setDataFile] = useState<File | null>(null);
  const [filenameColumn, setFilenameColumn] = useState('');
  const { status, run, stop } = useOfficeWorker();

  const inspectColumns = () => {
    if (!template || !dataFile) return;
    run(
      () => new Worker(new URL('../../../workers/mail-merge.worker.ts', import.meta.url), { type: 'module' }),
      { type: 'inspect', template, dataFile, filenameColumn: '' }
    );
  };

  const merge = () => {
    if (!template || !dataFile) return;
    run(
      () => new Worker(new URL('../../../workers/mail-merge.worker.ts', import.meta.url), { type: 'module' }),
      { type: 'merge', template, dataFile, filenameColumn }
    );
  };

  const loadExample = async () => {
    const document = new Document({ sections: [{ children: [new Paragraph({ children: [new TextRun('Hello {Name} from {Department}!')] })] }] });
    const [templateExample, dataExample] = await Promise.all([
      Packer.toBlob(document).then((blob) => new File([blob], 'contoh-template.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })),
      Promise.resolve(new File(['Name,Department\nAyu,Design\nRaka,Engineering\n'], 'contoh-data.csv', { type: 'text/csv' })),
    ]);
    setTemplate(templateExample);
    setDataFile(dataExample);
    setFilenameColumn('');
  };

  return (
    <OfficeToolFrame
      title="Mail Merge DOCX"
      description="Isi template Word dengan kolom dari Excel/CSV dan kemas dokumen personalisasi ke satu ZIP."
      actionLabel="Buat dokumen dan unduh ZIP"
      status={status}
      onSubmit={merge}
      onCancel={stop}
    >
      <div className="space-y-1 text-xs text-gray-600">
        <p>{language === 'id' ? <>Cara pakai: 1. Pilih template Word dan file CSV/Excel, atau coba contoh. 2. Tulis tag <code>{'{NamaKolom}'}</code> di Word persis seperti judul kolom data. 3. Buat dokumen, lalu unduh ZIP.</> : <>How to use: 1. Choose a Word template and CSV/Excel file, or try the example. 2. Add <code>{'{ColumnName}'}</code> tags in Word that exactly match data column headers. 3. Create the documents and download the ZIP.</>}</p>
        <p>{language === 'id' ? <>Contoh berisi template dengan tag <code>{'{Name}'}</code> dan <code>{'{Department}'}</code>, serta dua baris data sintetis. File diproses lokal di browser.</> : <>The example template uses <code>{'{Name}'}</code> and <code>{'{Department}'}</code> tags with two synthetic data rows. Files are processed locally in your browser.</>}</p>
        <button type="button" onClick={() => void loadExample()} className="font-semibold text-blue-700 underline">{language === 'id' ? 'Coba dengan contoh' : 'Try an example'}</button>
      </div>
      <label className="block space-y-2 text-sm font-medium text-gray-700">
        Template Word (.docx)
        <input required={!template} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => setTemplate(event.target.files?.[0] ?? null)} className="block w-full rounded-xl border border-gray-200 p-3 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700" />
        <span className="text-xs font-normal text-gray-400">
          Gunakan tag seperti <code>{'{Nama}'}</code> atau <code>{'{Divisi}'}</code> di template.
        </span>
      </label>

      <label className="block space-y-2 text-sm font-medium text-gray-700">
        Data Excel/CSV
        <input required={!dataFile} type="file" accept=".csv,.xlsx,.xls,text/csv" onChange={(event) => {
          setDataFile(event.target.files?.[0] ?? null);
          setFilenameColumn('');
        }} className="block w-full rounded-xl border border-gray-200 p-3 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700" />
      </label>

      <div className="space-y-2">
        <button type="button" disabled={!template || !dataFile || status.busy} onClick={inspectColumns} className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 disabled:opacity-50">
          Baca kolom data
        </button>
        {status.columns.length > 0 && (
          <label className="block space-y-1.5 text-xs font-semibold text-gray-600">
            Kolom nama file (opsional)
            <select value={filenameColumn} onChange={(event) => setFilenameColumn(event.target.value)} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800">
              <option value="">Nama otomatis: dokumen_001, 002, ...</option>
              {status.columns.map((column) => <option key={column} value={column}>{column}</option>)}
            </select>
          </label>
        )}
      </div>
    </OfficeToolFrame>
  );
}
