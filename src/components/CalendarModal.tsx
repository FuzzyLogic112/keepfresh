import { useState } from 'react';
import { CalendarCheck2, Download, Laptop, Smartphone } from 'lucide-react';
import type { CategoryId, CategoryMeta, ReminderItem } from '../types/item';
import { buildIcsForItems, downloadIcsFile } from '../utils/icsExport';
import { Button } from './ui/button';
import { Dialog, DialogSheet } from './ui/dialog';

interface CalendarModalProps {
  open: boolean;
  items: ReminderItem[];
  categories: CategoryMeta[];
  categoryMap: Record<string, CategoryMeta>;
  onClose: () => void;
  onExportSuccess: (count: number) => void;
}

export function CalendarModal({
  open,
  items,
  categories,
  categoryMap,
  onClose,
  onExportSuccess,
}: CalendarModalProps) {
  const [scope, setScope] = useState<'all' | CategoryId>('all');

  const activeItems = items.filter(
    (item) => item.status === 'active' && (scope === 'all' || item.category === scope),
  );

  const handleBatchExport = async () => {
    if (activeItems.length === 0) return;
    const ics = buildIcsForItems(activeItems, { categoryMap });
    const stamp = new Date().toISOString().slice(0, 10);
    const suffix = scope === 'all' ? 'all' : scope;
    const res = await downloadIcsFile(ics, `keepfresh-reminders-${suffix}-${stamp}.ics`);
    if (res.delivered) {
      onExportSuccess(activeItems.length);
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogSheet
        title="写入手机 / 电脑系统日历"
        description="免服务器、不被杀后台，直接调用系统原生闹钟提醒"
        icon={<CalendarCheck2 className="w-5 h-5" strokeWidth={1.75} />}
        className="sm:max-w-[500px]"
      >
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto safe-bottom">
          <div>
            <span className="block text-xs font-medium mb-2" style={{ color: 'var(--ink-2)' }}>
              选择要写入日历的分类
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setScope('all')}
                className="px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-[transform,background-color] duration-150 ease-out active:scale-[0.95]"
                style={{
                  backgroundColor: scope === 'all' ? 'var(--cta-bg)' : 'var(--bg-tint)',
                  color: scope === 'all' ? 'var(--cta-ink)' : 'var(--ink-1)',
                }}
              >
                全部未归档（{items.filter((i) => i.status === 'active').length}）
              </button>
              {categories.map((cat) => {
                const count = items.filter(
                  (i) => i.status === 'active' && i.category === cat.id,
                ).length;
                const active = scope === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setScope(cat.id)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-[transform,background-color] duration-150 ease-out active:scale-[0.95]"
                    style={{
                      backgroundColor: active ? 'var(--cta-bg)' : 'var(--bg-tint)',
                      color: active ? 'var(--cta-ink)' : 'var(--ink-1)',
                    }}
                  >
                    {cat.label}（{count}）
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="apple-modal-well rounded-[16px] p-4 space-y-2.5 text-xs leading-relaxed"
            style={{ color: 'var(--ink-2)' }}
          >
            <div className="font-semibold" style={{ color: 'var(--ink-1)' }}>
              下载 `.ics` 文件后如何导入
            </div>
            <div className="flex items-start gap-2">
              <Smartphone className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--brand)' }} />
              <span>
                <strong style={{ color: 'var(--ink-1)' }}>iPhone / 安卓手机</strong>：Safari
                点击后通常会直接弹出「全部添加到日历」；安卓下载后点开文件，选择系统「日历」导入即可。
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Laptop className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--brand)' }} />
              <span>
                <strong style={{ color: 'var(--ink-1)' }}>Windows / macOS 电脑</strong>：双击下载的
                `.ics` 文件，即可导入 Apple 日历 / Outlook 并自动同步到手机。
              </span>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
              每条提醒均遵循你设定的多级提前天数与具体响铃时刻（默认 09:00）。
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            disabled={activeItems.length === 0}
            onClick={() => void handleBatchExport()}
            className="w-full h-11"
          >
            <Download className="w-4 h-4" />
            {activeItems.length > 0
              ? `导出 ${activeItems.length} 条到期提醒（.ics）`
              : '该分类暂无有效到期记录'}
          </Button>
        </div>
      </DialogSheet>
    </Dialog>
  );
}
