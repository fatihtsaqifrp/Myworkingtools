import { Fireworks } from './components/layout/SeasonalArt';
import { DeskDoodles } from './components/layout/DeskDoodles';
import { BackButton } from './components/common/BackButton';
import { useDirectoryLabel } from './i18n/useDirectoryLabel';
import { GameMenu, WEB_ARCADE_PATH, gameView, isGameTool } from './components/tools/embed-arcade/GameMenu';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { FileImage, FileText, Files, Minimize2, Scissors, ShieldCheck } from 'lucide-react';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ToolDashboard } from './components/tools/ToolDashboard';
import { SiteDataBackupTool } from './components/tools/SiteDataBackupTool';
import type { ToolId } from './types';
import { SeasonalEffects, type SeasonalTheme } from './components/layout/SeasonalEffects';
import { getScheduledSeasonalTheme } from './utils/seasonal-schedule.mjs';
import { LanguageProvider } from './i18n/LanguageContext';
import { useLanguage } from './i18n/LanguageContext';

const MergeTool = lazy(() => import('./components/tools/MergeTool').then((module) => ({ default: module.MergeTool })));
const SplitTool = lazy(() => import('./components/tools/SplitTool').then((module) => ({ default: module.SplitTool })));
const OrganizeTool = lazy(() => import('./components/tools/OrganizeTool').then((module) => ({ default: module.OrganizeTool })));
const CropTool = lazy(() => import('./components/tools/CropTool').then((module) => ({ default: module.CropTool })));
const SignStampTool = lazy(() => import('./components/tools/SignStampTool').then((module) => ({ default: module.SignStampTool })));
const CompressTool = lazy(() => import('./components/tools/CompressTool').then((module) => ({ default: module.CompressTool })));
const ImagePdfTool = lazy(() => import('./components/tools/ImagePdfTool').then((module) => ({ default: module.ImagePdfTool })));
const WatermarkTool = lazy(() => import('./components/tools/WatermarkTool').then((module) => ({ default: module.WatermarkTool })));
const ProtectTool = lazy(() => import('./components/tools/ProtectTool').then((module) => ({ default: module.ProtectTool })));
const OcrTool = lazy(() => import('./components/tools/OcrTool').then((module) => ({ default: module.OcrTool })));
const SpreadsheetTool = lazy(() => import('./components/tools/office/SpreadsheetTool').then((module) => ({ default: module.SpreadsheetTool })));
const ImageOptimizerTool = lazy(() => import('./components/tools/office/ImageOptimizerTool').then((module) => ({ default: module.ImageOptimizerTool })));
const CodeGeneratorTool = lazy(() => import('./components/tools/office/CodeGeneratorTool').then((module) => ({ default: module.CodeGeneratorTool })));
const MailMergeTool = lazy(() => import('./components/tools/office/MailMergeTool').then((module) => ({ default: module.MailMergeTool })));
const MediaTool = lazy(() => import('./components/tools/office/MediaTool').then((module) => ({ default: module.MediaTool })));
const AIStudioTool = lazy(() => import('./components/tools/office/AIStudioTool').then((module) => ({ default: module.AIStudioTool })));
const DocumentConverterTool = lazy(() => import('./components/tools/DocumentConverterTool').then((module) => ({ default: module.DocumentConverterTool })));
const ScientificCalculatorTool = lazy(() => import('./components/tools/ScientificCalculatorTool').then((module) => ({ default: module.ScientificCalculatorTool })));
const LiveClipboardTool = lazy(() => import('./components/tools/LiveClipboardTool'));
const EmbedArcadeTool = lazy(() => import('./components/tools/EmbedArcadeTool'));
const MultiplayerGameTool = lazy(() => import('./components/tools/MultiplayerGameTool'));
const PlayGamesTool = lazy(() => import('./components/tools/PlayGamesTool').then((module) => ({ default: module.PlayGamesTool })));
const EducationGroupDrawTool = lazy(() => import('./components/tools/EducationGroupDrawTool').then((module) => ({ default: module.EducationGroupDrawTool })));
const StudyCardsTool = lazy(() => import('./components/tools/StudyCardsTool').then((module) => ({ default: module.StudyCardsTool })));
const SpinWheelTool = lazy(() => import('./components/tools/SpinWheelTool').then((module) => ({ default: module.SpinWheelTool })));
const InvoiceReceiptTool = lazy(() => import('./components/tools/InvoiceReceiptTool').then((module) => ({ default: module.InvoiceReceiptTool })));
const EngineeringSuiteTool = lazy(() => import('./components/tools/engineering/EngineeringSuiteTool').then((module) => ({ default: module.EngineeringSuiteTool })));
const OfficeSuiteTool = lazy(() => import('./components/tools/OfficeSuiteTool').then((module) => ({ default: module.OfficeSuiteTool })));
const ResearchStudioTool = lazy(() => import('./components/tools/office/ResearchStudioTool').then((module) => ({ default: module.ResearchStudioTool })));
const HydraulicCalculatorTool = lazy(() => import('./components/tools/engineering/HydraulicCalculatorTool').then((module) => ({ default: module.HydraulicCalculatorTool })));
const EngineeringWorkbookTool = lazy(() => import('./components/tools/engineering/EngineeringWorkbookTool').then((module) => ({ default: module.EngineeringWorkbookTool })));
const ClinicalCalculatorTool = lazy(() => import('./components/tools/ClinicalCalculatorTool').then((module) => ({ default: module.ClinicalCalculatorTool })));
const IlogbookHealthTool = lazy(() => import('./components/tools/IlogbookHealthTool').then((module) => ({ default: module.IlogbookHealthTool })));
const DocumentScannerTool = lazy(() => import('./components/tools/DocumentScannerTool').then((module) => ({ default: module.DocumentScannerTool })));
const MenstrualTrackerTool = lazy(() => import('./components/tools/MenstrualTrackerTool').then((module) => ({ default: module.MenstrualTrackerTool })));
const FinanceTool = lazy(() => import('./components/tools/FinanceTool').then((module) => ({ default: module.FinanceTool })));
const SplitBillTool = lazy(() => import('./components/tools/SplitBillTool').then((module) => ({ default: module.SplitBillTool })));
const FriendshipTrackerTool = lazy(() => import('./components/tools/FriendshipTrackerTool').then((module) => ({ default: module.FriendshipTrackerTool })));
const PhotoboxTool = lazy(() => import('./components/tools/PhotoboxTool').then((module) => ({ default: module.PhotoboxTool })));
const LinkShortenerTool = lazy(() => import('./components/tools/LinkShortenerTool').then((module) => ({ default: module.LinkShortenerTool })));
const PasswordGeneratorTool = lazy(() => import('./components/tools/PasswordGeneratorTool').then((module) => ({ default: module.PasswordGeneratorTool })));
const AgeCalculatorTool = lazy(() => import('./components/tools/AgeCalculatorTool').then((module) => ({ default: module.AgeCalculatorTool })));
const TerbilangTool = lazy(() => import('./components/tools/TerbilangTool').then((module) => ({ default: module.TerbilangTool })));
const DevUtilitiesTool = lazy(() => import('./components/tools/DevUtilitiesTool').then((module) => ({ default: module.DevUtilitiesTool })));
const WorldClockTool = lazy(() => import('./components/tools/WorldClockTool').then((module) => ({ default: module.WorldClockTool })));
const TodoHabitsTool = lazy(() => import('./components/tools/TodoHabitsTool').then((module) => ({ default: module.TodoHabitsTool })));
const ItineraryTool = lazy(() => import('./components/tools/ItineraryTool'));
const SmartMailingTool = lazy(() => import('./components/tools/smart-mailing/SmartMailingTool'));
const QuickNotesTool = lazy(() => import('./components/tools/QuickNotesTool').then((module) => ({ default: module.QuickNotesTool })));
const TimerStopwatchTool = lazy(() => import('./components/tools/TimerStopwatchTool').then((module) => ({ default: module.TimerStopwatchTool })));
const DateWorkdayTool = lazy(() => import('./components/tools/DateWorkdayTool').then((module) => ({ default: module.DateWorkdayTool })));







const ENGINEERING_MODULE_TABS: Partial<Record<ToolId, number>> = {
  'engineering-data': 0,
  'engineering-math': 1,
  'engineering-units': 2,
  'engineering-code': 3,
  'engineering-diagrams': 4,
  'engineering-cad': 5,
  'engineering-lubrication': 6,
  'engineering-fluid': 7,
  'engineering-thermal': 8,
  'engineering-structures': 9,
  'engineering-motors': 10,
  'engineering-instrumentation': 11,
  'engineering-concrete': 12,
};

const THEME_OPTIONS: { id: SeasonalTheme; label: string; note: string }[] = [
  { id: 'default', label: 'Default', note: 'Tema standar' },
  { id: 'mothers-day', label: 'Hari Ibu', note: 'Cinta dalam Hal-Hal Kecil' },
  { id: 'christmas', label: 'Natal', note: 'Salju, pinus, dan cahaya hangat' },
  { id: 'newyear', label: 'Tahun Baru', note: 'Midnight blue dan kilau emas' },
  { id: 'islamic', label: 'Hari besar Islam', note: 'Hijau zamrud dan bulan sabit' },
  { id: 'ramadan', label: 'Awal Puasa Ramadan', note: 'Zamrud, emas, lentera, dan bulan sabit' },
  { id: 'imlek', label: 'Imlek', note: 'Merah keberuntungan dan emas' },
  { id: 'nyepi', label: 'Nyepi', note: 'Biru senja dan suasana hening' },
  { id: 'eid', label: 'Idulfitri & Iduladha', note: 'Hijau mint dan aksen emas' },
  { id: 'christian', label: 'Paskah & hari raya Kristiani', note: 'Biru langit dan ivory' },
  { id: 'labour', label: 'Hari Buruh', note: 'Merah bata dan charcoal' },
  { id: 'buddhist', label: 'Waisak', note: 'Saffron, ivory, dan cahaya lembut' },
  { id: 'national', label: 'Hari nasional Indonesia', note: 'Merah putih yang bersih' },
];
const THEME_IDS = THEME_OPTIONS.map(({ id }) => id);
const THEME_OPTIONS_EN: Record<SeasonalTheme, { label: string; note: string }> = {
  'mothers-day': { label: 'Mother’s Day', note: 'Love in the Little Things' },
  default: { label: 'Default', note: 'Standard theme' }, christmas: { label: 'Christmas', note: 'Snow, evergreens, and warm lights' }, newyear: { label: 'New Year', note: 'Midnight blue and golden sparkle' },
  islamic: { label: 'Islamic holidays', note: 'Emerald green and crescent moon' }, ramadan: { label: 'Ramadan begins', note: 'Emerald, gold, lanterns, and crescent moon' }, imlek: { label: 'Lunar New Year', note: 'Lucky red and gold' },
  nyepi: { label: 'Nyepi', note: 'Twilight blue and quiet atmosphere' }, eid: { label: 'Eid al-Fitr and Eid al-Adha', note: 'Mint green and gold accents' }, christian: { label: 'Christian holidays', note: 'Sky blue and ivory' },
  labour: { label: 'International Workers’ Day', note: 'Brick red and charcoal' }, buddhist: { label: 'Vesak', note: 'Saffron, ivory, and soft light' }, national: { label: 'Indonesian national days', note: 'Red and white' },
};
const christmasGlints = Array.from({ length: 16 }, (_, index) => ({
  left: `${(index * 47 + 7) % 100}%`,
  top: `${(index * 67 + 13) % 100}%`,
  delay: `${-((index * 17) % 48) / 10}s`,
  size: `${4 + (index % 3) * 2}px`,
}));

function AppContent() {
  const { language, t } = useLanguage();
  const arcadePage = location.pathname.replace(/\/$/, '') === WEB_ARCADE_PATH;
  const [activeTool, setActiveTool] = useState<ToolId | null>(() => {
    const params = new URLSearchParams(location.search);
    if (arcadePage && params.has('godot')) return 'embed-arcade';
    if (!arcadePage && params.has('liveClipboard')) return 'live-clipboard';
    if (params.has('liveGame') || params.get('miniGames') === 'multiplayer') return 'multiplayer-games';
    if (params.get('miniGames') === 'local') return 'games';
    return arcadePage ? 'embed-arcade' : null;
  });
  const [search, setSearch] = useState('');
  const [compact, setCompact] = useState(false);
  const dashboardPosition = useRef({ y: 0, id: '' });
  useLayoutEffect(() => {
    if (activeTool) {
      window.scrollTo(0, 0);
      document.querySelector<HTMLElement>('.tool-back')?.focus({ preventScroll: true });
    } else {
      const { y, id } = dashboardPosition.current;
      window.scrollTo(0, y);
      if (id) document.getElementById(id)?.focus({ preventScroll: true });
    }
  }, [activeTool]);
  const [dashboardGroup, setDashboardGroup] = useState<string | null>(null);
  const destination = useDirectoryLabel(activeTool ? dashboardGroup : null, activeTool ? search : '');
  const returnLabel = language === 'en' ? `Back to ${destination}` : `Kembali ke ${destination}`;
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [seasonalTheme, setSeasonalTheme] = useState<SeasonalTheme>(() => getScheduledSeasonalTheme());
  const [themeAdminOpen, setThemeAdminOpen] = useState(false);
  const [themePassword, setThemePassword] = useState('');
  const [themeError, setThemeError] = useState('');
  const [themeBusy, setThemeBusy] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = seasonalTheme;
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const colors: Record<SeasonalTheme, string> = { 'mothers-day': '#b85d6f', default: '#2563eb', christmas: '#991b1b', newyear: '#0f172a', islamic: '#075e54', ramadan: '#047857', imlek: '#b91c1c', nyepi: '#475569', eid: '#047857', christian: '#2563eb', labour: '#b93832', buddhist: '#b7791f', national: '#b91c1c' };
    if (themeColor) themeColor.content = colors[seasonalTheme];
  }, [seasonalTheme]);

  useEffect(() => {
    document.documentElement.dataset.colorMode = isDarkMode ? 'dark' : 'light';
    document.documentElement.style.colorScheme = isDarkMode ? 'dark' : 'light';
  }, [isDarkMode]);

  useEffect(() => {
    let active = true;
    let lastSchedule = getScheduledSeasonalTheme();
    let reconnectTimer: number | undefined;
    let themeSocket: WebSocket | null = null;
    const refresh = async () => {
      const scheduled = getScheduledSeasonalTheme();
      if (scheduled !== lastSchedule) {
        lastSchedule = scheduled;
        setSeasonalTheme(scheduled);
      }
      try {
        const response = await fetch('/api/theme', { cache: 'no-store' });
        if (!response.ok) throw new Error('Theme unavailable');
        const data = await response.json();
        if (active && scheduled === lastSchedule && THEME_IDS.includes(data.theme)) setSeasonalTheme(data.theme);
      } catch { /* Keep the current theme until the schedule changes. */ }
    };
    const connectThemeSocket = () => {
      if (!active) return;
      themeSocket = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws/theme`);
      themeSocket.onmessage = (event) => { try { const data = JSON.parse(event.data); if (THEME_IDS.includes(data.theme)) { setSeasonalTheme(data.theme); } } catch { /* Ignore malformed event and continue polling. */ } };
      themeSocket.onclose = () => { if (active) reconnectTimer = window.setTimeout(connectThemeSocket, 5000); };
    };
    void refresh();
    connectThemeSocket();
    // Switch at midnight WIB even when the server is unreachable.
    let midnightTimer: number;
    const scheduleMidnight = () => {
      const day = 86400000;
      const elapsed = (Date.now() + 7 * 3600000) % day;
      midnightTimer = window.setTimeout(() => {
        void refresh();
        scheduleMidnight();
      }, day - elapsed);
    };
    scheduleMidnight();
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 30000);
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { active = false; window.clearTimeout(midnightTimer); window.clearInterval(interval); window.clearTimeout(reconnectTimer); themeSocket?.close(); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  async function applyGlobalTheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setThemeBusy(true); setThemeError('');
    try {
      const response = await fetch('/api/theme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ theme: selectedTheme, password: themePassword }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error === 'theme_admin_not_configured' ? t.themeAdminNotConfigured : data.error || 'Tema global tidak dapat diperbarui.');
      setSeasonalTheme(data.theme); setThemePassword(''); setThemeAdminOpen(false);
    } catch (error) { setThemeError(error instanceof Error ? error.message : 'Tema global tidak dapat diperbarui.'); }
    finally { setThemeBusy(false); }
  }
  const [selectedTheme, setSelectedTheme] = useState<SeasonalTheme>('default');

  function selectTool(tool: ToolId | null) {
    if (!activeTool && !tool) {
      setSearch('');
      setDashboardGroup(null);
      window.scrollTo(0, 0);
    }
    if (!activeTool && tool) {
      const trigger = document.activeElement;
      const id = trigger?.classList.contains('tool-card') ? 'open-' + tool : 'directory-query';
      dashboardPosition.current = { y: window.scrollY, id };
    }
    // The game hub has a document policy that permits the two approved embed providers.
    if (!arcadePage && (tool === 'embed-arcade' || (tool === 'games' && !isGameTool(activeTool) && navigator.onLine))) {
      location.assign(tool === 'games' ? WEB_ARCADE_PATH + '?miniGames=local' : WEB_ARCADE_PATH);
      return;
    }
    if (arcadePage && !isGameTool(tool)) {
      location.assign('/');
      return;
    }

    const url = new URL(location.href);
    if (arcadePage && isGameTool(tool) && tool !== 'embed-arcade') url.searchParams.set('miniGames', gameView[tool]);
    else url.searchParams.delete('miniGames');
    if (arcadePage && url.searchParams.has('godot')) {
      url.searchParams.delete('godot');
      location.assign(url);
      return;
    }
    if (tool !== 'live-clipboard') {
      url.searchParams.delete('liveClipboard');
      if (url.hash.startsWith('#key=')) url.hash = '';
    }
    if (tool !== 'multiplayer-games') url.searchParams.delete('liveGame');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    setActiveTool(tool);
  }

  return (
    <div className={`app-shell isolate flex min-h-screen flex-col justify-between text-gray-900 ${isDarkMode ? 'theme-dark' : ''} theme-${seasonalTheme}`} data-theme={seasonalTheme}>
      <SeasonalEffects theme={seasonalTheme} />
      {seasonalTheme === 'default' && <DeskDoodles />}
      {seasonalTheme === 'newyear' && <Fireworks />}
      {activeTool && seasonalTheme !== 'default' && <div aria-hidden="true" className="app-background-icons">
        <FileText className="background-tool-icon background-icon-one absolute left-[9%] top-[15%] h-7 w-7 text-blue-500" />
        <Scissors className="background-tool-icon background-icon-two absolute left-[49%] top-[11%] h-6 w-6 text-violet-500" />
        <Minimize2 className="background-tool-icon background-icon-three absolute right-[9%] top-[36%] h-7 w-7 text-emerald-500" />
        <ShieldCheck className="background-tool-icon background-icon-four absolute bottom-[8%] left-[42%] h-7 w-7 text-cyan-600" />
        <FileImage className="background-tool-icon background-icon-five absolute bottom-[13%] right-[31%] h-6 w-6 text-orange-500" />
        <Files className="background-tool-icon background-icon-six absolute right-[16%] top-[72%] h-7 w-7 text-blue-500" />
      </div>}
      {seasonalTheme === 'christmas' && <div aria-hidden="true" className="christmas-background-sparkles">
        {christmasGlints.map((glint, index) => <span
          key={index}
          className={`christmas-background-glint christmas-background-glint-${index % 3}`}
          style={{ '--glint-left': glint.left, '--glint-top': glint.top, '--glint-delay': glint.delay, '--glint-size': glint.size } as CSSProperties}
        />)}
      </div>}
      {/* Top Navigation */}
      <Navbar
        returnLabel={returnLabel}
        activeTool={activeTool}
        onSelectTool={selectTool}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((darkMode) => !darkMode)}
        seasonalTheme={seasonalTheme}
        onOpenThemeAdmin={() => { setSelectedTheme(seasonalTheme); setThemeError(''); setThemeAdminOpen(true); }}
      />

      {/* Main Content Area */}
        <main className={`relative z-10 mx-auto w-full flex-1 ${activeTool === 'convert-documents' || activeTool === 'clinical-calculator' || activeTool === 'document-scanner' || activeTool === 'menstrual-tracker' || activeTool === 'ilogbook-health' || activeTool === 'finance' || activeTool === 'finance-personal' || activeTool === 'finance-business' || activeTool === 'split-bill' || activeTool === 'ai-research-studio' || activeTool === 'photobox' || activeTool === 'smart-mailing' ? 'max-w-[1800px] px-3 py-3 sm:px-8 sm:py-4 lg:px-12' : activeTool ? 'max-w-5xl px-3 py-3 sm:px-6 sm:py-4' : 'pb-6'}`}>
        {activeTool ? (
          <div className="tool-workspace">
            <div className="tool-return">
              <BackButton className="tool-back" onClick={() => selectTool(null)}>
                {returnLabel}
              </BackButton>
            </div>

            {isGameTool(activeTool) &&
              <GameMenu active={activeTool} onSelect={selectTool} />}

            {/* Active Tool View */}
            <Suspense fallback={<div className="tool-loading rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-500" role="status">{t.loadingTool}</div>}>
              <div className="tool-content">
              {activeTool === 'merge' && <MergeTool />}
              {activeTool === 'split' && <SplitTool />}
              {activeTool === 'organize' && <OrganizeTool />}
              {activeTool === 'crop' && <CropTool />}
              {activeTool === 'sign' && <SignStampTool />}
              {activeTool === 'compress' && <CompressTool />}
              {(activeTool === 'img2pdf' || activeTool === 'pdf2img') && <ImagePdfTool />}
              {activeTool === 'watermark' && <WatermarkTool />}
              {activeTool === 'protect' && <ProtectTool />}
              {activeTool === 'ocr' && <OcrTool />}
              {activeTool === 'spreadsheet' && <SpreadsheetTool />}
              {activeTool === 'image-optimizer' && <ImageOptimizerTool />}
              {activeTool === 'code-generator' && <CodeGeneratorTool />}
              {activeTool === 'mail-merge' && <MailMergeTool />}
              {activeTool === 'media' && <MediaTool />}
              {activeTool === 'background-remover' && <AIStudioTool initialMode="background" />}
              {activeTool === 'bulk-ocr' && <AIStudioTool initialMode="ocr" />}
              {activeTool === 'convert-documents' && <DocumentConverterTool />}
              {activeTool === 'calculator' && <ScientificCalculatorTool />}
              {activeTool === 'games' && <PlayGamesTool />}
              {activeTool === 'multiplayer-games' && <MultiplayerGameTool />}
              {activeTool === 'embed-arcade' && <EmbedArcadeTool />}
              {activeTool === 'live-clipboard' && <LiveClipboardTool />}
              {activeTool === 'education-groups' && <EducationGroupDrawTool />}
              {activeTool === 'study-cards' && <StudyCardsTool />}
              {activeTool === 'spin-wheel' && <SpinWheelTool />}
              {activeTool === 'invoice-receipt' && <InvoiceReceiptTool />}
              {activeTool === 'engineering-suite' && <EngineeringSuiteTool />}
              {activeTool in ENGINEERING_MODULE_TABS && <EngineeringSuiteTool key={activeTool} initialTab={ENGINEERING_MODULE_TABS[activeTool]!} />}
              {activeTool === 'engineering-hydraulic' && <HydraulicCalculatorTool />}
              {activeTool === 'engineering-workbook' && <EngineeringWorkbookTool />}
              {activeTool === 'clinical-calculator' && <ClinicalCalculatorTool />}
              {activeTool === 'ilogbook-health' && <IlogbookHealthTool />}
              {activeTool === 'document-scanner' && <DocumentScannerTool onSelectTool={selectTool} />}
              {activeTool === 'menstrual-tracker' && <MenstrualTrackerTool />}
              {(activeTool === 'finance' || activeTool === 'finance-personal') && <FinanceTool key="personal-finance" initialBook="personal" />}
              {activeTool === 'finance-business' && <FinanceTool key="business-finance" initialBook="business" />}
              {activeTool === 'office-suite' && <OfficeSuiteTool />}
              {activeTool === 'ai-research-studio' && <ResearchStudioTool />}
              {activeTool === 'itinerary' && <ItineraryTool />}
              {activeTool === 'split-bill' && <SplitBillTool />}
              {activeTool === 'friendship-tracker' && <FriendshipTrackerTool />}
              {activeTool === 'photobox' && <PhotoboxTool seasonalTheme={seasonalTheme} />}
              {activeTool === 'link-shortener' && <LinkShortenerTool />}
              {activeTool === 'site-backup' && <SiteDataBackupTool />}
              {activeTool === 'password-generator' && <PasswordGeneratorTool />}
              {activeTool === 'age-calculator' && <AgeCalculatorTool />}
              {activeTool === 'terbilang' && <TerbilangTool />}
              {activeTool === 'dev-utilities' && <DevUtilitiesTool />}
              {activeTool === 'world-clock' && <WorldClockTool />}
              {activeTool === 'todo-habits' && <TodoHabitsTool />}
              {activeTool === 'smart-mailing' && <SmartMailingTool />}
              {activeTool === 'quick-notes' && <QuickNotesTool />}
              {activeTool === 'timer-stopwatch' && <TimerStopwatchTool />}
              {activeTool === 'date-workday' && <DateWorkdayTool />}
              </div>
            </Suspense>
          </div>
        ) : (
          <ToolDashboard search={search} setSearch={setSearch} compact={compact} onCompactChange={setCompact} onSelectTool={selectTool} activeGroup={dashboardGroup} onActiveGroupChange={setDashboardGroup} seasonalTheme={seasonalTheme} />
        )}
      </main>

      {/* Footer */}
      <Footer seasonalTheme={seasonalTheme} onOpenEasterEgg={() => setActiveTool('friendship-tracker')} />
      {themeAdminOpen && <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setThemeAdminOpen(false); }}><form onSubmit={applyGlobalTheme} className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="theme-admin-heading"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-blue-700">{t.themeAdmin}</p><h2 id="theme-admin-heading" className="mt-1 text-xl font-bold">{t.specialTheme}</h2></div><button type="button" onClick={() => setThemeAdminOpen(false)} className="rounded-lg px-2 py-1 text-xl text-slate-500 hover:bg-slate-100" aria-label={t.close}>×</button></div><div className="mt-5 grid max-h-[45vh] gap-2 overflow-y-auto pr-1">{THEME_OPTIONS.map((item) => <label key={item.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${selectedTheme === item.id ? 'border-blue-400 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}><input type="radio" name="theme" value={item.id} checked={selectedTheme === item.id} onChange={() => setSelectedTheme(item.id)} /><span><span className="block text-sm font-semibold">{language === 'en' ? THEME_OPTIONS_EN[item.id].label : item.label}</span><span className="block text-xs text-slate-500">{language === 'en' ? THEME_OPTIONS_EN[item.id].note : item.note}</span></span></label>)}</div><label className="mt-4 block text-sm font-medium">{t.adminPassword}<input type="password" autoComplete="current-password" value={themePassword} onChange={(event) => setThemePassword(event.target.value)} required className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>{themeError && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{themeError}</p>}<div className="mt-5 flex justify-end"><button type="submit" disabled={themeBusy} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50">{themeBusy ? t.applying : t.apply}</button></div></form></div>}
    </div>
  );
}

export default function App() { return <LanguageProvider><AppContent /></LanguageProvider>; }
