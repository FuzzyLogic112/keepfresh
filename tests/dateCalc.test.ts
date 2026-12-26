import { describe, expect, it } from 'vitest';
import { QUICK_DATE_PRESETS } from '../src/data/templates';
import {
  addDays,
  advanceBillingDate,
  calcMonthlyCost,
  calcYearlyCost,
  calculateExpiryFromShelfLife,
  formatMoney,
  getDaysRemaining,
  getFreshnessPercent,
  getUrgencyLevel,
  isValidDateString,
  isValidTimeString,
  summarizeItems,
} from '../src/utils/dateCalc';
import type { ReminderItem } from '../src/types/item';

const makeItem = (overrides: Partial<ReminderItem> = {}): ReminderItem => ({
  id: 'id-1',
  name: '测试项',
  category: 'subscription',
  expiryDate: '2026-12-28',
  remindDaysBefore: [7, 3, 0],
  status: 'active',
  createdAt: '2026-12-21T00:00:00.000Z',
  updatedAt: '2026-12-21T00:00:00.000Z',
  ...overrides,
});

describe('dateCalc', () => {
  it('validates real calendar YYYY-MM-DD strings strictly', () => {
    expect(isValidDateString('2026-12-21')).toBe(true);
    expect(isValidDateString('2028-02-29')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('2026-12-32')).toBe(false);
    expect(isValidDateString('not-a-date')).toBe(false);
  });

  it('calculates remaining days without UTC off-by-one errors', () => {
    expect(getDaysRemaining('2026-12-21', '2026-12-21')).toBe(0);
    expect(getDaysRemaining('2026-12-24', '2026-12-21')).toBe(3);
    expect(getDaysRemaining('2026-12-19', '2026-12-21')).toBe(-2);
    expect(addDays('2026-12-30', 5)).toBe('2027-01-04');
  });

  it('classifies urgency levels accurately', () => {
    expect(getUrgencyLevel(-1, 'active')).toBe('overdue');
    expect(getUrgencyLevel(0, 'active')).toBe('urgent');
    expect(getUrgencyLevel(3, 'active')).toBe('urgent');
    expect(getUrgencyLevel(4, 'active')).toBe('soon');
    expect(getUrgencyLevel(7, 'active')).toBe('soon');
    expect(getUrgencyLevel(8, 'active')).toBe('healthy');
    expect(getUrgencyLevel(-5, 'archived')).toBe('archived');
  });

  it('handles month-end and leap-year billing rollover safely', () => {
    expect(advanceBillingDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(advanceBillingDate('2028-01-31', 'monthly')).toBe('2028-02-29');
    expect(advanceBillingDate('2026-01-31', 'quarterly')).toBe('2026-04-30');
    expect(advanceBillingDate('2024-02-29', 'yearly')).toBe('2025-02-28');
    expect(advanceBillingDate('2026-12-21', 'custom', 14)).toBe('2027-01-04');
  });

  it('computes monthly/yearly subscription spend only for active subscriptions', () => {
    expect(calcMonthlyCost(30, 'monthly')).toBeCloseTo(30, 2);
    expect(calcMonthlyCost(90, 'quarterly')).toBeCloseTo(30, 2);
    expect(calcMonthlyCost(120, 'yearly')).toBeCloseTo(10, 2);
    expect(calcMonthlyCost(15, 'custom', 15)).toBeCloseTo(30, 2);
    expect(calcYearlyCost(120, 'yearly')).toBeCloseTo(120, 2);

    const items: ReminderItem[] = [
      makeItem({ id: '1', category: 'subscription', expiryDate: '2026-12-23', price: 30, cycle: 'monthly' }),
      makeItem({ id: '2', category: 'subscription', expiryDate: '2027-06-01', price: 120, cycle: 'yearly' }),
      makeItem({ id: '3', category: 'subscription', expiryDate: '2026-12-22', price: 99, cycle: 'monthly', status: 'archived' }),
      makeItem({ id: '4', category: 'medicine', expiryDate: '2026-12-20', price: 45 }),
      makeItem({ id: '5', category: 'fridge', expiryDate: '2026-12-26' }),
    ];

    const summary = summarizeItems(items, '2026-12-21');
    expect(summary.activeCount).toBe(4);
    expect(summary.overdueCount).toBe(1);
    expect(summary.dueWithin7DaysCount).toBe(3); // id 1 (+2d), id 4 (-1d overdue), id 5 (+5d)
    expect(summary.monthlySubscriptionSpend).toBeCloseTo(40, 2);
    expect(summary.yearlySubscriptionSpend).toBeCloseTo(480, 2);
  });

  it('stays immune when a browser timezone-spoof extension shifts Date.prototype.getDate()', () => {
    const origGetDate = Date.prototype.getDate;
    Date.prototype.getDate = function patched() {
      return origGetDate.call(this) - 1;
    };
    try {
      expect(isValidDateString('2026-12-26')).toBe(true);
      expect(addDays('2026-12-21', 5)).toBe('2026-12-26');
      expect(getDaysRemaining('2026-12-26', '2026-12-21')).toBe(5);
      expect(advanceBillingDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    } finally {
      Date.prototype.getDate = origGetDate;
    }
  });

  it('computes expiry dates accurately from production date + shelf-life duration', () => {
    expect(calculateExpiryFromShelfLife('2026-01-31', 1, 'months')).toBe('2026-02-28');
    expect(calculateExpiryFromShelfLife('2026-01-31', 18, 'months')).toBe('2027-07-31');
    expect(calculateExpiryFromShelfLife('2024-02-29', 1, 'years')).toBe('2025-02-28');
    expect(calculateExpiryFromShelfLife('2026-12-21', 45, 'days')).toBe('2027-02-04');
  });

  it('uses calendar months and years for quick expiry presets', () => {
    const quickDate = (base: string, label: string) => {
      const preset = QUICK_DATE_PRESETS.find((entry) => entry.label === label)!;
      return calculateExpiryFromShelfLife(base, preset.amount, preset.unit);
    };
    expect(quickDate('2026-01-31', '+1 个月')).toBe('2026-02-28');
    expect(quickDate('2026-01-31', '+3 个月')).toBe('2026-04-30');
    expect(quickDate('2023-03-01', '+1 年')).toBe('2024-03-01');
    expect(quickDate('2026-12-31', '+3 天')).toBe('2027-01-03');
  });

  it('leaves expiry unset for incomplete or invalid shelf-life inputs', () => {
    expect(calculateExpiryFromShelfLife('', 3, 'days')).toBe('');
    expect(calculateExpiryFromShelfLife('2026-01-31', Number(''), 'months')).toBe('');
    expect(calculateExpiryFromShelfLife('2026-01-31', 1.5, 'years')).toBe('');
    expect(calculateExpiryFromShelfLife('2026-01-31', Number.NaN, 'months')).toBe('');
  });

  it('supports multi-currency recurring items across custom categories', () => {
    expect(isValidTimeString('08:30')).toBe(true);
    expect(isValidTimeString('25:00')).toBe(false);
    expect(formatMoney(20, 'USD')).toBe('$20');

    const items: ReminderItem[] = [
      makeItem({
        id: 'usd-1',
        category: 'subscription',
        expiryDate: '2026-12-28',
        price: 20,
        currency: 'USD',
        cycle: 'monthly',
      }),
      makeItem({
        id: 'pet-1',
        category: 'custom-pet',
        expiryDate: '2026-12-25',
        price: 90,
        currency: 'CNY',
        cycle: 'quarterly',
      }),
    ];
    const summary = summarizeItems(items, '2026-12-21');
    expect(summary.hasForeignCurrency).toBe(true);
    expect(summary.countsByCategory['custom-pet']).toBe(1);
    expect(summary.monthlySubscriptionSpend).toBeCloseTo(20 * 7.25 + 30, 2);
  });

  it('guards non-positive/NaN prices and bounds freshness ring percentages safely', () => {
    expect(calcMonthlyCost(0, 'monthly')).toBe(0);
    expect(calcMonthlyCost(-10, 'monthly')).toBe(0);
    expect(calcMonthlyCost(Number.NaN, 'yearly')).toBe(0);
    expect(calcYearlyCost(undefined, 'monthly')).toBe(0);

    expect(getFreshnessPercent(makeItem({ status: 'archived' }), 10)).toBe(0);
    expect(getFreshnessPercent(makeItem(), -3)).toBe(4);
    expect(getFreshnessPercent(makeItem({ spanDays: 30 }), 15)).toBe(50);
    expect(getFreshnessPercent(makeItem({ spanDays: 30 }), 120)).toBe(100);
  });
});
