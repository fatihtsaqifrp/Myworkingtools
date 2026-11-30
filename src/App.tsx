import { lazy, Suspense, useState } from 'react';
import { FileImage, FileText, Files, Minimize2, Scissors, ShieldCheck } from 'lucide-react';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ToolDashboard } from './components/tools/ToolDashboard';
import type { ToolId } from './types';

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
const PlayGamesTool = lazy(() => import('./components/tools/PlayGamesTool').then((module) => ({ default: module.PlayGamesTool })));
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

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [dashboardGroup, setDashboardGroup] = useState<string | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);

  return (
    <div className={`app-shell isolate flex min-h-screen flex-col justify-between text-gray-900 ${isDarkMode ? 'theme-dark' : ''}`}>
      <div aria-hidden="true" className="app-background-icons">
        <FileText className="background-tool-icon background-icon-one absolute left-[9%] top-[15%] h-7 w-7 text-blue-500" />
        <Scissors className="background-tool-icon background-icon-two absolute left-[49%] top-[11%] h-6 w-6 text-violet-500" />
        <Minimize2 className="background-tool-icon background-icon-three absolute right-[9%] top-[36%] h-7 w-7 text-emerald-500" />
        <ShieldCheck className="background-tool-icon background-icon-four absolute bottom-[8%] left-[42%] h-7 w-7 text-cyan-600" />
        <FileImage className="background-tool-icon background-icon-five absolute bottom-[13%] right-[31%] h-6 w-6 text-orange-500" />
        <Files className="background-tool-icon background-icon-six absolute right-[16%] top-[72%] h-7 w-7 text-blue-500" />
      </div>
      {/* Top Navigation */}
      <Navbar
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((darkMode) => !darkMode)}
      />

      {/* Main Content Area */}
      <main className={`relative z-10 mx-auto w-full flex-1 ${activeTool === 'convert-documents' || activeTool === 'clinical-calculator' || activeTool === 'document-scanner' || activeTool === 'menstrual-tracker' || activeTool === 'ilogbook-health' || activeTool === 'finance' || activeTool === 'finance-personal' || activeTool === 'finance-business' || activeTool === 'split-bill' || activeTool === 'ai-research-studio' ? 'max-w-[1800px] px-3 py-4 sm:px-8 sm:py-8 lg:px-12' : activeTool ? 'max-w-5xl px-3 py-4 sm:px-6 sm:py-6' : 'pb-6'}`}>
        {activeTool ? (
          <div className="space-y-4">
            {/* Back Button */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setActiveTool(null)}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                ← Kembali ke Semua Alat
              </button>
            </div>

            {/* Active Tool View */}
            <Suspense fallback={<div className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-500" role="status">Memuat alat...</div>}>
              <div className="mt-2">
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
              {activeTool === 'engineering-suite' && <EngineeringSuiteTool />}
              {activeTool in ENGINEERING_MODULE_TABS && <EngineeringSuiteTool key={activeTool} initialTab={ENGINEERING_MODULE_TABS[activeTool]!} />}
              {activeTool === 'engineering-hydraulic' && <HydraulicCalculatorTool />}
              {activeTool === 'engineering-workbook' && <EngineeringWorkbookTool />}
              {activeTool === 'clinical-calculator' && <ClinicalCalculatorTool />}
              {activeTool === 'ilogbook-health' && <IlogbookHealthTool />}
              {activeTool === 'document-scanner' && <DocumentScannerTool onSelectTool={setActiveTool} />}
              {activeTool === 'menstrual-tracker' && <MenstrualTrackerTool />}
              {(activeTool === 'finance' || activeTool === 'finance-personal') && <FinanceTool key="personal-finance" initialBook="personal" />}
              {activeTool === 'finance-business' && <FinanceTool key="business-finance" initialBook="business" />}
              {activeTool === 'office-suite' && <OfficeSuiteTool />}
              {activeTool === 'ai-research-studio' && <ResearchStudioTool />}
              {activeTool === 'split-bill' && <SplitBillTool />}
              {activeTool === 'friendship-tracker' && <FriendshipTrackerTool />}
              </div>
            </Suspense>
          </div>
        ) : (
          <ToolDashboard onSelectTool={setActiveTool} activeGroup={dashboardGroup} onActiveGroupChange={setDashboardGroup} />
        )}
      </main>

      {/* Footer */}
      <Footer onOpenEasterEgg={() => setActiveTool('friendship-tracker')} />
    </div>
  );
}
