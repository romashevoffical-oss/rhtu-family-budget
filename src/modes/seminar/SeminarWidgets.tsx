import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileJson,
  HardDrive,
  Link2,
  MapPin,
  PiggyBank,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { MoneyInput } from '../../components/shared/MoneyInput';
import { formatMoney } from '../../core/money';
import { SEMINAR_PRESET_LIST, type SeminarPresetId } from '../../core/presets';
import type {
  MonthKey,
  SeminarFamilyMeta,
  SeminarState,
} from '../../core/types';
import {
  buildSeminarShareUrl,
  decodeSeminarStateFromHash,
  MAX_SAFE_SHARE_URL_LENGTH,
} from '../../core/urlShare';

/* ============================================================================
 * 1. ОДНОСТРОЧНЫЙ ПАСПОРТ СЕМЬИ ДЛЯ ВКЛАДКИ «ОБЗОР» (ЭКОНОМИЯ ВЫСОТЫ ЭКРАНА)
 * ========================================================================== */

export interface FamilyOverviewBannerProps {
  family: SeminarFamilyMeta;
  monthLabel: string;
  onEditPassport: () => void;
  onSelectPreset: (presetId: SeminarPresetId) => void;
}

export function FamilyOverviewBanner({
  family,
  monthLabel,
  onEditPassport,
  onSelectPreset,
}: FamilyOverviewBannerProps) {
  return (
    <section className="glass-card rounded-2xl px-4 py-2.5 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-blue-600/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
            <Users size={15} />
          </span>
          <span className="font-bold text-sm truncate">{family.familyName}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md glass-inset">
            <MapPin size={11} className="text-blue-600" />
            {family.city || 'Город не указан'}
          </span>
          <span className="px-2 py-0.5 rounded-md glass-inset">
            {family.membersCount} чел. (доход у {family.earnersCount})
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md glass-inset text-blue-700 dark:text-blue-300 font-medium">
            <PiggyBank size={12} />
            Резерв: {formatMoney(family.initialReserve)}
          </span>
          <span className="text-[11px] text-slate-400 hidden sm:inline">• {monthLabel}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <span className="text-[11px] text-slate-400 mr-0.5 inline-flex items-center gap-1">
          <Sparkles size={11} className="text-blue-500" /> Кейсы:
        </span>
        {SEMINAR_PRESET_LIST.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPreset(preset.id)}
            title={preset.subtitle}
            className="px-2 py-1 rounded-lg text-[11px] font-medium glass-inset hover:border-blue-400 text-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            {preset.id === 'sokolov'
              ? 'Соколовы'
              : preset.id === 'students'
                ? 'Студенты'
                : 'Пустой'}
          </button>
        ))}

        <button
          type="button"
          onClick={onEditPassport}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/70 text-[11px] font-semibold hover:bg-blue-100 transition cursor-pointer"
        >
          <Edit3 size={11} />
          <span>Легенда</span>
        </button>
      </div>
    </section>
  );
}

/* ============================================================================
 * 2. КАРТОЧКА ПАСПОРТА И ЛЕГЕНДЫ СЕМЬИ (ВСТРАИВАЕТСЯ В ВЕРХНИЙ БЛОК «БЮДЖЕТ»)
 * ========================================================================== */

export interface FamilyPassportCardProps {
  family: SeminarFamilyMeta;
  monthKey: MonthKey;
  embedded?: boolean;
  onChangeFamily: (next: SeminarFamilyMeta) => void;
  onChangeMonthKey: (next: MonthKey) => void;
  onSelectPreset: (presetId: SeminarPresetId) => void;
}

export function FamilyPassportCard({
  family,
  monthKey,
  embedded = false,
  onChangeFamily,
  onChangeMonthKey,
  onSelectPreset,
}: FamilyPassportCardProps) {
  return (
    <div className={embedded ? 'space-y-3' : 'glass-card rounded-2xl p-4 space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
            <Users size={15} />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight">Паспорт и легенда семьи</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Исходные данные учебной семьи для расчёта и PDF-отчёта
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {SEMINAR_PRESET_LIST.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset.id)}
              title={preset.subtitle}
              className="px-2 py-1 rounded-lg text-[11px] font-medium glass-inset hover:border-blue-400 transition cursor-pointer"
            >
              {preset.id === 'sokolov'
                ? 'Соколовы'
                : preset.id === 'students'
                  ? 'Студенты'
                  : 'Очистить'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="sm:col-span-5">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            Название семьи / подгруппы
          </label>
          <input
            type="text"
            value={family.familyName}
            onChange={(e) => onChangeFamily({ ...family, familyName: e.target.value })}
            placeholder="Семья Соколовых"
            className="w-full py-1 px-2.5 text-xs sm:text-[13px] rounded-lg border bg-white/90 dark:bg-slate-900/85 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            Город
          </label>
          <input
            type="text"
            value={family.city}
            onChange={(e) => onChangeFamily({ ...family, city: e.target.value })}
            placeholder="Москва"
            className="w-full py-1 px-2.5 text-xs sm:text-[13px] rounded-lg border bg-white/90 dark:bg-slate-900/85 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="sm:col-span-4">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            Расчётный месяц
          </label>
          <input
            type="month"
            value={monthKey}
            onChange={(e) => {
              if (e.target.value) onChangeMonthKey(e.target.value);
            }}
            className="w-full py-1 px-2 text-xs sm:text-[13px] tabular-nums rounded-lg border bg-white/90 dark:bg-slate-900/85 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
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
            className="w-full py-1 px-2 text-xs sm:text-[13px] text-center tabular-nums rounded-lg border bg-white/90 dark:bg-slate-900/85 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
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
            className="w-full py-1 px-2 text-xs sm:text-[13px] text-center tabular-nums rounded-lg border bg-white/90 dark:bg-slate-900/85 border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="sm:col-span-6">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            Стартовая подушка (резерв до начала месяца)
          </label>
          <MoneyInput
            compact
            value={family.initialReserve}
            ariaLabel="Стартовая финансовая подушка семьи"
            onChange={(initialReserve) =>
              onChangeFamily({ ...family, initialReserve })
            }
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
          Описание семьи (профессии, жильё, авто, налоги, кредиты, цели)
        </label>
        <textarea
          rows={2}
          value={family.description}
          onChange={(e) => onChangeFamily({ ...family, description: e.target.value })}
          placeholder="Опишите легенду вашей семьи для защиты работы на семинаре..."
          className="w-full rounded-xl p-2 text-xs bg-white/90 dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-700/80 focus:outline-none focus:border-blue-500 resize-y leading-relaxed"
        />
      </div>
    </div>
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
      // Резервное выделение текста в поле ввода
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
      <div className="glass-card rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 bg-white/95 dark:bg-slate-900/95">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Link2 size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold">Передача расчёта по ссылке</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Весь бюджет семьи сжат в хэш ссылки без внешних серверов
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
            <span className="text-slate-500 dark:text-slate-400">Готовая ссылка:</span>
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
              className="flex-1 text-xs tabular-nums rounded-xl px-3 py-2 glass-inset focus:outline-none"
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
                Описание семьи слишком объёмное: ссылка превысила 1500 символов. Надёжнее
                передать расчёт файлом <code>.json</code>.
              </p>
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
              >
                <FileJson size={14} />
                <span>Скачать .json</span>
              </button>
            </div>
          )}
        </div>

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
              Открыть
            </button>
          </div>
          {pasteError && <p className="text-xs text-rose-600 dark:text-rose-400">{pasteError}</p>}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. МОДАЛЬНОЕ ОКНО СКАЧИВАНИЯ АВТОНОМНОЙ ПК-ВЕРСИИ (КОНТУР 2)
 * ========================================================================== */

export function resolveGitHubReleaseUrls(): {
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

export interface LocalAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LocalAppModal({ isOpen, onClose }: LocalAppModalProps) {
  if (!isOpen) return null;
  const { directDownloadUrl, releasesPageUrl, isGitHubPages } = resolveGitHubReleaseUrls();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm no-print">
      <div className="glass-card rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 bg-white/95 dark:bg-slate-900/95">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/25 shrink-0">
              <HardDrive size={20} />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                Контур 2 • Автономная версия для ПК
              </span>
              <h3 className="text-base font-bold leading-snug">
                Личный бюджет по месяцам на вашем компьютере
              </h3>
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

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Файл <code>FamilyBudget-Local.html</code> запускается двойным кликом в любом браузере на
          ПК без интернета и серверов: удобная линейка месяцев и годов, «живой шаблон» переноса
          плана, сложение чеков прямо в ячейках, сквозная копилка, аналитика за 2–24 месяца и
          локальные бэкапы <code>.budget.json</code> по <code>Ctrl + S</code>.
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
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
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl glass-inset text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 transition"
            >
              <span>GitHub Releases</span>
              <ExternalLink size={14} />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}