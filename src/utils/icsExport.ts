import {
  CATEGORY_MAP,
  getCategoryMeta,
  type CategoryMeta,
  type ReminderItem,
} from '../types/item';
import { formatMoney, getCycleLabel, isValidTimeString } from './dateCalc';

const CRLF = '\r\n';
const UTF8_ENCODER = new TextEncoder();

export function escapeIcsText(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function foldIcsLine(line: string): string {
  if (UTF8_ENCODER.encode(line).length <= 75) return line;
  const out: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = UTF8_ENCODER.encode(ch).length;
    if (currentBytes + chBytes > 75 && current.length > 0) {
      out.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) out.push(current);
  return out.join(CRLF);
}

function formatUtcStamp(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

function computeStartEndTimes(remindTime?: string): { start: string; end: string } {
  const valid = remindTime && isValidTimeString(remindTime) ? remindTime : '09:00';
  const [hStr, mStr] = valid.split(':');
  const startTotalMin = Number(hStr) * 60 + Number(mStr);
  const endTotalMin = Math.min(23 * 60 + 59, startTotalMin + 30);
  const endH = String(Math.floor(endTotalMin / 60)).padStart(2, '0');
  const endM = String(endTotalMin % 60).padStart(2, '0');
  return {
    start: `${hStr}${mStr}00`,
    end: `${endH}${endM}00`,
  };
}

function formatFloatingLocalDateTime(yyyyMmDd: string, hhMmSs: string): string {
  return `${yyyyMmDd.replace(/-/g, '')}T${hhMmSs}`;
}

function buildEventLines(
  item: ReminderItem,
  now: Date,
  categoryMap: Record<string, CategoryMeta>,
): string[] {
  const categoryLabel = getCategoryMeta(item.category, categoryMap).label;
  const renewPrefix = item.autoRenew ? '【自动扣费提醒】' : '【到期提醒】';
  const summary = `${renewPrefix}${item.name}`;

  const descParts: string[] = [
    `分类：${categoryLabel}`,
    `到期日期：${item.expiryDate}`,
  ];
  if (item.productionDate) {
    descParts.push(`生产/开封日期：${item.productionDate}`);
  }
  if (typeof item.price === 'number' && item.price > 0) {
    const money = formatMoney(item.price, item.currency ?? 'CNY');
    const cycleSuffix = item.cycle ? `（${getCycleLabel(item.cycle, item.customCycleDays)}）` : '';
    descParts.push(`费用：${money}${cycleSuffix}`);
  }
  if (item.autoRenew) {
    descParts.push('状态：已开启自动扣费，如不需要请提前取消续订');
  }
  if (item.tags && item.tags.length > 0) {
    descParts.push(`标签：${item.tags.map((t) => `#${t}`).join(' ')}`);
  }
  if (item.notes?.trim()) {
    descParts.push(`备注：${item.notes.trim()}`);
  }
  descParts.push('由 保鲜防忘 · KeepFresh 本地导出');

  const { start, end } = computeStartEndTimes(item.remindTime);

  const lines: string[] = [
    'BEGIN:VEVENT',
    `UID:keepfresh-${item.id.replace(/[^A-Za-z0-9._-]/g, '')}@keepfresh.local`,
    `DTSTAMP:${formatUtcStamp(now)}`,
    `DTSTART:${formatFloatingLocalDateTime(item.expiryDate, start)}`,
    `DTEND:${formatFloatingLocalDateTime(item.expiryDate, end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
    `CATEGORIES:${escapeIcsText(categoryLabel)}`,
  ];

  const uniqueDays = Array.from(
    new Set(
      (item.remindDaysBefore.length > 0 ? item.remindDaysBefore : [3, 0])
        .map((d) => Math.max(0, Math.trunc(d)))
        .sort((a, b) => b - a),
    ),
  );

  for (const daysBefore of uniqueDays) {
    const trigger = daysBefore === 0 ? 'PT0M' : `-P${daysBefore}D`;
    const alarmDesc =
      daysBefore === 0
        ? `${item.name} 今天到期`
        : `${item.name} 还有 ${daysBefore} 天到期`;
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `TRIGGER:${trigger}`,
      `DESCRIPTION:${escapeIcsText(alarmDesc)}`,
      'END:VALARM',
    );
  }

  lines.push('END:VEVENT');
  return lines;
}

export function buildIcsForItems(
  items: ReminderItem[],
  options: {
    includeArchived?: boolean;
    now?: Date;
    categoryMap?: Record<string, CategoryMeta>;
  } = {},
): string {
  const now = options.now ?? new Date();
  const categoryMap = options.categoryMap ?? CATEGORY_MAP;
  const targetItems = options.includeArchived
    ? items
    : items.filter((item) => item.status === 'active');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KeepFresh//Reminder PWA//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:保鲜防忘提醒',
  ];

  for (const item of targetItems) {
    lines.push(...buildEventLines(item, now, categoryMap));
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldIcsLine).join(CRLF) + CRLF;
}

export function buildIcsForItem(
  item: ReminderItem,
  now: Date = new Date(),
  categoryMap: Record<string, CategoryMeta> = CATEGORY_MAP,
): string {
  return buildIcsForItems([item], { includeArchived: true, now, categoryMap });
}

export function downloadIcsFile(content: string, filename: string): void {
  const safeName = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
