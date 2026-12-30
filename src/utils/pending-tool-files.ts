import type { ProcessResult, ToolId } from '../types';

export const pdfHandoffTargets = ['compress', 'sign', 'protect'] as const;
type PdfTarget = typeof pdfHandoffTargets[number];
export type FileTarget = PdfTarget | 'ocr' | 'ai-research-studio';

const PDF_HANDOFF_MAX_BYTES = 100 * 1024 * 1024;
const TEXT_HANDOFF_MAX_BYTES = 250_000;

function accepts(target: FileTarget, blob: Blob) {
  const type = blob.type.split(';')[0];
  if (blob.size === 0) return false;
  if (target === 'ai-research-studio') return type === 'text/plain' && blob.size <= TEXT_HANDOFF_MAX_BYTES;
  if (target === 'ocr') return type === 'image/jpeg' && blob.size <= PDF_HANDOFF_MAX_BYTES;
  return type === 'application/pdf' && blob.size <= PDF_HANDOFF_MAX_BYTES;
}

export function canHandoffPdf(result: ProcessResult, isZip = false) {
  return !isZip && !result.skippedFiles?.length && accepts('compress', result.blob);
}

export function pdfHandoffFile(result: ProcessResult, name: string) {
  const stem = (name.trim() || result.fileName).replace(/\.pdf$/i, '').trim() || 'document';
  return new File([result.blob], `${stem}.pdf`, { type: result.blob.type });
}

export function researchHandoffFile(text: string, name: string) {
  if (text.length > TEXT_HANDOFF_MAX_BYTES || !text.trim()) return null;
  const file = new File([text], name, { type: 'text/plain' });
  return accepts('ai-research-studio', file) ? file : null;
}

export function createToolFileHandoff() {
  let pending: { target: FileTarget; file: File } | null = null;

  return {
    offer(target: FileTarget, file: File) {
      if (!accepts(target, file)) return false;
      pending = { target, file };
      return true;
    },
    keepOnly(tool: ToolId | null) {
      if (pending?.target !== tool) pending = null;
    },
    take(target: FileTarget) {
      if (!pending || pending.target !== target) return null;
      const { file } = pending;
      pending = null;
      return accepts(target, file) ? file : null;
    },
  };
}
