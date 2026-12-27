import type {
  BackupPayloadV2,
  BillingCycle,
  CategoryColorId,
  CategoryIconId,
  CategoryMeta,
  CurrencyCode,
  QuickTemplate,
  ReminderItem,
} from '../types/item';
import {
  THEME_PRESET_MAP,
  isValidHexColor,
  type ThemePreference,
  type ThemePresetId,
} from '../data/themes';
import { isValidDateString, isValidTimeString } from './dateCalc';
import {
  deliverTextFile,
  sanitizeFilename,
  type DeliverFileResult,
} from './fileDelivery';

const DB_NAME = 'keepfresh-db';
const DB_VERSION = 1;
const STORE_NAME = 'items';
const FALLBACK_KEY = 'keepfresh:items:v1';
const INITIALIZED_KEY = 'keepfresh:initialized:v1';
const THEME_KEY = 'keepfresh:theme:v1';
const THEME_PREF_KEY = 'keepfresh:theme-pref:v2';
const CUSTOM_CATEGORIES_KEY = 'keepfresh:custom-categories:v1';
const CUSTOM_TEMPLATES_KEY = 'keepfresh:custom-templates:v1';

const VALID_CYCLES = new Set<BillingCycle>(['monthly', 'quarterly', 'yearly', 'custom']);
const VALID_CURRENCIES = new Set<CurrencyCode>(['CNY', 'USD', 'HKD', 'EUR', 'JPY']);
const VALID_COLORS = new Set<CategoryColorId>([
  'blue',
  'teal',
  'green',
  'orange',
  'red',
  'purple',
  'pink',
  'slate',
]);
const VALID_ICONS = new Set<CategoryIconId>([
  'credit-card',
  'pill',
  'refrigerator',
  'file-badge',
  'sparkles',
  'car',
  'paw',
  'home',
  'droplets',
  'ticket',
  'shield',
  'package',
]);

export type ThemeMode = 'light' | 'dark';

export function createBackupPayload(
  items: ReminderItem[],
  now: Date = new Date(),
  customCategories: CategoryMeta[] = [],
  customTemplates: QuickTemplate[] = [],
): BackupPayloadV2 {
  return {
    app: 'keepfresh',
    version: 2,
    exportedAt: now.toISOString(),
    items,
    customCategories,
    customTemplates,
  };
}

export type ValidationResult =
  | {
      ok: true;
      items: ReminderItem[];
      customCategories: CategoryMeta[];
      customTemplates: QuickTemplate[];
    }
  | { ok: false; error: string };

function isValidDayList(value: unknown): boolean {
  return Array.isArray(value) && value.every((d) => Number.isSafeInteger(d) && d >= 0);
}

function hasValidReminderFields(obj: Record<string, unknown>): boolean {
  if (typeof obj.id !== 'string' || obj.id.trim().length === 0) return false;
  if (typeof obj.name !== 'string' || obj.name.trim().length === 0) return false;
  if (typeof obj.category !== 'string' || obj.category.trim().length === 0) return false;
  if (obj.notes !== undefined && typeof obj.notes !== 'string') return false;
  if (obj.autoRenew !== undefined && typeof obj.autoRenew !== 'boolean') return false;
  if (
    obj.remindTime !== undefined &&
    (typeof obj.remindTime !== 'string' || !isValidTimeString(obj.remindTime))
  ) {
    return false;
  }
  if (obj.price !== undefined) {
    if (typeof obj.price !== 'number' || !Number.isFinite(obj.price) || obj.price < 0) {
      return false;
    }
  }
  if (obj.currency !== undefined) {
    if (typeof obj.currency !== 'string' || !VALID_CURRENCIES.has(obj.currency as CurrencyCode)) {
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
  if (obj.tags !== undefined) {
    if (!Array.isArray(obj.tags) || !obj.tags.every((t) => typeof t === 'string')) {
      return false;
    }
  }
  return true;
}

function isValidItem(raw: unknown): raw is ReminderItem {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (!hasValidReminderFields(obj) || !isValidDayList(obj.remindDaysBefore)) return false;
  if (typeof obj.expiryDate !== 'string' || !isValidDateString(obj.expiryDate)) return false;
  if (
    obj.productionDate !== undefined &&
    (typeof obj.productionDate !== 'string' || !isValidDateString(obj.productionDate))
  ) {
    return false;
  }
  if (obj.isDemo !== undefined && typeof obj.isDemo !== 'boolean') return false;
  return obj.status === 'active' || obj.status === 'archived';
}

function isValidCategoryMeta(raw: unknown): raw is CategoryMeta {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || obj.id.trim().length === 0) return false;
  if (typeof obj.label !== 'string' || obj.label.trim().length === 0) return false;
  if (obj.shortLabel !== undefined && typeof obj.shortLabel !== 'string') return false;
  if (obj.doneActionLabel !== undefined && typeof obj.doneActionLabel !== 'string') return false;
  if (obj.defaultRemindDays !== undefined && !isValidDayList(obj.defaultRemindDays)) return false;
  if (typeof obj.icon !== 'string' || !VALID_ICONS.has(obj.icon as CategoryIconId)) return false;
  if (typeof obj.color !== 'string' || !VALID_COLORS.has(obj.color as CategoryColorId)) return false;
  return true;
}

function isValidQuickTemplate(raw: unknown): raw is QuickTemplate {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (!hasValidReminderFields(obj)) return false;
  if (obj.remindDaysBefore !== undefined && !isValidDayList(obj.remindDaysBefore)) return false;
  if (
    typeof obj.defaultDaysFromNow !== 'number' ||
    !Number.isFinite(obj.defaultDaysFromNow) ||
    obj.defaultDaysFromNow < 0
  ) {
    return false;
  }
  return true;
}

function hasDuplicateIds(entries: { id: string }[]): boolean {
  return new Set(entries.map((entry) => entry.id)).size !== entries.length;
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
  if (
    obj.app !== 'keepfresh' ||
    (obj.version !== 1 && obj.version !== 2) ||
    !Array.isArray(obj.items)
  ) {
    return { ok: false, error: '不是保鲜防忘（KeepFresh）的备份文件，已拒绝导入。' };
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
      category: entry.category.trim(),
      notes: typeof entry.notes === 'string' ? entry.notes.trim() : undefined,
      tags: Array.isArray(entry.tags)
        ? entry.tags.map((t) => t.trim()).filter(Boolean)
        : undefined,
      createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : nowIso,
      updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : nowIso,
    });
  }

  // Only v1 backups predate custom categories and templates. Never silently
  // discard a malformed collection, as a restore can replace existing data.
  const categories =
    obj.version === 1 && obj.customCategories === undefined ? [] : obj.customCategories;
  const templates =
    obj.version === 1 && obj.customTemplates === undefined ? [] : obj.customTemplates;
  if (!Array.isArray(categories) || !categories.every(isValidCategoryMeta)) {
    return { ok: false, error: '自定义分类格式无效，未改动现有记录。' };
  }
  if (!Array.isArray(templates) || !templates.every(isValidQuickTemplate)) {
    return { ok: false, error: '自定义模板格式无效，未改动现有记录。' };
  }
  if (hasDuplicateIds(normalized) || hasDuplicateIds(categories) || hasDuplicateIds(templates)) {
    return { ok: false, error: '备份中存在重复的记录、分类或模板 ID，未改动现有记录。' };
  }

  const customCategories = categories.map((c) => ({
    ...c,
    label: c.label.trim(),
    shortLabel: (c.shortLabel || c.label).trim().slice(0, 4),
    defaultRemindDays: c.defaultRemindDays?.length ? c.defaultRemindDays : [7, 3, 0],
    doneActionLabel: (c.doneActionLabel || '已完成').trim(),
    isBuiltin: false,
  }));

  const customTemplates = templates.map((t) => ({
    ...t,
    name: t.name.trim(),
    remindDaysBefore: t.remindDaysBefore?.length ? t.remindDaysBefore : [7, 3, 0],
    isCustom: true,
  }));

  return { ok: true, items: normalized, customCategories, customTemplates };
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
    // Editing or renewing a demo promotes it to a personal reminder with the same ID.
    const current = map.get(item.id);
    if (item.isDemo && current && !current.isDemo) continue;
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

export function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const x of existing) map.set(x.id, x);
  for (const x of incoming) map.set(x.id, x);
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

export function loadCustomCategories(): CategoryMeta[] {
  const raw = safeGetLocalStorage(CUSTOM_CATEGORIES_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter(isValidCategoryMeta);
  } catch {
    // ignore corrupted data
  }
  return [];
}

export function saveCustomCategories(categories: CategoryMeta[]): void {
  safeSetLocalStorage(CUSTOM_CATEGORIES_KEY, JSON.stringify(categories));
}

export function loadCustomTemplates(): QuickTemplate[] {
  const raw = safeGetLocalStorage(CUSTOM_TEMPLATES_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter(isValidQuickTemplate);
  } catch {
    // ignore corrupted data
  }
  return [];
}

export function saveCustomTemplates(templates: QuickTemplate[]): void {
  safeSetLocalStorage(CUSTOM_TEMPLATES_KEY, JSON.stringify(templates));
}

export function loadSavedTheme(): ThemeMode {
  const pref = loadThemePreference();
  return THEME_PRESET_MAP[pref.preset]?.mode ?? 'light';
}

export function saveTheme(mode: ThemeMode): void {
  safeSetLocalStorage(THEME_KEY, mode);
}

export function loadThemePreference(): ThemePreference {
  const raw = safeGetLocalStorage(THEME_PREF_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<ThemePreference>;
      if (parsed.preset && parsed.preset in THEME_PRESET_MAP) {
        return {
          preset: parsed.preset as ThemePresetId,
          customAccent:
            typeof parsed.customAccent === 'string' && isValidHexColor(parsed.customAccent)
              ? parsed.customAccent
              : undefined,
          surface: parsed.surface === 'ceramic' ? 'ceramic' : 'ice-mist',
        };
      }
    } catch {
      // fall through to legacy key
    }
  }
  const legacy = safeGetLocalStorage(THEME_KEY);
  if (legacy === 'dark') return { preset: 'apple-obsidian', surface: 'ice-mist' };
  return { preset: 'apple-frost', surface: 'ice-mist' };
}

export function saveThemePreference(pref: ThemePreference): void {
  safeSetLocalStorage(THEME_PREF_KEY, JSON.stringify(pref));
  const mode = THEME_PRESET_MAP[pref.preset]?.mode ?? 'light';
  safeSetLocalStorage(THEME_KEY, mode);
}

export function downloadJsonBackup(
  items: ReminderItem[],
  customCategories: CategoryMeta[] = [],
  customTemplates: QuickTemplate[] = [],
  filename?: string,
): Promise<DeliverFileResult> {
  const payload = createBackupPayload(items, new Date(), customCategories, customTemplates);
  const stamp = new Date().toISOString().slice(0, 10);
  const safeName = sanitizeFilename(filename ?? `keepfresh-backup-${stamp}.json`, '.json');
  return deliverTextFile({
    content: JSON.stringify(payload, null, 2),
    filename: safeName,
    mimeType: 'application/json;charset=utf-8',
    shareTitle: '导出保鲜防忘完整备份 (.json)',
  });
}
