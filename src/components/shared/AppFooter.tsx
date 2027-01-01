import { Code2, HardDrive } from 'lucide-react';
import type { AppContour } from '../../core/types';

/** Подпись автора в подвале (можно поменять на 'romashev.dev' и указать ссылку на Telegram/GitHub) */
const AUTHOR_LABEL = 'romashev_development';
const AUTHOR_CUSTOM_URL: string | null = null;

function resolveAuthorUrl(): string | null {
  if (AUTHOR_CUSTOM_URL) return AUTHOR_CUSTOM_URL;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io')) {
    const owner = window.location.hostname.replace(/\.github\.io$/, '');
    if (owner) return `https://github.com/${owner}`;
  }
  return null;
}

export interface AppFooterProps {
  contour: AppContour;
  onOpenLocalModal?: () => void;
}

export function AppFooter({ contour, onOpenLocalModal }: AppFooterProps) {
  const authorUrl = resolveAuthorUrl();

  const badgeContent = (
    <>
      <Code2 size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
      <span className="font-mono font-semibold tracking-tight text-slate-700 dark:text-slate-200">
        {AUTHOR_LABEL}
      </span>
    </>
  );

  return (
    <footer className="max-w-7xl mx-auto w-full px-3 sm:px-5 pt-2 pb-4 no-print">
      <div className="glass-card rounded-2xl px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
        {/* Левая часть: статус контура */}
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Семейный Бюджет
          </span>
          <span className="px-1.5 py-0.5 rounded-md glass-inset text-[10px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
            v2.0
          </span>
          <span className="hidden md:inline text-slate-300 dark:text-slate-700">•</span>
          <span className="text-center sm:text-left">
            {contour === 'seminar'
              ? 'Практикум по экономике • РХТУ им. Д. И. Менделеева'
              : 'Локальная версия • Автономное хранение на вашем ПК'}
          </span>
        </div>

        {/* Правая часть: быстрое действие контура + подпись разработчика */}
        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5">
          {contour === 'seminar' && onOpenLocalModal ? (
            <button
              type="button"
              onClick={onOpenLocalModal}
              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
            >
              <HardDrive size={12} />
              <span>Скачать версию для ПК</span>
            </button>
          ) : (
            <span className="hidden lg:inline text-slate-400 dark:text-slate-500">
              <code>Ctrl + S</code> — бэкап • Drag &amp; Drop <code>.budget.json</code>
            </span>
          )}

          <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>

          {authorUrl ? (
            <a
              href={authorUrl}
              target="_blank"
              rel="noreferrer"
              title="Разработка проекта"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl glass-inset hover:border-blue-400 transition"
            >
              {badgeContent}
            </a>
          ) : (
            <span
              title="Разработка проекта"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl glass-inset"
            >
              {badgeContent}
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}