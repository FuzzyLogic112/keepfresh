import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { BookmarkPlus, Plus, Sparkles, Tag, Trash2, X } from 'lucide-react';
import {
  CURRENCY_LIST,
  getCategoryMeta,
  type BillingCycle,
  type CategoryId,
  type CategoryMeta,
  type CurrencyCode,
  type QuickTemplate,
  type ReminderItem,
  type ShelfLifeUnit,
} from '../types/item';
import { QUICK_TEMPLATES } from '../data/templates';
import {
  addDays,
  calculateExpiryFromShelfLife,
  getDaysRemaining,
  getTodayString,
  isValidDateString,
  isValidTimeString,
} from '../utils/dateCalc';
import { AppleCategoryBadge } from './CategoryIcon';
import { Button } from './ui/button';
import { Dialog, DialogSheet } from './ui/dialog';
import { Switch } from './ui/switch';

interface AddEditModalProps {
  open: boolean;
  editingItem: ReminderItem | null;
  defaultCategory: CategoryId;
  categories: CategoryMeta[];
  categoryMap: Record<string, CategoryMeta>;
  customTemplates: QuickTemplate[];
  onOpenCategoryManager: () => void;
  onSaveCustomTemplate: (tpl: QuickTemplate) => void;
  onDeleteCustomTemplate?: (id: string) => void;
  onClose: () => void;
  onSave: (item: ReminderItem) => void;
  onDelete?: (item: ReminderItem) => void;
}

const REMIND_PRESETS = [
  { days: 30, label: '提前 30 天' },
  { days: 14, label: '提前 14 天' },
  { days: 7, label: '提前 7 天' },
  { days: 3, label: '提前 3 天' },
  { days: 1, label: '提前 1 天' },
  { days: 0, label: '当天' },
];

const QUICK_DATE_PRESETS = [
  { label: '+3 天', days: 3 },
  { label: '+7 天', days: 7 },
  { label: '+1 个月', days: 30 },
  { label: '+3 个月', days: 90 },
  { label: '+1 年', days: 365 },
];

function createId(prefix = 'kf'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AddEditModal({
  open,
  editingItem,
  defaultCategory,
  categories,
  categoryMap,
  customTemplates,
  onOpenCategoryManager,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  onClose,
  onSave,
  onDelete,
}: AddEditModalProps) {
  const today = getTodayString();

  const [category, setCategory] = useState<CategoryId>(defaultCategory);
  const [name, setName] = useState('');

  // Date entry mode: direct expiry date OR productionDate + shelf life
  const [dateMode, setDateMode] = useState<'direct' | 'shelf'>('direct');
  const [expiryDate, setExpiryDate] = useState(addDays(today, 30));
  const [productionDate, setProductionDate] = useState(today);
  const [shelfAmountStr, setShelfAmountStr] = useState('12');
  const [shelfUnit, setShelfUnit] = useState<ShelfLifeUnit>('months');

  // Reminder timing (flexible custom days + custom HH:mm time)
  const [remindDays, setRemindDays] = useState<number[]>([7, 3, 1]);
  const [customRemindInput, setCustomRemindInput] = useState('');
  const [remindTime, setRemindTime] = useState('09:00');

  // Universal optional cost & cycle
  const [enableCycleCost, setEnableCycleCost] = useState(true);
  const [priceStr, setPriceStr] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('CNY');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [customCycleDaysStr, setCustomCycleDaysStr] = useState('30');
  const [autoRenew, setAutoRenew] = useState(false);

  // Tags & notes
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [notes, setNotes] = useState('');
  const [spanDays, setSpanDays] = useState<number | undefined>(undefined);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);

  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const prevOpenRef = useRef(false);
  const prevEditIdRef = useRef<string | null>(null);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    const editTargetChanged = open && (editingItem?.id ?? null) !== prevEditIdRef.current;
    prevOpenRef.current = open;
    prevEditIdRef.current = open ? (editingItem?.id ?? null) : null;

    if (!justOpened && !editTargetChanged) return;
    setError('');
    setConfirmDelete(false);
    setSaveAsTemplate(false);
    setCustomRemindInput('');
    setTagInput('');

    if (editingItem) {
      setCategory(editingItem.category);
      setName(editingItem.name);
      setDateMode('direct');
      setExpiryDate(editingItem.expiryDate);
      setProductionDate(editingItem.productionDate ?? today);
      setRemindDays(editingItem.remindDaysBefore);
      setRemindTime(editingItem.remindTime ?? '09:00');
      setNotes(editingItem.notes ?? '');
      setTags(editingItem.tags ?? []);
      const hasCostOrCycle =
        editingItem.category === 'subscription' ||
        editingItem.price !== undefined ||
        editingItem.cycle !== undefined ||
        Boolean(editingItem.autoRenew);
      setEnableCycleCost(hasCostOrCycle);
      setPriceStr(editingItem.price !== undefined ? String(editingItem.price) : '');
      setCurrency(editingItem.currency ?? 'CNY');
      setCycle(editingItem.cycle ?? 'monthly');
      setCustomCycleDaysStr(String(editingItem.customCycleDays ?? 30));
      setAutoRenew(Boolean(editingItem.autoRenew));
      setSpanDays(editingItem.spanDays);
    } else {
      const cat = defaultCategory;
      const meta = getCategoryMeta(cat, categoryMap);
      setCategory(cat);
      setName('');
      setDateMode('direct');
      setProductionDate(today);
      setShelfAmountStr(cat === 'fridge' ? '7' : '12');
      setShelfUnit(cat === 'fridge' ? 'days' : 'months');
      setExpiryDate(addDays(today, cat === 'fridge' ? 7 : cat === 'subscription' ? 30 : 90));
      setRemindDays(meta.defaultRemindDays);
      setRemindTime('09:00');
      setNotes('');
      setTags([]);
      setEnableCycleCost(cat === 'subscription');
      setPriceStr('');
      setCurrency('CNY');
      setCycle('monthly');
      setCustomCycleDaysStr('30');
      setAutoRenew(cat === 'subscription');
      setSpanDays(undefined);
    }
  }, [open, editingItem, defaultCategory, categoryMap, today]);

  // Auto-calculate expiryDate when in shelf-life calculator mode
  const computedShelfExpiry =
    dateMode === 'shelf' && isValidDateString(productionDate) && Number(shelfAmountStr) >= 1
      ? calculateExpiryFromShelfLife(productionDate, Number(shelfAmountStr), shelfUnit)
      : expiryDate;

  const effectiveExpiryDate = dateMode === 'shelf' ? computedShelfExpiry : expiryDate;

  const allTemplates = [...customTemplates, ...QUICK_TEMPLATES];
  const templatesForCategory = allTemplates.filter((t) => t.category === category);

  const applyTemplate = (tpl: QuickTemplate) => {
    setCategory(tpl.category);
    setName(tpl.name);
    setDateMode('direct');
    setExpiryDate(addDays(today, tpl.defaultDaysFromNow));
    setRemindDays(tpl.remindDaysBefore);
    setRemindTime(tpl.remindTime ?? '09:00');
    setNotes(tpl.notes ?? '');
    setTags(tpl.tags ?? []);
    setSpanDays(tpl.defaultDaysFromNow);
    const hasCycle = tpl.category === 'subscription' || tpl.price !== undefined || Boolean(tpl.cycle);
    setEnableCycleCost(hasCycle);
    setPriceStr(tpl.price !== undefined ? String(tpl.price) : '');
    setCurrency(tpl.currency ?? 'CNY');
    setCycle(tpl.cycle ?? 'monthly');
    setCustomCycleDaysStr(String(tpl.customCycleDays ?? 30));
    setAutoRenew(Boolean(tpl.autoRenew));
    setError('');
  };

  const handleCategorySwitch = (nextCat: CategoryId) => {
    setCategory(nextCat);
    if (!editingItem && !name.trim()) {
      const meta = getCategoryMeta(nextCat, categoryMap);
      setRemindDays(meta.defaultRemindDays);
      setExpiryDate(
        addDays(today, nextCat === 'fridge' ? 7 : nextCat === 'subscription' ? 30 : 90),
      );
      setEnableCycleCost(nextCat === 'subscription');
      setAutoRenew(nextCat === 'subscription');
    }
  };

  const toggleRemindDay = (days: number) => {
    setRemindDays((prev) =>
      prev.includes(days) ? prev.filter((d) => d !== days) : [...prev, days].sort((a, b) => b - a),
    );
  };

  const addCustomRemindDay = () => {
    const val = Math.trunc(Number(customRemindInput));
    if (!Number.isFinite(val) || val < 0 || val > 3650) return;
    setRemindDays((prev) =>
      Array.from(new Set([...prev, val])).sort((a, b) => b - a),
    );
    setCustomRemindInput('');
  };

  const addTagFromInput = () => {
    const cleaned = tagInput
      .split(/[,，\s]+/)
      .map((s) => s.replace(/^#/, '').trim())
      .filter(Boolean);
    if (cleaned.length === 0) return;
    setTags((prev) => Array.from(new Set([...prev, ...cleaned])).slice(0, 8));
    setTagInput('');
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
      e.preventDefault();
      addTagFromInput();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('请先填写名称，或点选上方常用模板');
      return;
    }
    if (!isValidDateString(effectiveExpiryDate)) {
      setError('请选择有效的到期日期或生产日期');
      return;
    }
    if (!isValidTimeString(remindTime)) {
      setError('提醒时间格式应为 HH:mm，例如 09:00');
      return;
    }

    let parsedPrice: number | undefined;
    if (enableCycleCost && priceStr.trim() !== '') {
      const num = Number(priceStr);
      if (!Number.isFinite(num) || num < 0) {
        setError('费用请填写 0 或正数金额');
        return;
      }
      parsedPrice = Math.round(num * 100) / 100;
    }

    let parsedCustomDays: number | undefined;
    if (enableCycleCost && cycle === 'custom') {
      const days = Math.trunc(Number(customCycleDaysStr));
      if (!Number.isFinite(days) || days < 1) {
        setError('自定义周期天数需大于等于 1');
        return;
      }
      parsedCustomDays = days;
    }

    const finalTags = tagInput.trim()
      ? Array.from(
          new Set([
            ...tags,
            ...tagInput
              .split(/[,，\s]+/)
              .map((s) => s.replace(/^#/, '').trim())
              .filter(Boolean),
          ]),
        ).slice(0, 8)
      : tags;

    const computedSpan =
      dateMode === 'shelf' && isValidDateString(productionDate)
        ? Math.max(1, getDaysRemaining(effectiveExpiryDate, productionDate))
        : spanDays;

    const nowIso = new Date().toISOString();
    const item: ReminderItem = {
      id: editingItem?.id ?? createId(),
      name: trimmedName,
      category,
      expiryDate: effectiveExpiryDate,
      productionDate: dateMode === 'shelf' && isValidDateString(productionDate) ? productionDate : editingItem?.productionDate,
      remindDaysBefore: remindDays.length > 0 ? remindDays : [3, 0],
      remindTime,
      status: editingItem?.status ?? 'active',
      notes: notes.trim() || undefined,
      tags: finalTags.length > 0 ? finalTags : undefined,
      spanDays: computedSpan,
      price: enableCycleCost ? parsedPrice : undefined,
      currency: enableCycleCost && parsedPrice !== undefined ? currency : undefined,
      cycle: enableCycleCost ? cycle : undefined,
      customCycleDays: enableCycleCost && cycle === 'custom' ? parsedCustomDays : undefined,
      autoRenew: enableCycleCost ? autoRenew : undefined,
      createdAt: editingItem?.createdAt ?? nowIso,
      updatedAt: nowIso,
      sortOrder: editingItem?.sortOrder,
      isDemo: false,
    };

    if (saveAsTemplate) {
      const daysFromToday = Math.max(1, getDaysRemaining(effectiveExpiryDate, today));
      onSaveCustomTemplate({
        id: createId('ctpl'),
        name: trimmedName,
        category,
        defaultDaysFromNow: daysFromToday,
        remindDaysBefore: item.remindDaysBefore,
        remindTime,
        notes: item.notes,
        tags: item.tags,
        price: item.price,
        currency: item.currency,
        cycle: item.cycle,
        customCycleDays: item.customCycleDays,
        autoRenew: item.autoRenew,
        isCustom: true,
      });
    }

    onSave(item);
    onClose();
  };

  const extraRemindDays = remindDays.filter((d) => !REMIND_PRESETS.some((p) => p.days === d));

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogSheet
        title={editingItem ? '编辑提醒事项' : '记一条新提醒'}
        description={
          editingItem
            ? '所有修改将即时保存在本机离线库'
            : '支持自定义分类、生产日期自动推算、多币种与自定义模板'
        }
      >
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
          {/* Dynamic Category Grid + Add Custom Category */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                选择分类
              </label>
              <button
                type="button"
                onClick={onOpenCategoryManager}
                className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
                style={{ color: 'var(--brand-ink)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                管理 / 自定义分类
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategorySwitch(cat.id)}
                    className="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-[transform,background-color,box-shadow] duration-150 ease-out active:scale-[0.95]"
                    style={{
                      backgroundColor: active ? 'var(--brand-soft)' : 'var(--bg-tint)',
                      color: active ? 'var(--brand-ink)' : 'var(--ink-1)',
                      boxShadow: active ? 'inset 0 0 0 1.5px var(--brand)' : undefined,
                    }}
                  >
                    <AppleCategoryBadge icon={cat.icon} color={cat.color} size="xs" />
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Templates */}
          {!editingItem && templatesForCategory.length > 0 && (
            <div className="apple-modal-well rounded-[16px] p-3.5">
              <div
                className="flex items-center gap-1.5 text-xs font-medium mb-2"
                style={{ color: 'var(--ink-2)' }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                一键套用「{getCategoryMeta(category, categoryMap).label}」常用模板
              </div>
              <div className="flex flex-wrap gap-1.5">
                {templatesForCategory.map((tpl) => {
                  const selected = name === tpl.name;
                  return (
                    <span
                      key={tpl.id}
                      className="inline-flex items-center rounded-full overflow-hidden"
                      style={{
                        backgroundColor: selected ? 'var(--cta-bg)' : 'var(--bg-surface)',
                        color: selected ? 'var(--cta-ink)' : 'var(--ink-1)',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => applyTemplate(tpl)}
                        className="pl-3 pr-3 py-1.5 text-xs font-medium cursor-pointer transition-transform duration-150 ease-out active:scale-[0.96]"
                      >
                        {tpl.isCustom ? '★ ' : ''}
                        {tpl.name}
                      </button>
                      {tpl.isCustom && onDeleteCustomTemplate && (
                        <button
                          type="button"
                          aria-label={`删除自定义模板 ${tpl.name}`}
                          onClick={() => onDeleteCustomTemplate(tpl.id)}
                          className="pr-2.5 pl-0.5 py-1.5 cursor-pointer opacity-70 hover:opacity-100"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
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
              事项名称
            </label>
            <input
              id="kf-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：布洛芬缓释胶囊 / Claude Pro / 防晒霜 / 净水器滤芯"
              className="apple-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>

          {/* Flexible Date Section: Direct Expiry OR Production Date + Shelf Life */}
          <div className="apple-modal-well rounded-[16px] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                到期日期设置
              </span>
              <div
                className="inline-flex p-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg-tint)' }}
              >
                {(
                  [
                    { id: 'direct', label: '直接选到期日' },
                    { id: 'shelf', label: '生产日期 + 保质期' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDateMode(m.id)}
                    className="px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-all duration-150"
                    style={{
                      backgroundColor: dateMode === m.id ? 'var(--bg-surface)' : 'transparent',
                      color: dateMode === m.id ? 'var(--ink-1)' : 'var(--ink-3)',
                      boxShadow: dateMode === m.id ? 'var(--shadow-pill)' : undefined,
                    }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {dateMode === 'direct' ? (
              <>
                <input
                  id="kf-date"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="apple-input w-full px-3.5 py-2.5 rounded-xl text-sm tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_DATE_PRESETS.map((preset) => (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => {
                        setExpiryDate(addDays(today, preset.days));
                        setSpanDays(preset.days);
                      }}
                      className="px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition-transform duration-150 active:scale-[0.95]"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--ink-2)',
                      }}
                    >
                      今天 {preset.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="kf-prod-date"
                      className="block text-[11px] mb-1"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      生产 / 开封日期
                    </label>
                    <input
                      id="kf-prod-date"
                      type="date"
                      value={productionDate}
                      onChange={(e) => setProductionDate(e.target.value)}
                      className="apple-input w-full px-3 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="kf-shelf-amt"
                      className="block text-[11px] mb-1"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      保质期时长
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="kf-shelf-amt"
                        type="number"
                        min="1"
                        max="3650"
                        value={shelfAmountStr}
                        onChange={(e) => setShelfAmountStr(e.target.value)}
                        className="apple-input w-24 px-3 py-2 rounded-xl text-sm tabular-nums"
                      />
                      <select
                        aria-label="保质期单位"
                        value={shelfUnit}
                        onChange={(e) => setShelfUnit(e.target.value as ShelfLifeUnit)}
                        className="apple-input flex-1 px-3 py-2 rounded-xl text-sm"
                      >
                        <option value="days">天</option>
                        <option value="months">个月</option>
                        <option value="years">年</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div
                  className="text-xs px-3 py-2 rounded-xl flex items-center justify-between tabular-nums"
                  style={{
                    backgroundColor: 'var(--brand-soft)',
                    color: 'var(--brand-ink)',
                  }}
                >
                  <span>自动推算到期日</span>
                  <strong>{computedShelfExpiry}</strong>
                </div>
              </div>
            )}
          </div>

          {/* Universal Cost & Recurring Cycle (Any Category!) */}
          <div className="apple-modal-well rounded-[16px] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="kf-enable-cycle"
                  className="text-xs font-semibold block cursor-pointer"
                  style={{ color: 'var(--ink-1)' }}
                >
                  费用与周期循环（支持任意分类一键顺延）
                </label>
                <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                  适用于会员续费、滤芯更换、宠物驱虫、房租物业与汽车保养
                </span>
              </div>
              <Switch
                id="kf-enable-cycle"
                checked={enableCycleCost}
                onCheckedChange={setEnableCycleCost}
                ariaLabel="开启费用与周期循环"
              />
            </div>

            {enableCycleCost && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label
                      htmlFor="kf-currency"
                      className="block text-[11px] mb-1"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      币种
                    </label>
                    <select
                      id="kf-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                      className="apple-input w-full px-2.5 py-2 rounded-xl text-xs font-medium"
                    >
                      {CURRENCY_LIST.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.symbol} {c.code}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="kf-price"
                      className="block text-[11px] mb-1"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      费用（选填）
                    </label>
                    <input
                      id="kf-price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={priceStr}
                      onChange={(e) => setPriceStr(e.target.value)}
                      placeholder="如 25"
                      className="apple-input w-full px-3 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="kf-cycle"
                      className="block text-[11px] mb-1"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      循环周期
                    </label>
                    <select
                      id="kf-cycle"
                      value={cycle}
                      onChange={(e) => setCycle(e.target.value as BillingCycle)}
                      className="apple-input w-full px-2.5 py-2 rounded-xl text-xs font-medium"
                    >
                      <option value="monthly">按月循环</option>
                      <option value="quarterly">按季循环</option>
                      <option value="yearly">按年循环</option>
                      <option value="custom">自定义天数</option>
                    </select>
                  </div>
                </div>

                {cycle === 'custom' && (
                  <div>
                    <label
                      htmlFor="kf-custom-days"
                      className="block text-[11px] mb-1"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      每多少天循环一次
                    </label>
                    <input
                      id="kf-custom-days"
                      type="number"
                      min="1"
                      value={customCycleDaysStr}
                      onChange={(e) => setCustomCycleDaysStr(e.target.value)}
                      className="apple-input w-full px-3 py-2 rounded-xl text-sm tabular-nums"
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
                      在卡片和导出日历中重点标注「自动扣费」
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
          </div>

          {/* Flexible Reminder Days + Custom Time */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                日历提前提醒与响铃时间
              </span>
              <div className="flex items-center gap-1.5">
                <label htmlFor="kf-time" className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                  提醒时刻
                </label>
                <input
                  id="kf-time"
                  type="time"
                  value={remindTime}
                  onChange={(e) => setRemindTime(e.target.value)}
                  className="apple-input px-2.5 py-1 rounded-full text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {REMIND_PRESETS.map((opt) => {
                const selected = remindDays.includes(opt.days);
                return (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => toggleRemindDay(opt.days)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-[transform,background-color] duration-150 ease-out active:scale-[0.95]"
                    style={{
                      backgroundColor: selected ? 'var(--brand-soft)' : 'var(--bg-tint)',
                      color: selected ? 'var(--brand-ink)' : 'var(--ink-2)',
                      boxShadow: selected ? 'inset 0 0 0 1.5px var(--brand)' : undefined,
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}

              {extraRemindDays.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleRemindDay(d)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--brand-soft)',
                    color: 'var(--brand-ink)',
                    boxShadow: 'inset 0 0 0 1.5px var(--brand)',
                  }}
                >
                  提前 {d} 天
                  <X className="w-3 h-3" />
                </button>
              ))}

              <div className="inline-flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="3650"
                  value={customRemindInput}
                  onChange={(e) => setCustomRemindInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomRemindDay();
                    }
                  }}
                  placeholder="自定义天"
                  className="apple-input w-20 px-2.5 py-1 rounded-full text-xs tabular-nums"
                />
                <Button variant="secondary" size="xs" onClick={addCustomRemindDay}>
                  加提醒
                </Button>
              </div>
            </div>
          </div>

          {/* Custom Tags */}
          <div>
            <label
              htmlFor="kf-tags"
              className="flex items-center gap-1 text-xs font-medium mb-1.5"
              style={{ color: 'var(--ink-2)' }}
            >
              <Tag className="w-3.5 h-3.5" />
              自定义标签（回车添加，方便按位置/渠道筛选）
            </label>
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium"
                  style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-ink)' }}
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                    aria-label={`移除标签 ${t}`}
                    className="cursor-pointer opacity-70 hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                id="kf-tags"
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="如：客厅药箱、微信扣费、家人共用"
                className="apple-input flex-1 px-3.5 py-2 rounded-xl text-xs"
              />
              <Button variant="secondary" size="sm" onClick={addTagFromInput}>
                添加标签
              </Button>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="kf-notes"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--ink-2)' }}
            >
              备注 / 退订路径 / 存放说明（选填）
            </label>
            <textarea
              id="kf-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：微信支付 → 扣费服务中可一键退订"
              className="apple-input w-full px-3.5 py-2 rounded-xl text-sm resize-none"
            />
          </div>

          {/* Save as Custom Template toggle */}
          {!editingItem && (
            <label
              className="flex items-center gap-2 text-xs cursor-pointer select-none"
              style={{ color: 'var(--ink-2)' }}
            >
              <input
                type="checkbox"
                checked={saveAsTemplate}
                onChange={(e) => setSaveAsTemplate(e.target.checked)}
                className="w-4 h-4"
                style={{ accentColor: 'var(--brand)' }}
              />
              <BookmarkPlus className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
              同时存为「我的模板」，下次添加一键复用
            </label>
          )}

          {error && (
            <p
              className="text-xs px-3.5 py-2.5 rounded-xl"
              style={{
                backgroundColor: 'var(--danger-bg)',
                color: 'var(--danger-ink)',
              }}
            >
              {error}
            </p>
          )}

          {/* Footer */}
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
