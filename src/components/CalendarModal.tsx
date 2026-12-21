import { useState } from 'react';
import { CalendarCheck2, Download, Laptop, Smartphone, X } from 'lucide-react';
import { CATEGORY_LIST, type CategoryId, type ReminderItem } from '../types/item';
import { buildIcsForItems, downloadIcsFile } from '../utils/icsExport';

interface CalendarModalProps {
  open: boolean;
  items: ReminderItem[];
  onClose: () => void;
  onExportSuccess: (count: number) => void;
}

export function CalendarModal({ open, items, onClose, onExportSuccess }: CalendarModalProps) {
  const [scope, setScope] = useState<'all' | CategoryId>('all');

  if (!open) return null;

  const activeItems = items.filter(
    (item) => item.status === 'active' && (scope === 'all' || item.category === scope),
  );

  const handleBatchExport = () => {
    if (activeItems.length === 0) return;
    const ics = buildIcsForItems(activeItems);
    const stamp = new Date().toISOString().slice(0, 10);
    const suffix = scope === 'all' ? 'all' : scope;
    downloadIcsFile(ics, `keepfresh-reminders-${suffix}-${stamp}.ics`);
    onExportSuccess(activeItems.length);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="导出到系统日历提醒"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] rounded-t-3xl sm:rounded-2xl border flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-ink)' }}
            >
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--ink-1)' }}>
                一键写进手机 / 电脑系统日历
              </h2>
              <p className="text-xs" style={{ color: 'var(--ink-3)' }}>
                免服务器、不被杀后台，用系统原生闹钟准时提醒
              </p>
            </div>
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

        <div className="p-5 space-y-4 overflow-y-auto safe-bottom">
          <div>
            <span className="block text-xs font-semibold mb-2" style={{ color: 'var(--ink-2)' }}>
              选择要写入日历的分类
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setScope('all')}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{
                  backgroundColor: scope === 'all' ? 'var(--brand-soft)' : 'var(--bg-canvas)',
                  borderColor: scope === 'all' ? 'var(--brand)' : 'var(--border-subtle)',
                  color: scope === 'all' ? 'var(--brand-ink)' : 'var(--ink-2)',
                }}
              >
                全部未归档（{items.filter((i) => i.status === 'active').length}）
              </button>
              {CATEGORY_LIST.map((cat) => {
                const count = items.filter(
                  (i) => i.status === 'active' && i.category === cat.id,
                ).length;
                const active = scope === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setScope(cat.id)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--brand-soft)' : 'var(--bg-canvas)',
                      borderColor: active ? 'var(--brand)' : 'var(--border-subtle)',
                      color: active ? 'var(--brand-ink)' : 'var(--ink-2)',
                    }}
                  >
                    {cat.label}（{count}）
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="rounded-xl p-3.5 border space-y-2.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-2)',
            }}
          >
            <div className="font-semibold" style={{ color: 'var(--ink-1)' }}>
              下载 `.ics` 文件后怎么导入？
            </div>
            <div className="flex items-start gap-2">
              <Smartphone className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--brand)' }} />
              <span>
                <strong style={{ color: 'var(--ink-1)' }}>iPhone / 安卓手机</strong>：Safari
                点击后通常会直接弹出「全部添加到日历」；安卓或微信内下载后，点击文件选择用系统「日历」打开即可。
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Laptop className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--brand)' }} />
              <span>
                <strong style={{ color: 'var(--ink-1)' }}>Windows / macOS 电脑</strong>：双击下载的
                `.ics` 文件，即可导入 Windows 日历、Outlook 或 Apple 日历并自动同步到手机。
              </span>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
              每条事项均内置你在卡片中勾选的多级提前提醒（默认到期前 7 天、3 天与当天上午 09:00）。
            </p>
          </div>

          <button
            type="button"
            disabled={activeItems.length === 0}
            onClick={handleBatchExport}
            className="w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--brand)',
              color: 'var(--bg-surface)',
            }}
          >
            <Download className="w-4 h-4" />
            {activeItems.length > 0
              ? `导出 ${activeItems.length} 条到期提醒（.ics）`
              : '该分类暂无有效到期记录'}
          </button>
        </div>
      </div>
    </div>
  );
}
