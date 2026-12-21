import { useState, type FormEvent } from 'react';
import { FolderPlus, Plus, Trash2 } from 'lucide-react';
import {
  APPLE_COLOR_PALETTE,
  type CategoryColorId,
  type CategoryIconId,
  type CategoryMeta,
} from '../types/item';
import { AppleCategoryBadge, CATEGORY_ICON_OPTIONS, IconById } from './CategoryIcon';
import { Button } from './ui/button';
import { Dialog, DialogSheet } from './ui/dialog';

interface CategoryManagerModalProps {
  open: boolean;
  categories: CategoryMeta[];
  onClose: () => void;
  onAddCategory: (cat: CategoryMeta) => void;
  onDeleteCategory: (id: string) => void;
}

const SUGGESTED_CATEGORIES: Array<{
  label: string;
  shortLabel: string;
  icon: CategoryIconId;
  color: CategoryColorId;
  doneActionLabel: string;
  defaultRemindDays: number[];
}> = [
  {
    label: '美妆护肤',
    shortLabel: '护肤',
    icon: 'sparkles',
    color: 'pink',
    doneActionLabel: '已空瓶',
    defaultRemindDays: [14, 3, 0],
  },
  {
    label: '宠物用品',
    shortLabel: '宠物',
    icon: 'paw',
    color: 'orange',
    doneActionLabel: '已完成',
    defaultRemindDays: [7, 1, 0],
  },
  {
    label: '汽车保养',
    shortLabel: '养车',
    icon: 'car',
    color: 'slate',
    doneActionLabel: '已保养',
    defaultRemindDays: [30, 7, 1],
  },
  {
    label: '净水/空气滤芯',
    shortLabel: '滤芯',
    icon: 'droplets',
    color: 'teal',
    doneActionLabel: '已更换',
    defaultRemindDays: [14, 3, 0],
  },
  {
    label: '房租水电',
    shortLabel: '房租',
    icon: 'home',
    color: 'blue',
    doneActionLabel: '已缴费',
    defaultRemindDays: [7, 3, 1],
  },
  {
    label: '券码礼卡',
    shortLabel: '券码',
    icon: 'ticket',
    color: 'purple',
    doneActionLabel: '已核销',
    defaultRemindDays: [7, 1, 0],
  },
];

const COLOR_KEYS = Object.keys(APPLE_COLOR_PALETTE) as CategoryColorId[];

export function CategoryManagerModal({
  open,
  categories,
  onClose,
  onAddCategory,
  onDeleteCategory,
}: CategoryManagerModalProps) {
  const [label, setLabel] = useState('');
  const [doneActionLabel, setDoneActionLabel] = useState('已完成');
  const [icon, setIcon] = useState<CategoryIconId>('sparkles');
  const [color, setColor] = useState<CategoryColorId>('pink');
  const [error, setError] = useState('');

  const customCategories = categories.filter((c) => !c.isBuiltin);

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) {
      setError('请填写分类名称，例如「美妆护肤」或「宠物驱虫」');
      return;
    }
    if (categories.some((c) => c.label === trimmed)) {
      setError(`分类「${trimmed}」已存在`);
      return;
    }

    const newCat: CategoryMeta = {
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      label: trimmed,
      shortLabel: trimmed.slice(0, 4),
      icon,
      color,
      defaultRemindDays: [7, 3, 0],
      doneActionLabel: doneActionLabel.trim() || '已完成',
      isBuiltin: false,
    };
    onAddCategory(newCat);
    setLabel('');
    setDoneActionLabel('已完成');
    setError('');
  };

  const quickAddSuggested = (s: (typeof SUGGESTED_CATEGORIES)[number]) => {
    if (categories.some((c) => c.label === s.label)) return;
    onAddCategory({
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      label: s.label,
      shortLabel: s.shortLabel,
      icon: s.icon,
      color: s.color,
      defaultRemindDays: s.defaultRemindDays,
      doneActionLabel: s.doneActionLabel,
      isBuiltin: false,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogSheet
        title="自定义分类管理"
        description="不受内置分类限制，按你的生活场景自由扩展"
        icon={<FolderPlus className="w-5 h-5" strokeWidth={1.75} />}
        className="sm:max-w-[540px]"
      >
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto safe-bottom">
          {/* One-tap recommended lifestyle categories */}
          <div>
            <div className="text-xs font-medium mb-2.5" style={{ color: 'var(--ink-2)' }}>
              一键添加高频生活分类
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_CATEGORIES.map((s) => {
                const exists = categories.some((c) => c.label === s.label);
                return (
                  <button
                    key={s.label}
                    type="button"
                    disabled={exists}
                    onClick={() => quickAddSuggested(s)}
                    className="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-[transform,opacity,background-color] duration-150 ease-out active:scale-[0.95] disabled:opacity-40 disabled:cursor-default"
                    style={{
                      backgroundColor: 'var(--bg-tint)',
                      color: 'var(--ink-1)',
                    }}
                  >
                    <AppleCategoryBadge icon={s.icon} color={s.color} size="xs" />
                    {s.label}
                    {!exists && <Plus className="w-3 h-3 opacity-60" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Category Creator Form */}
          <form
            onSubmit={handleCreate}
            className="rounded-[18px] p-4 space-y-4"
            style={{ backgroundColor: 'var(--bg-canvas)' }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AppleCategoryBadge icon={icon} color={color} size="md" />
                <div>
                  <div className="text-sm font-semibold" style={{ color: 'var(--ink-1)' }}>
                    {label.trim() || '新建专属分类'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                    完成按钮：{doneActionLabel.trim() || '已完成'}
                  </div>
                </div>
              </div>
              <Button type="submit" variant="primary" size="sm">
                <Plus className="w-3.5 h-3.5" />
                添加分类
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="kf-cat-name"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--ink-2)' }}
                >
                  分类名称
                </label>
                <input
                  id="kf-cat-name"
                  type="text"
                  maxLength={14}
                  value={label}
                  onChange={(e) => {
                    setLabel(e.target.value);
                    setError('');
                  }}
                  placeholder="如：美妆护肤 / 净水器滤芯"
                  className="apple-input w-full px-3.5 py-2 rounded-xl text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="kf-cat-done"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--ink-2)' }}
                >
                  卡片完成按钮文案
                </label>
                <input
                  id="kf-cat-done"
                  type="text"
                  maxLength={6}
                  value={doneActionLabel}
                  onChange={(e) => setDoneActionLabel(e.target.value)}
                  placeholder="如：已空瓶 / 已更换"
                  className="apple-input w-full px-3.5 py-2 rounded-xl text-sm"
                />
              </div>
            </div>

            {/* Color Picker */}
            <div>
              <span className="block text-xs font-medium mb-2" style={{ color: 'var(--ink-2)' }}>
                选择色标
              </span>
              <div className="flex flex-wrap gap-2.5">
                {COLOR_KEYS.map((cid) => {
                  const selected = color === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      aria-label={APPLE_COLOR_PALETTE[cid].label}
                      onClick={() => setColor(cid)}
                      className="w-7 h-7 rounded-full cursor-pointer transition-transform duration-150 active:scale-[0.9] flex items-center justify-center"
                      style={{
                        backgroundColor: APPLE_COLOR_PALETTE[cid].solid,
                        boxShadow: selected
                          ? `0 0 0 2px var(--bg-canvas), 0 0 0 4px ${APPLE_COLOR_PALETTE[cid].solid}`
                          : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Icon Picker */}
            <div>
              <span className="block text-xs font-medium mb-2" style={{ color: 'var(--ink-2)' }}>
                选择图标
              </span>
              <div className="grid grid-cols-6 gap-1.5">
                {CATEGORY_ICON_OPTIONS.map((opt) => {
                  const selected = icon === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => setIcon(opt.id)}
                      className="h-9 rounded-xl flex items-center justify-center cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.93]"
                      style={{
                        backgroundColor: selected ? 'var(--brand-soft)' : 'var(--bg-surface)',
                        color: selected ? 'var(--brand-ink)' : 'var(--ink-2)',
                        border: selected
                          ? '1.5px solid var(--brand)'
                          : '0.5px solid var(--border-subtle)',
                      }}
                    >
                      <IconById icon={opt.id} className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <p className="text-xs" style={{ color: 'var(--danger-ink)' }}>
                {error}
              </p>
            )}
          </form>

          {/* Existing Custom Categories */}
          <div>
            <div className="text-xs font-medium mb-2" style={{ color: 'var(--ink-2)' }}>
              我的自定义分类（{customCategories.length}）
            </div>
            {customCategories.length === 0 ? (
              <p className="text-xs py-2" style={{ color: 'var(--ink-3)' }}>
                尚未创建自定义分类，点击上方推荐标签或输入名称即可添加。
              </p>
            ) : (
              <div className="space-y-2">
                {customCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl"
                    style={{ backgroundColor: 'var(--bg-tint)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AppleCategoryBadge icon={cat.icon} color={cat.color} size="sm" />
                      <div className="min-w-0">
                        <div
                          className="text-sm font-medium truncate"
                          style={{ color: 'var(--ink-1)' }}
                        >
                          {cat.label}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                          完成文案：{cat.doneActionLabel}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="danger"
                      size="xs"
                      onClick={() => onDeleteCategory(cat.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      移除
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogSheet>
    </Dialog>
  );
}
