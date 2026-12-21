import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion } from 'motion/react';
import {
  CalendarPlus,
  Check,
  GripVertical,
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
import { Button } from './ui/button';
import { Tooltip } from './ui/tooltip';

interface ItemCardProps {
  item: ReminderItem;
  todayStr: string;
  draggable?: boolean;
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
  draggable = false,
  onExportIcs,
  onRenew,
  onToggleArchive,
  onEdit,
  onDelete,
}: ItemCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, disabled: !draggable });

  const days = getDaysRemaining(item.expiryDate, todayStr);
  const urgency = getUrgencyLevel(days, item.status);
  const style = getUrgencyStyle(urgency);
  const categoryMeta = CATEGORY_MAP[item.category];
  const progressPct = getFreshnessPercent(item, days);

  const stampMain =
    item.status === 'archived'
      ? '归档'
      : days < 0
        ? `${Math.abs(days)}`
        : days === 0
          ? '今天'
          : `${days}`;

  const stampSub =
    item.status === 'archived'
      ? '已结束'
      : days < 0
        ? '已过期天'
        : days === 0
          ? '今日到期'
          : '天后到期';

  const dragStyle = draggable
    ? {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 20 : undefined,
        opacity: isDragging ? 0.92 : 1,
      }
    : undefined;

  return (
    <motion.article
      ref={setNodeRef}
      layout={!draggable}
      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      style={dragStyle}
      className="surface-card group relative flex flex-col justify-between rounded-[16px] overflow-hidden transition-[border-color,box-shadow] duration-150 ease-out hover:border-[var(--border-strong)]"
    >
      {/* Top body */}
      <div className="p-4 pb-3 flex items-start justify-between gap-3.5">
        <div className="min-w-0 flex-1">
          {/* Category metadata line — quiet chrome, uniform stroke */}
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {draggable && (
              <button
                type="button"
                aria-label={`拖拽排序 ${item.name}`}
                className="p-0.5 -ml-1 rounded text-[var(--ink-3)] hover:text-[var(--ink-1)] cursor-grab active:cursor-grabbing"
                {...attributes}
                {...listeners}
              >
                <GripVertical className="w-4 h-4" strokeWidth={1.65} />
              </button>
            )}

            <span
              className="inline-flex items-center gap-1.5 text-xs font-medium"
              style={{ color: 'var(--ink-3)' }}
            >
              <CategoryIcon category={item.category} className="w-3.5 h-3.5" />
              {categoryMeta.label}
            </span>

            {item.category === 'subscription' && item.autoRenew && item.status === 'active' && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border"
                style={{
                  backgroundColor: 'var(--warn-bg)',
                  borderColor: 'var(--warn-border)',
                  color: 'var(--warn-ink)',
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--warn-bar)' }}
                />
                自动扣费
              </span>
            )}

            {item.isDemo && (
              <span
                className="text-[11px] px-1.5 py-0.5 rounded-md"
                style={{
                  backgroundColor: 'var(--bg-tint)',
                  color: 'var(--ink-3)',
                }}
              >
                示例
              </span>
            )}
          </div>

          {/* Item title — medium-semibold weight, clean tracking */}
          <h3
            className={`text-[15.5px] font-semibold tracking-[-0.01em] leading-snug break-words ${
              item.status === 'archived' ? 'line-through opacity-60' : ''
            }`}
            style={{ color: 'var(--ink-1)' }}
          >
            {item.name}
          </h3>

          {/* Exact date & subscription price */}
          <div
            className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums"
            style={{ color: 'var(--ink-2)' }}
          >
            <span>到期 {item.expiryDate}</span>
            {item.category === 'subscription' &&
              typeof item.price === 'number' &&
              item.price > 0 && (
                <span className="font-semibold" style={{ color: 'var(--ink-1)' }}>
                  ¥{item.price} / {getCycleLabel(item.cycle, item.customCycleDays)}
                </span>
              )}
          </div>

          {item.notes && (
            <p
              className="mt-1.5 text-xs leading-relaxed line-clamp-2 max-w-[54ch]"
              style={{ color: 'var(--ink-3)' }}
            >
              {item.notes}
            </p>
          )}
        </div>

        {/* Signature Tear-Off Calendar Countdown Stamp */}
        <div
          className="shrink-0 w-[76px] rounded-[12px] border overflow-hidden text-center flex flex-col"
          style={{
            backgroundColor: style.bg,
            borderColor: style.border,
            color: style.ink,
          }}
        >
          <div
            aria-hidden="true"
            className="h-1.5 w-full"
            style={{ backgroundColor: style.bar }}
          />
          <div className="px-2 py-2 flex flex-col items-center justify-center">
            <span
              className={`font-semibold leading-none tabular-nums tracking-[-0.03em] ${
                stampMain.length > 2 ? 'text-[17px] py-1' : 'text-[26px]'
              }`}
            >
              {stampMain}
            </span>
            <span className="mt-1 text-[11px] font-medium whitespace-nowrap opacity-90">
              {stampSub}
            </span>
          </div>
        </div>
      </div>

      {/* Subtle Freshness Progress Track */}
      {item.status === 'active' && (
        <div className="px-4 pb-3">
          <div
            className="h-1 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-tint)' }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-300 ease-out"
              style={{
                width: `${progressPct}%`,
                backgroundColor: style.bar,
              }}
            />
          </div>
        </div>
      )}

      {/* Action Footer */}
      <div
        className="px-3.5 py-2.5 border-t flex items-center justify-between gap-2"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'color-mix(in srgb, var(--bg-tint) 36%, transparent)',
        }}
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          {item.status === 'active' && (
            <Tooltip content="导出 .ics 写入手机或电脑系统日历闹钟">
              <Button variant="soft" size="xs" onClick={() => onExportIcs(item)}>
                <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.65} />
                写进日历
              </Button>
            </Tooltip>
          )}

          {item.status === 'active' && item.category === 'subscription' && (
            <Tooltip content="按续费周期顺延到下一扣费日">
              <Button variant="secondary" size="xs" onClick={() => onRenew(item)}>
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.65} />
                续费顺延
              </Button>
            </Tooltip>
          )}

          {item.status === 'active' ? (
            <Button variant="secondary" size="xs" onClick={() => onToggleArchive(item)}>
              <Check className="w-3.5 h-3.5" strokeWidth={1.65} />
              {categoryMeta.doneActionLabel}
            </Button>
          ) : (
            <>
              <Button variant="secondary" size="xs" onClick={() => onToggleArchive(item)}>
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.65} />
                恢复跟踪
              </Button>
              <Button variant="danger" size="xs" onClick={() => onDelete(item)}>
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.65} />
                删除
              </Button>
            </>
          )}
        </div>

        <Button
          variant="ghost"
          size="xs"
          onClick={() => onEdit(item)}
          aria-label={`编辑 ${item.name}`}
        >
          <Pencil className="w-3.5 h-3.5" strokeWidth={1.65} />
          编辑
        </Button>
      </div>
    </motion.article>
  );
}
