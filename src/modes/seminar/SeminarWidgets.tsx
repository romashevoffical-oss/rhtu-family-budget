import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  HardDrive,
  Link2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { MoneyInput } from '../../components/shared/MoneyInput';
import type { StressTestResult } from '../../core/calculator';
import { rub } from '../../core/defaults';
import {
  formatCushionMonths,
  formatMoney,
  formatSignedMoney,
} from '../../core/money';
import { SEMINAR_PRESET_LIST, type SeminarPresetId } from '../../core/presets';
import type {
  Kopecks,
  MonthKey,
  SeminarFamilyMeta,
  SeminarState,
  StressTestConfig,
} from '../../core/types';
import {
  buildSeminarShareUrl,
  decodeSeminarStateFromHash,
  MAX_SAFE_SHARE_URL_LENGTH,
} from '../../core/urlShare';

/* ============================================================================
 * 1. ПАСПОРТ И ЛЕГЕНДА УЧЕБНОЙ СЕМЬИ + ДЕМО-КЕЙСЫ
 * ========================================================================== */

export interface FamilyPassportCardProps {
  family: SeminarFamilyMeta;
  monthKey: MonthKey;
  onChangeFamily: (next: SeminarFamilyMeta) => void;
  onChangeMonthKey: (next: MonthKey) => void;
  onSelectPreset: (presetId: SeminarPresetId) => void;
}

export function FamilyPassportCard({
  family,
  monthKey,
  onChangeFamily,
  onChangeMonthKey,
  onSelectPreset,
}: FamilyPassportCardProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
              <Users size={17} />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight">
                Паспорт и легенда учебной семьи
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Опишите выдуманную семью подгруппы или выберите готовый учебный кейс
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="lg:hidden p-2 rounded-xl text-slate-500 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
            aria-label={collapsed ? 'Развернуть карточку семьи' : 'Свернуть карточку семьи'}
          >
            {collapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </button>
        </div>

        {/* Быстрые демо-кейсы для старта на паре */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400 mr-1 inline-flex items-center gap-1">
            <Sparkles size={12} className="text-blue-500" /> Шаблоны:
          </span>
          {SEMINAR_PRESET_LIST.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset.id)}
              title={preset.subtitle}
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-blue-50/80 dark:bg-slate-800/80 text-blue-800 dark:text-blue-300 border border-blue-200/70 dark:border-slate-700 hover:bg-blue-100 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              {preset.title}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs text-slate-500 hover:text-blue-600 cursor-pointer"
          >
            {collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
            <span>{collapsed ? 'Развернуть' : 'Свернуть'}</span>
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-3.5 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Название семьи / подгруппы
              </label>
              <input
                type="text"
                value={family.familyName}
                onChange={(e) =>
                  onChangeFamily({ ...family, familyName: e.target.value })
                }
                placeholder="Например: Семья Соколовых"
                className="w-full py-2 px-3 text-sm rounded-lg border bg-white/85 dark:bg-slate-900/80 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Город / регион
              </label>
              <input
                type="text"
                value={family.city}
                onChange={(e) => onChangeFamily({ ...family, city: e.target.value })}
                placeholder="Москва"
                className="w-full py-2 px-3 text-sm rounded-lg border bg-white/85 dark:bg-slate-900/80 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Расчётный месяц
              </label>
              <input
                type="month"
                value={monthKey}
                onChange={(e) => {
                  if (e.target.value) onChangeMonthKey(e.target.value);
                }}
                className="w-full py-2 px-2.5 text-sm tabular-nums rounded-lg border bg-white/85 dark:bg-slate-900/80 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Состав (чел.)
                </label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={family.membersCount}
                  onChange={(e) => {
                    const next = Math.max(1, Math.min(25, Number(e.target.value) || 1));
                    onChangeFamily({ ...family, membersCount: next });
                  }}
                  className="w-full py-2 px-2.5 text-sm text-center tabular-nums rounded-lg border bg-white/85 dark:bg-slate-900/80 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  С доходом
                </label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={family.earnersCount}
                  onChange={(e) => {
                    const next = Math.max(0, Math.min(25, Number(e.target.value) || 0));
                    onChangeFamily({ ...family, earnersCount: next });
                  }}
                  className="w-full py-2 px-2.5 text-sm text-center tabular-nums rounded-lg border bg-white/85 dark:bg-slate-900/80 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Подушка (резерв)
              </label>
              <MoneyInput
                value={family.initialReserve}
                ariaLabel="Стартовая финансовая подушка семьи"
                onChange={(initialReserve) =>
                  onChangeFamily({ ...family, initialReserve })
                }
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Описание семьи (профессии, жильё, собственность, авто, кредиты, финансовые цели)
            </label>
            <textarea
              rows={2}
              value={family.description}
              onChange={(e) =>
                onChangeFamily({ ...family, description: e.target.value })
              }
              placeholder="Опишите легенду вашей семьи для защиты работы на семинаре..."
              className="w-full rounded-xl p-3 text-xs sm:text-sm bg-white/85 dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 resize-y leading-relaxed"
            />
          </div>
        </div>
      )}
    </section>
  );
}

/* ============================================================================
 * 2. ИНТЕРАКТИВНЫЙ СТРЕСС-ТЕСТ УСТОЙЧИВОСТИ БЮДЖЕТА
 * ========================================================================== */

export interface StressTestPanelProps {
  config: StressTestConfig;
  result: StressTestResult;
  currentReserve: Kopecks;
  onChange: (next: StressTestConfig) => void;
}

const SHOCK_PRESETS_RUB = [0, 20_000, 50_000, 100_000] as const;

export function StressTestPanel({
  config,
  result,
  currentReserve,
  onChange,
}: StressTestPanelProps) {
  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <ShieldAlert size={18} />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold tracking-tight">
              Стресс-тест финансовой устойчивости семьи
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Проверьте, сколько продержится бюджет при скачке цен, потере подработки и разовом шоке
            </p>
          </div>
        </div>

        {result.basis === 'plan' && (
          <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100/80 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-medium">
            Расчёт по колонке «План» (Факт пуст)
          </span>
        )}
      </div>

      {/* Панель управления параметрами шока */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Инфляция */}
        <div className="p-3.5 rounded-xl bg-white/60 dark:bg-slate-800/60 border border-blue-100/80 dark:border-slate-700 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Инфляция обязательных трат</span>
            <span className="font-bold text-blue-700 dark:text-blue-300 tabular-nums">
              +{config.inflationPercent}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={30}
            step={1}
            value={config.inflationPercent}
            onChange={(e) =>
              onChange({ ...config, inflationPercent: Number(e.target.value) })
            }
            className="w-full accent-blue-600 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>0%</span>
            <span>Рост трат: +{formatMoney(result.inflationIncrease)}/мес.</span>
            <span>30%</span>
          </div>
        </div>

        {/* 2. Потеря доп. дохода */}
        <div className="p-3.5 rounded-xl bg-white/60 dark:bg-slate-800/60 border border-blue-100/80 dark:border-slate-700 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold">Потеря доп. заработка</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Обнуляет категорию «Дополнительный заработок» (фриланс, подработки)
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.loseAdditionalIncome}
              onClick={() =>
                onChange({
                  ...config,
                  loseAdditionalIncome: !config.loseAdditionalIncome,
                })
              }
              className={`relative w-11 h-6 rounded-full transition cursor-pointer shrink-0 ${
                config.loseAdditionalIncome
                  ? 'bg-rose-600'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow transform transition ${
                  config.loseAdditionalIncome ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="text-xs tabular-nums font-medium text-rose-600 dark:text-rose-400">
            Выпадающий доход: −{formatMoney(result.lostAdditionalIncome)} / мес.
          </div>
        </div>

        {/* 3. Разовый шок */}
        <div className="p-3.5 rounded-xl bg-white/60 dark:bg-slate-800/60 border border-blue-100/80 dark:border-slate-700 space-y-2">
          <div className="text-xs font-semibold">
            Непредвиденный разовый расход (поломка, лечение)
          </div>
          <MoneyInput
            compact
            value={config.unexpectedExpense}
            ariaLabel="Сумма непредвиденного расхода"
            onChange={(unexpectedExpense) =>
              onChange({ ...config, unexpectedExpense })
            }
          />
          <div className="flex flex-wrap gap-1.5">
            {SHOCK_PRESETS_RUB.map((presetRub) => {
              const kop = rub(presetRub);
              const isSelected = config.unexpectedExpense === kop;
              return (
                <button
                  key={presetRub}
                  type="button"
                  onClick={() => onChange({ ...config, unexpectedExpense: kop })}
                  className={`px-2 py-0.5 rounded-md text-[11px] tabular-nums transition cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'bg-blue-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-blue-100'
                  }`}
                >
                  {presetRub === 0 ? '0 ₽' : `${presetRub / 1000} тыс.`}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Итоги симуляции */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
        <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-slate-800/70 border border-blue-100 dark:border-slate-700">
          <div className="text-slate-500 dark:text-slate-400">Ежемесячный баланс в стрессе</div>
          <div
            className={`text-lg font-bold mt-1 ${
              result.stressedMonthlyNet >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatSignedMoney(result.stressedMonthlyNet)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {formatMoney(result.stressedIncome)} − {formatMoney(result.stressedMonthlyExpense)}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-slate-800/70 border border-blue-100 dark:border-slate-700">
          <div className="text-slate-500 dark:text-slate-400">Подушка после разового шока</div>
          <div
            className={`text-lg font-bold mt-1 ${
              result.reserveAfterShock >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatMoney(result.reserveAfterShock)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Было в резерве: {formatMoney(currentReserve)}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-slate-800/70 border border-blue-100 dark:border-slate-700">
          <div className="text-slate-500 dark:text-slate-400">Запас прочности резерва</div>
          <div className="text-base font-bold mt-1 flex items-center gap-1.5">
            {result.isSustainable ? (
              <>
                <ShieldCheck size={17} className="text-emerald-500 shrink-0" />
                <span className="text-emerald-600 dark:text-emerald-400">Не исчерпывается</span>
              </>
            ) : result.runwayMonths === 0 ? (
              <>
                <AlertTriangle size={17} className="text-rose-500 shrink-0" />
                <span className="text-rose-600 dark:text-rose-400">Кассовый разрыв сразу</span>
              </>
            ) : (
              <span className="text-amber-600 dark:text-amber-400">
                Хватит на {formatCushionMonths(result.runwayMonths)}
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            1-й мес. с шоком: {formatSignedMoney(result.firstMonthNetWithShock)}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-slate-800/70 border border-blue-100 dark:border-slate-700">
          <div className="text-slate-500 dark:text-slate-400">Если временно убрать «Желания»</div>
          <div
            className={`text-lg font-bold mt-1 ${
              result.netIfCutWants >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatSignedMoney(result.netIfCutWants)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Антикризисный баланс в месяц
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * 3. МОДАЛЬНОЕ ОКНО КОРОТКОЙ ССЫЛКИ (#s=...)
 * ========================================================================== */

export interface ShareLinkModalProps {
  isOpen: boolean;
  state: SeminarState;
  onClose: () => void;
  onExportJson: () => void;
  onImportState: (next: SeminarState) => void;
}

export function ShareLinkModal({
  isOpen,
  state,
  onClose,
  onExportJson,
  onImportState,
}: ShareLinkModalProps) {
  const [copied, setCopied] = useState(false);
  const [pasteUrl, setPasteUrl] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  if (!isOpen) return null;

  const share = buildSeminarShareUrl(state);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Резервное выделение текста, если браузер блокирует clipboard API
    }
  };

  const handleDecodePasted = () => {
    const decoded = decodeSeminarStateFromHash(pasteUrl.trim());
    if (!decoded) {
      setPasteError('Не удалось распознать ссылку. Убедитесь, что в ней есть блок #s=...');
      return;
    }
    setPasteError(null);
    setPasteUrl('');
    onImportState(decoded);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm no-print">
      <div className="glass-panel rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 bg-white/95 dark:bg-slate-900/95">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Link2 size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold">Передача расчёта по ссылке</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Весь бюджет семьи сжат в хэш ссылки без внешних баз данных
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">Готовая ссылка для отправки:</span>
            <span
              className={`font-semibold tabular-nums px-2 py-0.5 rounded-full ${
                share.isTooLong
                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                  : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {share.length} / {MAX_SAFE_SHARE_URL_LENGTH} симв.
            </span>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={share.url}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 text-xs tabular-nums rounded-xl px-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 transition cursor-pointer"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? 'Скопировано!' : 'Копировать'}</span>
            </button>
          </div>

          {share.isTooLong && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs space-y-2">
              <p className="text-amber-800 dark:text-amber-200">
                Описание семьи слишком объёмное: ссылка превысила рекомендуемый порог 1500
                символов и может обрезаться в некоторых мессенджерах. Надёжнее отправить расчёт
                файлом <code>.json</code>.
              </p>
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
              >
                <FileJson size={14} />
                <span>Скачать расчёт файлом .json</span>
              </button>
            </div>
          )}
        </div>

        {/* Ручное открытие присланной ссылки */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Открыть расчёт одногруппника по присланной ссылке:
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={pasteUrl}
              onChange={(e) => setPasteUrl(e.target.value)}
              placeholder="Вставьте ссылку с #s=..."
              className="flex-1 text-xs rounded-xl px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              disabled={!pasteUrl.trim()}
              onClick={handleDecodePasted}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 dark:bg-slate-700 text-white disabled:opacity-40 cursor-pointer"
            >
              Загрузить
            </button>
          </div>
          {pasteError && <p className="text-xs text-rose-600 dark:text-rose-400">{pasteError}</p>}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. ПРОМО-БЛОК ВЫГРУЗКИ АВТОНОМНОЙ ЛОКАЛЬНОЙ ПК-ВЕРСИИ С GITHUB RELEASES
 * ========================================================================== */

function resolveGitHubReleaseUrls(): {
  directDownloadUrl: string;
  releasesPageUrl: string;
  isGitHubPages: boolean;
} {
  if (typeof window !== 'undefined') {
    const { hostname, pathname } = window.location;
    if (hostname.endsWith('.github.io')) {
      const owner = hostname.replace(/\.github\.io$/, '');
      const repo = pathname.split('/').filter(Boolean)[0];
      if (owner && repo) {
        return {
          directDownloadUrl: `https://github.com/${owner}/${repo}/releases/latest/download/FamilyBudget-Local.html`,
          releasesPageUrl: `https://github.com/${owner}/${repo}/releases/latest`,
          isGitHubPages: true,
        };
      }
    }
  }

  return {
    directDownloadUrl: './FamilyBudget-Local.html',
    releasesPageUrl: 'https://github.com',
    isGitHubPages: false,
  };
}

export function LocalAppPromoCard() {
  const { directDownloadUrl, releasesPageUrl, isGitHubPages } = resolveGitHubReleaseUrls();

  return (
    <section className="glass-panel rounded-2xl p-5 sm:p-6 border-blue-300/80 dark:border-blue-800/70 bg-gradient-to-br from-blue-600/10 via-white/80 to-sky-500/10 dark:from-blue-950/50 dark:via-slate-900/85 dark:to-sky-950/30">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/25 shrink-0">
            <HardDrive size={22} />
          </div>
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              <span>Контур 2 • Автономный инструмент для личного бюджета</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold tracking-tight">
              Скачать полную версию на ПК (ведение бюджета по месяцам и аналитика на 2–24 мес.)
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
              Один самодостаточный файл <code>FamilyBudget-Local.html</code> открывается в любом
              браузере без интернета и серверов: мульти-профили, «живой шаблон» перехода в новый
              месяц, подробные заметки к статьям, сквозная копилка накоплений и локальные бэкапы{' '}
              <code>.budget.json</code>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href={directDownloadUrl}
            download="FamilyBudget-Local.html"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-md shadow-blue-600/25 transition"
          >
            <Download size={16} />
            <span>Скачать FamilyBudget-Local.html</span>
          </a>

          {isGitHubPages && (
            <a
              href={releasesPageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl glass-panel text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 transition"
            >
              <span>GitHub Releases</span>
              <ExternalLink size={14} />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}