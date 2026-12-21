import { useRef, useState, type ChangeEvent } from 'react';
import {
  DatabaseBackup,
  Download,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ReminderItem } from '../types/item';
import {
  downloadJsonBackup,
  parseAndValidateBackup,
  type ThemeMode,
} from '../utils/storage';
import { Button } from './ui/button';
import { Dialog, DialogSheet } from './ui/dialog';

interface BackupModalProps {
  open: boolean;
  items: ReminderItem[];
  theme: ThemeMode;
  canInstallPwa: boolean;
  onTriggerInstallPwa: () => void;
  onToggleTheme: () => void;
  onImportItems: (incoming: ReminderItem[], mode: 'merge' | 'replace') => void;
  onClearDemoItems: () => void;
  onRestoreDemoItems: () => void;
  onClose: () => void;
}

export function BackupModal({
  open,
  items,
  theme,
  canInstallPwa,
  onTriggerInstallPwa,
  onToggleTheme,
  onImportItems,
  onClearDemoItems,
  onRestoreDemoItems,
  onClose,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const demoCount = items.filter((i) => i.isDemo).length;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const text = await file.text();
    const result = parseAndValidateBackup(text);
    if (!result.ok) {
      setFeedback({ type: 'err', text: result.error });
      return;
    }

    onImportItems(result.items, importMode);
    setFeedback({
      type: 'ok',
      text:
        importMode === 'merge'
          ? `已安全合并 ${result.items.length} 条记录`
          : `已用备份覆盖恢复 ${result.items.length} 条记录`,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogSheet
        title="本机备份与 App 设置"
        description={`当前共保存 ${items.length} 条记录 · 100% 本地离线存储`}
        icon={<DatabaseBackup className="w-5 h-5" strokeWidth={1.65} />}
        className="sm:max-w-lg"
      >
        <div className="p-5 space-y-4 overflow-y-auto safe-bottom">
          {/* Privacy assurance */}
          <div
            className="rounded-xl p-3.5 border flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--ok-bg)',
              borderColor: 'var(--ok-border)',
              color: 'var(--ok-ink)',
            }}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <strong>纯本地隐私保护</strong>：无需注册账号，所有药箱、账单与证件日期都只存在当前设备的浏览器本地空间，绝不上传任何服务器。更换设备前记得点下方导出备份。
            </div>
          </div>

          {/* Export / Import */}
          <div
            className="rounded-xl p-4 border space-y-3"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--ink-1)' }}>
                  换机 / 防丢数据备份
                </div>
                <div className="text-xs" style={{ color: 'var(--ink-3)' }}>
                  导出标准 JSON 文件，随时导入到新手机或电脑
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  downloadJsonBackup(items);
                  setFeedback({ type: 'ok', text: `已导出 ${items.length} 条记录备份文件` });
                }}
              >
                <Download className="w-3.5 h-3.5" />
                导出备份
              </Button>
            </div>

            <div
              className="pt-3 border-t space-y-2.5"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2 text-xs">
                <span style={{ color: 'var(--ink-2)' }}>导入方式：</span>
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className="px-2.5 py-1 rounded-lg border font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      importMode === 'merge' ? 'var(--brand-soft)' : 'var(--bg-surface)',
                    borderColor:
                      importMode === 'merge' ? 'var(--brand)' : 'var(--border-subtle)',
                    color: importMode === 'merge' ? 'var(--brand-ink)' : 'var(--ink-2)',
                  }}
                >
                  合并导入（保留现有）
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className="px-2.5 py-1 rounded-lg border font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      importMode === 'replace' ? 'var(--warn-bg)' : 'var(--bg-surface)',
                    borderColor:
                      importMode === 'replace' ? 'var(--warn-border)' : 'var(--border-subtle)',
                    color: importMode === 'replace' ? 'var(--warn-ink)' : 'var(--ink-2)',
                  }}
                >
                  覆盖恢复
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
              <Button
                variant="secondary"
                size="md"
                onClick={() => fileInputRef.current?.click()}
                className="w-full"
              >
                <Upload className="w-3.5 h-3.5" />
                选择备份 JSON 文件导入
              </Button>
            </div>

            {feedback && (
              <p
                className="text-xs px-3 py-2 rounded-lg border"
                style={{
                  backgroundColor:
                    feedback.type === 'ok' ? 'var(--ok-bg)' : 'var(--danger-bg)',
                  borderColor:
                    feedback.type === 'ok' ? 'var(--ok-border)' : 'var(--danger-border)',
                  color: feedback.type === 'ok' ? 'var(--ok-ink)' : 'var(--danger-ink)',
                }}
              >
                {feedback.text}
              </p>
            )}
          </div>

          {/* Install as App */}
          <div
            className="rounded-xl p-4 border space-y-2"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className="flex items-center gap-2 text-sm font-semibold"
                style={{ color: 'var(--ink-1)' }}
              >
                <Smartphone className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                安装到手机 / 电脑桌面（离线 App）
              </div>
              {canInstallPwa && (
                <Button variant="primary" size="xs" onClick={onTriggerInstallPwa}>
                  立即安装
                </Button>
              )}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-3)' }}>
              iPhone 用 Safari 点底部「分享」→「添加到主屏幕」；安卓 Chrome 或电脑 Edge /
              Chrome 点地址栏右侧「安装应用」，之后断网也能单机打开使用。
            </p>
          </div>

          {/* Theme & Demo data controls */}
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" size="md" onClick={onToggleTheme}>
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              {theme === 'light' ? '切换护眼暗黑' : '切换温暖浅色'}
            </Button>

            {demoCount > 0 ? (
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  onClearDemoItems();
                  setFeedback({ type: 'ok', text: '已清空演示示例数据' });
                }}
              >
                <Trash2 className="w-4 h-4" />
                清空示例（{demoCount}）
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  onRestoreDemoItems();
                  setFeedback({ type: 'ok', text: '已载入 5 条演示示例' });
                }}
              >
                <RotateCcw className="w-4 h-4" />
                载入演示示例
              </Button>
            )}
          </div>
        </div>
      </DialogSheet>
    </Dialog>
  );
}
