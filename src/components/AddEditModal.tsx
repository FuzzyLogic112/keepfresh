import { useEffect, useState, type FormEvent } from 'react';
import { Sparkles, Trash2, X } from 'lucide-react';
import {
  CATEGORY_LIST,
  CATEGORY_MAP,
  type BillingCycle,
  type CategoryId,
  type QuickTemplate,
  type ReminderItem,
} from '../types/item';
import { QUICK_TEMPLATES } from '../data/templates';
import { addDays, getTodayString, isValidDateString } from '../utils/dateCalc';
import { CategoryIcon } from './CategoryIcon';

interface AddEditModalProps {
  open: boolean;
  editingItem: ReminderItem | null;
  defaultCategory: CategoryId;
  onClose: () => void;
  onSave: (item: ReminderItem) => void;
  onDelete?: (item: ReminderItem) => void;
}

const REMIND_OPTIONS = [
  { days: 30, label: '提前 30 天' },
  { days: 14, label: '提前 14 天' },
  { days: 7, label: '提前 7 天' },
  { days: 3, label: '提前 3 天' },
  { days: 1, label: '提前 1 天' },
  { days: 0, label: '当天 09:00' },
];

const QUICK_DATE_PRESETS = [
  { label: '+3 天', days: 3 },
  { label: '+7 天', days: 7 },
  { label: '+1 个月', days: 30 },
  { label: '+3 个月', days: 90 },
  { label: '+1 年', days: 365 },
];

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `kf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AddEditModal({
  open,
  editingItem,
  defaultCategory,
  onClose,
  onSave,
  onDelete,
}: AddEditModalProps) {
  const today = getTodayString();

  const [category, setCategory] = useState<CategoryId>(defaultCategory);
  const [name, setName] = useState('');
  const [expiryDate, setExpiryDate] = useState(addDays(today, 30));
  const [remindDays, setRemindDays] = useState<number[]>([7, 3, 1]);
  const [notes, setNotes] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [customCycleDaysStr, setCustomCycleDaysStr] = useState('30');
  const [autoRenew, setAutoRenew] = useState(true);
  const [spanDays, setSpanDays] = useState<number | undefined>(undefined);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmDelete(false);
    if (editingItem) {
      setCategory(editingItem.category);
      setName(editingItem.name);
      setExpiryDate(editingItem.expiryDate);
      setRemindDays(editingItem.remindDaysBefore);
      setNotes(editingItem.notes ?? '');
      setPriceStr(editingItem.price !== undefined ? String(editingItem.price) : '');
      setCycle(editingItem.cycle ?? 'monthly');
      setCustomCycleDaysStr(String(editingItem.customCycleDays ?? 30));
      setAutoRenew(Boolean(editingItem.autoRenew));
      setSpanDays(editingItem.spanDays);
    } else {
      const cat = defaultCategory;
      setCategory(cat);
      setName('');
      setExpiryDate(addDays(today, cat === 'fridge' ? 7 : cat === 'subscription' ? 30 : 90));
      setRemindDays(CATEGORY_MAP[cat].defaultRemindDays);
      setNotes('');
      setPriceStr('');
      setCycle('monthly');
      setCustomCycleDaysStr('30');
      setAutoRenew(cat === 'subscription');
      setSpanDays(undefined);
    }
  }, [open, editingItem, defaultCategory, today]);

  if (!open) return null;

  const templatesForCategory = QUICK_TEMPLATES.filter((t) => t.category === category);

  const applyTemplate = (tpl: QuickTemplate) => {
    setCategory(tpl.category);
    setName(tpl.name);
    setExpiryDate(addDays(today, tpl.defaultDaysFromNow));
    setRemindDays(tpl.remindDaysBefore);
    setNotes(tpl.notes ?? '');
    setSpanDays(tpl.defaultDaysFromNow);
    if (tpl.category === 'subscription') {
      setPriceStr(tpl.price !== undefined ? String(tpl.price) : '');
      setCycle(tpl.cycle ?? 'monthly');
      setCustomCycleDaysStr(String(tpl.customCycleDays ?? 30));
      setAutoRenew(Boolean(tpl.autoRenew));
    } else {
      setPriceStr('');
      setAutoRenew(false);
    }
    setError('');
  };

  const handleCategorySwitch = (nextCat: CategoryId) => {
    setCategory(nextCat);
    if (!editingItem && !name.trim()) {
      setRemindDays(CATEGORY_MAP[nextCat].defaultRemindDays);
      setExpiryDate(
        addDays(today, nextCat === 'fridge' ? 7 : nextCat === 'subscription' ? 30 : 90),
      );
      setAutoRenew(nextCat === 'subscription');
    }
  };

  const toggleRemindDay = (days: number) => {
    setRemindDays((prev) =>
      prev.includes(days) ? prev.filter((d) => d !== days) : [...prev, days].sort((a, b) => b - a),
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('请先填写名称（也可以直接点击上方常用模板）。');
      return;
    }
    if (!isValidDateString(expiryDate)) {
      setError('请选择有效的到期日期。');
      return;
    }

    let parsedPrice: number | undefined;
    if (category === 'subscription' && priceStr.trim() !== '') {
      const num = Number(priceStr);
      if (!Number.isFinite(num) || num < 0) {
        setError('费用请填写 0 或正数金额。');
        return;
      }
      parsedPrice = Math.round(num * 100) / 100;
    }

    let parsedCustomDays: number | undefined;
    if (category === 'subscription' && cycle === 'custom') {
      const days = Math.trunc(Number(customCycleDaysStr));
      if (!Number.isFinite(days) || days < 1) {
        setError('自定义周期天数需大于等于 1。');
        return;
      }
      parsedCustomDays = days;
    }

    const nowIso = new Date().toISOString();
    const item: ReminderItem = {
      id: editingItem?.id ?? createId(),
      name: trimmedName,
      category,
      expiryDate,
      remindDaysBefore: remindDays.length > 0 ? remindDays : [3, 0],
      status: editingItem?.status ?? 'active',
      notes: notes.trim() || undefined,
      spanDays,
      price: category === 'subscription' ? parsedPrice : undefined,
      cycle: category === 'subscription' ? cycle : undefined,
      customCycleDays: category === 'subscription' && cycle === 'custom' ? parsedCustomDays : undefined,
      autoRenew: category === 'subscription' ? autoRenew : undefined,
      createdAt: editingItem?.createdAt ?? nowIso,
      updatedAt: nowIso,
      isDemo: false,
    };

    onSave(item);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingItem ? '编辑到期提醒' : '新增到期提醒'}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl border flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--ink-1)' }}>
              {editingItem ? '编辑提醒事项' : '记一条新提醒'}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-3)' }}>
              {editingItem ? '修改后将自动保存在本机离线库' : '点常用模板 3 秒填好，或直接自定义填写'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
            style={{ backgroundColor: 'var(--bg-tint)', color: 'var(--ink-2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Category Selector */}
          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--ink-2)' }}>
              选择分类
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORY_LIST.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategorySwitch(cat.id)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-soft)' : 'var(--bg-canvas)',
                      borderColor: active ? 'var(--brand)' : 'var(--border-subtle)',
                      color: active ? 'var(--brand-ink)' : 'var(--ink-2)',
                    }}
                  >
                    <CategoryIcon category={cat.id} className="w-4 h-4" />
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Templates (only when adding) */}
          {!editingItem && (
            <div
              className="rounded-xl p-3 border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="flex items-center gap-1.5 text-xs font-semibold mb-2"
                style={{ color: 'var(--ink-2)' }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                一键套用「{CATEGORY_MAP[category].label}」常用模板
              </div>
              <div className="flex flex-wrap gap-1.5">
                {templatesForCategory.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
                    style={{
                      backgroundColor:
                        name === tpl.name ? 'var(--brand-soft)' : 'var(--bg-surface)',
                      borderColor:
                        name === tpl.name ? 'var(--brand)' : 'var(--border-subtle)',
                      color: name === tpl.name ? 'var(--brand-ink)' : 'var(--ink-1)',
                    }}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Name */}
          <div>
            <label
              htmlFor="kf-name"
              className="block text-xs font-semibold mb-1.5"
              style={{ color: 'var(--ink-2)' }}
            >
              名称
            </label>
            <input
              id="kf-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：布洛芬缓释胶囊 / Claude Pro / 鲜牛奶"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-1)',
              }}
            />
          </div>

          {/* Expiry Date + Quick Date Chips */}
          <div>
            <label
              htmlFor="kf-date"
              className="block text-xs font-semibold mb-1.5"
              style={{ color: 'var(--ink-2)' }}
            >
              到期 / 扣费日期
            </label>
            <input
              id="kf-date"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm tabular-nums outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-1)',
              }}
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {QUICK_DATE_PRESETS.map((preset) => (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => {
                    setExpiryDate(addDays(today, preset.days));
                    setSpanDays(preset.days);
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-2)',
                  }}
                >
                  今天 {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Subscription-specific section */}
          {category === 'subscription' && (
            <div
              className="rounded-xl p-3.5 border space-y-3"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="kf-price"
                    className="block text-xs font-semibold mb-1"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    费用（元，选填）
                  </label>
                  <input
                    id="kf-price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={priceStr}
                    onChange={(e) => setPriceStr(e.target.value)}
                    placeholder="如 25"
                    className="w-full px-3 py-2 rounded-xl border text-sm tabular-nums outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-1)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="kf-cycle"
                    className="block text-xs font-semibold mb-1"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    续费周期
                  </label>
                  <select
                    id="kf-cycle"
                    value={cycle}
                    onChange={(e) => setCycle(e.target.value as BillingCycle)}
                    className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-1)',
                    }}
                  >
                    <option value="monthly">按月续费</option>
                    <option value="quarterly">按季续费</option>
                    <option value="yearly">按年续费</option>
                    <option value="custom">自定义天数</option>
                  </select>
                </div>
              </div>

              {cycle === 'custom' && (
                <div>
                  <label
                    htmlFor="kf-custom-days"
                    className="block text-xs font-semibold mb-1"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    自定义周期天数
                  </label>
                  <input
                    id="kf-custom-days"
                    type="number"
                    min="1"
                    value={customCycleDaysStr}
                    onChange={(e) => setCustomCycleDaysStr(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border text-sm tabular-nums outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-1)',
                    }}
                  />
                </div>
              )}

              <label className="flex items-center justify-between gap-3 cursor-pointer pt-1">
                <div>
                  <span className="text-xs font-semibold block" style={{ color: 'var(--ink-1)' }}>
                    已开启自动扣费（重点提醒退订）
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                    开启后会在列表和导出的手机日历中重点标注「自动扣费」
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={autoRenew}
                  onChange={(e) => setAutoRenew(e.target.checked)}
                  className="w-4 h-4 accent-[#0D6E6E]"
                />
              </label>
            </div>
          )}

          {/* Calendar alarm timing */}
          <div>
            <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--ink-2)' }}>
              导出日历时的提前闹钟（可多选）
            </span>
            <div className="flex flex-wrap gap-1.5">
              {REMIND_OPTIONS.map((opt) => {
                const selected = remindDays.includes(opt.days);
                return (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => toggleRemindDay(opt.days)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--brand-soft)' : 'var(--bg-canvas)',
                      borderColor: selected ? 'var(--brand)' : 'var(--border-subtle)',
                      color: selected ? 'var(--brand-ink)' : 'var(--ink-2)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="kf-notes"
              className="block text-xs font-semibold mb-1.5"
              style={{ color: 'var(--ink-2)' }}
            >
              备注 / 存放位置 / 退订入口（选填）
            </label>
            <textarea
              id="kf-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：客厅药箱第二层，或微信支付 → 扣费服务取消"
              className="w-full px-3.5 py-2 rounded-xl border text-sm outline-none resize-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-1)',
              }}
            />
          </div>

          {error && (
            <p
              className="text-xs px-3 py-2 rounded-xl border"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-ink)',
              }}
            >
              {error}
            </p>
          )}

          {/* Footer actions */}
          <div className="pt-2 pb-2 flex items-center justify-between gap-2 safe-bottom">
            {editingItem && onDelete ? (
              confirmDelete ? (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(editingItem);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--danger-bar)',
                    borderColor: 'var(--danger-bar)',
                    color: '#ffffff',
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  确认删除
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--danger-bg)',
                    borderColor: 'var(--danger-border)',
                    color: 'var(--danger-ink)',
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除此项
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-2)',
                }}
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer text-white"
                style={{ backgroundColor: 'var(--brand)', color: 'var(--bg-surface)' }}
              >
                {editingItem ? '保存修改' : '保存到列表'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
