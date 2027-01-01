import { createSandboxProfile } from './defaults';
import { createSeminarPreset } from './presets';
import type { PersonalDatabase, SeminarState, ThemeMode } from './types';

const THEME_STORAGE_KEY = 'rhtu_budget_theme';
const SEMINAR_STORAGE_KEY = 'rhtu_budget_seminar_v1';
const PERSONAL_FALLBACK_KEY = 'rhtu_budget_personal_fallback_v1';

const IDB_NAME = 'rhtu_family_budget_db';
const IDB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_SNAPSHOTS = 'snapshots';
const PERSONAL_DB_KEY = 'personal_db';
const MAX_RECOVERY_SNAPSHOTS = 5;

export interface BackupSnapshot {
  id: string;
  createdAt: string;
  reason: string;
  profileCount: number;
  database: PersonalDatabase;
}

export interface PersonalBackupEnvelope {
  app: 'rhtu-family-budget';
  contour: 'personal';
  exportedAt: string;
  database: PersonalDatabase;
}

export type BackupLightState = 'saved' | 'dirty' | 'initial';

export interface BackupStatusInfo {
  light: BackupLightState;
  unsavedChangesCount: number;
  lastBackupAt: string | null;
  linkedFileName: string | null;
}

export interface SaveBackupResult {
  saved: boolean;
  cancelled?: boolean;
  method?: 'fs-api' | 'download';
  fileName?: string;
  database: PersonalDatabase;
}

/** Минимальные типы File System Access API без глобальных конфликтов */
interface WritableFileStreamLike {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

interface FileHandleLike {
  readonly name: string;
  createWritable(): Promise<WritableFileStreamLike>;
  getFile(): Promise<File>;
}

interface FilePickerWindow {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<FileHandleLike>;
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<FileHandleLike[]>;
}

let activeFileHandle: FileHandleLike | null = null;
let memoryPersonalFallback: PersonalDatabase | null = null;

/* ============================================================================
 * ТЕМА ОФОРМЛЕНИЯ (ОБЩАЯ ДЛЯ ОБОИХ КОНТУРОВ)
 * ========================================================================== */

export function loadSavedTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light') return raw;
  } catch {
    // localStorage может быть ограничен в строгом file:/// режиме
  }
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Игнорируем ошибку доступа к localStorage
  }
}

/* ============================================================================
 * УТИЛИТА СКАЧИВАНИЯ ФАЙЛА (FALLBACK ДЛЯ ВСЕХ БРАУЗЕРОВ И FILE:///)
 * ========================================================================== */

export function downloadTextFile(fileName: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/* ============================================================================
 * КОНТУР 1 (SEMINAR): LOCALSTORAGE И JSON-ФАЙЛЫ
 * ========================================================================== */

export function isValidSeminarState(candidate: unknown): candidate is SeminarState {
  if (!isObjectRecord(candidate)) return false;
  if (candidate.schemaVersion !== 1) return false;
  if (!isObjectRecord(candidate.family) || !isObjectRecord(candidate.budget)) return false;
  return (
    Array.isArray(candidate.budget.incomeCategories) &&
    Array.isArray(candidate.budget.expenseCategories)
  );
}

export function loadSeminarState(): SeminarState {
  try {
    const raw = window.localStorage.getItem(SEMINAR_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidSeminarState(parsed)) {
        return {
          ...parsed,
          stressTest: {
            inflationPercent: 0,
            loseAdditionalIncome: false,
            unexpectedExpense: 0,
          },
        };
      }
    }
  } catch {
    // Откат к демо-кейсу Соколовых при ошибке чтения
  }
  return createSeminarPreset('sokolov');
}

export function saveSeminarState(state: SeminarState): void {
  try {
    window.localStorage.setItem(SEMINAR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Игнорируем переполнение или блокировку localStorage
  }
}

export function exportSeminarJsonFile(state: SeminarState): void {
  const safeName = state.family.familyName
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .slice(0, 40) || 'family';
  const fileName = `SeminarBudget_${safeName}_${state.budget.monthKey}.json`;
  downloadTextFile(fileName, JSON.stringify(state, null, 2), 'application/json;charset=utf-8');
}

export function parseSeminarJson(rawJson: string): SeminarState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Файл повреждён и не является корректным JSON.');
  }

  if (isObjectRecord(parsed) && parsed.contour === 'personal') {
    throw new Error('Этот файл создан в локальной ПК-версии (Контур 2), а не в веб-тренажёре семинара.');
  }

  if (!isValidSeminarState(parsed)) {
    throw new Error('Структура файла не соответствует формату учебного кейса семинара.');
  }

  return parsed;
}

/* ============================================================================
 * КОНТУР 2 (PERSONAL): INDEXEDDB + 5 СНИМКОВ + .BUDGET.JSON + CTRL+S
 * ========================================================================== */

export function createInitialPersonalDatabase(): PersonalDatabase {
  const sandbox = createSandboxProfile('Мой бюджет');
  return {
    schemaVersion: 1,
    lastBackupAt: null,
    unsavedChangesCount: 0,
    activeProfileId: sandbox.id,
    profiles: [sandbox],
  };
}

export function isValidPersonalDatabase(candidate: unknown): candidate is PersonalDatabase {
  if (!isObjectRecord(candidate)) return false;
  return (
    candidate.schemaVersion === 1 &&
    typeof candidate.activeProfileId === 'string' &&
    Array.isArray(candidate.profiles) &&
    candidate.profiles.length > 0
  );
}

/** Увеличивает счётчик несохранённых изменений для жёлтого светофора бэкапа */
export function markPersonalDatabaseDirty(db: PersonalDatabase): PersonalDatabase {
  return {
    ...db,
    unsavedChangesCount: db.unsavedChangesCount + 1,
  };
}

/** Возвращает текущее состояние светофора бэкапа для шапки Контура 2 */
export function getBackupStatus(db: PersonalDatabase): BackupStatusInfo {
  const light: BackupLightState =
    db.unsavedChangesCount > 0
      ? 'dirty'
      : db.lastBackupAt !== null
        ? 'saved'
        : 'initial';

  return {
    light,
    unsavedChangesCount: db.unsavedChangesCount,
    lastBackupAt: db.lastBackupAt,
    linkedFileName: activeFileHandle?.name ?? null,
  };
}

function openPersonalIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB недоступна'));
      return;
    }

    const request = indexedDB.open(IDB_NAME, IDB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
      if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Ошибка открытия IndexedDB'));
  });
}

export async function loadPersonalDatabase(): Promise<PersonalDatabase> {
  try {
    const idb = await openPersonalIdb();
    const loaded = await new Promise<unknown>((resolve, reject) => {
      const tx = idb.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(PERSONAL_DB_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    idb.close();

    if (isValidPersonalDatabase(loaded)) {
      memoryPersonalFallback = loaded;
      return loaded;
    }

    const initial = createInitialPersonalDatabase();
    await savePersonalDatabase(initial);
    return initial;
  } catch {
    // Резервный откат, если браузер заблокировал IndexedDB для file:///
    try {
      const raw = window.localStorage.getItem(PERSONAL_FALLBACK_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isValidPersonalDatabase(parsed)) return parsed;
      }
    } catch {
      // Игнорируем
    }
    if (memoryPersonalFallback) return memoryPersonalFallback;
    const initial = createInitialPersonalDatabase();
    memoryPersonalFallback = initial;
    return initial;
  }
}

export async function savePersonalDatabase(db: PersonalDatabase): Promise<void> {
  memoryPersonalFallback = db;
  try {
    const idb = await openPersonalIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(db, PERSONAL_DB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    idb.close();
  } catch {
    try {
      window.localStorage.setItem(PERSONAL_FALLBACK_KEY, JSON.stringify(db));
    } catch {
      // Остаётся в memoryPersonalFallback до выгрузки в .budget.json
    }
  }
}

/** Сохраняет снимок в кольцевой буфер (хранит ровно 5 последних точек восстановления) */
export async function saveRecoverySnapshot(
  db: PersonalDatabase,
  reason = 'Автосохранение'
): Promise<void> {
  try {
    const idb = await openPersonalIdb();
    const allSnapshots = await new Promise<BackupSnapshot[]>((resolve, reject) => {
      const tx = idb.transaction(STORE_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOTS).getAll();
      req.onsuccess = () => resolve((req.result as BackupSnapshot[]) ?? []);
      req.onerror = () => reject(req.error);
    });

    const snapshot: BackupSnapshot = {
      id: `snap-${Date.now()}`,
      createdAt: new Date().toISOString(),
      reason,
      profileCount: db.profiles.length,
      database: db,
    };

    const sorted = [...allSnapshots, snapshot].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const toDelete = sorted.slice(MAX_RECOVERY_SNAPSHOTS);

    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_SNAPSHOTS, 'readwrite');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      store.put(snapshot);
      for (const old of toDelete) {
        store.delete(old.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    idb.close();
  } catch {
    // Снимки опциональны при недоступности IndexedDB
  }
}

export async function listRecoverySnapshots(): Promise<BackupSnapshot[]> {
  try {
    const idb = await openPersonalIdb();
    const list = await new Promise<BackupSnapshot[]>((resolve, reject) => {
      const tx = idb.transaction(STORE_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOTS).getAll();
      req.onsuccess = () => resolve((req.result as BackupSnapshot[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    idb.close();
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function restoreFromSnapshot(snapshotId: string): Promise<PersonalDatabase | null> {
  const snapshots = await listRecoverySnapshots();
  const found = snapshots.find((s) => s.id === snapshotId);
  if (!found || !isValidPersonalDatabase(found.database)) return null;

  await savePersonalDatabase(found.database);
  return found.database;
}

function buildBackupFileName(): string {
  const date = new Date().toISOString().slice(0, 10);
  return `FamilyBudget_${date}.budget.json`;
}

/**
 * Сохраняет бэкап .budget.json:
 * 1) Пробует перезаписать привязанный файл через File System Access API (Ctrl + S).
 * 2) При ограничениях file:/// или в Firefox/Safari бесшовно скачивает файл через Blob.
 */
export async function savePersonalBackupToFile(
  db: PersonalDatabase,
  options?: { forceSaveAs?: boolean }
): Promise<SaveBackupResult> {
  const nowIso = new Date().toISOString();
  const cleanDb: PersonalDatabase = {
    ...db,
    lastBackupAt: nowIso,
    unsavedChangesCount: 0,
  };

  const envelope: PersonalBackupEnvelope = {
    app: 'rhtu-family-budget',
    contour: 'personal',
    exportedAt: nowIso,
    database: cleanDb,
  };

  const jsonPayload = JSON.stringify(envelope, null, 2);
  const suggestedName = buildBackupFileName();
  const pickerWin = (typeof window !== 'undefined' ? window : {}) as unknown as FilePickerWindow;

  // Попытка прямой записи через File System Access API
  if (activeFileHandle && !options?.forceSaveAs) {
    try {
      const writable = await activeFileHandle.createWritable();
      await writable.write(jsonPayload);
      await writable.close();
      await savePersonalDatabase(cleanDb);
      return {
        saved: true,
        method: 'fs-api',
        fileName: activeFileHandle.name,
        database: cleanDb,
      };
    } catch {
      activeFileHandle = null;
    }
  }

  if (typeof pickerWin.showSaveFilePicker === 'function') {
    try {
      const handle = await pickerWin.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: 'База семейного бюджета (.budget.json)',
            accept: { 'application/json': ['.budget.json', '.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(jsonPayload);
      await writable.close();
      activeFileHandle = handle;
      await savePersonalDatabase(cleanDb);
      return {
        saved: true,
        method: 'fs-api',
        fileName: handle.name,
        database: cleanDb,
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { saved: false, cancelled: true, database: db };
      }
      // SecurityError на file:/// -> бесшовный переход к обычному скачиванию ниже
    }
  }

  downloadTextFile(suggestedName, jsonPayload, 'application/json;charset=utf-8');
  await savePersonalDatabase(cleanDb);

  return {
    saved: true,
    method: 'download',
    fileName: suggestedName,
    database: cleanDb,
  };
}

/** Валидирует и разбирает содержимое файла .budget.json */
export function parsePersonalBackupJson(rawJson: string): PersonalDatabase {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Файл повреждён: не удалось прочитать JSON.');
  }

  const candidate =
    isObjectRecord(parsed) && 'database' in parsed ? parsed.database : parsed;

  if (!isValidPersonalDatabase(candidate)) {
    throw new Error('Выбранный файл не является корректной базой .budget.json.');
  }

  return {
    ...candidate,
    unsavedChangesCount: 0,
    lastBackupAt: candidate.lastBackupAt ?? new Date().toISOString(),
  };
}

/** Импорт базы из File (подходит для Drag-and-Drop и <input type="file">) с авто-снимком */
export async function importPersonalBackupFromFile(
  file: File,
  currentDb?: PersonalDatabase
): Promise<PersonalDatabase> {
  const text = await file.text();
  const importedDb = parsePersonalBackupJson(text);

  if (currentDb) {
    await saveRecoverySnapshot(currentDb, 'Перед импортом бэкапа');
  }

  await savePersonalDatabase(importedDb);
  return importedDb;
}

/** Открытие файла через File System Access API (запоминает дескриптор для Ctrl + S) */
export async function openPersonalBackupWithPicker(
  currentDb?: PersonalDatabase
): Promise<PersonalDatabase | null> {
  const pickerWin = (typeof window !== 'undefined' ? window : {}) as unknown as FilePickerWindow;
  if (typeof pickerWin.showOpenFilePicker !== 'function') {
    return null;
  }

  try {
    const handles = await pickerWin.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: 'База семейного бюджета (.budget.json)',
          accept: { 'application/json': ['.budget.json', '.json'] },
        },
      ],
    });
    const handle = handles[0];
    if (!handle) return null;

    const file = await handle.getFile();
    const imported = await importPersonalBackupFromFile(file, currentDb);
    activeFileHandle = handle;
    return imported;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    return null;
  }
}