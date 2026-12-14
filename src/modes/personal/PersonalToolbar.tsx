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
  UserCheck,
} from 'lucide-react';
import { MoneyInput } from '../../components/shared/MoneyInput';
import {
  formatMonthLabel,
  getNextMonthKey,
  getSortedProfileMonthKeys,
  isValidMonthKey,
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
  const [showProfileSettings, setShowProfileSettings] = useState(false);
  const [showNewProfileForm, setShowNewProfileForm] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [confirmDeleteProfile, setConfirmDeleteProfile] = useState(false);
  const [confirmDeleteMonth, setConfirmDeleteMonth] = useState(false);
  const [showCustomMonthPicker, setShowCustomMonthPicker] = useState(false);
  const [customMonthInput, setCustomMonthInput] = useState('');
  const [showSnapshots, setShowSnapshots] = useState(false);
  const [templateSyncedFlash, setTemplateSyncedFlash] = useState(false);

  const monthKeys = getSortedProfileMonthKeys(activeProfile);
  const currentIdx = monthKeys.indexOf(activeMonthKey);
  const prevKey = currentIdx > 0 ? monthKeys[currentIdx - 1] : undefined;
  const nextExistingKey =
    currentIdx >= 0 && currentIdx < monthKeys.length - 1
      ? monthKeys[currentIdx + 1]
      : undefined;
  const nextTemplateMonthKey = getNextMonthKey(activeProfile);

  const lightStyles =
    backupStatus.light === 'dirty'
      ? {
          dot: 'bg-amber-500 animate-pulse',
          badge:
            'bg-amber-50/90 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200',
          text: `Не сохранено в файл (${backupStatus.unsavedChangesCount})`,
        }
      : backupStatus.light === 'saved'
        ? {
            dot: 'bg-emerald-500',
            badge:
              'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200',
            text: backupStatus.linkedFileName
              ? `Сохранено: ${backupStatus.linkedFileName}`
              : 'Все изменения сохранены в бэкап',
          }
        : {
            dot: 'bg-blue-500',
            badge:
              'bg-blue-50/90 dark:bg-slate-800/80 border-blue-200/80 dark:border-slate-700 text-blue-800 dark:text-blue-200',
            text: 'База в браузере (рекомендуем сохранить .budget.json)',
          };

  const handleCreateProfileSubmit = () => {
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    onCreateProfile(trimmed);
    setNewProfileName('');
    setShowNewProfileForm(false);
  };

  const handleForceSyncClick = () => {
    onForceSyncTemplate();
    setTemplateSyncedFlash(true);
    setTimeout(() => setTemplateSyncedFlash(false), 1800);
  };

  return (
    <div className="space-y-3.5">
      {/* Верхняя полоса: Профили + Светофор локального бэкапа */}
      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Выбор и настройка профиля */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            <UserCheck size={15} className="text-blue-600 dark:text-blue-400" />
            <span>Профиль:</span>
          </div>

          <select
            value={activeProfile.id}
            onChange={(e) => {
              setConfirmDeleteProfile(false);
              onSelectProfile(e.target.value);
            }}
            aria-label="Активный профиль бюджета"
            className="text-xs sm:text-sm font-semibold py-1.5 px-3 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-blue-200 dark:border-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({Object.keys(p.months).length} мес.)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setShowProfileSettings((v) => !v);
              setShowNewProfileForm(false);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
              showProfileSettings
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white/75 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-blue-400'
            }`}
            title="Настройки профиля и стартового резерва"
          >
            <Settings2 size={14} />
            <span className="hidden sm:inline">Резерв: {formatMoney(activeProfile.initialReserve)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowNewProfileForm((v) => !v);
              setShowProfileSettings(false);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/70 hover:bg-blue-100 transition cursor-pointer"
          >
            <Plus size={14} />
            <span>Профиль</span>
          </button>
        </div>

        {/* Светофор статуса бэкапа + кнопки работы с файлом .budget.json */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium ${lightStyles.badge}`}
          >
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${lightStyles.dot}`} />
            <span className="truncate max-w-[230px]">{lightStyles.text}</span>
          </div>

          <button
            type="button"
            onClick={() => onSaveBackup(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition cursor-pointer"
            title="Сохранить резервную копию базы на диск (Ctrl + S)"
          >
            <Save size={14} />
            <span>Бэкап (Ctrl+S)</span>
          </button>

          <button
            type="button"
            onClick={() => onSaveBackup(true)}
            className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/75 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition cursor-pointer"
            title="Выбрать новый файл для сохранения базы"
          >
            Сохранить как
          </button>

          <button
            type="button"
            onClick={onOpenBackupFile}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/75 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition cursor-pointer"
            title="Загрузить базу .budget.json с компьютера (или перетащите файл в окно)"
          >
            <FolderOpen size={14} />
            <span className="hidden sm:inline">Открыть</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSnapshots((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
              showSnapshots
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white/75 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-blue-400'
            }`}
            title="Точки автовосстановления в IndexedDB (до 5 снимков)"
          >
            <History size={14} />
            <span>{snapshots.length}</span>
          </button>
        </div>
      </div>

      {/* Форма создания нового профиля-песочницы */}
      {showNewProfileForm && (
        <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold">Новый профиль (чистая песочница):</span>
          <input
            type="text"
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateProfileSubmit();
            }}
            placeholder="Например: Семейный бюджет / Отпуск"
            className="flex-1 min-w-[200px] py-1.5 px-3 text-xs sm:text-sm rounded-xl border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 focus:outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={handleCreateProfileSubmit}
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            Создать
          </button>
          <button
            type="button"
            onClick={() => setShowNewProfileForm(false)}
            className="px-2.5 py-1.5 rounded-xl text-xs text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            Отмена
          </button>
        </div>
      )}

      {/* Панель редактирования имени профиля и стартового резерва копилки */}
      {showProfileSettings && (
        <div className="glass-panel rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Название профиля
            </label>
            <input
              type="text"
              value={activeProfile.name}
              onChange={(e) => onUpdateProfileMeta({ name: e.target.value })}
              className="w-full py-2 px-3 text-sm rounded-lg border bg-white/85 dark:bg-slate-900 border-slate-200 dark:border-slate-700 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Стартовые накопления (на начало ведения профиля)
            </label>
            <MoneyInput
              value={activeProfile.initialReserve}
              ariaLabel="Стартовые накопления профиля"
              onChange={(initialReserve) => onUpdateProfileMeta({ initialReserve })}
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            {profiles.length > 1 && (
              confirmDeleteProfile ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteProfile(false);
                      setShowProfileSettings(false);
                      onDeleteActiveProfile();
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Подтвердить удаление
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteProfile(false)}
                    className="px-2.5 py-2 rounded-xl text-xs text-slate-500 cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteProfile(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>Удалить профиль</span>
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* Точки автовосстановления IndexedDB */}
      {showSnapshots && (
        <div className="glass-panel rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Последние точки восстановления в браузере (макс. 5)
            </h3>
            <button
              type="button"
              onClick={() => setShowSnapshots(false)}
              className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Закрыть
            </button>
          </div>
          {snapshots.length === 0 ? (
            <p className="text-xs text-slate-500">
              Снимки создаются автоматически перед импортом бэкапов и при структурных операциях.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
              {snapshots.map((snap) => (
                <div key={snap.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">
                      {new Date(snap.createdAt).toLocaleString('ru-RU')}
                    </span>{' '}
                    • <span className="text-slate-500">{snap.reason}</span> ({snap.profileCount}{' '}
                    проф.)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreSnapshot(snap.id);
                      setShowSnapshots(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-100 cursor-pointer"
                  >
                    Восстановить
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Навигатор по месяцам + Живой шаблон (masterTemplate) */}
      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Переключатель активного месяца */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!prevKey}
              onClick={() => prevKey && onSelectMonth(prevKey)}
              className="p-1.5 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-35 hover:border-blue-400 cursor-pointer"
              title="Предыдущий созданный месяц"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
              {monthKeys.map((key) => {
                const isSelected = key === activeMonthKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setConfirmDeleteMonth(false);
                      onSelectMonth(key);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/25'
                        : 'bg-white/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:border-blue-400'
                    }`}
                  >
                    {formatMonthLabel(key, monthKeys.length > 6 ? 'short' : 'long')}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!nextExistingKey}
              onClick={() => nextExistingKey && onSelectMonth(nextExistingKey)}
              className="p-1.5 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-35 hover:border-blue-400 cursor-pointer"
              title="Следующий созданный месяц"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Кнопка создания следующего месяца из Живого шаблона */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCreateNextMonth()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition cursor-pointer"
              title="Переносит актуальные категории, статьи, описания и План из живого шаблона, обнуляя колонку Факт"
            >
              <CalendarPlus size={15} />
              <span>+ {formatMonthLabel(nextTemplateMonthKey, 'long')} (по шаблону)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCustomMonthPicker((v) => !v)}
              className="px-2.5 py-2 rounded-xl text-xs font-medium bg-white/75 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition cursor-pointer"
              title="Создать или выбрать произвольный месяц YYYY-MM"
            >
              Выбрать месяц...
            </button>

            {monthKeys.length > 1 && (
              confirmDeleteMonth ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteMonth(false);
                      onDeleteMonth(activeMonthKey);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Удалить {formatMonthLabel(activeMonthKey, 'short')}?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteMonth(false)}
                    className="px-2 py-1.5 rounded-lg text-xs text-slate-500 cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteMonth(true)}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                  title="Удалить текущий открытый месяц"
                >
                  <Trash2 size={15} />
                </button>
              )
            )}
          </div>
        </div>

        {showCustomMonthPicker && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-blue-100/70 dark:border-slate-800">
            <span className="text-xs text-slate-500">Создать месяц из живого шаблона:</span>
            <input
              type="month"
              value={customMonthInput}
              onChange={(e) => setCustomMonthInput(e.target.value)}
              className="py-1.5 px-2.5 text-xs rounded-lg border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
            />
            <button
              type="button"
              disabled={!isValidMonthKey(customMonthInput)}
              onClick={() => {
                if (isValidMonthKey(customMonthInput)) {
                  onCreateNextMonth(customMonthInput);
                  setShowCustomMonthPicker(false);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              Перейти / Создать
            </button>
          </div>
        )}

        {/* Управление Живым шаблоном */}
        <div className="pt-2 border-t border-blue-100/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={activeProfile.autoSyncTemplate}
              onChange={(e) => onToggleAutoSyncTemplate(e.target.checked)}
              className="rounded accent-blue-600 w-3.5 h-3.5 cursor-pointer"
            />
            <span>
              <strong>Живой шаблон:</strong> автоматически запоминать изменения категорий, статей и
              сумм «План» для будущих месяцев (прошлые месяцы не меняются)
            </span>
          </label>

          <button
            type="button"
            onClick={handleForceSyncClick}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50/80 dark:bg-slate-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 transition cursor-pointer"
            title="Принудительно записать структуру и плановые суммы открытого месяца в живой шаблон"
          >
            {templateSyncedFlash ? <Check size={13} /> : <RefreshCw size={13} />}
            <span>
              {templateSyncedFlash ? 'Шаблон обновлён!' : 'Запомнить этот месяц как шаблон'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}