import { useState } from 'react';
import { OfficeToolFrame } from './OfficeToolFrame';
import { useOfficeWorker } from './useOfficeWorker';
import { useLanguage } from '../../../i18n/LanguageContext';

export function SpreadsheetTool() {
  const { language } = useLanguage();
  const [files, setFiles] = useState<File[]>([]);
  const [deduplicateColumn, setDeduplicateColumn] = useState('');
  const [outputFormat, setOutputFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [capitalization, setCapitalization] = useState<'keep' | 'lower' | 'title'>('keep');
  const { status, run, stop } = useOfficeWorker();

  const inspectColumns = () => {
    if (!files.length) return;
    run(
      () => new Worker(new URL('../../../workers/table-merge.worker.ts', import.meta.url), { type: 'module' }),
      { type: 'inspect', files, outputFormat, deduplicateColumn: '', capitalization }
    );
  };

  const mergeFiles = () => {
    if (!files.length) return;
    run(
      () => new Worker(new URL('../../../workers/table-merge.worker.ts', import.meta.url), { type: 'module' }),
      { type: 'merge', files, outputFormat, deduplicateColumn, capitalization }
    );
  };

  const loadExample = () => {
    const first = new File(['Nama,Divisi\n  siti aminah  ,Penjualan\nBudi Santoso,Operasional\n'], 'contoh-1.csv', { type: 'text/csv' });
    const second = new File(['Nama,Divisi\nSiti Aminah,Penjualan\nDewi Putri,Keuangan\n'], 'contoh-2.csv', { type: 'text/csv' });
    setFiles([first, second]);
    setDeduplicateColumn('');
    setCapitalization('title');
    setOutputFormat('xlsx');
  };

  return (
    <OfficeToolFrame
      title="Excel & CSV Merger"
      description="Gabungkan file CSV/XLS/XLSX, rapikan spasi dan kapitalisasi, hapus baris duplikat, lalu unduh file master."
      actionLabel="Gabungkan dan unduh"
      status={status}
      onSubmit={mergeFiles}
      onCancel={stop}
    >
      <div className="space-y-1 text-xs text-gray-600">
        <p>{language === 'id' ? 'Cara pakai: 1. Pilih beberapa file atau coba contoh. 2. Pilih format, lalu opsional baca kolom untuk menghapus duplikat. 3. Gabungkan dan unduh file master.' : 'How to use: 1. Choose multiple files or try the example. 2. Choose a format, then optionally inspect columns to remove duplicates. 3. Merge and download the master file.'}</p>
        <p>{language === 'id' ? 'Contoh berisi 2 file CSV dengan satu nama duplikat. Data diproses lokal di browser.' : 'The example contains 2 CSV files with one duplicate name. Data is processed locally in your browser.'}</p>
        <button type="button" onClick={loadExample} className="font-semibold text-blue-700 underline">{language === 'id' ? 'Coba dengan contoh' : 'Try an example'}</button>
      </div>
      <label className="block space-y-2 text-sm font-medium text-gray-700">
        Pilih file data
        <input
          required={!files.length}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          multiple
          onChange={(event) => {
            setFiles(Array.from(event.target.files ?? []));
            setDeduplicateColumn('');
          }}
          className="block w-full rounded-xl border border-gray-200 p-3 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700"
        />
        <span className="text-xs font-normal text-gray-400">
          {files.length ? `${files.length} file dipilih` : 'Pilih satu atau beberapa file CSV/XLS/XLSX.'}
        </span>
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5 text-xs font-semibold text-gray-600">
          Format hasil
          <select value={outputFormat} onChange={(event) => setOutputFormat(event.target.value as 'xlsx' | 'csv')} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800">
            <option value="xlsx">Excel (.xlsx)</option>
            <option value="csv">CSV (.csv)</option>
          </select>
        </label>
        <label className="space-y-1.5 text-xs font-semibold text-gray-600">
          Rapikan kapitalisasi
          <select value={capitalization} onChange={(event) => setCapitalization(event.target.value as typeof capitalization)} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800">
            <option value="keep">Pertahankan</option>
            <option value="title">Awal Kata Kapital</option>
            <option value="lower">Huruf kecil</option>
          </select>
        </label>
      </div>

      <div className="space-y-2">
        <button type="button" disabled={!files.length || status.busy} onClick={inspectColumns} className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 disabled:opacity-50">
          Baca kolom untuk deduplikasi
        </button>
        {status.columns.length > 0 && (
          <label className="block space-y-1.5 text-xs font-semibold text-gray-600">
            Hapus duplikat berdasarkan kolom
            <select value={deduplicateColumn} onChange={(event) => setDeduplicateColumn(event.target.value)} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800">
              <option value="">Jangan hapus duplikat</option>
              {status.columns.map((column) => <option key={column} value={column}>{column}</option>)}
            </select>
          </label>
        )}
      </div>
    </OfficeToolFrame>
  );
}
