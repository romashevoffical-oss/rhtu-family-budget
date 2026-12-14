import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  BarChart3,
  Download,
  GraduationCap,
  Moon,
  Printer,
  Share2,
  Sun,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { BudgetTreeEditor } from '../../components/shared/BudgetTreeEditor';
import {
  categoriesToDonutSlices,
  ExpenseDonutChart,
  PlanFactBarChart,
  Rule503020Chart,
} from '../../components/shared/Charts';
import { EconomicInsightsList, KpiCards } from '../../components/shared/KpiCards';
import { PrintReport } from '../../components/shared/PrintReport';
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
  FamilyPassportCard,
  LocalAppPromoCard,
  ShareLinkModal,
  StressTestPanel,
} from './SeminarWidgets';

export interface SeminarAppProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

type SeminarTab = 'budget' | 'analytics';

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
  const [activeTab, setActiveTab] = useState<SeminarTab>('budget');
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    boot.fromSharedUrl
      ? { type: 'ok', text: 'Расчёт учебной семьи успешно открыт по короткой ссылке.' }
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

  const donutSlices = useMemo(
    () => categoriesToDonutSlices(metrics.expenseCategories),
    [metrics.expenseCategories]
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
          ? 'Загружен чистый шаблон для новой подгруппы.'
          : `Загружен демонстрационный кейс «${preset.family.familyName}».`,
    });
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
        text: `Кейс «${imported.family.familyName}» успешно загружен из файла.`,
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
      {/* Скрытый инпут импорта JSON */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => void handleImportJsonChange(e)}
        className="hidden"
      />

      {/* Шапка Контура 1 */}
      <header className="glass-header sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/25 shrink-0">
              <GraduationCap size={22} />
            </div>
            <div>
              <h1 className="font-bold text-base sm:text-lg tracking-tight leading-tight">
                Семейный Бюджет
              </h1>
              <p className="text-[11px] sm:text-xs text-blue-700 dark:text-blue-400 font-medium">
                Экономический практикум • РХТУ им. Д. И. Менделеева
              </p>
            </div>
          </div>

          {/* Переключатель вкладок + действия */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl p-1 glass-panel">
              <button
                type="button"
                onClick={() => setActiveTab('budget')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'budget'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                }`}
              >
                <Table2 size={14} />
                <span>Бюджет</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'analytics'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                }`}
              >
                <BarChart3 size={14} />
                <span>Аналитика и Стресс-тест</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsShareOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-panel hover:border-blue-400 text-xs font-semibold transition cursor-pointer"
              title="Сжать расчёт в короткую ссылку для отправки преподавателю или подгруппе"
            >
              <Share2 size={15} className="text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">Ссылка</span>
            </button>

            <button
              type="button"
              onClick={() => exportSeminarJsonFile(state)}
              className="p-2 rounded-xl glass-panel hover:border-blue-400 transition cursor-pointer"
              title="Сохранить расчёт в файл .json"
            >
              <Download size={16} />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-xl glass-panel hover:border-blue-400 transition cursor-pointer"
              title="Загрузить расчёт из файла .json"
            >
              <Upload size={16} />
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition cursor-pointer"
              title="Сформировать печатный отчёт или сохранить в PDF"
            >
              <Printer size={15} />
              <span className="hidden md:inline">Отчёт PDF</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-xl glass-panel hover:border-blue-400 transition cursor-pointer"
              title="Переключить светлую / тёмную тему"
            >
              {theme === 'light' ? (
                <Moon size={17} />
              ) : (
                <Sun size={17} className="text-amber-400" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Основная рабочая область */}
      <main className="max-w-6xl mx-auto w-full px-4 py-5 space-y-5 flex-1 no-print">
        {notice && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-3 border ${
              notice.type === 'ok'
                ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50/90 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <FamilyPassportCard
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

        <KpiCards
          metrics={metrics}
          contour="seminar"
          currentReserve={state.family.initialReserve}
          membersCount={state.family.membersCount}
        />

        {activeTab === 'budget' ? (
          <div className="space-y-6">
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

            <EconomicInsightsList insights={insights} />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <ExpenseDonutChart slices={donutSlices} />
              <PlanFactBarChart categories={metrics.expenseCategories} />
            </div>

            <Rule503020Chart
              breakdown={metrics.rule503020}
              totalIncomeFact={metrics.totalIncomeFact}
            />

            <StressTestPanel
              config={state.stressTest}
              result={stressResult}
              currentReserve={state.family.initialReserve}
              onChange={(stressTest) => setState((prev) => ({ ...prev, stressTest }))}
            />

            <EconomicInsightsList insights={insights} />
          </div>
        )}

        <LocalAppPromoCard />
      </main>

      <footer className="max-w-6xl mx-auto w-full px-4 py-4 text-center text-xs text-slate-400 dark:text-slate-500 no-print">
        Учебный тренажёр расчёта семейного бюджета • РХТУ им. Д. И. Менделеева • Данные хранятся
        локально в вашем браузере
      </footer>

      {/* Модальное окно шаринга короткой ссылки */}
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

      {/* Академический печатный макет для защиты семинара */}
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