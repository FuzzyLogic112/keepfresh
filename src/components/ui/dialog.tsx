import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

interface DialogContentProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function DialogSheet({
  title,
  description,
  icon,
  children,
  className,
}: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="kf-dialog-overlay fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-none">
        <DialogPrimitive.Content
          className={cn(
            'kf-dialog-content pointer-events-auto w-full sm:max-w-xl max-h-[92vh]',
            'rounded-t-[24px] sm:rounded-[20px] border flex flex-col overflow-hidden',
            className,
          )}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-modal)',
          }}
        >
          {/* Mobile sheet grab handle */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span
              className="w-9 h-1 rounded-full"
              style={{ backgroundColor: 'var(--border-strong)' }}
            />
          </div>

          <div
            className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              {icon && (
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-ink)' }}
                >
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                <DialogPrimitive.Title
                  className="text-[15px] font-semibold tracking-[-0.01em] truncate"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {title}
                </DialogPrimitive.Title>
                {description && (
                  <DialogPrimitive.Description
                    className="text-xs mt-0.5 truncate"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    {description}
                  </DialogPrimitive.Description>
                )}
              </div>
            </div>

            <DialogPrimitive.Close
              aria-label="关闭弹窗"
              className="w-8 h-8 rounded-[10px] flex items-center justify-center cursor-pointer transition-[transform,background-color] duration-150 ease-out active:scale-[0.95] shrink-0"
              style={{ backgroundColor: 'var(--bg-tint)', color: 'var(--ink-2)' }}
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </DialogPrimitive.Close>
          </div>

          {children}
        </DialogPrimitive.Content>
      </div>
    </DialogPrimitive.Portal>
  );
}
