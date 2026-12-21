import { useEffect, useState, type FormEvent } from 'react';
import { Sparkles, Trash2 } from 'lucide-react';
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
import { Button } from './ui/button';
import { Dialog, DialogSheet } from './ui/dialog';
import { Switch } from './ui/switch';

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
      setError('请先填写名称，或直接点选上方常用模板');
      return;
    }
    if (!isValidDateString(expiryDate)) {
      setError('请选择有效的到期日期');
      return;
    }

    let parsedPrice: number | undefined;
    if (category === 'subscription' && priceStr.trim() !== '') {
      const num = Number(priceStr);
      if (!Number.isFinite(num) || num < 0) {
        setError('费用请填写 0 或正数金额');
        return;
      }
      parsedPrice = Math.round(num * 100) / 100;
    }

    let parsedCustomDays: number | undefined;
    if (category === 'subscription' && cycle === 'custom') {
      const days = Math.trunc(Number(customCycleDaysStr));
      if (!Number.isFinite(days) || days < 1) {
        setError('自定义周期天数需大于等于 1');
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
      customCycleDays:
        category === 'subscription' && cycle === 'custom' ? parsedCustomDays : undefined,
      autoRenew: category === 'subscription' ? autoRenew : undefined,
      createdAt: editingItem?.createdAt ?? nowIso,
      updatedAt: nowIso,
      sortOrder: editingItem?.sortOrder,
      isDemo: false,
    };

    onSave(item);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogSheet
        title={editingItem ? '编辑提醒事项' : '记一条新提醒'}
        description={
          editingItem
            ? '修改后自动保存在本机离线库'
            : '点常用模板 3 秒填好，或直接自定义填写'
        }
      >
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Category Selector */}
          <div>
            <label className="block text-xs font-medium mb-2" style={{ color: 'var(--ink-2)' }}>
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
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium border cursor-pointer transition-[transform,background-color,border-color,color] duration-150 ease-out active:scale-[0.97]"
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

          {/* Quick Templates (add mode) */}
          {!editingItem && (
            <div
              className="rounded-xl p-3 border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="flex items-center gap-1.5 text-xs font-medium mb-2"
                style={{ color: 'var(--ink-2)' }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                一键套用「{CATEGORY_MAP[category].label}」常用模板
              </div>
              <div className="flex flex-wrap gap-1.5">
                {templatesForCategory.map((tpl) => {
                  const selected = name === tpl.name;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.97]"
                      style={{
                        backgroundColor: selected ? 'var(--brand-soft)' : 'var(--bg-surface)',
                        borderColor: selected ? 'var(--brand)' : 'var(--border-subtle)',
                        color: selected ? 'var(--brand-ink)' : 'var(--ink-1)',
                      }}
                    >
                      {tpl.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Name */}
          <div>
            <label
              htmlFor="kf-name"
              className="block text-xs font-medium mb-1.5"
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
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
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
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--ink-2)' }}
            >
              到期 / 扣费日期
            </label>
            <input
              id="kf-date"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm tabular-nums"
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
                  className="px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer transition-[transform,background-color] duration-150 ease-out active:scale-[0.97]"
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
                    className="block text-xs font-medium mb-1"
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
                    className="w-full px-3 py-2 rounded-xl border text-sm tabular-nums"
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
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    续费周期
                  </label>
                  <select
                    id="kf-cycle"
                    value={cycle}
                    onChange={(e) => setCycle(e.target.value as BillingCycle)}
                    className="w-full px-3 py-2 rounded-xl border text-sm"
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
                    className="block text-xs font-medium mb-1"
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
                    className="w-full px-3 py-2 rounded-xl border text-sm tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-1)',
                    }}
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <label
                    htmlFor="kf-autorenew"
                    className="text-xs font-medium block cursor-pointer"
                    style={{ color: 'var(--ink-1)' }}
                  >
                    已开启自动扣费（重点提醒退订）
                  </label>
                  <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                    在卡片与导出的系统日历中重点标出「自动扣费」
                  </span>
                </div>
                <Switch
                  id="kf-autorenew"
                  checked={autoRenew}
                  onCheckedChange={setAutoRenew}
                  ariaLabel="已开启自动扣费"
                />
              </div>
            </div>
          )}

          {/* Calendar alarm timing */}
          <div>
            <span className="block text-xs font-medium mb-1.5" style={{ color: 'var(--ink-2)' }}>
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
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.97]"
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
              className="block text-xs font-medium mb-1.5"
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
              className="w-full px-3.5 py-2 rounded-xl border text-sm resize-none"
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
                <Button
                  variant="dangerSolid"
                  size="sm"
                  onClick={() => {
                    onDelete(editingItem);
                    onClose();
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  确认删除
                </Button>
              ) : (
                <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="w-3.5 h-3.5" />
                  删除此项
                </Button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button variant="secondary" size="md" onClick={onClose}>
                取消
              </Button>
              <Button type="submit" variant="primary" size="md">
                {editingItem ? '保存修改' : '保存到列表'}
              </Button>
            </div>
          </div>
        </form>
      </DialogSheet>
    </Dialog>
  );
}
