import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  CalendarRange,
  FlaskConical,
  HardDrive,
  LayoutDashboard,
  Moon,
  PiggyBank,
  Printer,
  ShieldAlert,
  Sun,
  Table2,
  UploadCloud,
  X,
} from 'lucide-react';
import { BudgetTreeEditor } from '../../components/shared/BudgetTreeEditor';
import { EconomicInsightsList } from '../../components/shared/KpiCards';
import { OverviewTab } from '../../components/shared/OverviewTab';
import { PrintReport } from '../../components/shared/PrintReport';
import { StressTestSandbox } from '../../components/shared/StressTestSandbox';
import {
  calculateCumulativeReserves,
  calculatePeriodAnalytics,
  createNextMonthInProfile,
  formatMonthLabel,
  getSortedProfileMonthKeys,
  isValidMonthKey,
  resolveAnalyticsPresetRange,
  syncMasterTemplateFromMonth,
  updateProfileMonth,
  type AnalyticsPresetMonths,
} from '../../core/analytics';
import {
  calculateMonthMetrics,
  calculateStressTest,
  generateEconomicInsights,
} from '../../core/calculator';
import {
  createSandboxProfile,
  getCurrentMonthKey,
  instantiateMonthFromTemplate,
  rub,
} from '../../core/defaults';
import { formatMoney, formatSignedMoney } from '../../core/money';
import {
  getBackupStatus,
  importPersonalBackupFromFile,
  listRecoverySnapshots,
  loadPersonalDatabase,
  markPersonalDatabaseDirty,
  restoreFromSnapshot,
  savePersonalBackupToFile,
  savePersonalDatabase,
  saveRecoverySnapshot,
  type BackupSnapshot,
} from '../../core/storage';
import type {
  Kopecks,
  MonthBudget,
  MonthKey,
  PersonalDatabase,
  PersonalProfile,
  StressTestConfig,
  ThemeMode,
} from '../../core/types';
import { PeriodAnalyticsView } from './PeriodAnalyticsView';
import { PersonalToolbar } from './PersonalToolbar';

export interface PersonalAppProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

type PersonalTab = 'overview' | 'budget' | 'analytics';
type AnalyticsSubMode = 'period' | 'stress';
type MobilePersonalSection = 'expenses' | 'incomes';

export function PersonalApp({ theme, onToggleTheme }: PersonalAppProps) {
  const [db, setDb] = useState<PersonalDatabase | null>(null);
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([]);
  const [activeTab, setActiveTab] = useState<PersonalTab>('overview');
  const [analyticsMode, setAnalyticsMode] = useState<AnalyticsSubMode>('period');
  const [mobileSection, setMobileSection] = useState<MobilePersonalSection>('expenses');
  const [stressConfig, setStressConfig] = useState<StressTestConfig>({
    inflationPercent: 10,
    loseAdditionalIncome: true,
    unexpectedExpense: rub(30_000),
  });
  const [periodRange, setPeriodRange] = useState<{ start: MonthKey; end: MonthKey } | null>(
    null
  );
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dbRef = useRef<PersonalDatabase | null>(null);

  useEffect(() => {
    dbRef.current = db;
  }, [db]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const loadedDb = await loadPersonalDatabase();
      const loadedSnaps = await listRecoverySnapshots();
      if (!mounted) return;
      setDb(loadedDb);
      setSnapshots(loadedSnaps);

      const firstProf =
        loadedDb.profiles.find((p) => p.id === loadedDb.activeProfileId) ??
        loadedDb.profiles[0];
      if (firstProf) {
        const defaultRange = resolveAnalyticsPresetRange(firstProf, 6);
        setPeriodRange({ start: defaultRange.startMonth, end: defaultRange.endMonth });
        if (Object.keys(firstProf.months).length < 2) {
          setAnalyticsMode('stress');
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const refreshSnapshots = useCallback(async () => {
    const list = await listRecoverySnapshots();
    setSnapshots(list);
  }, []);

  const commitDbUpdate = useCallback(
    (
      updater: (prev: PersonalDatabase) => PersonalDatabase,
      snapshotReason?: string
    ) => {
      setDb((prev) => {
        if (!prev) return prev;
        const next = markPersonalDatabaseDirty(updater(prev));
        void savePersonalDatabase(next);
        if (snapshotReason) {
          void saveRecoverySnapshot(next, snapshotReason).then(() => refreshSnapshots());
        }
        return next;
      });
    },
    [refreshSnapshots]
  );

  const handleSaveBackup = useCallback(async (forceSaveAs = false) => {
    const current = dbRef.current;
    if (!current) return;
    const res = await savePersonalBackupToFile(current, { forceSaveAs });
    if (res.saved) {
      setDb(res.database);
      setNotice({
        type: 'ok',
        text: `Резервная копия сохранена (${res.fileName ?? '.budget.json'}).`,
      });
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
        e.preventDefault();
        void handleSaveBackup(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveBackup]);

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const imported = await importPersonalBackupFromFile(
          file,
          dbRef.current ?? undefined
        );
        setDb(imported);
        await refreshSnapshots();
        const prof =
          imported.profiles.find((p) => p.id === imported.activeProfileId) ??
          imported.profiles[0];
        if (prof) {
          const r = resolveAnalyticsPresetRange(prof, 6);
          setPeriodRange({ start: r.startMonth, end: r.endMonth });
        }
        setNotice({
          type: 'ok',
          text: `База загружена из файла «${file.name}» (профилей: ${imported.profiles.length}).`,
        });
      } catch (err) {
        setNotice({
          type: 'err',
          text: err instanceof Error ? err.message : 'Ошибка чтения файла бэкапа.',
        });
      }
    },
    [refreshSnapshots]
  );

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void handleImportFile(file);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleImportFile(file);
    }
  };

  const activeProfile: PersonalProfile | null = useMemo(() => {
    if (!db) return null;
    return (
      db.profiles.find((p) => p.id === db.activeProfileId) ?? db.profiles[0] ?? null
    );
  }, [db]);

  const activeMonthKey: MonthKey = useMemo(() => {
    if (!activeProfile) return getCurrentMonthKey();
    if (activeProfile.months[activeProfile.activeMonthKey]) {
      return activeProfile.activeMonthKey;
    }
    const keys = getSortedProfileMonthKeys(activeProfile);
    return keys[keys.length - 1] ?? getCurrentMonthKey();
  }, [activeProfile]);

  const activeMonth: MonthBudget | null = useMemo(() => {
    if (!activeProfile) return null;
    return (
      activeProfile.months[activeMonthKey] ??
      instantiateMonthFromTemplate(activeMonthKey, activeProfile.masterTemplate)
    );
  }, [activeProfile, activeMonthKey]);

  const reserveSnapshots = useMemo(
    () => (activeProfile ? calculateCumulativeReserves(activeProfile) : {}),
    [activeProfile]
  );

  const currentReserveSnap = reserveSnapshots[activeMonthKey];
  const openingReserve =
    currentReserveSnap?.openingReserve ?? activeProfile?.initialReserve ?? 0;

  const metrics = useMemo(
    () =>
      activeMonth
        ? calculateMonthMetrics(activeMonth, { currentReserve: openingReserve })
        : null,
    [activeMonth, openingReserve]
  );

  const closingReserve =
    currentReserveSnap?.closingReserve ?? openingReserve + (metrics?.netFact ?? 0);

  const insights = useMemo(
    () =>
      metrics
        ? generateEconomicInsights(metrics, { currentReserve: openingReserve })
        : [],
    [metrics, openingReserve]
  );

  const stressResult = useMemo(
    () =>
      metrics
        ? calculateStressTest(metrics, stressConfig, closingReserve)
        : null,
    [metrics, stressConfig, closingReserve]
  );

  const effectiveRange = useMemo(() => {
    if (periodRange) return periodRange;
    if (!activeProfile) {
      const now = getCurrentMonthKey();
      return { start: now, end: now };
    }
    const r = resolveAnalyticsPresetRange(activeProfile, 6);
    return { start: r.startMonth, end: r.endMonth };
  }, [periodRange, activeProfile]);

  const periodAnalytics = useMemo(
    () =>
      activeProfile
        ? calculatePeriodAnalytics(
            activeProfile,
            effectiveRange.start,
            effectiveRange.end
          )
        : null,
    [activeProfile, effectiveRange]
  );

  if (!db || !activeProfile || !activeMonth || !metrics || !stressResult) {
    return (
      <div className="min-h-screen rhtu-ambient-bg flex items-center justify-center p-4">
        <div className="glass-card rounded-2xl px-6 py-5 text-sm font-semibold text-blue-700 dark:text-blue-300">
          Загрузка локальной базы бюджетов...
        </div>
      </div>
    );
  }

  const backupStatus = getBackupStatus(db);
  const monthLabel = formatMonthLabel(activeMonthKey, 'long');
  const totalProfileMonthsCount = Object.keys(activeProfile.months).length;

  const updateActiveProfile = (
    updater: (prof: PersonalProfile) => PersonalProfile,
    snapshotReason?: string
  ) => {
    commitDbUpdate(
      (prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === activeProfile.id ? updater(p) : p
        ),
      }),
      snapshotReason
    );
  };

  const handleCreateNextMonth = (customKey?: MonthKey) => {
    let createdKey: MonthKey = activeMonthKey;
    updateActiveProfile((prof) => {
      const nextProf = createNextMonthInProfile(prof, customKey);
      createdKey = nextProf.activeMonthKey;
      return nextProf;
    }, 'Создание нового месяца');

    setPeriodRange((prev) =>
      prev && createdKey > prev.end ? { ...prev, end: createdKey } : prev
    );
    setNotice({
      type: 'ok',
      text: `Открыт ${formatMonthLabel(createdKey, 'long')} по живому шаблону (План перенесён, Факт = 0 ₽).`,
    });
  };

  const handleDeleteMonth = (monthKeyToDelete: MonthKey) => {
    const keys = getSortedProfileMonthKeys(activeProfile);
    if (keys.length <= 1) return;

    updateActiveProfile((prof) => {
      const nextMonths = { ...prof.months };
      delete nextMonths[monthKeyToDelete];
      const remaining = Object.keys(nextMonths).filter(isValidMonthKey).sort();
      const fallbackKey = remaining[remaining.length - 1] ?? getCurrentMonthKey();
      return {
        ...prof,
        activeMonthKey: fallbackKey,
        months: nextMonths,
      };
    }, `Удаление месяца ${monthKeyToDelete}`);
  };

  const handleApplyPeriodPreset = (presetMonths: AnalyticsPresetMonths) => {
    const r = resolveAnalyticsPresetRange(activeProfile, presetMonths);
    setPeriodRange({ start: r.startMonth, end: r.endMonth });
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="min-h-screen rhtu-ambient-bg flex flex-col relative"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-blue-950/60 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none no-print">
          <div className="glass-card rounded-3xl p-8 border-2 border-dashed border-blue-400 text-center space-y-2 max-w-md">
            <UploadCloud size={42} className="mx-auto text-blue-500" />
            <div className="text-lg font-bold">Отпустите файл .budget.json</div>
            <p className="text-xs text-slate-500 dark:text-slate-300">
              Текущие данные перед импортом сохранятся в точку восстановления браузера
            </p>
          </div>
        </div>
      )}

      {/* Тонкая стеклянная шапка Контура 2 с 3 вкладками */}
      <header className="glass-bar sticky top-0 z-30 no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shadow-blue-600/25 shrink-0">
              <HardDrive size={19} />
            </div>
            <div>
              <h1 className="font-bold text-sm sm:text-base tracking-tight leading-tight">
                Семейный Бюджет
              </h1>
              <p className="text-[11px] text-blue-700 dark:text-blue-400 font-medium">
                {activeProfile.name} • {monthLabel}
              </p>
            </div>
          </div>

          {/* Единый переключатель 3 вкладок */}
          <nav
            aria-label="Разделы приложения"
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
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
              title="Печать или выгрузка PDF-отчёта"
            >
              <Printer size={14} />
              <span className="hidden sm:inline">PDF</span>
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

      {/* Рабочая область: лента Год/Месяц поверх всех трёх вкладок */}
      <main className="max-w-7xl mx-auto w-full px-3 sm:px-5 py-3 space-y-3.5 flex-1 no-print">
        <PersonalToolbar
          profiles={db.profiles}
          activeProfile={activeProfile}
          activeMonthKey={activeMonthKey}
          backupStatus={backupStatus}
          snapshots={snapshots}
          onSelectProfile={(profileId) => {
            const target = db.profiles.find((p) => p.id === profileId);
            commitDbUpdate((prev) => ({ ...prev, activeProfileId: profileId }));
            if (target) {
              const r = resolveAnalyticsPresetRange(target, 6);
              setPeriodRange({ start: r.startMonth, end: r.endMonth });
            }
          }}
          onCreateProfile={(name) => {
            const created = createSandboxProfile(name);
            commitDbUpdate(
              (prev) => ({
                ...prev,
                activeProfileId: created.id,
                profiles: [...prev.profiles, created],
              }),
              `Создание профиля ${name}`
            );
            const r = resolveAnalyticsPresetRange(created, 6);
            setPeriodRange({ start: r.startMonth, end: r.endMonth });
          }}
          onUpdateProfileMeta={(patch: { name?: string; initialReserve?: Kopecks }) => {
            updateActiveProfile((prof) => ({
              ...prof,
              ...(patch.name !== undefined ? { name: patch.name } : {}),
              ...(patch.initialReserve !== undefined
                ? { initialReserve: patch.initialReserve }
                : {}),
            }));
          }}
          onDeleteActiveProfile={() => {
            if (db.profiles.length <= 1) return;
            const remaining = db.profiles.filter((p) => p.id !== activeProfile.id);
            const nextActive = remaining[0];
            if (!nextActive) return;
            commitDbUpdate(
              (prev) => ({
                ...prev,
                activeProfileId: nextActive.id,
                profiles: remaining,
              }),
              `Удаление профиля ${activeProfile.name}`
            );
          }}
          onSelectMonth={(monthKey) => {
            updateActiveProfile((prof) => ({ ...prof, activeMonthKey: monthKey }));
          }}
          onCreateNextMonth={handleCreateNextMonth}
          onDeleteMonth={handleDeleteMonth}
          onToggleAutoSyncTemplate={(autoSyncTemplate) => {
            updateActiveProfile((prof) => ({ ...prof, autoSyncTemplate }));
          }}
          onForceSyncTemplate={() => {
            updateActiveProfile(
              (prof) => syncMasterTemplateFromMonth(prof, activeMonthKey),
              'Ручное обновление живого шаблона'
            );
          }}
          onSaveBackup={(forceSaveAs) => void handleSaveBackup(forceSaveAs)}
          onOpenBackupFile={() => fileInputRef.current?.click()}
          onRestoreSnapshot={(snapshotId) => {
            void (async () => {
              const restored = await restoreFromSnapshot(snapshotId);
              if (restored) {
                setDb(restored);
                setNotice({
                  type: 'ok',
                  text: 'База восстановлена из локального снимка.',
                });
              }
            })();
          }}
        />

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

        {/* ВКЛАДКА 1: ОБЗОР ВЫБРАННОГО МЕСЯЦА */}
        {activeTab === 'overview' && (
          <OverviewTab
            contour="personal"
            budget={activeMonth}
            metrics={metrics}
            insights={insights}
            currentReserve={openingReserve}
            closingReserve={closingReserve}
            onGoToBudget={() => setActiveTab('budget')}
            onGoToAnalytics={() => setActiveTab('analytics')}
          />
        )}

        {/* ВКЛАДКА 2: БЮДЖЕТ (РАСХОДЫ СЛЕВА — ДОХОДЫ, КОПИЛКА И ЗАМЕТКИ СПРАВА) */}
        {activeTab === 'budget' && (
          <div className="space-y-3">
            {/* Сводная полоса месяца + мобильный переключатель */}
            <div className="glass-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                <span className="font-semibold text-blue-700 dark:text-blue-300">
                  {monthLabel}
                </span>
                <span className="text-slate-500">
                  Доходы:{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {formatMoney(metrics.totalIncomeFact)}
                  </strong>
                </span>
                <span className="text-slate-500">
                  Расходы:{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {formatMoney(metrics.totalExpenseFact)}
                  </strong>
                </span>
                <span className="text-slate-500">
                  Баланс:{' '}
                  <strong
                    className={
                      metrics.netFact >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {formatSignedMoney(metrics.netFact)}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-2 lg:hidden w-full sm:w-auto rounded-xl p-0.5 glass-inset">
                <button
                  type="button"
                  onClick={() => setMobileSection('expenses')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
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
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    mobileSection === 'incomes'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Доходы и заметки
                </button>
              </div>

              <span className="hidden lg:inline text-[11px] text-slate-400">
                В ячейках можно складывать чеки через «+» и «−» (например: 1550+3400-120)
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Левая колонка (7/12): Расходы */}
              <div
                className={`lg:col-span-7 ${
                  mobileSection === 'expenses' ? 'block' : 'hidden lg:block'
                }`}
              >
                <BudgetTreeEditor
                  flow="expense"
                  categories={activeMonth.expenseCategories}
                  summaries={metrics.expenseCategories}
                  totalPlan={metrics.totalExpensePlan}
                  totalFact={metrics.totalExpenseFact}
                  showItemDescriptions={true}
                  netBalanceFooter={{
                    netPlan: metrics.netPlan,
                    netFact: metrics.netFact,
                  }}
                  onChange={(expenseCategories) =>
                    updateActiveProfile((prof) =>
                      updateProfileMonth(prof, { ...activeMonth, expenseCategories })
                    )
                  }
                />
              </div>

              {/* Правая колонка (5/12): Доходы + Копилка месяца + Заметки и чек-лист */}
              <div
                className={`lg:col-span-5 space-y-4 ${
                  mobileSection === 'incomes' ? 'block' : 'hidden lg:block'
                }`}
              >
                <BudgetTreeEditor
                  flow="income"
                  categories={activeMonth.incomeCategories}
                  summaries={metrics.incomeCategories}
                  totalPlan={metrics.totalIncomePlan}
                  totalFact={metrics.totalIncomeFact}
                  showItemDescriptions={true}
                  onChange={(incomeCategories) =>
                    updateActiveProfile((prof) =>
                      updateProfileMonth(prof, { ...activeMonth, incomeCategories })
                    )
                  }
                />

                {/* Движение сквозной копилки в этом месяце */}
                <div className="glass-card rounded-2xl p-4 space-y-2.5 tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold inline-flex items-center gap-1.5">
                      <PiggyBank size={15} className="text-blue-600 dark:text-blue-400" />
                      <span>Накопления ({monthLabel})</span>
                    </span>
                    <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
                      {formatMoney(closingReserve)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2 rounded-xl glass-inset">
                      <div className="text-[10px] text-slate-500">На начало</div>
                      <div className="font-semibold mt-0.5">{formatMoney(openingReserve)}</div>
                    </div>
                    <div className="p-2 rounded-xl glass-inset">
                      <div className="text-[10px] text-slate-500">План остатка</div>
                      <div className="font-semibold mt-0.5">
                        {formatSignedMoney(metrics.netPlan)}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl glass-inset">
                      <div className="text-[10px] text-slate-500">Факт в копилку</div>
                      <div
                        className={`font-bold mt-0.5 ${
                          metrics.netFact >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatSignedMoney(metrics.netFact)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Поле для чек-листа / подарков / крупных плановых трат месяца */}
                <div className="glass-card rounded-2xl p-4 space-y-2">
                  <label className="block text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                    Заметки и чек-лист месяца ({monthLabel})
                  </label>
                  <textarea
                    rows={4}
                    value={activeMonth.monthNote ?? ''}
                    onChange={(e) =>
                      updateActiveProfile((prof) =>
                        updateProfileMonth(prof, {
                          ...activeMonth,
                          monthNote: e.target.value,
                        })
                      )
                    }
                    placeholder="Например: заполнено по картам до 25 числа, список подарков, разовые крупные покупки..."
                    className="w-full text-xs rounded-xl p-2.5 bg-white/90 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-blue-500 resize-y leading-relaxed"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ВКЛАДКА 3: АНАЛИТИКА (ПЕРЕКЛЮЧАТЕЛЬ ДИНАМИКА 2–24 МЕС. | ПЕСОЧНИЦА «А ЧТО ЕСЛИ?») */}
        {activeTab === 'analytics' && (
          <div className="space-y-3.5">
            <div className="glass-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {analyticsMode === 'period'
                  ? 'Сквозное сравнение доходов, расходов и копилки между месяцами'
                  : `Моделирование шоков на базе месяца «${monthLabel}» и копилки ${formatMoney(closingReserve)}`}
              </div>

              <div className="inline-flex rounded-xl p-0.5 glass-inset">
                <button
                  type="button"
                  onClick={() => setAnalyticsMode('period')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    analyticsMode === 'period'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                  }`}
                >
                  <CalendarRange size={13} />
                  <span>Динамика 2–24 мес. ({totalProfileMonthsCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnalyticsMode('stress')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    analyticsMode === 'stress'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                  }`}
                >
                  <ShieldAlert size={13} />
                  <span>Песочница «А что если?»</span>
                </button>
              </div>
            </div>

            {analyticsMode === 'period' && periodAnalytics ? (
              <PeriodAnalyticsView
                startMonth={effectiveRange.start}
                endMonth={effectiveRange.end}
                analytics={periodAnalytics}
                onChangeRange={(start, end) => setPeriodRange({ start, end })}
                onApplyPreset={handleApplyPeriodPreset}
                onCreateNextMonth={() => handleCreateNextMonth()}
              />
            ) : (
              <div className="space-y-4">
                <StressTestSandbox
                  metrics={metrics}
                  config={stressConfig}
                  result={stressResult}
                  currentReserve={closingReserve}
                  onChange={setStressConfig}
                />
                <EconomicInsightsList insights={insights} />
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="max-w-7xl mx-auto w-full px-4 py-2.5 text-center text-[11px] text-slate-400 dark:text-slate-500 no-print">
        Локальная версия • Данные хранятся только на вашем ПК • <code>Ctrl + S</code> — быстрый
        бэкап, перетащите <code>.budget.json</code> в окно для импорта
      </footer>

      <PrintReport
        contour="personal"
        monthLabel={monthLabel}
        budget={activeMonth}
        metrics={metrics}
        insights={insights}
        currentReserve={openingReserve}
        closingReserve={closingReserve}
        profileName={activeProfile.name}
        periodAnalytics={periodAnalytics}
      />
    </div>
  );
}