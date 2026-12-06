import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { messages, type Language } from './messages';

type MessageKey = keyof typeof messages.id;
const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void; t: Record<MessageKey, string> } | null>(null);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => localStorage.getItem('fwt-language') === 'en' ? 'en' : 'id');
  useEffect(() => { localStorage.setItem('fwt-language', language); document.documentElement.lang = language; }, [language]);
  const value = useMemo(() => ({ language, setLanguage, t: messages[language] as Record<MessageKey, string> }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
export function useLanguage() { const value = useContext(LanguageContext); if (!value) throw new Error('useLanguage must be used inside LanguageProvider'); return value; }
