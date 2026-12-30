import { useMemo } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { researchHandoffFile } from '../../utils/pending-tool-files';
import { useToolFileHandoff } from './ToolFileHandoff';

export function ResearchHandoffButton({ text, fileName }: { text: string; fileName: string }) {
  const { language } = useLanguage();
  const handoff = useToolFileHandoff();
  const file = useMemo(() => researchHandoffFile(text, fileName), [text, fileName]);
  if (!handoff || !file) return null;
  return (
    <button type="button" onClick={() => handoff.send('ai-research-studio', file)} className="rounded border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
      {language === 'id' ? 'Buka di Notebook Riset' : 'Open in Research Studio'}
    </button>
  );
}
