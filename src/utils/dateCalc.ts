import type { BillingCycle, ItemStatus, ReminderItem, UrgencyLevel } from '../types/item';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayString(now: Date = new Date()): string {
  return formatLocalDate(now);
}

export function isValidDateString(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const candidate = new Date(y, mo - 1, d);
  return (
    candidate.getFullYear() === y &&
    candidate.getMonth() === mo - 1 &&
    candidate.getDate() === d
  );
}

export function parseLocalDate(value: string): Date {
  const m = DATE_RE.exec(value);
  if (!m || !isValidDateString(value)) {
    throw new Error(`Invalid YYYY-MM-DD date: ${value}`);
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function addDays(baseDateStr: string, days: number): string {
  const d = parseLocalDate(baseDateStr);
  d.setDate(d.getDate() + Math.trunc(days));
  return formatLocalDate(d);
}

export function getDaysRemaining(
  expiryDateStr: string,
  todayStr: string = getTodayString(),
): number {
  const target = parseLocalDate(expiryDateStr);
  const today = parseLocalDate(todayStr);
  const targetUtc = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((targetUtc - todayUtc) / MS_PER_DAY);
}

export function getUrgencyLevel(daysRemaining: number, status: ItemStatus): UrgencyLevel {
  if (status === 'archived') return 'archived';
  if (daysRemaining < 0) return 'overdue';
  if (daysRemaining <= 3) return 'urgent';
  if (daysRemaining <= 7) return 'soon';
  return 'healthy';
}

function addMonthsClamped(baseDateStr: string, months: number): string {
  const base = parseLocalDate(baseDateStr);
  const targetYear = base.getFullYear();
  const targetMonthIndex = base.getMonth() + months;
  const firstOfTarget = new Date(targetYear, targetMonthIndex, 1);
  const lastDayOfTargetMonth = new Date(
    firstOfTarget.getFullYear(),
    firstOfTarget.getMonth() + 1,
    0,
  ).getDate();
  const clampedDay = Math.min(base.getDate(), lastDayOfTargetMonth);
  return formatLocalDate(
    new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth(), clampedDay),
  );
}

export function advanceBillingDate(
  expiryDateStr: string,
  cycle: BillingCycle = 'monthly',
  customCycleDays?: number,
): string {
  switch (cycle) {
    case 'monthly':
      return addMonthsClamped(expiryDateStr, 1);
    case 'quarterly':
      return addMonthsClamped(expiryDateStr, 3);
    case 'yearly':
      return addMonthsClamped(expiryDateStr, 12);
    case 'custom': {
      const days = Math.max(1, Math.trunc(customCycleDays ?? 30));
      return addDays(expiryDateStr, days);
    }
  }
}

export function calcMonthlyCost(
  price?: number,
  cycle: BillingCycle = 'monthly',
  customCycleDays?: number,
): number {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return 0;
  switch (cycle) {
    case 'monthly':
      return price;
    case 'quarterly':
      return price / 3;
    case 'yearly':
      return price / 12;
    case 'custom': {
      const days = Math.max(1, customCycleDays ?? 30);
      return (price * 30) / days;
    }
  }
}

export function calcYearlyCost(
  price?: number,
  cycle: BillingCycle = 'monthly',
  customCycleDays?: number,
): number {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return 0;
  if (cycle === 'yearly') return price;
  return calcMonthlyCost(price, cycle, customCycleDays) * 12;
}

export function getCycleLabel(cycle?: BillingCycle, customCycleDays?: number): string {
  switch (cycle) {
    case 'monthly':
      return '月付';
    case 'quarterly':
      return '季付';
    case 'yearly':
      return '年付';
    case 'custom':
      return `每 ${customCycleDays ?? 30} 天`;
    default:
      return '周期';
  }
}

export function getFreshnessPercent(item: ReminderItem, daysRemaining: number): number {
  if (item.status === 'archived') return 0;
  if (daysRemaining <= 0) return 4;
  const span =
    item.spanDays && item.spanDays > 0
      ? item.spanDays
      : item.category === 'fridge'
        ? 14
        : item.category === 'subscription'
          ? item.cycle === 'yearly'
            ? 365
            : item.cycle === 'quarterly'
              ? 90
              : 30
          : item.category === 'medicine'
            ? 180
            : 365;
  return Math.max(6, Math.min(100, Math.round((daysRemaining / span) * 100)));
}

export interface ItemsSummary {
  activeCount: number;
  archivedCount: number;
  overdueCount: number;
  dueWithin7DaysCount: number;
  autoRenewSoonCount: number;
  monthlySubscriptionSpend: number;
  yearlySubscriptionSpend: number;
  countsByCategory: Record<ReminderItem['category'], number>;
}

export function summarizeItems(
  items: ReminderItem[],
  todayStr: string = getTodayString(),
): ItemsSummary {
  const countsByCategory: Record<ReminderItem['category'], number> = {
    subscription: 0,
    medicine: 0,
    fridge: 0,
    document: 0,
  };

  let activeCount = 0;
  let archivedCount = 0;
  let overdueCount = 0;
  let dueWithin7DaysCount = 0;
  let autoRenewSoonCount = 0;
  let monthlySubscriptionSpend = 0;
  let yearlySubscriptionSpend = 0;

  for (const item of items) {
    if (item.status === 'archived') {
      archivedCount += 1;
      continue;
    }
    activeCount += 1;
    countsByCategory[item.category] += 1;
    const days = getDaysRemaining(item.expiryDate, todayStr);
    if (days < 0) overdueCount += 1;
    if (days <= 7) {
      dueWithin7DaysCount += 1;
      if (item.category === 'subscription' && item.autoRenew) {
        autoRenewSoonCount += 1;
      }
    }
    if (item.category === 'subscription') {
      monthlySubscriptionSpend += calcMonthlyCost(item.price, item.cycle, item.customCycleDays);
      yearlySubscriptionSpend += calcYearlyCost(item.price, item.cycle, item.customCycleDays);
    }
  }

  return {
    activeCount,
    archivedCount,
    overdueCount,
    dueWithin7DaysCount,
    autoRenewSoonCount,
    monthlySubscriptionSpend,
    yearlySubscriptionSpend,
    countsByCategory,
  };
}
