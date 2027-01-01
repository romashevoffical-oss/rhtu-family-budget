import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Download,
  FlaskConical,
  GraduationCap,
  HardDrive,
  LayoutDashboard,
  Moon,
  Printer,
  Share2,
  Sun,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { AppFooter } from '../../components/shared/AppFooter';
import { BudgetTopPanel } from '../../components/shared/BudgetTopPanel';
import { BudgetTreeEditor } from '../../components/shared/BudgetTreeEditor';
import { EconomicInsightsList } from '../../components/shared/KpiCards';
import { OverviewTab } from '../../components/shared/OverviewTab';
import { PrintReport } from '../../components/shared/PrintReport';
import { StressTestSandbox } from '../../components/shared/StressTestSandbox';
import { formatMonthLabel, isValidMonthKey } from '../../core/analytics';
import {
  calculateMonthMetrics,
  calculateStressTest,
  generateEconomicInsights,
} from '../../core/calculator';
import { getCurrentMonthKey } from '../../core/defaults';
import { createSeminarPreset, type SeminarPresetId } from '../../core/presets';
import {
  exportSeminarJsonFile,
  loadSeminarState,
  parseSeminarJson,
  saveSeminarState,
} from '../../core/storage';
import type { SeminarState, ThemeMode } from '../../core/types';
import { consumeSeminarStateFromWindowUrl } from '../../core/urlShare';
import {
  FamilyOverviewBanner,
  FamilyPassportCard,
  LocalAppModal,
  ShareLinkModal,
} from './SeminarWidgets';

export interface SeminarAppProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

type SeminarTab = 'overview' | 'budget' | 'analytics';
type MobileBudgetSection = 'expenses' | 'incomes';

export function SeminarApp({ theme, onToggleTheme }: SeminarAppProps) {
  const [boot] = useState<{ initial: SeminarState; fromSharedUrl: boolean }>(() => {
    const fromUrl = consumeSeminarStateFromWindowUrl();
    if (fromUrl) {
      saveSeminarState(fromUrl);
      return { initial: fromUrl, fromSharedUrl: true };
    }
    return { initial: loadSeminarState(), fromSharedUrl: false };
  });

  const [state, setState] = useState<SeminarState>(boot.initial);
  const [activeTab, setActiveTab] = useState<SeminarTab>('overview');
  const [mobileSection, setMobileSection] = useState<MobileBudgetSection>('expenses');
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isLocalModalOpen, setIsLocalModalOpen] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    boot.fromSharedUrl
      ? { type: 'ok', text: 'Расчёт учебной семьи открыт по короткой ссылке.' }
      : null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveSeminarState(state);
  }, [state]);

  const metrics = useMemo(
    () =>
      calculateMonthMetrics(state.budget, {
        currentReserve: state.family.initialReserve,
        membersCount: state.family.membersCount,
      }),
    [state.budget, state.family.initialReserve, state.family.membersCount]
  );

  const insights = useMemo(
    () =>
      generateEconomicInsights(metrics, {
        currentReserve: state.family.initialReserve,
      }),
    [metrics, state.family.initialReserve]
  );

  const stressResult = useMemo(
    () => calculateStressTest(metrics, state.stressTest, state.family.initialReserve),
    [metrics, state.stressTest, state.family.initialReserve]
  );

  const safeMonthKey = isValidMonthKey(state.budget.monthKey)
    ? state.budget.monthKey
    : getCurrentMonthKey();
  const monthLabel = formatMonthLabel(safeMonthKey, 'long');

  const handleSelectPreset = (presetId: SeminarPresetId) => {
    const preset = createSeminarPreset(presetId);
    setState(preset);
    setNotice({
      type: 'ok',
      text:
        presetId === 'empty'
          ? 'Загружен пустой шаблон — настройте паспорт семьи и статьи бюджета.'
          : `Загружен учебный кейс «${preset.family.familyName}».`,
    });
    if (presetId === 'empty') {
      setActiveTab('budget');
    }
  };

  const handleImportJsonChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const raw = await file.text();
      const imported = parseSeminarJson(raw);
      setState(imported);
      setNotice({
        type: 'ok',
        text: `Кейс «${imported.family.familyName}» загружен из файла.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не удалось прочитать JSON-файл.',
      });
    }
  };

  return (
    <div className="min-h-screen rhtu-ambient-bg flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => void handleImportJsonChange(e)}
        className="hidden"
      />

      {/* Тонкая стеклянная шапка Контура 1 */}
      <header className="glass-bar sticky top-0 z-30 no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shadow-blue-600/25 shrink-0">
              <GraduationCap size={20} />
            </div>
            <div>
              <h1 className="font-bold text-sm sm:text-base tracking-tight leading-tight">
                Семейный Бюджет
              </h1>
              <p className="text-[11px] text-blue-700 dark:text-blue-400 font-medium hidden sm:block">
                Практикум по экономике • РХТУ
              </p>
            </div>
          </div>

          <nav
            aria-label="Разделы тренажёра"
            className="order-3 md:order-2 w-full md:w-auto grid grid-cols-3 md:inline-flex rounded-xl p-1 glass-inset"
          >
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
              }`}
            >
              <LayoutDashboard size={14} />
              <span>Обзор</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('budget')}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'budget'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
              }`}
            >
              <Table2 size={14} />
              <span>Бюджет</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
              }`}
            >
              <FlaskConical size={14} />
              <span>Аналитика</span>
            </button>
          </nav>

          <div className="order-2 md:order-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsShareOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-inset hover:border-blue-400 text-xs font-semibold transition cursor-pointer"
              title="Поделиться расчётом короткой ссылкой"
            >
              <Share2 size={14} className="text-blue-600 dark:text-blue-400" />
              <span className="hidden lg:inline">Ссылка</span>
            </button>

            <button
              type="button"
              onClick={() => exportSeminarJsonFile(state)}
              className="p-1.5 rounded-xl glass-inset hover:border-blue-400 transition cursor-pointer"
              title="Скачать расчёт файлом .json"
            >
              <Download size={15} />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 rounded-xl glass-inset hover:border-blue-400 transition cursor-pointer"
              title="Открыть расчёт из файла .json"
            >
              <Upload size={15} />
            </button>

            <button
              type="button"
              onClick={() => setIsLocalModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-inset hover:border-blue-400 text-xs font-semibold text-blue-700 dark:text-blue-300 transition cursor-pointer"
              title="Скачать автономную локальную версию для ведения личного бюджета на ПК"
            >
              <HardDrive size={14} />
              <span className="hidden sm:inline">На ПК</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
              title="Сформировать печатный отчёт PDF"
            >
              <Printer size={14} />
              <span className="hidden xl:inline">PDF</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="p-1.5 rounded-xl glass-inset hover:border-blue-400 transition cursor-pointer"
              title="Светлая / тёмная тема"
            >
              {theme === 'light' ? (
                <Moon size={15} />
              ) : (
                <Sun size={15} className="text-amber-400" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Рабочая область */}
      <main className="max-w-7xl mx-auto w-full px-3 sm:px-5 py-3.5 space-y-3.5 flex-1 no-print">
        {notice && (
          <div
            className={`rounded-xl px-3.5 py-2 text-xs font-medium flex items-center justify-between gap-3 border ${
              notice.type === 'ok'
                ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50/90 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-0.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* ВКЛАДКА 1: ОБЗОР */}
        {activeTab === 'overview' && (
          <OverviewTab
            contour="seminar"
            budget={state.budget}
            metrics={metrics}
            insights={insights}
            currentReserve={state.family.initialReserve}
            membersCount={state.family.membersCount}
            onGoToBudget={(flow) => {
              setMobileSection(flow === 'income' ? 'incomes' : 'expenses');
              setActiveTab('budget');
            }}
            onGoToAnalytics={() => setActiveTab('analytics')}
            topBannerSlot={
              <FamilyOverviewBanner
                family={state.family}
                monthLabel={monthLabel}
                onSelectPreset={handleSelectPreset}
                onEditPassport={() => setActiveTab('budget')}
              />
            }
          />
        )}

        {/* ВКЛАДКА 2: БЮДЖЕТ (ВЕРХНИЙ ОБЪЕДИНЁННЫЙ БЛОК + 2 ЧИСТЫЕ КОЛОНКИ 50 / 50) */}
        {activeTab === 'budget' && (
          <div className="space-y-3.5">
            <BudgetTopPanel
              contour="seminar"
              monthLabel={monthLabel}
              metrics={metrics}
              openingReserve={state.family.initialReserve}
              leftSlot={
                <FamilyPassportCard
                  embedded
                  family={state.family}
                  monthKey={safeMonthKey}
                  onChangeFamily={(family) => setState((prev) => ({ ...prev, family }))}
                  onChangeMonthKey={(monthKey) =>
                    setState((prev) => ({
                      ...prev,
                      budget: { ...prev.budget, monthKey },
                    }))
                  }
                  onSelectPreset={handleSelectPreset}
                />
              }
            />

            {/* Переключатель секций на смартфоне (< lg) */}
            <div className="grid grid-cols-2 lg:hidden rounded-xl p-1 glass-card">
              <button
                type="button"
                onClick={() => setMobileSection('expenses')}
                className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  mobileSection === 'expenses'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Расходы
              </button>
              <button
                type="button"
                onClick={() => setMobileSection('incomes')}
                className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  mobileSection === 'incomes'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Доходы
              </button>
            </div>

            {/* Две чистые равноширинные колонки 50 / 50 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <div
                className={`min-w-0 ${
                  mobileSection === 'expenses' ? 'block' : 'hidden lg:block'
                }`}
              >
                <BudgetTreeEditor
                  flow="expense"
                  categories={state.budget.expenseCategories}
                  summaries={metrics.expenseCategories}
                  totalPlan={metrics.totalExpensePlan}
                  totalFact={metrics.totalExpenseFact}
                  showItemDescriptions={false}
                  onChange={(expenseCategories) =>
                    setState((prev) => ({
                      ...prev,
                      budget: { ...prev.budget, expenseCategories },
                    }))
                  }
                />
              </div>

              <div
                className={`min-w-0 ${
                  mobileSection === 'incomes' ? 'block' : 'hidden lg:block'
                }`}
              >
                <BudgetTreeEditor
                  flow="income"
                  categories={state.budget.incomeCategories}
                  summaries={metrics.incomeCategories}
                  totalPlan={metrics.totalIncomePlan}
                  totalFact={metrics.totalIncomeFact}
                  showItemDescriptions={false}
                  onChange={(incomeCategories) =>
                    setState((prev) => ({
                      ...prev,
                      budget: { ...prev.budget, incomeCategories },
                    }))
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* ВКЛАДКА 3: АНАЛИТИКА И ПЕСОЧНИЦА «А ЧТО ЕСЛИ?» */}
        {activeTab === 'analytics' && (
          <div className="space-y-4">
            <StressTestSandbox
              metrics={metrics}
              config={state.stressTest}
              result={stressResult}
              currentReserve={state.family.initialReserve}
              onChange={(stressTest) => setState((prev) => ({ ...prev, stressTest }))}
            />

            <EconomicInsightsList insights={insights} />
          </div>
        )}
      </main>

      <AppFooter
        contour="seminar"
        onOpenLocalModal={() => setIsLocalModalOpen(true)}
      />

      <ShareLinkModal
        isOpen={isShareOpen}
        state={state}
        onClose={() => setIsShareOpen(false)}
        onExportJson={() => exportSeminarJsonFile(state)}
        onImportState={(imported) => {
          setState(imported);
          setNotice({
            type: 'ok',
            text: `Загружен расчёт семьи «${imported.family.familyName}».`,
          });
        }}
      />

      <LocalAppModal
        isOpen={isLocalModalOpen}
        onClose={() => setIsLocalModalOpen(false)}
      />

      <PrintReport
        contour="seminar"
        monthLabel={monthLabel}
        budget={state.budget}
        metrics={metrics}
        insights={insights}
        currentReserve={state.family.initialReserve}
        family={state.family}
        stressConfig={state.stressTest}
        stressResult={stressResult}
      />
    </div>
  );
}