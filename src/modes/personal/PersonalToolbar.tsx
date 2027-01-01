import { useState } from 'react';
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  History,
  Plus,
  RefreshCw,
  Save,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { MoneyInput } from '../../components/shared/MoneyInput';
import {
  formatMonthLabel,
  getNextMonthKey,
  getSortedProfileMonthKeys,
} from '../../core/analytics';
import { formatMoney } from '../../core/money';
import type { BackupSnapshot, BackupStatusInfo } from '../../core/storage';
import type { Kopecks, MonthKey, PersonalProfile } from '../../core/types';

export interface PersonalToolbarProps {
  profiles: PersonalProfile[];
  activeProfile: PersonalProfile;
  activeMonthKey: MonthKey;
  backupStatus: BackupStatusInfo;
  snapshots: BackupSnapshot[];
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (name: string) => void;
  onUpdateProfileMeta: (patch: { name?: string; initialReserve?: Kopecks }) => void;
  onDeleteActiveProfile: () => void;
  onSelectMonth: (monthKey: MonthKey) => void;
  onCreateNextMonth: (customMonthKey?: MonthKey) => void;
  onDeleteMonth: (monthKey: MonthKey) => void;
  onToggleAutoSyncTemplate: (enabled: boolean) => void;
  onForceSyncTemplate: () => void;
  onSaveBackup: (forceSaveAs?: boolean) => void;
  onOpenBackupFile: () => void;
  onRestoreSnapshot: (snapshotId: string) => void;
}

const MONTH_PILLS = [
  'Янв',
  'Фев',
  'Мар',
  'Апр',
  'Май',
  'Июн',
  'Июл',
  'Авг',
  'Сен',
  'Окт',
  'Ноя',
  'Дек',
] as const;

type OpenDrawer = 'none' | 'profile' | 'newProfile' | 'template' | 'snapshots';

export function PersonalToolbar({
  profiles,
  activeProfile,
  activeMonthKey,
  backupStatus,
  snapshots,
  onSelectProfile,
  onCreateProfile,
  onUpdateProfileMeta,
  onDeleteActiveProfile,
  onSelectMonth,
  onCreateNextMonth,
  onDeleteMonth,
  onToggleAutoSyncTemplate,
  onForceSyncTemplate,
  onSaveBackup,
  onOpenBackupFile,
  onRestoreSnapshot,
}: PersonalToolbarProps) {
  const activeYear = Number.parseInt(activeMonthKey.slice(0, 4), 10) || 2027;
  const [browsedYear, setBrowsedYear] = useState<number | null>(null);
  const [pendingCreateKey, setPendingCreateKey] = useState<MonthKey | null>(null);
  const [drawer, setDrawer] = useState<OpenDrawer>('none');
  const [newProfileName, setNewProfileName] = useState('');
  const [confirmDeleteProfile, setConfirmDeleteProfile] = useState(false);
  const [confirmDeleteMonth, setConfirmDeleteMonth] = useState(false);
  const [templateSyncedFlash, setTemplateSyncedFlash] = useState(false);

  const displayYear = browsedYear ?? activeYear;
  const monthKeys = getSortedProfileMonthKeys(activeProfile);
  const nextTemplateMonthKey = getNextMonthKey(activeProfile);

  const toggleDrawer = (target: OpenDrawer) => {
    setDrawer((prev) => (prev === target ? 'none' : target));
  };

  const handleMonthPillClick = (monthIndex: number) => {
    const key = `${String(displayYear).padStart(4, '0')}-${String(monthIndex + 1).padStart(
      2,
      '0'
    )}`;
    if (activeProfile.months[key]) {
      setPendingCreateKey(null);
      setBrowsedYear(null);
      setConfirmDeleteMonth(false);
      onSelectMonth(key);
    } else {
      setPendingCreateKey(key);
    }
  };

  const handleCreateProfileSubmit = () => {
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    onCreateProfile(trimmed);
    setNewProfileName('');
    setBrowsedYear(null);
    setDrawer('none');
  };

  const handleForceSyncClick = () => {
    onForceSyncTemplate();
    setTemplateSyncedFlash(true);
    setTimeout(() => setTemplateSyncedFlash(false), 1800);
  };

  return (
    <div className="space-y-2">
      {/* Главная компактная лента Год / 12 Месяцев + Профиль и Бэкап */}
      <div className="glass-card rounded-2xl px-3 py-2 flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
        {/* Левая часть: Переключатель года ‹ YYYY › + сетка 12 месяцев */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-xl glass-inset p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setBrowsedYear(displayYear - 1)}
              className="p-1 rounded-lg hover:bg-white/80 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Предыдущий год"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => setBrowsedYear(null)}
              className="px-2 py-0.5 text-xs font-bold tabular-nums cursor-pointer"
              title="Вернуться к году активного месяца"
            >
              {displayYear}
            </button>
            <button
              type="button"
              onClick={() => setBrowsedYear(displayYear + 1)}
              className="p-1 rounded-lg hover:bg-white/80 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Следующий год"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          {/* 12 месяцев выбранного года */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-full py-0.5 glass-scroll">
            {MONTH_PILLS.map((label, idx) => {
              const cellKey = `${String(displayYear).padStart(4, '0')}-${String(idx + 1).padStart(
                2,
                '0'
              )}`;
              const exists = Boolean(activeProfile.months[cellKey]);
              const isSelected = cellKey === activeMonthKey;
              const isPending = cellKey === pendingCreateKey;

              return (
                <button
                  key={cellKey}
                  type="button"
                  onClick={() => handleMonthPillClick(idx)}
                  title={
                    exists
                      ? `Открыть ${formatMonthLabel(cellKey, 'long')}`
                      : `Создать ${formatMonthLabel(cellKey, 'long')} по живому шаблону`
                  }
                  className={`relative px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isPending
                        ? 'bg-blue-100 dark:bg-blue-900/70 text-blue-800 dark:text-blue-200 ring-1 ring-blue-500'
                        : exists
                          ? 'bg-blue-500/12 dark:bg-blue-500/20 text-blue-800 dark:text-blue-200 hover:bg-blue-500/22'
                          : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {label}
                  {exists && !isSelected && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-blue-600 dark:bg-blue-400" />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setPendingCreateKey(null);
              setBrowsedYear(null);
              onCreateNextMonth();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer shrink-0"
            title={`Создать ${formatMonthLabel(nextTemplateMonthKey, 'long')} из живого шаблона (План переносится, Факт = 0)`}
          >
            <CalendarPlus size={13} />
            <span>+ {formatMonthLabel(nextTemplateMonthKey, 'short')}</span>
          </button>
        </div>

        {/* Правая часть: Профиль, Живой шаблон, Бэкап */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={activeProfile.id}
            onChange={(e) => {
              setConfirmDeleteProfile(false);
              setBrowsedYear(null);
              onSelectProfile(e.target.value);
            }}
            aria-label="Активный профиль"
            className="text-xs font-semibold py-1 px-2.5 rounded-lg glass-inset focus:outline-none focus:border-blue-500 cursor-pointer max-w-[160px]"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => toggleDrawer('profile')}
            className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
              drawer === 'profile'
                ? 'bg-blue-600 text-white'
                : 'glass-inset hover:border-blue-400 text-slate-600 dark:text-slate-300'
            }`}
            title="Настройки профиля, стартового резерва и удаление месяца"
          >
            <Settings2 size={14} />
          </button>

          <button
            type="button"
            onClick={() => toggleDrawer('newProfile')}
            className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
              drawer === 'newProfile'
                ? 'bg-blue-600 text-white'
                : 'glass-inset hover:border-blue-400 text-blue-700 dark:text-blue-300'
            }`}
            title="Создать новый профиль"
          >
            <Plus size={14} />
          </button>

          <button
            type="button"
            onClick={() => toggleDrawer('template')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
              drawer === 'template'
                ? 'bg-blue-600 text-white'
                : 'glass-inset hover:border-blue-400 text-slate-700 dark:text-slate-200'
            }`}
            title="Настройки живого шаблона перехода в следующий месяц"
          >
            <RefreshCw size={12} className={activeProfile.autoSyncTemplate ? 'text-blue-600 dark:text-blue-400' : ''} />
            <span>Шаблон</span>
          </button>

          <button
            type="button"
            onClick={() => onSaveBackup(false)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              backupStatus.light === 'dirty'
                ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
                : 'glass-inset hover:border-blue-400 text-slate-700 dark:text-slate-200'
            }`}
            title={
              backupStatus.light === 'dirty'
                ? `Несохранённых изменений: ${backupStatus.unsavedChangesCount}. Нажмите или используйте Ctrl+S`
                : 'Сохранить резервную копию .budget.json (Ctrl+S)'
            }
          >
            <span
              className={`w-2 h-2 rounded-full ${
                backupStatus.light === 'dirty'
                  ? 'bg-white animate-pulse'
                  : backupStatus.light === 'saved'
                    ? 'bg-emerald-500'
                    : 'bg-blue-500'
              }`}
            />
            <Save size={13} />
            <span>
              {backupStatus.light === 'dirty'
                ? `Бэкап (${backupStatus.unsavedChangesCount})`
                : 'Ctrl+S'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenBackupFile}
            className="p-1.5 rounded-lg glass-inset hover:border-blue-400 text-slate-600 dark:text-slate-300 transition cursor-pointer"
            title="Открыть файл базы .budget.json (или перетащите в окно)"
          >
            <FolderOpen size={14} />
          </button>

          <button
            type="button"
            onClick={() => toggleDrawer('snapshots')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
              drawer === 'snapshots'
                ? 'bg-blue-600 text-white'
                : 'glass-inset hover:border-blue-400 text-slate-600 dark:text-slate-300'
            }`}
            title="Точки автовосстановления в браузере"
          >
            <History size={13} />
            <span>{snapshots.length}</span>
          </button>
        </div>
      </div>

      {/* Подтверждение создания кликнутого пустого месяца из линейки */}
      {pendingCreateKey && (
        <div className="glass-card rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            Месяц <strong>{formatMonthLabel(pendingCreateKey, 'long')}</strong> ещё не создан.
            Развернуть его из живого шаблона (структура и План перенесутся, Факт = 0 ₽)?
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const keyToCreate = pendingCreateKey;
                setPendingCreateKey(null);
                setBrowsedYear(null);
                onCreateNextMonth(keyToCreate);
              }}
              className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
            >
              Создать месяц
            </button>
            <button
              type="button"
              onClick={() => setPendingCreateKey(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Выдвижная панель: Настройки профиля, резерва и удаление месяца */}
      {drawer === 'profile' && (
        <div className="glass-card rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Название профиля
            </label>
            <input
              type="text"
              value={activeProfile.name}
              onChange={(e) => onUpdateProfileMeta({ name: e.target.value })}
              className="w-full py-1.5 px-2.5 text-xs sm:text-sm rounded-lg border bg-white/90 dark:bg-slate-900 border-slate-200 dark:border-slate-700 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Стартовая копилка профиля ({formatMoney(activeProfile.initialReserve)})
            </label>
            <MoneyInput
              compact
              value={activeProfile.initialReserve}
              ariaLabel="Стартовые накопления профиля"
              onChange={(initialReserve) => onUpdateProfileMeta({ initialReserve })}
            />
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onSaveBackup(true)}
              className="px-2.5 py-1.5 rounded-lg glass-inset text-xs font-medium hover:border-blue-400 cursor-pointer"
            >
              Сохранить базу как...
            </button>

            {monthKeys.length > 1 &&
              (confirmDeleteMonth ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteMonth(false);
                    setDrawer('none');
                    onDeleteMonth(activeMonthKey);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Подтвердить удаление {formatMonthLabel(activeMonthKey, 'short')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteMonth(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 glass-inset cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Удалить месяц</span>
                </button>
              ))}

            {profiles.length > 1 &&
              (confirmDeleteProfile ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteProfile(false);
                    setDrawer('none');
                    onDeleteActiveProfile();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Удалить профиль?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteProfile(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 glass-inset cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Удалить профиль</span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Выдвижная панель: Новый профиль */}
      {drawer === 'newProfile' && (
        <div className="glass-card rounded-2xl p-3.5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold">Новый профиль (чистая песочница):</span>
          <input
            type="text"
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateProfileSubmit();
            }}
            placeholder="Например: Семейный / Личный / Отпуск"
            className="flex-1 min-w-[180px] py-1 px-2.5 text-xs sm:text-sm rounded-lg border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 focus:outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={handleCreateProfileSubmit}
            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            Создать
          </button>
          <button
            type="button"
            onClick={() => setDrawer('none')}
            className="px-2 py-1.5 rounded-lg text-xs text-slate-500 cursor-pointer"
          >
            Отмена
          </button>
        </div>
      )}

      {/* Выдвижная панель: Живой шаблон */}
      {drawer === 'template' && (
        <div className="glass-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={activeProfile.autoSyncTemplate}
              onChange={(e) => onToggleAutoSyncTemplate(e.target.checked)}
              className="rounded accent-blue-600 w-3.5 h-3.5 cursor-pointer"
            />
            <span>
              <strong>Автообновление живого шаблона:</strong> запоминать структуру, заметки и
              «План» последнего месяца для будущих месяцев (история прошлых месяцев защищена)
            </span>
          </label>

          <button
            type="button"
            onClick={handleForceSyncClick}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-100 transition cursor-pointer"
          >
            {templateSyncedFlash ? <Check size={13} /> : <RefreshCw size={13} />}
            <span>
              {templateSyncedFlash ? 'Шаблон обновлён!' : 'Сделать текущий месяц шаблоном'}
            </span>
          </button>
        </div>
      )}

      {/* Выдвижная панель: Снимки восстановления IndexedDB */}
      {drawer === 'snapshots' && (
        <div className="glass-card rounded-2xl p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Точки автовосстановления в браузере (до 5 последних)
            </span>
            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Закрыть
            </button>
          </div>
          {snapshots.length === 0 ? (
            <p className="text-xs text-slate-500">
              Снимки появятся автоматически при создании месяцев и перед импортом файлов.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
              {snapshots.map((snap) => (
                <div key={snap.id} className="py-1.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">
                      {new Date(snap.createdAt).toLocaleString('ru-RU')}
                    </span>{' '}
                    • <span className="text-slate-500">{snap.reason}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreSnapshot(snap.id);
                      setDrawer('none');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold cursor-pointer"
                  >
                    Восстановить
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}