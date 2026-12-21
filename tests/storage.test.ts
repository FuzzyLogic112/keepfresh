import { describe, expect, it } from 'vitest';
import {
  createBackupPayload,
  mergeImportedItems,
  parseAndValidateBackup,
} from '../src/utils/storage';
import type { ReminderItem } from '../src/types/item';

const baseItem: ReminderItem = {
  id: 'item-1',
  name: '鲜牛奶 1L',
  category: 'fridge',
  expiryDate: '2026-12-27',
  remindDaysBefore: [3, 1, 0],
  status: 'active',
  notes: '冷藏上层',
  createdAt: '2026-12-21T00:00:00.000Z',
  updatedAt: '2026-12-21T00:00:00.000Z',
};

describe('storage backup validation & merge', () => {
  it('round-trips a valid backup JSON payload cleanly', () => {
    const payload = createBackupPayload([baseItem]);
    const raw = JSON.stringify(payload);
    const res = parseAndValidateBackup(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.items).toHaveLength(1);
      expect(res.items[0].name).toBe('鲜牛奶 1L');
    }
  });

  it('rejects malformed JSON, wrong app header, invalid dates, and negative prices', () => {
    expect(parseAndValidateBackup('{broken').ok).toBe(false);
    expect(parseAndValidateBackup(JSON.stringify({ app: 'other', version: 1, items: [] })).ok).toBe(false);

    const badDate = createBackupPayload([{ ...baseItem, expiryDate: '2026-02-30' }]);
    expect(parseAndValidateBackup(JSON.stringify(badDate)).ok).toBe(false);

    const badPrice = createBackupPayload([{ ...baseItem, category: 'subscription', price: -12 }]);
    expect(parseAndValidateBackup(JSON.stringify(badPrice)).ok).toBe(false);
  });

  it('merges imported items without duplicating existing ids', () => {
    const existing = [baseItem];
    const incoming: ReminderItem[] = [
      { ...baseItem, name: '鲜牛奶 1L（更新）' },
      { ...baseItem, id: 'item-2', name: '布洛芬' },
    ];
    const merged = mergeImportedItems(existing, incoming);
    expect(merged).toHaveLength(2);
    expect(merged.find((i) => i.id === 'item-1')?.name).toBe('鲜牛奶 1L（更新）');
    expect(merged.find((i) => i.id === 'item-2')?.name).toBe('布洛芬');
  });

  it('never throws when localStorage throws SecurityError in strict privacy mode', async () => {
    const orig = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError: storage blocked');
      },
    });
    try {
      const { loadSavedTheme, saveTheme, loadStoredItems } = await import('../src/utils/storage');
      expect(loadSavedTheme()).toBe('light');
      expect(() => saveTheme('dark')).not.toThrow();
      const loaded = await loadStoredItems();
      expect(loaded.items).toEqual([]);
    } finally {
      if (orig) {
        Object.defineProperty(globalThis, 'localStorage', orig);
      } else {
        delete (globalThis as Record<string, unknown>).localStorage;
      }
    }
  });
});
