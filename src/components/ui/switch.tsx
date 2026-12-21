import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '../../lib/utils';

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  ariaLabel?: string;
}

export function Switch({ checked, onCheckedChange, id, ariaLabel }: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      id={id}
      aria-label={ariaLabel}
      checked={checked}
      onCheckedChange={onCheckedChange}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 ease-out',
        checked
          ? 'bg-[var(--brand)] border-transparent'
          : 'bg-[var(--bg-hover)] border-[var(--border-subtle)]',
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none block h-4.5 w-4.5 rounded-full bg-white shadow-sm',
          'transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]',
        )}
      />
    </SwitchPrimitive.Root>
  );
}
