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
import {
  getCategoryMeta,
  type CategoryMeta,
  type ReminderItem,
  type UrgencyLevel,
} from '../types/item';
import {
  formatMoney,
  getCycleLabel,
  getDaysRemaining,
  getFreshnessPercent,
  getUrgencyLevel,
} from '../utils/dateCalc';
import { AppleCategoryBadge } from './CategoryIcon';
import { Button } from './ui/button';
import { Tooltip } from './ui/tooltip';

interface ItemCardProps {
  item: ReminderItem;
  todayStr: string;
  categoryMap: Record<string, CategoryMeta>;
  draggable?: boolean;
  onExportIcs: (item: ReminderItem) => void;
  onRenew: (item: ReminderItem) => void;
  onToggleArchive: (item: ReminderItem) => void;
  onEdit: (item: ReminderItem) => void;
  onDelete: (item: ReminderItem) => void;
}

const DIAL_ANGLES = Array.from({ length: 12 }, (_, idx) => idx * 30);

function getUrgencyStyle(level: UrgencyLevel) {
  switch (level) {
    case 'overdue':
    case 'urgent':
      return {
        bg: 'var(--danger-bg)',
        ink: 'var(--danger-ink)',
        ring: 'var(--danger-bar)',
      };
    case 'soon':
      return {
        bg: 'var(--warn-bg)',
        ink: 'var(--warn-ink)',
        ring: 'var(--warn-bar)',
      };
    case 'healthy':
      return {
        bg: 'var(--ok-bg)',
        ink: 'var(--ok-ink)',
        ring: 'var(--ok-bar)',
      };
    case 'archived':
      return {
        bg: 'var(--muted-bg)',
        ink: 'var(--muted-ink)',
        ring: 'var(--muted-ink)',
      };
  }
}

export function ItemCard({
  item,
  todayStr,
  categoryMap,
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
  const categoryMeta = getCategoryMeta(item.category, categoryMap);
  const progressPct = getFreshnessPercent(item, days);

  const canRenew =
    item.status === 'active' && (Boolean(item.cycle) || item.category === 'subscription');

  // Double-layer precision Apple Watch / Health countdown ring
  const radius = 24.5;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressPct / 100);

  const ringValue =
    item.status === 'archived'
      ? '完成'
      : days < 0
        ? `-${Math.abs(days)}`
        : days === 0
          ? '今天'
          : `${days}`;

  const ringCaption =
    item.status === 'archived'
      ? '已归档'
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
        opacity: isDragging ? 0.94 : 1,
      }
    : undefined;

  return (
    <motion.article
      ref={setNodeRef}
      layout={!draggable}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      style={dragStyle}
      className="apple-card-interactive relative flex flex-col justify-between rounded-[22px] overflow-hidden"
    >
      {/* Card Content */}
      <div className="p-4 sm:p-5 pb-3.5 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {/* Category Badge + Status Pills */}
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            {draggable && (
              <button
                type="button"
                aria-label={`拖拽排序 ${item.name}`}
                className="p-1 -ml-1.5 rounded-full text-[var(--ink-3)] hover:text-[var(--ink-1)] hover:bg-[var(--bg-tint)] cursor-grab active:cursor-grabbing"
                {...attributes}
                {...listeners}
              >
                <GripVertical className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}

            <AppleCategoryBadge icon={categoryMeta.icon} color={categoryMeta.color} size="xs" />

            <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
              {categoryMeta.label}
            </span>

            {item.autoRenew && item.status === 'active' && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--warn-bg)',
                  color: 'var(--warn-ink)',
                }}
              >
                自动扣费
              </span>
            )}

            {item.isDemo && (
              <span
                className="text-[11px] px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--bg-tint)',
                  color: 'var(--ink-3)',
                }}
              >
                示例
              </span>
            )}
          </div>

          {/* Item Title */}
          <h3
            className={`text-[16px] font-semibold tracking-[-0.02em] leading-snug break-words ${
              item.status === 'archived' ? 'line-through opacity-55' : ''
            }`}
            style={{ color: 'var(--ink-1)' }}
          >
            {item.name}
          </h3>

          {/* Meta: Expiry + Cost + Reminder Time */}
          <div
            className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums"
            style={{ color: 'var(--ink-2)' }}
          >
            <span>到期 {item.expiryDate}</span>
            {typeof item.price === 'number' && item.price > 0 && (
              <span className="font-semibold" style={{ color: 'var(--ink-1)' }}>
                {formatMoney(item.price, item.currency ?? 'CNY')}
                {item.cycle ? ` / ${getCycleLabel(item.cycle, item.customCycleDays)}` : ''}
              </span>
            )}
            {item.remindTime && item.remindTime !== '09:00' && (
              <span style={{ color: 'var(--ink-3)' }}>提醒 {item.remindTime}</span>
            )}
          </div>

          {/* Custom Tags */}
          {item.tags && item.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--bg-tint)',
                    color: 'var(--ink-2)',
                  }}
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Notes */}
          {item.notes && (
            <p
              className="mt-2 text-xs leading-relaxed line-clamp-2 max-w-[52ch]"
              style={{ color: 'var(--ink-3)' }}
            >
              {item.notes}
            </p>
          )}
        </div>

        {/* Precision Double-Layer Optical Ice-Glass Dial Ring */}
        <div className="shrink-0 flex flex-col items-center">
          <div className="relative w-[70px] h-[70px] flex items-center justify-center">
            <svg
              viewBox="0 0 68 68"
              shapeRendering="geometricPrecision"
              className="w-full h-full overflow-visible"
              aria-hidden="true"
            >
              {/* Subtle 12-hour precision micro dial dots */}
              {DIAL_ANGLES.map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const x = 34 + Math.cos(rad) * 30.6;
                const y = 34 + Math.sin(rad) * 30.6;
                return (
                  <circle
                    key={deg}
                    cx={x}
                    cy={y}
                    r={deg % 90 === 0 ? 1.05 : 0.72}
                    fill="var(--ink-3)"
                    opacity={deg % 90 === 0 ? 0.36 : 0.2}
                  />
                );
              })}

              {/* Frosted inner glass lens disc */}
              <circle cx="34" cy="34" r="21.6" fill={style.bg} opacity="0.72" />
              <circle
                cx="34"
                cy="34"
                r="21.1"
                fill="none"
                stroke="var(--glass-border-outer)"
                strokeWidth="0.75"
              />

              {/* Track ring */}
              <circle
                cx="34"
                cy="34"
                r={radius}
                fill="none"
                stroke="var(--bg-tint)"
                strokeWidth="4.2"
              />

              {/* Diffuse frosted outer halo arc */}
              <circle
                cx="34"
                cy="34"
                r={radius}
                fill="none"
                stroke={style.ring}
                strokeWidth="8.2"
                strokeOpacity="0.18"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 34 34)"
                style={{
                  transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />

              {/* Crisp high-definition foreground progress arc */}
              <circle
                cx="34"
                cy="34"
                r={radius}
                fill="none"
                stroke={style.ring}
                strokeWidth="4.1"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 34 34)"
                style={{
                  filter: `drop-shadow(0 0 3px color-mix(in srgb, ${style.ring} 38%, transparent))`,
                  transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </svg>
            <span
              className={`absolute font-semibold tabular-nums tracking-[-0.03em] leading-none ${
                ringValue.length >= 3 ? 'text-[13px]' : 'text-[19px]'
              }`}
              style={{ color: style.ink }}
            >
              {ringValue}
            </span>
          </div>
          <span
            className="mt-1 text-[11px] font-medium whitespace-nowrap"
            style={{ color: style.ink }}
          >
            {ringCaption}
          </span>
        </div>
      </div>

      {/* Tactile Frosted Apple Action Row */}
      <div
        className="px-4 py-2.5 border-t flex items-center justify-between gap-2"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'color-mix(in srgb, var(--glass-pill) 42%, transparent)',
        }}
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          {item.status === 'active' && (
            <Tooltip content="导出 .ics 写入手机或电脑系统原生闹钟日历">
              <Button variant="soft" size="xs" onClick={() => onExportIcs(item)}>
                <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                写进日历
              </Button>
            </Tooltip>
          )}

          {canRenew && (
            <Tooltip content="按周期顺延至下一个到期日">
              <Button variant="secondary" size="xs" onClick={() => onRenew(item)}>
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                续费顺延
              </Button>
            </Tooltip>
          )}

          {item.status === 'active' ? (
            <Button variant="secondary" size="xs" onClick={() => onToggleArchive(item)}>
              <Check className="w-3.5 h-3.5" strokeWidth={1.85} />
              {categoryMeta.doneActionLabel}
            </Button>
          ) : (
            <>
              <Button variant="secondary" size="xs" onClick={() => onToggleArchive(item)}>
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                恢复跟踪
              </Button>
              <Button variant="danger" size="xs" onClick={() => onDelete(item)}>
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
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
          <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
          编辑
        </Button>
      </div>
    </motion.article>
  );
}
