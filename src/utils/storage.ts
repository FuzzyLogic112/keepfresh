import type { BackupPayload, BillingCycle, CategoryId, ReminderItem } from '../types/item';
import { isValidDateString } from './dateCalc';

const DB_NAME = 'keepfresh-db';
const DB_VERSION = 1;
const STORE_NAME = 'items';
const FALLBACK_KEY = 'keepfresh:items:v1';
const INITIALIZED_KEY = 'keepfresh:initialized:v1';
const THEME_KEY = 'keepfresh:theme:v1';

const VALID_CATEGORIES = new Set<CategoryId>(['subscription', 'medicine', 'fridge', 'document']);
const VALID_CYCLES = new Set<BillingCycle>(['monthly', 'quarterly', 'yearly', 'custom']);

export type ThemeMode = 'light' | 'dark';

export function createBackupPayload(
  items: ReminderItem[],
  now: Date = new Date(),
): BackupPayload {
  return {
    app: 'keepfresh',
    version: 1,
    exportedAt: now.toISOString(),
    items,
  };
}

export type ValidationResult =
  | { ok: true; items: ReminderItem[] }
  | { ok: false; error: string };

function isValidItem(raw: unknown): raw is ReminderItem {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || obj.id.trim().length === 0) return false;
  if (typeof obj.name !== 'string' || obj.name.trim().length === 0) return false;
  if (typeof obj.category !== 'string' || !VALID_CATEGORIES.has(obj.category as CategoryId)) {
    return false;
  }
  if (typeof obj.expiryDate !== 'string' || !isValidDateString(obj.expiryDate)) return false;
  if (obj.status !== 'active' && obj.status !== 'archived') return false;
  if (
    !Array.isArray(obj.remindDaysBefore) ||
    !obj.remindDaysBefore.every((d) => typeof d === 'number' && Number.isFinite(d) && d >= 0)
  ) {
    return false;
  }
  if (obj.price !== undefined) {
    if (typeof obj.price !== 'number' || !Number.isFinite(obj.price) || obj.price < 0) {
      return false;
    }
  }
  if (obj.cycle !== undefined) {
    if (typeof obj.cycle !== 'string' || !VALID_CYCLES.has(obj.cycle as BillingCycle)) {
      return false;
    }
  }
  if (obj.customCycleDays !== undefined) {
    if (
      typeof obj.customCycleDays !== 'number' ||
      !Number.isFinite(obj.customCycleDays) ||
      obj.customCycleDays < 1
    ) {
      return false;
    }
  }
  return true;
}

export function parseAndValidateBackup(rawText: string): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: '文件内容不是合法的 JSON 格式，未改动现有记录。' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: '备份文件结构无效，未改动现有记录。' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'keepfresh' || obj.version !== 1 || !Array.isArray(obj.items)) {
    return { ok: false, error: '不是保鲜防忘（KeepFresh v1）的备份文件，已拒绝导入。' };
  }

  const normalized: ReminderItem[] = [];
  const nowIso = new Date().toISOString();
  for (let i = 0; i < obj.items.length; i += 1) {
    const entry = obj.items[i];
    if (!isValidItem(entry)) {
      return {
        ok: false,
        error: `第 ${i + 1} 条记录字段缺失或日期/金额格式非法，已取消导入以保护现有数据。`,
      };
    }
    normalized.push({
      ...entry,
      name: entry.name.trim(),
      notes: typeof entry.notes === 'string' ? entry.notes.trim() : undefined,
      createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : nowIso,
      updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : nowIso,
    });
  }

  return { ok: true, items: normalized };
}

export function mergeImportedItems(
  existing: ReminderItem[],
  incoming: ReminderItem[],
): ReminderItem[] {
  const map = new Map<string, ReminderItem>();
  for (const item of existing) {
    map.set(item.id, item);
  }
  for (const item of incoming) {
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function safeGetLocalStorage(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetLocalStorage(key: string, value: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, value);
  } catch {
    // Ignore SecurityError / QuotaExceededError in strict privacy browsers
  }
}

export async function loadStoredItems(): Promise<{ items: ReminderItem[]; initialized: boolean }> {
  const initialized = safeGetLocalStorage(INITIALIZED_KEY) === '1';

  try {
    const db = await openDb();
    const items = await new Promise<ReminderItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as ReminderItem[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return { items, initialized };
  } catch {
    const raw = safeGetLocalStorage(FALLBACK_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return { items: parsed as ReminderItem[], initialized: true };
      } catch {
        // ignore corrupted fallback
      }
    }
    return { items: [], initialized };
  }
}

export async function saveStoredItems(items: ReminderItem[]): Promise<void> {
  safeSetLocalStorage(INITIALIZED_KEY, '1');
  safeSetLocalStorage(FALLBACK_KEY, JSON.stringify(items));

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // fallback already attempted via safeSetLocalStorage
  }
}

export function loadSavedTheme(): ThemeMode {
  const saved = safeGetLocalStorage(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return 'light';
}

export function saveTheme(mode: ThemeMode): void {
  safeSetLocalStorage(THEME_KEY, mode);
}

export function downloadJsonBackup(items: ReminderItem[], filename?: string): void {
  const payload = createBackupPayload(items);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = filename ?? `keepfresh-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
