import {
  CalendarPlus,
  Check,
  Pencil,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { CATEGORY_MAP, type ReminderItem, type UrgencyLevel } from '../types/item';
import {
  getCycleLabel,
  getDaysRemaining,
  getFreshnessPercent,
  getUrgencyLevel,
} from '../utils/dateCalc';
import { CategoryIcon } from './CategoryIcon';

interface ItemCardProps {
  item: ReminderItem;
  todayStr: string;
  onExportIcs: (item: ReminderItem) => void;
  onRenew: (item: ReminderItem) => void;
  onToggleArchive: (item: ReminderItem) => void;
  onEdit: (item: ReminderItem) => void;
  onDelete: (item: ReminderItem) => void;
}

function getUrgencyStyle(level: UrgencyLevel) {
  switch (level) {
    case 'overdue':
    case 'urgent':
      return {
        bg: 'var(--danger-bg)',
        border: 'var(--danger-border)',
        ink: 'var(--danger-ink)',
        bar: 'var(--danger-bar)',
      };
    case 'soon':
      return {
        bg: 'var(--warn-bg)',
        border: 'var(--warn-border)',
        ink: 'var(--warn-ink)',
        bar: 'var(--warn-bar)',
      };
    case 'healthy':
      return {
        bg: 'var(--ok-bg)',
        border: 'var(--ok-border)',
        ink: 'var(--ok-ink)',
        bar: 'var(--ok-bar)',
      };
    case 'archived':
      return {
        bg: 'var(--muted-bg)',
        border: 'var(--muted-border)',
        ink: 'var(--muted-ink)',
        bar: 'var(--muted-ink)',
      };
  }
}

export function ItemCard({
  item,
  todayStr,
  onExportIcs,
  onRenew,
  onToggleArchive,
  onEdit,
  onDelete,
}: ItemCardProps) {
  const days = getDaysRemaining(item.expiryDate, todayStr);
  const urgency = getUrgencyLevel(days, item.status);
  const style = getUrgencyStyle(urgency);
  const categoryMeta = CATEGORY_MAP[item.category];
  const progressPct = getFreshnessPercent(item, days);

  const stampMain =
    item.status === 'archived'
      ? '已结束'
      : days < 0
        ? `${Math.abs(days)}`
        : days === 0
          ? '今天'
          : `${days}`;

  const stampSub =
    item.status === 'archived'
      ? '已归档'
      : days < 0
        ? '已过期(天)'
        : days === 0
          ? '今日到期'
          : '天后到期';

  return (
    <article
      className="relative flex flex-col justify-between rounded-2xl border overflow-hidden transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Left urgency stripe */}
      <span
        aria-hidden="true"
        className="absolute left-0 top-0 bottom-0 w-1"
        style={{ backgroundColor: style.bar }}
      />

      <div className="pl-4 pr-3.5 pt-3.5 pb-3 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {/* Category + Auto-Renew / Demo tag row */}
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span
              className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md"
              style={{
                backgroundColor: 'var(--bg-tint)',
                color: 'var(--ink-2)',
              }}
            >
              <CategoryIcon category={item.category} className="w-3.5 h-3.5" />
              {categoryMeta.label}
            </span>

            {item.category === 'subscription' && item.autoRenew && item.status === 'active' && (
              <span
                className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-md border"
                style={{
                  backgroundColor: 'var(--warn-bg)',
                  borderColor: 'var(--warn-border)',
                  color: 'var(--warn-ink)',
                }}
              >
                自动扣费
              </span>
            )}

            {item.isDemo && (
              <span
                className="inline-flex items-center text-[11px] px-1.5 py-0.5 rounded-md"
                style={{
                  backgroundColor: 'var(--bg-tint)',
                  color: 'var(--ink-3)',
                }}
              >
                示例
              </span>
            )}
          </div>

          {/* Item title */}
          <h3
            className={`text-[15.5px] font-semibold leading-snug break-words ${
              item.status === 'archived' ? 'line-through opacity-65' : ''
            }`}
            style={{ color: 'var(--ink-1)' }}
          >
            {item.name}
          </h3>

          {/* Meta details: Date + Price */}
          <div
            className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums"
            style={{ color: 'var(--ink-2)' }}
          >
            <span>到期 {item.expiryDate}</span>
            {item.category === 'subscription' && typeof item.price === 'number' && item.price > 0 && (
              <span className="font-semibold" style={{ color: 'var(--ink-1)' }}>
                ¥{item.price} / {getCycleLabel(item.cycle, item.customCycleDays)}
              </span>
            )}
          </div>

          {/* Notes */}
          {item.notes && (
            <p
              className="mt-1.5 text-xs leading-relaxed line-clamp-2"
              style={{ color: 'var(--ink-3)' }}
            >
              {item.notes}
            </p>
          )}
        </div>

        {/* Signature Countdown Stamp */}
        <div
          className="shrink-0 min-w-[74px] px-2.5 py-2 rounded-xl border text-center flex flex-col items-center justify-center"
          style={{
            backgroundColor: style.bg,
            borderColor: style.border,
            color: style.ink,
          }}
        >
          <span
            className={`font-bold leading-none tabular-nums ${
              stampMain.length > 2 ? 'text-base py-1' : 'text-[26px]'
            }`}
          >
            {stampMain}
          </span>
          <span className="mt-1 text-[11px] font-medium whitespace-nowrap">{stampSub}</span>
        </div>
      </div>

      {/* Subtle Freshness Progress Track */}
      {item.status === 'active' && (
        <div
          className="mx-4 h-1 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--bg-tint)' }}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${progressPct}%`,
              backgroundColor: style.bar,
            }}
          />
        </div>
      )}

      {/* Action Footer */}
      <div
        className="mt-2.5 px-3.5 py-2 border-t flex items-center justify-between gap-2"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'color-mix(in srgb, var(--bg-tint) 38%, transparent)',
        }}
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          {item.status === 'active' && (
            <button
              type="button"
              onClick={() => onExportIcs(item)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--brand-soft)',
                color: 'var(--brand-ink)',
              }}
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              写进日历
            </button>
          )}

          {item.status === 'active' && item.category === 'subscription' && (
            <button
              type="button"
              onClick={() => onRenew(item)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-1)',
              }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              续费顺延
            </button>
          )}

          {item.status === 'active' ? (
            <button
              type="button"
              onClick={() => onToggleArchive(item)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-2)',
              }}
            >
              <Check className="w-3.5 h-3.5" />
              {categoryMeta.doneActionLabel}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onToggleArchive(item)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-1)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                恢复跟踪
              </button>
              <button
                type="button"
                onClick={() => onDelete(item)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: 'var(--danger-bg)',
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger-ink)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                删除
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onEdit(item)}
          aria-label={`编辑 ${item.name}`}
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
          style={{ color: 'var(--ink-3)' }}
        >
          <Pencil className="w-3.5 h-3.5" />
          编辑
        </button>
      </div>
    </article>
  );
}
