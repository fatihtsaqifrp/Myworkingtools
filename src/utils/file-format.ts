import type { ToolId } from '../types';

interface ToolFileFormat {
  label: string;
  color: string;
}

const TOOL_FILE_FORMATS: Record<ToolId, ToolFileFormat> = {
  merge: { label: 'PDF', color: 'pdf' },
  split: { label: 'ZIP', color: 'zip' },
  organize: { label: 'PDF', color: 'pdf' },
  crop: { label: 'PDF', color: 'pdf' },
  sign: { label: 'PDF', color: 'pdf' },
  compress: { label: 'PDF', color: 'pdf' },
  img2pdf: { label: 'PDF', color: 'pdf' },
  pdf2img: { label: 'ZIP', color: 'zip' },
  watermark: { label: 'PDF', color: 'pdf' },
  protect: { label: 'PDF', color: 'pdf' },
  ocr: { label: 'TXT', color: 'text' },
  spreadsheet: { label: 'XLSX / CSV', color: 'spreadsheet' },
  'image-optimizer': { label: 'JPG / PNG / WEBP', color: 'image' },
  'code-generator': { label: 'PDF', color: 'pdf' },
  'mail-merge': { label: 'DOCX / ZIP', color: 'document' },
  media: { label: 'MP4 / MP3', color: 'media' },
  'background-remover': { label: 'PNG', color: 'image' },
  'bulk-ocr': { label: 'TXT', color: 'text' },
  calculator: { label: 'CALC', color: 'text' },
  games: { label: 'PLAY', color: 'media' },
  photobox: { label: 'JPG', color: 'image' },
  'link-shortener': { label: 'LINK', color: 'text' },
  'convert-documents': { label: 'PDF / DOCX / XLSX', color: 'document' },
  'engineering-suite': { label: 'TECH', color: 'text' },
  'engineering-data': { label: 'CSV / XLSX', color: 'spreadsheet' },
  'engineering-math': { label: 'HITUNG', color: 'text' },
  'engineering-units': { label: 'SATUAN', color: 'text' },
  'engineering-code': { label: 'JSON / CSV', color: 'text' },
  'engineering-diagrams': { label: 'DIAGRAM', color: 'document' },
  'engineering-cad': { label: 'STL / DXF', color: 'document' },
  'engineering-lubrication': { label: 'PELUMAS', color: 'text' },
  'engineering-fluid': { label: 'ALIRAN', color: 'text' },
  'engineering-thermal': { label: 'PANAS', color: 'text' },
  'engineering-structures': { label: 'STRUKTUR', color: 'text' },
  'engineering-motors': { label: 'MOTOR', color: 'text' },
  'engineering-instrumentation': { label: 'SENSOR', color: 'text' },
  'engineering-concrete': { label: 'BETON', color: 'text' },
  'engineering-hydraulic': { label: 'HIDROLIK', color: 'text' },
  'engineering-workbook': { label: 'XLSX / XLS', color: 'spreadsheet' },
  'clinical-calculator': { label: 'KLINIS', color: 'text' },
  'ilogbook-health': { label: 'XLSX / AI', color: 'spreadsheet' },
  'document-scanner': { label: 'SCAN', color: 'document' },
  'menstrual-tracker': { label: 'ICS', color: 'document' },
  'office-suite': { label: 'DOCX / XLSX / PPTX', color: 'document' },
  'ai-research-studio': { label: 'PDF / AI', color: 'document' },
  finance: { label: 'IDR / PDF', color: 'spreadsheet' },
  'finance-personal': { label: 'IDR / PDF', color: 'spreadsheet' },
  'finance-business': { label: 'IDR / PDF', color: 'spreadsheet' },
  'split-bill': { label: 'IDR / PDF', color: 'spreadsheet' },
  'friendship-tracker': { label: 'PERSONAL', color: 'text' },
  'site-backup': { label: 'DRIVE', color: 'text' },
  'password-generator': { label: 'LOCAL', color: 'text' },
  'age-calculator': { label: 'LOCAL', color: 'text' },
  terbilang: { label: 'LOCAL', color: 'text' },
  'dev-utilities': { label: 'LOCAL', color: 'text' },
  'world-clock': { label: 'LOCAL', color: 'text' },
};

export function getToolFileFormat(toolId: ToolId): ToolFileFormat {
  return TOOL_FILE_FORMATS[toolId];
}
