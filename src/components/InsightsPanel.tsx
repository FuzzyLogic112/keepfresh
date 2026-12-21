import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReminderItem } from '../types/item';
import { calcMonthlyCost, getCycleLabel, getDaysRemaining } from '../utils/dateCalc';

interface InsightsPanelProps {
  items: ReminderItem[];
  todayStr: string;
  onSelectBucket?: (bucketKey: 'overdue' | '3d' | '7d' | '30d' | 'later') => void;
}

interface HorizonPoint {
  key: 'overdue' | '3d' | '7d' | '30d' | 'later';
  label: string;
  count: number;
  emphasis: 'danger' | 'warn' | 'brand' | 'muted';
}

export function InsightsPanel({ items, todayStr, onSelectBucket }: InsightsPanelProps) {
  const activeItems = useMemo(() => items.filter((i) => i.status === 'active'), [items]);

  const horizonData: HorizonPoint[] = useMemo(() => {
    const counts = { overdue: 0, '3d': 0, '7d': 0, '30d': 0, later: 0 };
    for (const item of activeItems) {
      const days = getDaysRemaining(item.expiryDate, todayStr);
      if (days < 0) counts.overdue += 1;
      else if (days <= 3) counts['3d'] += 1;
      else if (days <= 7) counts['7d'] += 1;
      else if (days <= 30) counts['30d'] += 1;
      else counts.later += 1;
    }
    return [
      { key: 'overdue', label: '已过期', count: counts.overdue, emphasis: 'danger' },
      { key: '3d', label: '3 天内', count: counts['3d'], emphasis: 'danger' },
      { key: '7d', label: '4–7 天', count: counts['7d'], emphasis: 'warn' },
      { key: '30d', label: '8–30 天', count: counts['30d'], emphasis: 'brand' },
      { key: 'later', label: '30 天后', count: counts.later, emphasis: 'muted' },
    ];
  }, [activeItems, todayStr]);

  const subscriptionBreakdown = useMemo(() => {
    const subs = activeItems
      .filter((i) => i.category === 'subscription' && (i.price ?? 0) > 0)
      .map((item) => ({
        id: item.id,
        name: item.name,
        monthly: calcMonthlyCost(item.price, item.cycle, item.customCycleDays),
        rawPrice: item.price ?? 0,
        cycleLabel: getCycleLabel(item.cycle, item.customCycleDays),
        autoRenew: Boolean(item.autoRenew),
      }))
      .sort((a, b) => b.monthly - a.monthly);

    const totalMonthly = subs.reduce((acc, s) => acc + s.monthly, 0);
    return { subs, totalMonthly };
  }, [activeItems]);

  const barFill = (emphasis: HorizonPoint['emphasis']) => {
    switch (emphasis) {
      case 'danger':
        return 'var(--danger-bar)';
      case 'warn':
        return 'var(--warn-bar)';
      case 'brand':
        return 'var(--brand)';
      case 'muted':
        return 'var(--border-strong)';
    }
  };

  return (
    <section
      aria-label="到期趋势与会员花销洞察"
      className="grid grid-cols-1 lg:grid-cols-5 gap-4"
    >
      {/* Main Chart (wider — 3 of 5 columns) */}
      <div className="lg:col-span-3 surface-card rounded-[18px] p-5 flex flex-col justify-between">
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <div>
            <h3
              className="text-sm font-semibold tracking-[-0.01em]"
              style={{ color: 'var(--ink-1)' }}
            >
              未来到期分布
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-3)' }}>
              按剩余天数分段统计，点击紧急区间可快速筛查
            </p>
          </div>
          <span className="text-xs tabular-nums" style={{ color: 'var(--ink-3)' }}>
            共 {activeItems.length} 项进行中
          </span>
        </div>

        <div className="w-full h-[196px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={horizonData}
              margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              barCategoryGap="28%"
            >
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                stroke="var(--border-subtle)"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--ink-3)', fontSize: 12 }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--ink-3)', fontSize: 11 }}
              />
              <RechartsTooltip
                cursor={{ fill: 'var(--bg-tint)', opacity: 0.65 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as HorizonPoint;
                  return (
                    <div
                      className="rounded-xl px-3 py-2 text-xs border shadow-md"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-1)',
                      }}
                    >
                      <div className="font-semibold">{pt.label}</div>
                      <div className="mt-0.5 tabular-nums" style={{ color: 'var(--ink-2)' }}>
                        {pt.count} 项到期事项
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="count"
                radius={[8, 8, 2, 2]}
                maxBarSize={44}
                onClick={(entry) => {
                  const pt = entry as unknown as HorizonPoint;
                  if (pt?.key && onSelectBucket) onSelectBucket(pt.key);
                }}
                style={{ cursor: onSelectBucket ? 'pointer' : 'default' }}
              >
                {horizonData.map((entry) => (
                  <Cell key={entry.key} fill={barFill(entry.emphasis)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Secondary Ranked Spend List (narrower — 2 of 5 columns, different kind from chart) */}
      <div className="lg:col-span-2 surface-card rounded-[18px] p-5 flex flex-col justify-between">
        <div className="flex items-baseline justify-between gap-2 mb-3.5">
          <div>
            <h3
              className="text-sm font-semibold tracking-[-0.01em]"
              style={{ color: 'var(--ink-1)' }}
            >
              会员月均花销构成
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-3)' }}>
              按折合月费从高到低排序
            </p>
          </div>
          <span
            className="text-sm font-semibold tabular-nums"
            style={{ color: 'var(--ink-1)' }}
          >
            ¥{subscriptionBreakdown.totalMonthly.toFixed(0)}/月
          </span>
        </div>

        {subscriptionBreakdown.subs.length === 0 ? (
          <div
            className="flex-1 flex items-center justify-center text-xs py-10 text-center"
            style={{ color: 'var(--ink-3)' }}
          >
            暂无带金额的会员记录，添加后会在此自动核算月均占比
          </div>
        ) : (
          <div className="space-y-3 flex-1">
            {subscriptionBreakdown.subs.slice(0, 5).map((sub) => {
              const pct =
                subscriptionBreakdown.totalMonthly > 0
                  ? Math.round((sub.monthly / subscriptionBreakdown.totalMonthly) * 100)
                  : 0;
              return (
                <div key={sub.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className="font-medium truncate flex items-center gap-1.5"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: sub.autoRenew
                            ? 'var(--warn-bar)'
                            : 'var(--brand)',
                        }}
                      />
                      <span className="truncate">{sub.name}</span>
                    </span>
                    <span
                      className="tabular-nums shrink-0 font-medium"
                      style={{ color: 'var(--ink-2)' }}
                    >
                      ¥{sub.monthly.toFixed(0)}
                      <span className="ml-1 text-[11px]" style={{ color: 'var(--ink-3)' }}>
                        {pct}%
                      </span>
                    </span>
                  </div>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-tint)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, pct)}%`,
                        backgroundColor: sub.autoRenew
                          ? 'var(--warn-bar)'
                          : 'var(--brand)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div
          className="mt-4 pt-3 border-t flex items-center justify-between text-[11px] tabular-nums"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-3)' }}
        >
          <span>全年预计订阅总支出</span>
          <span className="font-semibold" style={{ color: 'var(--ink-1)' }}>
            约 ¥{(subscriptionBreakdown.totalMonthly * 12).toFixed(0)} / 年
          </span>
        </div>
      </div>
    </section>
  );
}
