import { describe, expect, it } from 'vitest';
import { buildIcsForItem, buildIcsForItems, escapeIcsText, foldIcsLine } from '../src/utils/icsExport';
import type { ReminderItem } from '../src/types/item';

const sampleSub: ReminderItem = {
  id: 'sub-claude-01',
  name: 'Claude Pro 自动续费',
  category: 'subscription',
  expiryDate: '2026-12-26',
  remindDaysBefore: [7, 3, 0],
  status: 'active',
  price: 145,
  cycle: 'monthly',
  autoRenew: true,
  notes: '设置; 账单, 取消\\路径\n第二行备注',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('icsExport', () => {
  it('escapes RFC 5545 special characters cleanly', () => {
    expect(escapeIcsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
  });

  it('folds lines strictly within 75 UTF-8 octets without breaking multi-byte chars', () => {
    const longLine = 'DESCRIPTION:' + '保鲜防忘提醒测试内容'.repeat(12);
    const folded = foldIcsLine(longLine);
    const segments = folded.split('\r\n');
    expect(segments.length).toBeGreaterThan(1);
    for (const seg of segments) {
      expect(new TextEncoder().encode(seg).length).toBeLessThanOrEqual(75);
    }
    const unfolded = segments.map((s, idx) => (idx === 0 ? s : s.slice(1))).join('');
    expect(unfolded).toBe(longLine);
  });

  it('generates valid RFC 5545 VCALENDAR with CRLF, 09:00 local time, and multiple VALARM blocks', () => {
    const ics = buildIcsForItem(sampleSub, new Date('2026-12-21T08:00:00.000Z'));
    expect(ics.includes('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '').includes('\n')).toBe(false);
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('UID:keepfresh-sub-claude-01@keepfresh.local\r\n');
    expect(ics).toContain('DTSTART:20261226T090000\r\n');
    expect(ics).toContain('DTEND:20261226T093000\r\n');
    expect(ics).toContain('TRIGGER:-P7D\r\n');
    expect(ics).toContain('TRIGGER:-P3D\r\n');
    expect(ics).toContain('TRIGGER:PT0M\r\n');
    expect(ics).toContain('自动扣费');
    expect(ics).toContain('END:VCALENDAR\r\n');
  });

  it('exports only active items in batch mode by default', () => {
    const archived: ReminderItem = { ...sampleSub, id: 'old-1', status: 'archived' };
    const activeMed: ReminderItem = {
      ...sampleSub,
      id: 'med-1',
      name: '布洛芬缓释胶囊',
      category: 'medicine',
      autoRenew: false,
      price: undefined,
      cycle: undefined,
    };
    const ics = buildIcsForItems([sampleSub, archived, activeMed]);
    expect(ics).toContain('keepfresh-sub-claude-01@keepfresh.local');
    expect(ics).toContain('keepfresh-med-1@keepfresh.local');
    expect(ics).not.toContain('keepfresh-old-1@keepfresh.local');
  });

  it('respects custom remindTime, custom category label, currency, and tags in .ics output', () => {
    const customItem: ReminderItem = {
      ...sampleSub,
      id: 'pet-deworm-1',
      name: '猫咪体外驱虫',
      category: 'custom-pet',
      remindTime: '20:15',
      price: 12,
      currency: 'USD',
      tags: ['宠物', '客厅柜'],
    };
    const ics = buildIcsForItem(customItem, new Date('2026-12-21T08:00:00.000Z'), {
      'custom-pet': {
        id: 'custom-pet',
        label: '宠物用品',
        shortLabel: '宠物',
        icon: 'paw',
        color: 'orange',
        defaultRemindDays: [7, 1],
        doneActionLabel: '已驱虫',
      },
    });
    expect(ics).toContain('DTSTART:20261226T201500\r\n');
    expect(ics).toContain('DTEND:20261226T204500\r\n');
    expect(ics).toContain('CATEGORIES:宠物用品\r\n');
    expect(ics).toContain('$12');
    expect(ics).toContain('#宠物');
  });

  it('clamps late-night 23:45 remindTime to 23:59 and falls back when remindDaysBefore is empty', () => {
    const lateItem: ReminderItem = {
      ...sampleSub,
      id: 'late-1',
      remindTime: '23:45',
      remindDaysBefore: [],
    };
    const ics = buildIcsForItem(lateItem, new Date('2026-12-21T08:00:00.000Z'));
    expect(ics).toContain('DTSTART:20261226T234500\r\n');
    expect(ics).toContain('DTEND:20261226T235900\r\n');
    expect(ics).toContain('TRIGGER:-P3D\r\n');
    expect(ics).toContain('TRIGGER:PT0M\r\n');
  });
});
