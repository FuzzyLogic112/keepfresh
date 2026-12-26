import { useRef, useState, type ChangeEvent } from 'react';
import {
  Copy,
  DatabaseBackup,
  Download,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CategoryMeta, QuickTemplate, ReminderItem } from '../types/item';
import {
  createBackupPayload,
  downloadJsonBackup,
  parseAndValidateBackup,
} from '../utils/storage';
import { copyTextToClipboard, detectRuntimePlatform } from '../utils/fileDelivery';
import { Button } from './ui/button';
import { Dialog, DialogSheet } from './ui/dialog';

interface BackupModalProps {
  open: boolean;
  items: ReminderItem[];
  customCategories: CategoryMeta[];
  customTemplates: QuickTemplate[];
  activePresetName: string;
  activeAccent: string;
  canInstallPwa: boolean;
  onTriggerInstallPwa: () => void;
  onOpenAppearance: () => void;
  onImportBackup: (
    payload: {
      items: ReminderItem[];
      customCategories: CategoryMeta[];
      customTemplates: QuickTemplate[];
    },
    mode: 'merge' | 'replace',
  ) => void;
  onClearDemoItems: () => void;
  onRestoreDemoItems: () => void;
  onClose: () => void;
}

export function BackupModal({
  open,
  items,
  customCategories,
  customTemplates,
  activePresetName,
  activeAccent,
  canInstallPwa,
  onTriggerInstallPwa,
  onOpenAppearance,
  onImportBackup,
  onClearDemoItems,
  onRestoreDemoItems,
  onClose,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const demoCount = items.filter((i) => i.isDemo).length;
  const runtimePlatform = detectRuntimePlatform();

  const handleExportJson = async () => {
    const res = await downloadJsonBackup(items, customCategories, customTemplates);
    if (res.delivered) {
      setFeedback({ type: 'ok', text: `已导出完整备份（含 ${items.length} 条记录）` });
    }
  };

  const handleCopyJson = async () => {
    const payload = createBackupPayload(items, new Date(), customCategories, customTemplates);
    const ok = await copyTextToClipboard(JSON.stringify(payload, null, 2));
    setFeedback(
      ok
        ? { type: 'ok', text: `已复制完整备份 JSON（${items.length} 条记录）到剪贴板` }
        : { type: 'err', text: '剪贴板写入被当前环境阻止，请直接使用「导出备份」按钮' },
    );
  };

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

    onImportBackup(
      {
        items: result.items,
        customCategories: result.customCategories,
        customTemplates: result.customTemplates,
      },
      importMode,
    );
    setFeedback({
      type: 'ok',
      text:
        importMode === 'merge'
          ? `已合并 ${result.items.length} 条记录与 ${result.customCategories.length} 个自定义分类`
          : `已覆盖恢复 ${result.items.length} 条记录`,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogSheet
        title="本机备份与 App 设置"
        description={`共 ${items.length} 条记录 · ${customCategories.length} 个自定义分类 · 100% 本地离线`}
        icon={<DatabaseBackup className="w-5 h-5" strokeWidth={1.75} />}
        className="sm:max-w-[500px]"
      >
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto safe-bottom">
          {/* Privacy card */}
          <div
            className="rounded-[16px] p-3.5 flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--ok-bg)',
              color: 'var(--ok-ink)',
            }}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <strong>纯本地隐私保护</strong>：无需注册账号，所有提醒、自定义分类与模板均仅存于当前设备本地空间，绝不上传服务器。
            </div>
          </div>

          {/* Export / Import */}
          <div className="apple-modal-well rounded-[18px] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--ink-1)' }}>
                  换机 / 防丢完整备份
                </div>
                <div className="text-xs" style={{ color: 'var(--ink-3)' }}>
                  同时包含记录、自定义分类与我的模板（兼容旧版备份）
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleCopyJson()}
                  title="复制备份 JSON 到剪贴板"
                >
                  <Copy className="w-3.5 h-3.5" />
                  复制
                </Button>
                <Button variant="primary" size="sm" onClick={() => void handleExportJson()}>
                  <Download className="w-3.5 h-3.5" />
                  导出备份
                </Button>
              </div>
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
                  className="px-3 py-1 rounded-full font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      importMode === 'merge' ? 'var(--brand-soft)' : 'var(--bg-surface)',
                    color: importMode === 'merge' ? 'var(--brand-ink)' : 'var(--ink-2)',
                  }}
                >
                  合并导入
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className="px-3 py-1 rounded-full font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      importMode === 'replace' ? 'var(--warn-bg)' : 'var(--bg-surface)',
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
                variant="surface"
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
                className="text-xs px-3 py-2 rounded-xl"
                style={{
                  backgroundColor:
                    feedback.type === 'ok' ? 'var(--ok-bg)' : 'var(--danger-bg)',
                  color: feedback.type === 'ok' ? 'var(--ok-ink)' : 'var(--danger-ink)',
                }}
              >
                {feedback.text}
              </p>
            )}
          </div>

          {/* Install as App (Web/PWA only; hidden when already running inside native Tauri/Capacitor shell) */}
          {runtimePlatform === 'web' && (
            <div className="apple-modal-well rounded-[18px] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div
                  className="flex items-center gap-2 text-sm font-semibold"
                  style={{ color: 'var(--ink-1)' }}
                >
                  <Smartphone className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                  添加到桌面（离线单机 App）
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
          )}

          {/* Theme & Demo data controls */}
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" size="md" onClick={onOpenAppearance}>
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: activeAccent }}
              />
              <Palette className="w-3.5 h-3.5 opacity-80" />
              画风 · {activePresetName}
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
                  setFeedback({ type: 'ok', text: '已载入可用示例，保留已编辑的提醒' });
                }}
              >
                <RotateCcw className="w-4 h-4" />
                载入示例
              </Button>
            )}
          </div>
        </div>
      </DialogSheet>
    </Dialog>
  );
}
