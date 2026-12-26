import {
  CURRENCY_MAP,
  type BillingCycle,
  type CurrencyCode,
  type ItemStatus,
  type ReminderItem,
  type ShelfLifeUnit,
  type UrgencyLevel,
} from '../types/item';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MS_PER_DAY = 86_400_000;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month1Based: number): number {
  switch (month1Based) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    case 1:
    case 3:
    case 5:
    case 7:
    case 8:
    case 10:
    case 12:
      return 31;
    default:
      return 0;
  }
}

function formatParts(y: number, mo: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function isValidTimeString(value: string): boolean {
  return TIME_RE.test(value);
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const candidate = formatParts(y, m, d);
  if (isValidDateString(candidate)) return candidate;
  return formatParts(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function getTodayString(now: Date = new Date()): string {
  return formatLocalDate(now);
}

/**
 * Pure Gregorian calendar validation using integer math only.
 * Completely immune to browser timezone-spoofing extensions and DST quirks.
 */
export function isValidDateString(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const maxDay = getDaysInMonth(y, mo);
  return maxDay > 0 && d >= 1 && d <= maxDay;
}

function parseDateParts(value: string): { y: number; mo: number; d: number } {
  const m = DATE_RE.exec(value);
  if (!m || !isValidDateString(value)) {
    throw new Error(`Invalid YYYY-MM-DD date: ${value}`);
  }
  return { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) };
}

export function parseLocalDate(value: string): Date {
  const { y, mo, d } = parseDateParts(value);
  return new Date(Date.UTC(y, mo - 1, d));
}

export function addDays(baseDateStr: string, days: number): string {
  const { y, mo, d } = parseDateParts(baseDateStr);
  const utc = new Date(Date.UTC(y, mo - 1, d + Math.trunc(days)));
  return formatParts(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

export function addMonthsClamped(baseDateStr: string, months: number): string {
  const { y, mo, d } = parseDateParts(baseDateStr);
  const totalMonths = y * 12 + (mo - 1) + Math.trunc(months);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;
  const clampedDay = Math.min(d, getDaysInMonth(targetYear, targetMonth));
  return formatParts(targetYear, targetMonth, clampedDay);
}

/**
 * Compute expiry date from a production/opened date + shelf-life duration.
 * Return an empty date while either input is incomplete or invalid.
 * Example: 2026-01-31 + 18 months -> 2027-07-31; 2026-01-31 + 1 month -> 2026-02-28.
 */
export function calculateExpiryFromShelfLife(
  productionDateStr: string,
  amount: number,
  unit: ShelfLifeUnit,
): string {
  if (!isValidDateString(productionDateStr) || !Number.isSafeInteger(amount) || amount < 1) {
    return '';
  }
  switch (unit) {
    case 'days':
      return addDays(productionDateStr, amount);
    case 'months':
      return addMonthsClamped(productionDateStr, amount);
    case 'years':
      return addMonthsClamped(productionDateStr, amount * 12);
  }
}

export function getDaysRemaining(
  expiryDateStr: string,
  todayStr: string = getTodayString(),
): number {
  const target = parseDateParts(expiryDateStr);
  const today = parseDateParts(todayStr);
  const targetUtc = Date.UTC(target.y, target.mo - 1, target.d);
  const todayUtc = Date.UTC(today.y, today.mo - 1, today.d);
  return Math.round((targetUtc - todayUtc) / MS_PER_DAY);
}

export function getUrgencyLevel(daysRemaining: number, status: ItemStatus): UrgencyLevel {
  if (status === 'archived') return 'archived';
  if (daysRemaining < 0) return 'overdue';
  if (daysRemaining <= 3) return 'urgent';
  if (daysRemaining <= 7) return 'soon';
  return 'healthy';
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

export function convertToCny(price: number, currency: CurrencyCode = 'CNY'): number {
  const rate = CURRENCY_MAP[currency]?.rateToCny ?? 1;
  return price * rate;
}

export function formatMoney(price: number, currency: CurrencyCode = 'CNY'): string {
  const symbol = CURRENCY_MAP[currency]?.symbol ?? '¥';
  const rounded = Number.isInteger(price) ? String(price) : price.toFixed(2).replace(/\.?0+$/, '');
  return `${symbol}${rounded}`;
}

export function calcMonthlyCost(
  price?: number,
  cycle: BillingCycle = 'monthly',
  customCycleDays?: number,
  currency: CurrencyCode = 'CNY',
): number {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return 0;
  const cnyPrice = convertToCny(price, currency);
  switch (cycle) {
    case 'monthly':
      return cnyPrice;
    case 'quarterly':
      return cnyPrice / 3;
    case 'yearly':
      return cnyPrice / 12;
    case 'custom': {
      const days = Math.max(1, customCycleDays ?? 30);
      return (cnyPrice * 30) / days;
    }
  }
}

export function calcYearlyCost(
  price?: number,
  cycle: BillingCycle = 'monthly',
  customCycleDays?: number,
  currency: CurrencyCode = 'CNY',
): number {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return 0;
  const cnyPrice = convertToCny(price, currency);
  if (cycle === 'yearly') return cnyPrice;
  return calcMonthlyCost(price, cycle, customCycleDays, currency) * 12;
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
        : item.cycle === 'yearly'
          ? 365
          : item.cycle === 'quarterly'
            ? 90
            : item.cycle === 'monthly'
              ? 30
              : item.category === 'medicine'
                ? 180
                : 90;
  return Math.max(6, Math.min(100, Math.round((daysRemaining / span) * 100)));
}

export interface ItemsSummary {
  activeCount: number;
  archivedCount: number;
  overdueCount: number;
  dueWithin7DaysCount: number;
  autoRenewSoonCount: number;
  autoRenewActiveCount: number;
  monthlySubscriptionSpend: number;
  yearlySubscriptionSpend: number;
  hasForeignCurrency: boolean;
  countsByCategory: Record<string, number>;
}

export function summarizeItems(
  items: ReminderItem[],
  todayStr: string = getTodayString(),
): ItemsSummary {
  const countsByCategory: Record<string, number> = {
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
  let autoRenewActiveCount = 0;
  let monthlySubscriptionSpend = 0;
  let yearlySubscriptionSpend = 0;
  let hasForeignCurrency = false;

  for (const item of items) {
    if (item.status === 'archived') {
      archivedCount += 1;
      continue;
    }
    activeCount += 1;
    countsByCategory[item.category] = (countsByCategory[item.category] ?? 0) + 1;
    const days = isValidDateString(item.expiryDate)
      ? getDaysRemaining(item.expiryDate, todayStr)
      : 0;
    if (days < 0) overdueCount += 1;
    if (days <= 7) {
      dueWithin7DaysCount += 1;
      if (item.autoRenew) {
        autoRenewSoonCount += 1;
      }
    }
    if (item.autoRenew) {
      autoRenewActiveCount += 1;
    }
    // Any active recurring/priced item with a cycle (or subscription category) contributes to monthly cost
    if (
      typeof item.price === 'number' &&
      item.price > 0 &&
      (item.cycle !== undefined || item.category === 'subscription')
    ) {
      const currency = item.currency ?? 'CNY';
      if (currency !== 'CNY') hasForeignCurrency = true;
      monthlySubscriptionSpend += calcMonthlyCost(
        item.price,
        item.cycle ?? 'monthly',
        item.customCycleDays,
        currency,
      );
      yearlySubscriptionSpend += calcYearlyCost(
        item.price,
        item.cycle ?? 'monthly',
        item.customCycleDays,
        currency,
      );
    }
  }

  return {
    activeCount,
    archivedCount,
    overdueCount,
    dueWithin7DaysCount,
    autoRenewSoonCount,
    autoRenewActiveCount,
    monthlySubscriptionSpend,
    yearlySubscriptionSpend,
    hasForeignCurrency,
    countsByCategory,
  };
}
