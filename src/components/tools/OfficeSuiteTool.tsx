import { useEffect, useRef, useState } from 'react';
import { useToolEntryFocus } from '../common/useToolEntryFocus';
import {
  AlignCenter, AlignLeft, Bold, Download, FileText, FileUp, Italic, List, Plus, LoaderCircle, BookOpen, Save, FileDown,
  Presentation, Table2, Trash2, Underline,
} from 'lucide-react';
import { Document, Packer, Paragraph, TextRun, type IRunOptions } from 'docx';
import PptxGenJS from 'pptxgenjs';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { pdfjsLib } from '../../utils/pdfjs-config';
import { SimilarityChecker } from './office/SimilarityChecker';
import builtInTemplates from '../../data/document-templates.json';
import { extractTemplateLibrary, renderTemplate, templateFields, validateTemplateLibrary, type DocumentTemplate } from '../../utils/document-templates.mjs';
import { useLanguage } from '../../i18n/LanguageContext';

export type SuiteTab = 'docs' | 'sheets' | 'slides';
interface Slide { title: string; body: string }
type CellAddress = { row: number; col: number };

const ROW_COUNT = 16;
const COL_COUNT = 8;
const FONT_OPTIONS = ['Arial', 'Calibri', 'Georgia', 'Times New Roman', 'Verdana'];
const SLIDE_THEMES = {
  Ocean: { accent: '2563EB', background: 'F8FAFC', text: '0F172A' },
  Plum: { accent: '7C3AED', background: 'FAF5FF', text: '2E1065' },
  Forest: { accent: '059669', background: 'F0FDF4', text: '064E3B' },
  Sunset: { accent: 'EA580C', background: 'FFF7ED', text: '431407' },
} as const;
type SlideTheme = keyof typeof SLIDE_THEMES;

function makeRows(): string[][] {
  return Array.from({ length: ROW_COUNT }, () => Array.from({ length: COL_COUNT }, () => ''));
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function readDraft<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch { return fallback; }
}

function safeDocumentHtml(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const allowedTags = new Set(['P', 'DIV', 'BR', 'H1', 'H2', 'H3', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'SPAN', 'FONT']);
  parsed.body.querySelectorAll('*').forEach((element) => {
    if (!allowedTags.has(element.tagName)) {
      element.replaceWith(document.createTextNode(element.textContent ?? ''));
      return;
    }
    Array.from(element.attributes).forEach((attribute) => {
      if (!['style', 'face', 'color', 'size'].includes(attribute.name)) element.removeAttribute(attribute.name);
      if (attribute.name === 'style') {
        const safeStyles = attribute.value.split(';').filter((rule) => /^(font-family|font-size|color|text-align):\s*[\w#(),.\s"'-]+$/i.test(rule.trim()));
        element.setAttribute('style', safeStyles.join(';'));
      }
    });
  });
  return parsed.body.innerHTML;
}

function htmlToMarkdown(html: string): string {
  const root = new DOMParser().parseFromString(safeDocumentHtml(html), 'text/html').body;
  const convert = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    if (!(node instanceof HTMLElement)) return '';
    const inner = Array.from(node.childNodes, convert).join('');
    if (node.tagName === 'H1') return `# ${inner.trim()}\n\n`;
    if (node.tagName === 'H2') return `## ${inner.trim()}\n\n`;
    if (node.tagName === 'H3') return `### ${inner.trim()}\n\n`;
    if (node.tagName === 'P' || node.tagName === 'DIV') return `${inner.trim()}\n\n`;
    if (node.tagName === 'LI') return `- ${inner.trim()}\n`;
    if (node.tagName === 'UL' || node.tagName === 'OL') return `${inner}\n`;
    if (node.tagName === 'BR') return '\n';
    if (node.tagName === 'B' || node.tagName === 'STRONG') return `**${inner}**`;
    if (node.tagName === 'I' || node.tagName === 'EM') return `*${inner}*`;
    if (node.tagName === 'U') return inner;
    return inner;
  };
  return Array.from(root.childNodes, convert).join('').replace(/\n{3,}/g, '\n\n').trim();
}

function columnName(index: number): string {
  let value = index + 1;
  let label = '';
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + value % 26) + label;
    value = Math.floor(value / 26);
  }
  return label;
}

function parseAddress(address: string): CellAddress | null {
  const match = address.toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  let col = 0;
  for (const char of match[1]) col = col * 26 + char.charCodeAt(0) - 64;
  return { row: Number(match[2]) - 1, col: col - 1 };
}

function calculateArithmetic(source: string): number {
  const tokens = source.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[()+\-*/^]/gi) ?? [];
  if (tokens.join('') !== source.replace(/\s/g, '')) throw new Error('Invalid formula');
  let index = 0;
  const primary = (): number => {
    const token = tokens[index++];
    if (token === '(') {
      const value = expression();
      if (tokens[index++] !== ')') throw new Error('Missing parenthesis');
      return value;
    }
    const value = Number(token);
    if (!Number.isFinite(value)) throw new Error('Invalid number');
    return value;
  };
  const unary = (): number => tokens[index] === '-' ? (index += 1, -unary()) : tokens[index] === '+' ? (index += 1, unary()) : primary();
  const power = (): number => {
    const left = unary();
    return tokens[index] === '^' ? (index += 1, left ** power()) : left;
  };
  const product = (): number => {
    let value = power();
    while (tokens[index] === '*' || tokens[index] === '/') {
      const operator = tokens[index++];
      const right = power();
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };
  function expression(): number {
    let value = product();
    while (tokens[index] === '+' || tokens[index] === '-') {
      const operator = tokens[index++];
      const right = product();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }
  const result = expression();
  if (index !== tokens.length || !Number.isFinite(result)) throw new Error('Invalid result');
  return result;
}

function readCell(rows: string[][], row: number, col: number, visiting = new Set<string>()): number | string {
  const address = `${columnName(col)}${row + 1}`;
  const raw = rows[row]?.[col] ?? '';
  if (!raw.startsWith('=')) {
    const number = Number(raw);
    return raw.trim() !== '' && Number.isFinite(number) ? number : raw;
  }
  if (visiting.has(address)) return '#SIKLUS';
  const nextVisiting = new Set(visiting).add(address);
  try {
    let formula = raw.slice(1).toUpperCase().replace(/×/g, '*').replace(/÷/g, '/');
    formula = formula.replace(/\b(SUM|AVERAGE|MIN|MAX|COUNT)\(([^()]*)\)/g, (_call, name: string, argumentsText: string) => {
      const values: number[] = [];
      for (const argument of argumentsText.split(',').map((value) => value.trim()).filter(Boolean)) {
        const range = argument.match(/^([A-Z]+\d+):([A-Z]+\d+)$/);
        const addresses = range ? (() => {
          const start = parseAddress(range[1]);
          const end = parseAddress(range[2]);
          if (!start || !end) return [];
          const cells: CellAddress[] = [];
          for (let r = Math.min(start.row, end.row); r <= Math.max(start.row, end.row); r += 1) {
            for (let c = Math.min(start.col, end.col); c <= Math.max(start.col, end.col); c += 1) cells.push({ row: r, col: c });
          }
          return cells;
        })() : parseAddress(argument) ? [parseAddress(argument)!] : [];
        if (addresses.length) {
          for (const cell of addresses) {
            const value = readCell(rows, cell.row, cell.col, nextVisiting);
            if (value === '#SIKLUS') throw new Error('cycle');
            const number = Number(value);
            if (value !== '' && Number.isFinite(number)) values.push(number);
          }
        } else {
          const number = Number(argument);
          if (Number.isFinite(number)) values.push(number);
        }
      }
      if (name === 'COUNT') return String(values.length);
      if (name === 'AVERAGE') return String(values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);
      if (name === 'MIN') return String(Math.min(...values));
      if (name === 'MAX') return String(Math.max(...values));
      return String(values.reduce((sum, value) => sum + value, 0));
    });
    formula = formula.replace(/\b([A-Z]+\d+)\b/g, (_ref, address: string) => {
      const cell = parseAddress(address);
      if (!cell) return '0';
      const value = readCell(rows, cell.row, cell.col, nextVisiting);
      if (value === '#SIKLUS') throw new Error('cycle');
      const number = Number(value);
      return Number.isFinite(number) ? String(number) : '0';
    });
    return calculateArithmetic(formula);
  } catch (error) {
    return error instanceof Error && error.message === 'cycle' ? '#SIKLUS' : '#ERROR';
  }
}

function exportDocBlocks(root: HTMLElement): Paragraph[] {
  const makeRuns = (node: Node, inherited: IRunOptions = {}): TextRun[] => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ? [new TextRun({ ...inherited, text: node.textContent })] : [];
    if (!(node instanceof HTMLElement)) return [];
    const options: IRunOptions = {
      ...inherited,
      bold: inherited.bold || ['B', 'STRONG'].includes(node.tagName),
      italics: inherited.italics || ['I', 'EM'].includes(node.tagName),
      underline: inherited.underline || node.tagName === 'U' ? {} : inherited.underline,
      font: node.style.fontFamily || node.getAttribute('face') || inherited.font,
      color: (node.style.color || node.getAttribute('color'))?.replace('#', '') || inherited.color,
      size: node.getAttribute('size') ? ([0, 16, 20, 24, 28, 36, 48, 72][Number(node.getAttribute('size'))] ?? inherited.size) : inherited.size,
    };
    if (node.tagName === 'BR') return [new TextRun({ ...options, break: 1 })];
    return Array.from(node.childNodes).flatMap((child) => makeRuns(child, options));
  };
  const blocks = Array.from(root.childNodes);
  const paragraphs = blocks.flatMap((node) => {
    const text = node.textContent ?? '';
    if (!text.trim() && node.nodeType === Node.TEXT_NODE) return [];
    const options = node instanceof HTMLElement && /^H[1-3]$/.test(node.tagName)
      ? { heading: node.tagName === 'H1' ? 'Heading1' as const : node.tagName === 'H2' ? 'Heading2' as const : 'Heading3' as const }
      : {};
    return [new Paragraph({ ...options, children: makeRuns(node).length ? makeRuns(node) : [new TextRun(' ')] })];
  });
  return paragraphs.length ? paragraphs : [new Paragraph(' ')];
}

export function OfficeSuiteTool({ tab, onTabChange, focusTabOnEntry = false }: {
  tab: SuiteTab;
  onTabChange: (tab: SuiteTab) => void;
  focusTabOnEntry?: boolean;
}) {
  const tabButton = useToolEntryFocus(focusTabOnEntry);
  const { language } = useLanguage();
  const en = language === 'en';
  const [docTitle, setDocTitle] = useState(() => readDraft('office.docs.title', 'Dokumen baru'));
  const [docHtml, setDocHtml] = useState(() => safeDocumentHtml(readDraft('office.docs.html', '<h1>Mulai menulis dokumen kamu</h1><p>Klik di sini untuk menulis. Pilih teks untuk mengubah huruf, ukuran, warna, atau perataan.</p>')));
  const [docText, setDocText] = useState(() => new DOMParser().parseFromString(readDraft('office.docs.html', '<h1>Mulai menulis dokumen kamu</h1><p>Klik di sini untuk menulis.</p>'), 'text/html').body.textContent ?? '');
  const [rows, setRows] = useState<string[][]>(() => readDraft('office.sheets.rows', makeRows()));
  const [selectedCell, setSelectedCell] = useState<CellAddress>({ row: 0, col: 0 });
  const [slides, setSlides] = useState<Slide[]>(() => readDraft('office.slides.items', [{ title: 'Presentasi baru', body: 'Tambahkan isi presentasi di sini.' }]));
  const [slideTheme, setSlideTheme] = useState<SlideTheme>(() => readDraft('office.slides.theme', 'Ocean'));
  const [slideFont, setSlideFont] = useState(() => readDraft('office.slides.font', 'Aptos'));
  const [notice, setNotice] = useState('Siap digunakan');
  const [busyAction, setBusyAction] = useState('');
  const [draggingSheet, setDraggingSheet] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [templateId, setTemplateId] = useState(builtInTemplates.templates[0].id);
  const [templateName, setTemplateName] = useState(builtInTemplates.templates[0].name);
  const [templateBody, setTemplateBody] = useState(builtInTemplates.templates[0].body);
  const [templateValues, setTemplateValues] = useState<Record<string, string>>({});
  const [userTemplates, setUserTemplates] = useState<DocumentTemplate[]>(() => extractTemplateLibrary(localStorage.getItem('fwt.document-templates.v1')).templates);
  const allTemplates = [...builtInTemplates.templates, ...userTemplates];
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('office.docs.title', JSON.stringify(docTitle));
      localStorage.setItem('office.docs.html', JSON.stringify(safeDocumentHtml(docHtml)));
      localStorage.setItem('office.sheets.rows', JSON.stringify(rows));
      localStorage.setItem('office.slides.items', JSON.stringify(slides));
      localStorage.setItem('office.slides.theme', JSON.stringify(slideTheme));
      localStorage.setItem('office.slides.font', JSON.stringify(slideFont));
      localStorage.setItem('fwt.document-templates.v1', JSON.stringify({ version: 1, templates: userTemplates }));
    } catch { setNotice('Penyimpanan browser penuh. Unduh file agar aman.'); }
  }, [docTitle, docHtml, rows, slides, slideTheme, slideFont, userTemplates]);

  const loadTemplate = (id: string) => {
    const template = allTemplates.find((item) => item.id === id);
    if (!template) return;
    setTemplateId(template.id); setTemplateName(template.name); setTemplateBody(template.body); setTemplateValues({});
  };
  const useTemplate = () => {
    const fields = templateFields(templateBody);
    const missing = fields.filter((field) => !templateValues[field]?.trim());
    if (missing.length) { setNotice(`Isi dulu kolom wajib: ${missing.map((field) => `{{${field}}}`).join(', ')}`); return; }
    const html = safeDocumentHtml(renderTemplate(templateBody, templateValues));
    setDocTitle(templateName); setDocHtml(html); setDocText(new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '');
    if (editorRef.current) { editorRef.current.innerHTML = html; editorRef.current.dataset.ready = 'true'; }
    setTemplatesOpen(false); setNotice('Template dimasukkan ke dokumen. Periksa dan sesuaikan sebelum digunakan.');
  };
  const fillTemplateExample = () => {
    const examples: Record<string, string> = { judul: 'Rapat Tim Contoh', tanggal: '8 Desember 2026', peserta: 'Andi, Sari, Budi', agenda: 'Rencana kerja pekan ini', pembahasan: 'Tinjau progres dan kendala tiap bagian.', keputusan: 'Prioritas disepakati bersama.', tindak_lanjut: 'Andi mengirim ringkasan sebelum Jumat.' };
    setTemplateValues(Object.fromEntries(templateFields(templateBody).map((field) => [field, examples[field] ?? `Contoh ${field.replace(/[_-]/g, ' ')}`])));
  };
  const saveUserTemplate = () => {
    const template: DocumentTemplate = { id: `custom-${crypto.randomUUID()}`, name: templateName.trim(), body: safeDocumentHtml(templateBody) };
    const next = [...userTemplates, template].slice(-100);
    setUserTemplates(next); setTemplateId(template.id); setTemplateBody(template.body); setNotice('Versi template tersimpan di browser.');
  };
  const exportTemplateLibrary = () => downloadBlob(new Blob([JSON.stringify({ version: 1, templates: userTemplates }, null, 2)], { type: 'application/json' }), 'template-dokumen.json');
  const importTemplateLibrary = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('File template melebihi 2 MB.');
      const parsed: unknown = JSON.parse(await file.text());
      if (!validateTemplateLibrary(parsed)) throw new Error('Format atau versi file template tidak dikenal.');
      const imported = (parsed as { templates: DocumentTemplate[] }).templates.map((template, index) => ({ ...template, id: `imported-${Date.now()}-${index}` }));
      const merged = [...userTemplates, ...imported].slice(-100);
      setUserTemplates(merged); setNotice(`${(parsed as { templates: DocumentTemplate[] }).templates.length} template berhasil diimpor.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'File template tidak valid.'); }
  };
  const exportMarkdown = () => {
    const html = editorRef.current?.innerHTML ?? docHtml;
    const markdown = htmlToMarkdown(html) || docText;
    downloadBlob(new Blob([`${markdown}\n`], { type: 'text/markdown;charset=utf-8' }), `${docTitle.trim() || 'dokumen'}.md`);
  };
  const printDocumentPdf = () => {
    const frame = document.createElement('iframe');
    frame.title = 'Pratinjau cetak dokumen'; frame.style.position = 'fixed'; frame.style.width = '0'; frame.style.height = '0'; frame.style.border = '0';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc) { frame.remove(); setNotice('Pratinjau PDF tidak dapat dibuka.'); return; }
    doc.open(); doc.write(`<!doctype html><html><head><title>${docTitle.replace(/[&<>"']/g, '')}</title><style>@page{size:A4;margin:20mm}body{font:12pt Arial,sans-serif;line-height:1.6;color:#111}h1,h2,h3{break-after:avoid}</style></head><body>${safeDocumentHtml(editorRef.current?.innerHTML ?? docHtml)}</body></html>`); doc.close();
    window.setTimeout(() => { frame.contentWindow?.focus(); frame.contentWindow?.print(); frame.contentWindow?.addEventListener('afterprint', () => frame.remove(), { once: true }); setNotice('Pada dialog cetak, pilih “Simpan sebagai PDF”.'); }, 100);
  };

  useEffect(() => {
    if (tab === 'docs' && editorRef.current && editorRef.current.dataset.ready !== 'true') {
      editorRef.current.innerHTML = docHtml;
      editorRef.current.dataset.ready = 'true';
    }
  }, [tab, docHtml]);

  const exportDocx = async () => {
    if (busyAction) return; setBusyAction('Menyusun DOCX…');
    try { const paragraphs = exportDocBlocks(editorRef.current ?? document.createElement('div')); const blob = await Packer.toBlob(new Document({ sections: [{ children: paragraphs }] })); downloadBlob(blob, `${docTitle.trim() || 'dokumen'}.docx`); setNotice('Dokumen berhasil diunduh.'); }
    catch { setNotice('Dokumen gagal diekspor. Coba lagi.'); }
    finally { setBusyAction(''); }
  };

  const importDocument = async (file?: File) => {
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!['docx', 'pdf', 'txt', 'md'].includes(extension ?? '')) { setNotice('Format yang didukung: DOCX, PDF, TXT, dan Markdown.'); return; }
    if (file.size > 25 * 1024 * 1024) { setNotice('Ukuran dokumen maksimal 25 MB.'); return; }
    setBusyAction('Membuka dokumen…');
    try {
      let html = '';
      if (extension === 'docx') {
        const converted = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
        html = safeDocumentHtml(converted.value);
        if (!new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim()) throw new Error('Dokumen Word tidak berisi teks yang dapat dibaca.');
      } else if (extension === 'pdf') {
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        if (pdf.numPages > 150) throw new Error('PDF lebih dari 150 halaman. Pisahkan dokumen lalu impor kembali.');
        const pages: string[] = [];
        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const content = await page.getTextContent();
          const pageText = content.items.flatMap((item) => ('str' in item && item.str.trim()) ? [`${item.str}${item.hasEOL ? '\n' : ' '}`] : []).join('')
            .replace(/[ \t]+/g, ' ').replace(/\n\s*/g, '\n').trim();
          if (pageText) pages.push(pageText);
        }
        if (!pages.length) throw new Error('PDF ini tidak memiliki teks yang bisa dipilih. Jalankan OCR terlebih dahulu, lalu impor hasilnya.');
        html = pages.map((page, index) => `<h2>Halaman ${index + 1}</h2>${page.split(/\n+/).filter(Boolean).map((line) => `<p>${line.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)}</p>`).join('')}`).join('');
        html = safeDocumentHtml(html);
      } else {
        const text = await file.text();
        html = safeDocumentHtml(text.replace(/\r/g, '').split(/\n{2,}/).map((paragraph) => `<p>${paragraph.split('\n').map((line) => line.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)).join('<br>')}</p>`).join(''));
      }
      if (!html.trim()) throw new Error('Dokumen tidak berisi teks yang bisa dibuka.');
      if (editorRef.current) {
        editorRef.current.innerHTML = html;
        editorRef.current.dataset.ready = 'true';
        setDocHtml(html);
        setDocText(editorRef.current.innerText ?? editorRef.current.textContent ?? '');
      }
      setDocTitle(file.name.replace(/\.[^.]+$/, '') || 'Dokumen baru');
      setNotice(`${file.name} dibuka dan tersimpan di perangkat.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Dokumen gagal dibuka.');
    } finally { setBusyAction(''); }
  };

  const applyDocCommand = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
  };

  const replaceDocSentence = (before: string, after: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const value = node.textContent ?? '';
      const index = value.toLocaleLowerCase().indexOf(before.toLocaleLowerCase());
      if (index < 0) continue;
      node.textContent = `${value.slice(0, index)}${after}${value.slice(index + before.length)}`;
      setDocHtml(safeDocumentHtml(editor.innerHTML));
      setDocText(editor.innerText ?? editor.textContent ?? '');
      setNotice('Kalimat berhasil diganti.');
      return;
    }
    setNotice('Kalimat tidak ditemukan di editor. Pilih kalimat yang disorot lalu coba lagi.');
  };

  const updateCell = (rowIndex: number, colIndex: number, value: string) => {
    setRows((current) => current.map((row, r) => row.map((cell, c) => r === rowIndex && c === colIndex ? value : cell)));
    setSelectedCell({ row: rowIndex, col: colIndex });
  };

  const importSheet = async (file?: File) => {
    if (!file) return;
    if (busyAction) return; setBusyAction('Membaca spreadsheet…');
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const range = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1');
      const data = Array.from({ length: range.e.r - range.s.r + 1 }, (_, rowIndex) =>
        Array.from({ length: range.e.c - range.s.c + 1 }, (_, colIndex) => {
          const cell = sheet[XLSX.utils.encode_cell({ r: range.s.r + rowIndex, c: range.s.c + colIndex })];
          return cell?.f ? `=${cell.f}` : String(cell?.v ?? '');
        }),
      );
      if (!data.length) throw new Error('empty');
      const width = Math.max(COL_COUNT, ...data.map((row) => row.length));
      const nextRows = Array.from({ length: Math.max(ROW_COUNT, data.length) }, (_, row) =>
        Array.from({ length: Math.min(width, 20) }, (_, col) => String(data[row]?.[col] ?? '')),
      );
      setRows(nextRows);
      setSelectedCell({ row: 0, col: 0 });
      setNotice(`${file.name} berhasil dibuka.`);
    } catch {
      setNotice('File tidak bisa dibuka. Coba file CSV atau Excel.');
    } finally { setBusyAction(''); }
  };

  const exportWorkbook = async (type: 'xlsx' | 'csv') => {
    if (busyAction) return; setBusyAction(type === 'csv' ? 'Menyusun CSV…' : 'Menyusun Excel…');
    await new Promise((resolve) => window.setTimeout(resolve, 0));
    try {
    const values = rows.map((row, r) => row.map((raw, c) => readCell(rows, r, c)));
    const sheet = XLSX.utils.aoa_to_sheet(values);
    rows.forEach((row, r) => row.forEach((raw, c) => {
      if (raw.startsWith('=')) {
        const address = XLSX.utils.encode_cell({ r, c });
        const cell = sheet[address];
        if (cell) {
          cell.f = raw.slice(1);
          const result = readCell(rows, r, c);
          if (typeof result === 'number') cell.v = result;
        }
      }
    }));
    if (type === 'csv') {
      downloadBlob(new Blob([XLSX.utils.sheet_to_csv(sheet)], { type: 'text/csv;charset=utf-8' }), 'lembar-kerja.csv');
    } else {
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Lembar 1');
      const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      downloadBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'lembar-kerja.xlsx');
    }
    setNotice(`Spreadsheet berhasil diunduh sebagai ${type.toUpperCase()}.`);
    } catch { setNotice('Spreadsheet gagal diekspor. Coba lagi.'); }
    finally { setBusyAction(''); }
  };

  const exportSlides = async () => {
    if (busyAction) return; setBusyAction('Menyusun presentasi…');
    try {
    const deck = new PptxGenJS();
    const theme = SLIDE_THEMES[slideTheme];
    deck.layout = 'LAYOUT_WIDE';
    deck.author = 'Office Suite';
    slides.forEach((content) => {
      const slide = deck.addSlide();
      slide.background = { color: theme.background };
      slide.addText(content.title || 'Tanpa judul', { x: 0.8, y: 0.8, w: 11.7, h: 1.2, fontFace: slideFont, fontSize: 32, bold: true, color: theme.text, breakLine: false });
      slide.addShape(deck.ShapeType.line, { x: 0.8, y: 2.1, w: 2.2, h: 0, line: { color: theme.accent, width: 3 } });
      slide.addText(content.body || '', { x: 0.8, y: 2.6, w: 11.3, h: 3.8, fontFace: slideFont, fontSize: 20, color: theme.text, breakLine: false, valign: 'top' });
    });
    const output = await deck.write({ outputType: 'blob' });
    const blob = output instanceof Blob ? output : new Blob([output as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
    downloadBlob(blob, 'presentasi.pptx');
    setNotice('Presentasi berhasil diunduh.');
    } catch { setNotice('Presentasi gagal diekspor. Coba lagi.'); }
    finally { setBusyAction(''); }
  };

  const tabs: { id: SuiteTab; label: string; icon: typeof FileText }[] = [
    { id: 'docs', label: 'Docs', icon: FileText },
    { id: 'sheets', label: 'Sheets', icon: Table2 },
    { id: 'slides', label: 'Slides', icon: Presentation },
  ];

  const activeFormula = rows[selectedCell.row]?.[selectedCell.col] ?? '';
  const displayCell = (row: number, col: number) => readCell(rows, row, col);

  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-bold text-gray-900 sm:text-2xl">Office Suite</h1><p className="mt-1 text-sm text-gray-500">Dokumen, tabel, dan presentasi—langsung dari browser.</p></div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">Tersimpan di perangkat</span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <nav className="flex gap-1 border-b border-gray-200 bg-slate-50 p-2" aria-label="Aplikasi Office Suite">
          {tabs.map(({ id, label, icon: Icon }) => <button key={id} ref={tab === id ? tabButton : undefined} type="button" onClick={() => onTabChange(id)} aria-current={tab === id ? 'page' : undefined} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${tab === id ? 'bg-white text-blue-700 shadow-sm ring-1 ring-gray-200' : 'text-gray-600 hover:bg-white hover:text-gray-900'}`}><Icon size={16} />{label}</button>)}
          <span className="ml-auto hidden items-center pr-3 text-xs text-gray-500 sm:inline">{notice}</span>
        </nav>

        {tab === 'docs' && <div className="bg-slate-100">
          <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-white p-3">
            <input aria-label="Nama dokumen" value={docTitle} onChange={(event) => setDocTitle(event.target.value)} className="mr-auto min-w-48 flex-1 rounded-lg border border-transparent px-3 py-2 text-sm font-semibold text-gray-800 outline-none hover:border-gray-200 focus:border-blue-400" />
            <label className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 ${busyAction ? 'pointer-events-none opacity-50' : ''}`}><FileUp size={14}/>{busyAction.includes('Membuka') ? busyAction : 'Buka dokumen'}<input type="file" accept=".docx,.pdf,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,text/plain,text/markdown" disabled={Boolean(busyAction)} className="sr-only" onChange={(event) => { void importDocument(event.target.files?.[0]); event.currentTarget.value = ''; }} /></label>
            <select aria-label="Jenis huruf" onChange={(event) => applyDocCommand('fontName', event.target.value)} className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700">{FONT_OPTIONS.map((font) => <option key={font}>{font}</option>)}</select>
            <select aria-label="Ukuran huruf" defaultValue="3" onChange={(event) => applyDocCommand('fontSize', event.target.value)} className="w-16 rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700">{[['2', '10'], ['3', '12'], ['4', '14'], ['5', '18'], ['6', '24']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <select aria-label="Gaya paragraf" defaultValue="P" onChange={(event) => applyDocCommand('formatBlock', `<${event.target.value}>`)} className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700"><option value="P">Paragraf</option><option value="H1">Judul besar</option><option value="H2">Subjudul</option></select>
            <div className="flex items-center rounded-md border border-gray-200 bg-white p-0.5">
              {[[Bold, 'bold'], [Italic, 'italic'], [Underline, 'underline']].map(([Icon, command]) => <button key={command as string} type="button" title={command as string} onMouseDown={(event) => event.preventDefault()} onClick={() => applyDocCommand(command as string)} className="rounded p-1.5 text-gray-600 hover:bg-blue-50 hover:text-blue-700"><Icon size={15} /></button>)}
              <button type="button" title="Daftar" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDocCommand('insertUnorderedList')} className="rounded p-1.5 text-gray-600 hover:bg-blue-50 hover:text-blue-700"><List size={15} /></button>
              <button type="button" title="Rata kiri" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDocCommand('justifyLeft')} className="rounded p-1.5 text-gray-600 hover:bg-blue-50 hover:text-blue-700"><AlignLeft size={15} /></button>
              <button type="button" title="Rata tengah" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDocCommand('justifyCenter')} className="rounded p-1.5 text-gray-600 hover:bg-blue-50 hover:text-blue-700"><AlignCenter size={15} /></button>
              <label title="Warna teks" className="flex size-8 cursor-pointer items-center justify-center rounded text-gray-600 hover:bg-blue-50"><span className="text-sm font-bold">A</span><input type="color" aria-label="Warna teks" className="absolute h-0 w-0 opacity-0" onChange={(event) => applyDocCommand('foreColor', event.target.value)} /></label>
            </div>
            <button type="button" disabled={Boolean(busyAction)} onClick={() => void exportDocx()} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-all duration-200 hover:bg-blue-700 disabled:opacity-50">{busyAction ? <LoaderCircle size={14} className="animate-spin"/> : <Download size={14}/>}{busyAction || 'Unduh DOCX'}</button>
            <button type="button" onClick={() => setTemplatesOpen((open) => !open)} aria-expanded={templatesOpen} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"><BookOpen size={14}/>{en ? 'Template Library' : 'Pustaka Template'}</button>
          </div>
          {templatesOpen && <section className="space-y-4 border-b border-gray-200 bg-white p-4" aria-label={en ? 'Document Template Library' : 'Pustaka Template Dokumen'}>
            <div className="flex flex-wrap items-end gap-3">
              <label className="min-w-60 flex-1 text-xs font-semibold text-gray-600">{en ? 'Choose a template' : 'Pilih contoh atau template tersimpan'}<select aria-label={en ? 'Choose template' : 'Pilih template'} value={templateId} onChange={(event) => loadTemplate(event.target.value)} className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900">{allTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></label>
              <label className="min-w-48 flex-1 text-xs font-semibold text-gray-600">{en ? 'Template name' : 'Nama template'}<input aria-label={en ? 'Template name' : 'Nama template'} value={templateName} onChange={(event) => setTemplateName(event.target.value)} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"/></label>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <div><h2 className="mb-2 text-sm font-semibold text-gray-900">{en ? 'Fill in the fields' : 'Isi variabel'}</h2><div className="grid gap-2 sm:grid-cols-2">{templateFields(templateBody).map((field) => <label key={field} className="text-xs text-gray-600">{field.replace(/[_-]/g, ' ')}<textarea aria-label={field.replace(/[_-]/g, ' ')} value={templateValues[field] ?? ''} onChange={(event) => setTemplateValues((current) => ({ ...current, [field]: event.target.value }))} rows={2} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900" placeholder={`${en ? 'Enter' : 'Isi'} ${field.replace(/[_-]/g, ' ')}…`}/></label>)}</div><p className="mt-2 text-xs text-amber-800">{en ? 'Fill every field before creating the document.' : 'Kolom yang belum diisi akan diminta sebelum template dibuat.'}</p></div>
              <label className="text-xs font-semibold text-gray-600">{en ? 'Edit template body · placeholders look like {{name}}' : <>Sunting isi template · placeholder ditulis seperti {'{{nama}}'}</>}<textarea aria-label={en ? 'Template body' : 'Isi template'} value={templateBody} onChange={(event) => setTemplateBody(event.target.value)} rows={12} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs text-gray-900"/></label>
            </div>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={fillTemplateExample} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700">{en ? 'Try with an example' : 'Coba dengan contoh'}</button><button type="button" onClick={useTemplate} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">{en ? 'Create document' : 'Gunakan template'}</button><button type="button" onClick={saveUserTemplate} disabled={!templateName.trim() || !templateBody.trim()} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 disabled:opacity-50"><Save size={14}/>{en ? 'Save my version' : 'Simpan sebagai versi saya'}</button><button type="button" onClick={exportMarkdown} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700"><FileDown size={14}/>{en ? 'Download Markdown' : 'Unduh Markdown'}</button><button type="button" onClick={printDocumentPdf} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700"><FileDown size={14}/>{en ? 'Print / Save PDF' : 'Cetak / Simpan PDF'}</button><button type="button" onClick={exportTemplateLibrary} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700">{en ? 'Export template JSON' : 'Ekspor template JSON'}</button><label className="cursor-pointer rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700">{en ? 'Import template JSON' : 'Impor template JSON'}<input type="file" accept=".json,application/json" className="sr-only" onChange={(event) => { void importTemplateLibrary(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label></div>
          </section>}
          <div className="grid gap-4 p-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:p-5">
            <div className="max-h-[78vh] min-w-0 overflow-auto px-1 py-1 sm:px-2">
              <div ref={editorRef} contentEditable suppressContentEditableWarning onInput={() => { setDocHtml(safeDocumentHtml(editorRef.current?.innerHTML ?? '')); setDocText(editorRef.current?.innerText ?? ''); setNotice('Tersimpan otomatis.'); }} className="mx-auto min-h-[720px] max-w-[820px] rounded-sm bg-white px-6 py-8 text-[12pt] leading-7 text-gray-800 shadow-md outline-none sm:px-16 sm:py-12" style={{ fontFamily: 'Arial' }} />
            </div>
            <SimilarityChecker text={docText} editorRef={editorRef} onReplace={replaceDocSentence} />
          </div>
        </div>}

        {tab === 'sheets' && <div className="space-y-3 p-3 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-sm font-semibold text-gray-900">Lembar kerja</h2><p className="text-xs text-gray-500">Ketik angka atau rumus seperti =SUM(A1:A5).</p></div>
            <div className="flex flex-wrap gap-2"><label className={`cursor-pointer rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 ${busyAction ? 'pointer-events-none opacity-50' : ''}`}>{busyAction ? <LoaderCircle size={13} className="mr-1 inline animate-spin"/> : null}{busyAction || 'Buka CSV / Excel'}<input type="file" accept=".csv,.xlsx,.xls" disabled={Boolean(busyAction)} className="sr-only" onChange={(event) => void importSheet(event.target.files?.[0])} /></label><button type="button" disabled={Boolean(busyAction)} onClick={() => void exportWorkbook('csv')} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 transition-all duration-200 hover:bg-gray-50 disabled:opacity-50">{busyAction.includes('CSV') ? <LoaderCircle size={13} className="animate-spin"/> : null}{busyAction.includes('CSV') ? busyAction : 'Unduh CSV'}</button><button type="button" disabled={Boolean(busyAction)} onClick={() => void exportWorkbook('xlsx')} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-all duration-200 hover:bg-blue-700 disabled:opacity-50">{busyAction.includes('Excel') ? <LoaderCircle size={13} className="animate-spin"/> : null}{busyAction.includes('Excel') ? busyAction : 'Unduh Excel'}</button></div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-slate-50 px-3 py-2 text-xs"><span className="w-12 font-semibold text-gray-600">{columnName(selectedCell.col)}{selectedCell.row + 1}</span><span className="text-gray-400">fx</span><input aria-label="Rumus atau nilai" value={activeFormula} onChange={(event) => updateCell(selectedCell.row, selectedCell.col, event.target.value)} className="min-w-0 flex-1 rounded border border-gray-200 bg-white px-2 py-1.5 outline-none focus:border-blue-400" placeholder="Ketik nilai atau rumus, misalnya =SUM(B2:B8)" /></div>
          <div onDragOver={(event) => { event.preventDefault(); setDraggingSheet(true); }} onDragLeave={() => setDraggingSheet(false)} onDrop={(event) => { event.preventDefault(); setDraggingSheet(false); void importSheet(event.dataTransfer.files[0]); }} className={`max-h-[60vh] overflow-auto rounded-lg border transition ${draggingSheet ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
            <table className="min-w-[760px] border-collapse text-xs"><thead className="sticky top-0 z-10"><tr><th className="w-10 border-b border-r bg-gray-100 px-2 py-2 text-gray-400"> </th>{rows[0].map((_, col) => <th key={col} className={`min-w-28 border-b border-r px-2 py-2 font-semibold ${selectedCell.col === col ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'}`}>{columnName(col)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}><th className={`sticky left-0 border-r border-b px-2 py-1.5 font-normal ${selectedCell.row === rowIndex ? 'bg-blue-100 text-blue-800' : 'bg-gray-50 text-gray-400'}`}>{rowIndex + 1}</th>{row.map((cell, colIndex) => <td key={colIndex} className={`border-r border-b p-0 ${selectedCell.row === rowIndex && selectedCell.col === colIndex ? 'outline outline-2 -outline-offset-2 outline-blue-500' : ''}`}><input aria-label={`Sel ${columnName(colIndex)}${rowIndex + 1}`} value={selectedCell.row === rowIndex && selectedCell.col === colIndex ? cell : String(displayCell(rowIndex, colIndex))} onFocus={() => setSelectedCell({ row: rowIndex, col: colIndex })} onChange={(event) => updateCell(rowIndex, colIndex, event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); setSelectedCell({ row: Math.min(ROW_COUNT - 1, rowIndex + 1), col: colIndex }); } }} className="h-9 w-full min-w-28 px-2 text-gray-700 outline-none focus:bg-blue-50" /></td>)}</tr>)}</tbody></table>
            {draggingSheet && <div className="pointer-events-none sticky bottom-3 mx-auto w-fit rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-lg">Lepaskan file CSV atau Excel untuk membukanya</div>}
          </div>
          <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => setRows((current) => [...current, Array.from({ length: current[0]?.length ?? COL_COUNT }, () => '')])} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"><Plus size={14} /> Tambah baris</button><span className="text-xs text-gray-500">Rumus: SUM, AVERAGE, MIN, MAX, COUNT, atau operasi + − × ÷</span></div>
        </div>}

        {tab === 'slides' && <div className="space-y-4 bg-slate-100 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3"><div><h2 className="text-sm font-semibold text-gray-900">Presentasi</h2><p className="text-xs text-gray-500">Atur tema dan huruf, lalu edit setiap slide.</p></div><div className="flex flex-wrap items-center gap-2"><select aria-label="Tema slide" value={slideTheme} onChange={(event) => setSlideTheme(event.target.value as SlideTheme)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs">{Object.keys(SLIDE_THEMES).map((theme) => <option key={theme}>{theme}</option>)}</select><select aria-label="Jenis huruf slide" value={slideFont} onChange={(event) => setSlideFont(event.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs">{[...FONT_OPTIONS, 'Aptos'].map((font) => <option key={font}>{font}</option>)}</select><button type="button" disabled={Boolean(busyAction)} onClick={() => void exportSlides()} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-all duration-200 hover:bg-blue-700 disabled:opacity-50">{busyAction.includes('presentasi') ? <LoaderCircle size={14} className="animate-spin"/> : <Download size={14}/>}{busyAction.includes('presentasi') ? busyAction : 'Unduh PPTX'}</button></div></div>
          <div className="grid gap-4 xl:grid-cols-[200px_minmax(0,1fr)]"><aside className="flex gap-2 overflow-x-auto xl:flex-col">{slides.map((slide, index) => <button type="button" key={index} onClick={() => document.getElementById(`slide-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="min-w-32 rounded-lg border border-gray-200 bg-white p-3 text-left text-xs text-gray-600 hover:border-blue-300 xl:min-w-0">Slide {index + 1}<span className="mt-1 block truncate font-semibold text-gray-800">{slide.title || 'Tanpa judul'}</span></button>)}<button type="button" onClick={() => setSlides((current) => [...current, { title: '', body: '' }])} className="inline-flex min-w-32 items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 bg-white p-3 text-xs font-medium text-blue-700 hover:border-blue-400 xl:min-w-0"><Plus size={14} /> Slide baru</button></aside>
            <div className="space-y-5">{slides.map((slide, index) => { const theme = SLIDE_THEMES[slideTheme]; return <article id={`slide-${index}`} key={index} className="relative mx-auto aspect-video w-full max-w-4xl rounded-lg p-6 shadow-md sm:p-10" style={{ background: `#${theme.background}`, color: `#${theme.text}`, fontFamily: slideFont }}><div className="absolute left-6 top-6 h-1 w-12 rounded-full sm:left-10 sm:top-10" style={{ background: `#${theme.accent}` }} /><div className="flex h-full flex-col justify-center"><input aria-label={`Judul slide ${index + 1}`} value={slide.title} onChange={(event) => setSlides((current) => current.map((item, i) => i === index ? { ...item, title: event.target.value } : item))} className="mb-4 w-full border-b border-transparent bg-transparent pb-1 text-2xl font-bold outline-none hover:border-gray-300 focus:border-blue-400 sm:text-4xl" placeholder="Klik untuk menulis judul" style={{ color: `#${theme.text}`, fontFamily: slideFont }} /><textarea aria-label={`Isi slide ${index + 1}`} value={slide.body} onChange={(event) => setSlides((current) => current.map((item, i) => i === index ? { ...item, body: event.target.value } : item))} className="min-h-24 w-full resize-none border-b border-transparent bg-transparent text-sm leading-7 outline-none hover:border-gray-300 focus:border-blue-400 sm:text-lg" placeholder="Tambahkan isi slide" style={{ color: `#${theme.text}`, fontFamily: slideFont }} /></div>{slides.length > 1 && <button type="button" aria-label={`Hapus slide ${index + 1}`} onClick={() => setSlides((current) => current.filter((_, i) => i !== index))} className="absolute right-3 top-3 rounded-md bg-white/80 p-2 text-gray-500 hover:text-red-600"><Trash2 size={15} /></button>}</article>; })}</div>
          </div>
        </div>}
      </div>
      <p className="text-center text-xs text-gray-500">Bekerja langsung di browser—tidak perlu API key. Unduh DOCX, XLSX/CSV, atau PPTX untuk menyimpan file.</p>
    </section>
  );
}
