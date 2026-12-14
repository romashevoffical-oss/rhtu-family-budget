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
  HardDrive,
  Moon,
  PieChart,
  Printer,
  Sun,
  Table2,
  UploadCloud,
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
  generateEconomicInsights,
} from '../../core/calculator';
import {
  createSandboxProfile,
  getCurrentMonthKey,
  instantiateMonthFromTemplate,
} from '../../core/defaults';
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
  ThemeMode,
} from '../../core/types';
import { PeriodAnalyticsView } from './PeriodAnalyticsView';
import { PersonalToolbar } from './PersonalToolbar';

export interface PersonalAppProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

type PersonalTab = 'month' | 'charts' | 'period';

export function PersonalApp({ theme, onToggleTheme }: PersonalAppProps) {
  const [db, setDb] = useState<PersonalDatabase | null>(null);
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([]);
  const [activeTab, setActiveTab] = useState<PersonalTab>('month');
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

  // Загрузка базы профилей из IndexedDB при старте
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

  // Глобальный хоткей Ctrl + S / Cmd + S (работает и на русской раскладке по KeyS)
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
          text: `База успешно загружена из файла «${file.name}» (профилей: ${imported.profiles.length}).`,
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

  if (!db || !activeProfile || !activeMonth || !metrics) {
    return (
      <div className="min-h-screen rhtu-ambient-bg flex items-center justify-center p-4">
        <div className="glass-panel rounded-2xl px-6 py-5 text-sm font-semibold text-blue-700 dark:text-blue-300">
          Загрузка локальной базы бюджетов...
        </div>
      </div>
    );
  }

  const backupStatus = getBackupStatus(db);
  const monthLabel = formatMonthLabel(activeMonthKey, 'long');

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
      text: `Открыт месяц ${formatMonthLabel(createdKey, 'long')} по живому шаблону (План перенесён, Факт = 0 ₽).`,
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

      {/* Оверлей Drag-and-Drop для быстрого импорта .budget.json */}
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-blue-950/60 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none no-print">
          <div className="glass-panel rounded-3xl p-8 border-2 border-dashed border-blue-400 text-center space-y-2 max-w-md">
            <UploadCloud size={42} className="mx-auto text-blue-500" />
            <div className="text-lg font-bold">Отпустите файл .budget.json</div>
            <p className="text-xs text-slate-500 dark:text-slate-300">
              Перед импортом текущее состояние будет автоматически сохранено в точку восстановления
            </p>
          </div>
        </div>
      )}

      {/* Шапка Контура 2 */}
      <header className="glass-header sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/25 shrink-0">
              <HardDrive size={21} />
            </div>
            <div>
              <h1 className="font-bold text-base sm:text-lg tracking-tight leading-tight">
                Семейный Бюджет • Локальная версия
              </h1>
              <p className="text-[11px] sm:text-xs text-blue-700 dark:text-blue-400 font-medium">
                {activeProfile.name} • {monthLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl p-1 glass-panel">
              <button
                type="button"
                onClick={() => setActiveTab('month')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'month'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                }`}
              >
                <Table2 size={14} />
                <span>Бюджет месяца</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('charts')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'charts'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                }`}
              >
                <PieChart size={14} />
                <span>Диаграммы</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('period')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'period'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                }`}
              >
                <CalendarRange size={14} />
                <span>Аналитика 2–24 мес.</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition cursor-pointer"
              title="Распечатать отчёт или сохранить в PDF"
            >
              <Printer size={15} />
              <span className="hidden sm:inline">PDF</span>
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

      {/* Основной контент Контура 2 */}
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
                  text: 'База успешно восстановлена из локального снимка.',
                });
              }
            })();
          }}
        />

        {activeTab === 'period' && periodAnalytics ? (
          <PeriodAnalyticsView
            startMonth={effectiveRange.start}
            endMonth={effectiveRange.end}
            analytics={periodAnalytics}
            onChangeRange={(start, end) => setPeriodRange({ start, end })}
            onApplyPreset={handleApplyPeriodPreset}
            onCreateNextMonth={() => handleCreateNextMonth()}
          />
        ) : (
          <>
            <KpiCards
              metrics={metrics}
              contour="personal"
              currentReserve={openingReserve}
              closingReserve={closingReserve}
            />

            {activeTab === 'month' ? (
              <div className="space-y-6">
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

                <BudgetTreeEditor
                  flow="expense"
                  categories={activeMonth.expenseCategories}
                  summaries={metrics.expenseCategories}
                  totalPlan={metrics.totalExpensePlan}
                  totalFact={metrics.totalExpenseFact}
                  showItemDescriptions={true}
                  onChange={(expenseCategories) =>
                    updateActiveProfile((prof) =>
                      updateProfileMonth(prof, { ...activeMonth, expenseCategories })
                    )
                  }
                />

                {/* Заметка к месяцу */}
                <div className="glass-panel rounded-2xl p-4 space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Итоговая заметка к месяцу ({monthLabel})
                  </label>
                  <textarea
                    rows={2}
                    value={activeMonth.monthNote ?? ''}
                    onChange={(e) =>
                      updateActiveProfile((prof) =>
                        updateProfileMonth(prof, {
                          ...activeMonth,
                          monthNote: e.target.value,
                        })
                      )
                    }
                    placeholder="Крупные покупки, финансовые выводы месяца, планы на следующий период..."
                    className="w-full text-xs sm:text-sm rounded-xl p-3 bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-blue-500 resize-y"
                  />
                </div>

                <EconomicInsightsList insights={insights} />
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <ExpenseDonutChart
                    slices={categoriesToDonutSlices(metrics.expenseCategories)}
                  />
                  <PlanFactBarChart categories={metrics.expenseCategories} />
                </div>

                <Rule503020Chart
                  breakdown={metrics.rule503020}
                  totalIncomeFact={metrics.totalIncomeFact}
                />

                <EconomicInsightsList insights={insights} />
              </div>
            )}
          </>
        )}
      </main>

      <footer className="max-w-6xl mx-auto w-full px-4 py-4 text-center text-xs text-slate-400 dark:text-slate-500 no-print">
        Автономное приложение ведения семейного бюджета • Все данные хранятся только на вашем
        устройстве • Перетащите файл <code>.budget.json</code> в окно для импорта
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